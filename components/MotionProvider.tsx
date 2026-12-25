'use client';

import type { ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { useSyncExternalStore } from 'react';
import { readWorkspace, WORKSPACE_EVENT } from '@/lib/studyWorkspace';

function subscribe(callback: () => void) {
  window.addEventListener(WORKSPACE_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(WORKSPACE_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

/**
 * Menghormati preferensi aksesibilitas OS `prefers-reduced-motion` secara global
 * untuk seluruh transisi dan micro-interaction Framer Motion.
 */
export default function MotionProvider({ children }: { children: ReactNode }) {
  const reduced = useSyncExternalStore(subscribe, () => readWorkspace().reducedMotion, () => false);
  return <MotionConfig reducedMotion={reduced ? 'always' : 'user'}>{children}</MotionConfig>;
}
