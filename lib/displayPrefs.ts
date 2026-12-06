'use client';

import { useSyncExternalStore } from 'react';

const LITE_3D_KEY = 'dpn_lite_3d';
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const fn of listeners) fn();
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  if (typeof window !== 'undefined') {
    const onStorage = (e: StorageEvent) => {
      if (e.key === LITE_3D_KEY) callback();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(callback);
      window.removeEventListener('storage', onStorage);
    };
  }
  return () => {
    listeners.delete(callback);
  };
}

export function isLite3dMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const saved = localStorage.getItem(LITE_3D_KEY);
    if (saved === '1') return true;
    if (saved === '0') return false;

    const conn = (
      navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
    ).connection;
    if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') {
      return true;
    }
  } catch {
    // ignore storage/navigator errors
  }
  return false;
}

export function setLite3dMode(lite: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LITE_3D_KEY, lite ? '1' : '0');
  } catch {
    // ignore storage quota errors
  }
  notifyListeners();
}

export function useLite3dMode(): boolean {
  return useSyncExternalStore(subscribe, isLite3dMode, () => false);
}
