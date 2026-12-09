'use client';

import type { ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';

/**
 * Menghormati preferensi aksesibilitas OS `prefers-reduced-motion` secara global
 * untuk seluruh transisi dan micro-interaction Framer Motion.
 */
export default function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
