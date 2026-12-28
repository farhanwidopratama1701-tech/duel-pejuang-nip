'use client';

import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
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
  const [runningVersion, setRunningVersion] = useState(process.env.NEXT_PUBLIC_APP_VERSION ?? '');
  const [mismatchVersion, setMismatchVersion] = useState('');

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
        if (!runningVersionRef.current) {
          runningVersionRef.current = payload.version;
          setRunningVersion(payload.version);
        }
        if (payload.version === runningVersionRef.current) {
          setMismatchVersion('');
          return;
        }

        const study = view === 'study' ? readStudyLocation() : undefined;
        const isSafeStudyLocation = view !== 'study' || study?.safe === true;
        if (!SAFE_VIEWS.has(view) || !isSafeStudyLocation) {
          // Never force-reload mid-room or mid-exam, but warn HP/laptop clearly so versions match!
          setMismatchVersion(payload.version);
          return;
        }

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
    window.addEventListener('online', onVisible);

    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onVisible);
      window.removeEventListener('focus', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [view]);

  if (!mismatchVersion) {
    if (!runningVersion) return null;
    return (
      <div
        aria-label="Versi build aplikasi"
        className="pointer-events-none fixed bottom-1.5 right-2 z-[40] rounded bg-surface/80 px-1.5 py-0.5 font-mono text-[9px] font-bold text-ink-2/70 backdrop-blur-sm"
      >
        build {runningVersion.slice(0, 7)}
      </div>
    );
  }

  return (
    <div
      role="status"
      className="fixed bottom-3 left-3 right-3 z-[90] mx-auto flex max-w-md items-center justify-between gap-2 rounded-xl border border-amber-500/60 bg-amber-50 px-3 py-2.5 text-amber-950 shadow-lg"
    >
      <p className="text-[11px] font-bold leading-snug">
        Versi aplikasi berbeda dengan server ({mismatchVersion.slice(0, 7)}). Perbarui agar sinkronisasi HP &amp; laptop cocok.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="inline-flex min-h-[40px] shrink-0 touch-manipulation items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-black text-slate-950 cursor-pointer"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Update
      </button>
    </div>
  );
}
