'use client';

import { useEffect } from 'react';
import { HERO_MODEL_URLS } from '@/lib/heroModels';
import { isLite3dMode } from '@/lib/displayPrefs';

export default function PwaRegister() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let registration: ServiceWorkerRegistration | null = null;
    let registrationPending = false;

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
      if (!('serviceWorker' in navigator) || registration || registrationPending) return;
      registrationPending = true;
      void navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .then((activeRegistration) => {
          registration = activeRegistration;
          return activeRegistration.update();
        })
        .catch(() => {
          // Ignore registration errors in unsupported environments.
        })
        .finally(() => {
          registrationPending = false;
        });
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

    const updateServiceWorker = () => {
      if (document.visibilityState !== 'visible' || !('serviceWorker' in navigator)) return;
      if (registration) {
        void registration.update().catch(() => {});
      } else {
        register();
      }
    };

    document.addEventListener('visibilitychange', updateServiceWorker);
    window.addEventListener('pageshow', updateServiceWorker);
    window.addEventListener('focus', updateServiceWorker);

    if (document.readyState === 'complete') {
      register();
    } else {
      window.addEventListener('load', register, { once: true });
    }

    return () => {
      document.removeEventListener('visibilitychange', updateServiceWorker);
      window.removeEventListener('pageshow', updateServiceWorker);
      window.removeEventListener('focus', updateServiceWorker);
    };
  }, []);

  return null;
}
