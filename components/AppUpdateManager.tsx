'use client';

import { useEffect, useRef } from 'react';
import type { View } from '@/lib/gameState';
import {
  APP_UPDATE_RESUME_KEY,
  type AppUpdateResumeSnapshot,
} from '@/lib/appUpdate';
import { STUDY_RESUME_LOCATION_KEY, type StudyResumeLocation } from '@/components/StudySpaceView';

interface AppUpdateManagerProps {
  view: View;
}

const SAFE_VIEWS = new Set<View>([
  'menu', 'study', 'tryout-menu', 'lobby', 'leaderboard', 'guide', 'photobooth-wall',
]);

function readStudyLocation(): StudyResumeLocation | undefined {
  try {
    const raw = window.sessionStorage.getItem(STUDY_RESUME_LOCATION_KEY);
    if (!raw) return undefined;
    const value = JSON.parse(raw) as StudyResumeLocation;
    if (!value || value.safe !== true) return value;
    if (!['directory', 'source-models', 'workspace', 'module'].includes(value.kind)) return undefined;
    return value;
  } catch {
    return undefined;
  }
}

export default function AppUpdateManager({ view }: AppUpdateManagerProps) {
  const runningVersionRef = useRef(process.env.NEXT_PUBLIC_APP_VERSION ?? '');

  useEffect(() => {
    let active = true;
    let checking = false;

    const checkForUpdate = async () => {
      if (!active || checking || document.visibilityState !== 'visible') return;
      checking = true;
      try {
        const response = await fetch('/api/app-version', { cache: 'no-store' });
        if (!active) return;
        if (!response.ok) return;
        const payload = (await response.json()) as { version?: unknown };
        if (typeof payload.version !== 'string' || !payload.version) return;
        if (!runningVersionRef.current) runningVersionRef.current = payload.version;
        if (payload.version === runningVersionRef.current) return;

        const study = view === 'study' ? readStudyLocation() : undefined;
        const isSafeStudyLocation = view !== 'study' || study?.safe === true;
        if (!SAFE_VIEWS.has(view) || !isSafeStudyLocation) return;

        const snapshot: AppUpdateResumeSnapshot = {
          version: 1,
          view,
          ...(study ? { study } : {}),
          scrollY: document.querySelector('main')?.scrollTop ?? window.scrollY,
          savedAt: Date.now(),
        };
        try {
          window.sessionStorage.setItem(APP_UPDATE_RESUME_KEY, JSON.stringify(snapshot));
        } catch {
          // The update still applies if storage is unavailable; the app will open at its default view.
        }
        window.location.reload();
      } catch {
        // A temporary offline/API error should not interrupt a study session.
      } finally {
        checking = false;
      }
    };

    void checkForUpdate();
    const timer = window.setInterval(() => void checkForUpdate(), 60_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void checkForUpdate();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onVisible);
    window.addEventListener('focus', onVisible);

    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [view]);

  return null;
}
