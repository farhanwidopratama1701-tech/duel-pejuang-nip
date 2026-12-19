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
      if (!('serviceWorker' in navigator)) return;
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        console.warn('Hero model precache skipped because the service worker does not control this page yet.');
        return;
      }

      // Pre-warm bertahap satu per satu agar tidak menyebabkan request dibatalkan bersamaan
      for (const url of Object.values(HERO_MODEL_URLS)) {
        if (isLite3dMode()) break;
        try {
          const response = await fetch(url, { cache: 'force-cache' });
          if (!response.ok) {
            console.warn(`Hero model precache failed (${response.status}): ${url}`);
          }
        } catch (error) {
          console.warn(`Hero model precache request failed: ${url}`, error);
        }
      }
    };

    const register = () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker
          .register('/sw.js', { updateViaCache: 'none' })
          .then((registration) => registration.update())
          .catch(() => {
            // Ignore registration errors in unsupported environments.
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
