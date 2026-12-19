'use client';

import { useEffect } from 'react';
import { refreshAuthSessionAfterInactivity } from '@/lib/supabase';

const LAST_ACTIVE_KEY = 'dpn_auth_last_active_at';
const INACTIVITY_THRESHOLD_MS = 25 * 60 * 1000;

export default function AuthSessionRefreshManager() {
  useEffect(() => {
    const getLastActive = () => {
      try {
        return Number(window.localStorage.getItem(LAST_ACTIVE_KEY)) || 0;
      } catch {
        return 0;
      }
    };

    const markActive = () => {
      try {
        window.localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
      } catch {
        // Storage can be disabled; the session refresh still works for this visit.
      }
    };

    const refreshIfNeeded = () => {
      if (document.visibilityState !== 'visible') return;
      const elapsed = Date.now() - getLastActive();
      markActive();
      if (elapsed >= INACTIVITY_THRESHOLD_MS) {
        void refreshAuthSessionAfterInactivity().catch(() => {});
      }
    };

    refreshIfNeeded();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') markActive();
      else refreshIfNeeded();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', refreshIfNeeded);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', refreshIfNeeded);
    };
  }, []);

  return null;
}
