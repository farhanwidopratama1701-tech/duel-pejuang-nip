'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SkipForward, Swords } from 'lucide-react';
import { useReducedMotion } from '@/lib/useReducedMotion';

const subscribe = () => () => {};
const getClientSnapshot = () => {
  const requestedView = new URLSearchParams(window.location.search).get('view');
  return !requestedView || requestedView === 'menu';
};
const getServerSnapshot = () => false;

export default function AppIntro() {
  const [visible, setVisible] = useState(true);
  const reducedMotion = useReducedMotion();
  const showIntroForRoute = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);

  useEffect(() => {
    if (reducedMotion) return;

    const timeout = window.setTimeout(() => setVisible(false), 1800);
    return () => window.clearTimeout(timeout);
  }, [reducedMotion]);

  return (
    <AnimatePresence>
      {visible && showIntroForRoute && !reducedMotion && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#080d19] px-6 text-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          role="status"
          aria-live="polite"
          aria-label="Membuka Duel Pejuang NIP"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.16),transparent_48%),radial-gradient(ellipse_at_75%_25%,rgba(59,130,246,0.12),transparent_34%)]"
          />

          <div className="relative flex w-full max-w-sm flex-col items-center">
            <motion.div
              className="relative mb-6 flex h-20 w-20 items-center justify-center rounded-[1.65rem] border border-emerald-300/30 bg-slate-900/80 text-emerald-200 shadow-[0_0_55px_rgba(16,185,129,0.18)]"
              initial={{ opacity: 0, scale: 0.78, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
            >
              {!reducedMotion && (
                <motion.span
                  aria-hidden="true"
                  className="absolute -inset-2 rounded-[2rem] border border-emerald-300/25"
                  animate={{ rotate: 360, scale: [1, 1.04, 1] }}
                  transition={{ rotate: { duration: 8, repeat: Infinity, ease: 'linear' }, scale: { duration: 2, repeat: Infinity } }}
                />
              )}
              <Swords aria-hidden="true" className="h-10 w-10" strokeWidth={2.2} />
            </motion.div>

            <motion.p
              className="font-display text-xs font-black uppercase tracking-[0.32em] text-emerald-300"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.35 }}
            >
              Arena Persiapan CPNS
            </motion.p>
            <motion.h1
              className="mt-2 font-display text-2xl font-black tracking-tight text-white sm:text-3xl"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.18, duration: 0.35 }}
            >
              Duel Pejuang NIP
            </motion.h1>
            <p className="mt-2 text-sm font-semibold text-slate-400">Menyiapkan arena pejuang…</p>

            <div
              aria-hidden="true"
              className="mt-7 h-1.5 w-48 overflow-hidden rounded-full bg-slate-800"
            >
              {!reducedMotion && (
                <motion.div
                  className="h-full w-1/3 rounded-full bg-gradient-to-r from-emerald-400 via-cyan-300 to-emerald-400"
                  initial={{ x: '-110%' }}
                  animate={{ x: '310%' }}
                  transition={{ duration: 1.05, ease: 'easeInOut' }}
                />
              )}
            </div>

            <button
              type="button"
              onClick={() => setVisible(false)}
              className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-4 text-xs font-extrabold text-slate-300 transition-colors hover:border-emerald-400/50 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
            >
              Lewati intro
              <SkipForward aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
