'use client';

// components/shell/BottomNav.tsx
// Navigasi bawah untuk tampilan Mobile (<768px) — Duolingo × MLBB style

import { motion } from 'framer-motion';
import { Swords, BookOpen, Trophy, Camera, Home, GraduationCap, Gamepad2 } from 'lucide-react';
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
  { view: 'study' as View, icon: GraduationCap, label: 'Belajar' },
  { view: 'arcade' as View, icon: Gamepad2, label: 'Game' },
  { view: 'lobby' as View, icon: Swords, label: 'Mabar' },
  { view: 'tryout-menu' as View, icon: BookOpen, label: 'Tryout' },
  { view: 'leaderboard' as View, icon: Trophy, label: 'Rank' },
  { view: 'photobooth-wall' as View, icon: Camera, label: 'Wall' },
];

// View yang menyembunyikan BottomNav (layar penuh game)
const HIDDEN_VIEWS: View[] = ['arena', 'tryout-exam', 'tryout-room-exam', 'waiting', 'arcade'];

export default function BottomNav({ currentView, onNavigate }: BottomNavProps) {
  if (HIDDEN_VIEWS.includes(currentView)) return null;

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-0 left-0 right-0 z-40 bg-[#11192c]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md border-t border-slate-800 lg:hidden"
    >
      <div className="mx-auto flex h-16 max-w-xl md:max-w-3xl items-stretch px-1 sm:px-3">
        {NAV_ITEMS.map(({ view, icon: Icon, label }) => {
          const isActive =
            currentView === view ||
            (view === 'tryout-menu' && currentView.startsWith('tryout')) ||
            (view === 'lobby' && ['lobby', 'waiting', 'arena', 'result'].includes(currentView)) ||
            (view === 'photobooth-wall' && currentView === 'photobooth');

          return (
            <button
              key={view}
              type="button"
              onClick={() => {
                playSound('click');
                onNavigate(view);
              }}
              className="relative flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-amber-300"
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
            >
              {isActive && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-1 bg-amber-400 rounded-b-full transition-all duration-150" />
              )}
              <motion.div
                whileTap={{ scale: 0.9 }}
                className={`flex min-w-0 flex-col items-center gap-1 rounded-xl px-1.5 py-1.5 transition-colors sm:px-3 ${
                  isActive ? 'bg-amber-400/10 text-amber-300' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon size={19} strokeWidth={isActive ? 2.5 : 1.9} />
                <span className="max-w-full truncate text-[10px] leading-none font-extrabold font-display tracking-tight">{label}</span>
              </motion.div>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
