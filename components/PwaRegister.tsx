'use client';

import { useEffect } from 'react';
import { HERO_MODEL_URLS } from '@/lib/heroModels';

export default function PwaRegister() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const warmMobileModels = () => {
      const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
      if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') {
        return;
      }
      // Pre-warm cache untuk model 3D mobile saat browser idle
      for (const url of Object.values(HERO_MODEL_URLS)) {
        void fetch(url, { cache: 'force-cache' }).catch(() => {});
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
          .requestIdleCallback(warmMobileModels, { timeout: 3500 });
      } else {
        setTimeout(warmMobileModels, 2500);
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
