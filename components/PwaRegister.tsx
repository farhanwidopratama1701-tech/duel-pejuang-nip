'use client';

import { useEffect } from 'react';
import { HERO_MODEL_URLS } from '@/lib/heroModels';
import { isLite3dMode } from '@/lib/displayPrefs';

export default function PwaRegister() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const warmDesktopModels = async () => {
      if (isLite3dMode()) return;
      // Jangan membebani kuota mobile (<768px) dengan pre-warm 3 file GLB sekaligus
      if (window.innerWidth < 768) return;
      const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
      if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') {
        return;
      }
      // Pre-warm bertahap satu per satu agar tidak menyebabkan request dibatalkan bersamaan
      for (const url of Object.values(HERO_MODEL_URLS)) {
        if (isLite3dMode()) break;
        try {
          await fetch(url, { cache: 'force-cache' });
        } catch {
          // ignore prefetch failures
        }
      }
    };

    const register = () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(() => {
          // ignore registration errors in unsupported environments
        });
      }
      if ('requestIdleCallback' in window) {
        (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number })
          .requestIdleCallback(() => {
            void warmDesktopModels();
          }, { timeout: 4000 });
      } else {
        setTimeout(() => {
          void warmDesktopModels();
        }, 3000);
      }
    };

    if (document.readyState === 'complete') {
      register();
    } else {
      window.addEventListener('load', register, { once: true });
    }
  }, []);

  return null;
}
