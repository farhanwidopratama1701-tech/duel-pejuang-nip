import type { StudyResumeLocation } from '@/components/StudySpaceView';
import type { View } from '@/lib/gameState';

export const APP_UPDATE_RESUME_KEY = 'dpn_app_update_resume_v1';
export const APP_UPDATE_RESUME_MAX_AGE_MS = 10 * 60 * 1000;

let cachedResumeSnapshot: AppUpdateResumeSnapshot | null | undefined;

export interface AppUpdateResumeSnapshot {
  version: 1;
  view: View;
  study?: StudyResumeLocation;
  scrollY?: number;
  savedAt: number;
}

const VALID_VIEWS = new Set<View>([
  'menu', 'study', 'lobby', 'waiting', 'arena', 'result', 'guide', 'leaderboard',
  'tryout-menu', 'tryout-exam', 'tryout-result', 'tryout-review',
  'tryout-room', 'tryout-room-exam', 'tryout-room-result', 'study-room',
  'photobooth', 'photobooth-wall', 'arcade', 'jadwal',
]);

export function readUpdateResumeSnapshot(): AppUpdateResumeSnapshot | null {
  if (typeof window === 'undefined') return null;
  if (cachedResumeSnapshot !== undefined) return cachedResumeSnapshot;
  try {
    const raw = window.sessionStorage.getItem(APP_UPDATE_RESUME_KEY);
    if (!raw) return (cachedResumeSnapshot = null);
    const value = JSON.parse(raw) as Partial<AppUpdateResumeSnapshot>;
    if (
      value.version !== 1 ||
      typeof value.view !== 'string' ||
      !VALID_VIEWS.has(value.view as View) ||
      typeof value.savedAt !== 'number' ||
      Date.now() - value.savedAt > APP_UPDATE_RESUME_MAX_AGE_MS
    ) return (cachedResumeSnapshot = null);
    return (cachedResumeSnapshot = value as AppUpdateResumeSnapshot);
  } catch {
    return (cachedResumeSnapshot = null);
  }
}

export function clearUpdateResumeSnapshot(): void {
  try {
    window.sessionStorage.removeItem(APP_UPDATE_RESUME_KEY);
  } catch {
    // Ignore unavailable session storage.
  }
}
