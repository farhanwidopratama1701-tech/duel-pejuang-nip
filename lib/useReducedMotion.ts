'use client';

import { useSyncExternalStore } from 'react';
import { readWorkspace, WORKSPACE_EVENT } from './studyWorkspace';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function subscribeToReducedMotion(onChange: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return () => {};
  }

  const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
  if (mediaQuery.addEventListener) {
    mediaQuery.addEventListener('change', onChange);
    return () => mediaQuery.removeEventListener('change', onChange);
  }

  mediaQuery.addListener(onChange);
  return () => mediaQuery.removeListener(onChange);
}

function getReducedMotionSnapshot(): boolean {
  return typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia(REDUCED_MOTION_QUERY).matches
    : false;
}

/**
 * Hook to detect user's reduced motion preference
 * Returns true if user prefers reduced motion (prefers-reduced-motion: reduce)
 * Used for accessibility - disables or simplifies animations when enabled
 */
export function useReducedMotion(): boolean {
  const systemReduced = useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );
  const localReduced = useSyncExternalStore(
    (callback) => {
      window.addEventListener(WORKSPACE_EVENT, callback);
      window.addEventListener('storage', callback);
      return () => {
        window.removeEventListener(WORKSPACE_EVENT, callback);
        window.removeEventListener('storage', callback);
      };
    },
    () => readWorkspace().reducedMotion,
    () => false
  );
  return systemReduced || localReduced;
}
