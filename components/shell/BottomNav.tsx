'use client';

// components/shell/BottomNav.tsx
// Navigasi bawah Mobile (<1024px) — Zest (5 menu inti agar lega dan rapi)

import { motion } from 'framer-motion';
import { Swords, BookOpen, Trophy, Home, GraduationCap } from 'lucide-react';
import { playSound } from '@/lib/soundEffects';

type View =
  | 'menu' | 'study' | 'lobby' | 'waiting' | 'arena' | 'result' | 'guide' | 'leaderboard'
  | 'tryout-menu' | 'tryout-exam' | 'tryout-result' | 'tryout-review'
  | 'tryout-room' | 'tryout-room-exam' | 'tryout-room-result'
  | 'study-room'
  | 'photobooth' | 'photobooth-wall' | 'arcade';

interface BottomNavProps {
  currentView: View;
  onNavigate: (view: View) => void;
}

const NAV_ITEMS = [
  { view: 'menu' as View, icon: Home, label: 'Beranda' },
  { view: 'lobby' as View, icon: Swords, label: 'Arena' },
  { view: 'tryout-menu' as View, icon: BookOpen, label: 'Tryout' },
  { view: 'study' as View, icon: GraduationCap, label: 'Belajar' },
  { view: 'leaderboard' as View, icon: Trophy, label: 'Peringkat' },
];

// View yang menyembunyikan BottomNav (layar penuh game / ujian)
const HIDDEN_VIEWS: View[] = ['arena', 'tryout-exam', 'tryout-room-exam', 'waiting', 'arcade'];

export default function BottomNav({ currentView, onNavigate }: BottomNavProps) {
  if (HIDDEN_VIEWS.includes(currentView)) return null;

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-0 left-0 right-0 z-40 bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md border-t border-line lg:hidden"
    >
      <div className="mx-auto flex h-16 max-w-xl md:max-w-3xl items-stretch px-2 sm:px-4">
        {NAV_ITEMS.map(({ view, icon: Icon, label }) => {
          const isActive =
            currentView === view ||
            (view === 'tryout-menu' && currentView.startsWith('tryout')) ||
            (view === 'lobby' && ['lobby', 'waiting', 'arena', 'result'].includes(currentView));

          return (
            <button
              key={view}
              type="button"
              onClick={() => {
                playSound('click');
                onNavigate(view);
              }}
              className="relative flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
            >
              <motion.div
                whileTap={{ scale: 0.92 }}
                className={`flex min-w-0 flex-col items-center gap-0.5 rounded-full px-3.5 py-1.5 transition-colors duration-150 ${
                  isActive ? 'bg-primary-soft text-on-primary-soft' : 'text-ink-2 hover:text-ink'
                }`}
              >
                <Icon size={20} strokeWidth={isActive ? 2.4 : 1.9} />
                <span className="max-w-full truncate text-[11px] leading-none font-semibold">
                  {label}
                </span>
              </motion.div>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
