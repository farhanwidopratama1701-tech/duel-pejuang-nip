'use client';

import { useEffect } from 'react';
import { readWorkspace, WORKSPACE_EVENT } from '@/lib/studyWorkspace';

export default function DisplayPreferences() {
  useEffect(() => {
    const apply = () => {
      const prefs = readWorkspace();
      document.documentElement.classList.toggle('study-large-text', prefs.largeText);
      document.documentElement.classList.toggle('study-high-contrast', prefs.highContrast);
      document.documentElement.classList.toggle('study-reduced-motion', prefs.reducedMotion);
    };
    apply();
    window.addEventListener(WORKSPACE_EVENT, apply);
    window.addEventListener('storage', apply);
    return () => {
      window.removeEventListener(WORKSPACE_EVENT, apply);
      window.removeEventListener('storage', apply);
    };
  }, []);
  return null;
}
