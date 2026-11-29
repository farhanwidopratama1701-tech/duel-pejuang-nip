'use client';

// components/shell/BottomNav.tsx
// Navigasi bawah untuk tampilan Mobile (<768px)

import { motion } from 'framer-motion';
import { Swords, BookOpen, Trophy, Camera, Home } from 'lucide-react';

type View =
  | 'menu' | 'lobby' | 'waiting' | 'arena' | 'result' | 'guide' | 'leaderboard'
  | 'tryout-menu' | 'tryout-exam' | 'tryout-result' | 'tryout-review'
  | 'tryout-room' | 'tryout-room-exam' | 'tryout-room-result'
  | 'photobooth' | 'photobooth-wall';

interface BottomNavProps {
  currentView: View;
  onNavigate: (view: View) => void;
}

const NAV_ITEMS = [
  { view: 'menu' as View, icon: Home, label: 'Menu' },
  { view: 'lobby' as View, icon: Swords, label: 'Duel' },
  { view: 'tryout-menu' as View, icon: BookOpen, label: 'Tryout' },
  { view: 'leaderboard' as View, icon: Trophy, label: 'Ranking' },
  { view: 'photobooth-wall' as View, icon: Camera, label: 'Wall' },
];

// View yang menyembunyikan BottomNav (layar penuh game)
const HIDDEN_VIEWS: View[] = ['arena', 'tryout-exam', 'tryout-room-exam', 'waiting'];

export default function BottomNav({ currentView, onNavigate }: BottomNavProps) {
  if (HIDDEN_VIEWS.includes(currentView)) return null;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-white border-t-2 border-slate-900 shadow-[0px_-4px_0px_0px_#0f172a]">
      <div className="flex items-stretch h-16">
        {NAV_ITEMS.map(({ view, icon: Icon, label }) => {
          const isActive =
            currentView === view ||
            (view === 'tryout-menu' && currentView.startsWith('tryout')) ||
            (view === 'lobby' && ['lobby', 'waiting', 'arena', 'result'].includes(currentView));

          return (
            <button
              key={view}
              onClick={() => onNavigate(view)}
              className="flex-1 flex flex-col items-center justify-center gap-0.5 relative"
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
            >
              {isActive && (
                <motion.div
                  layoutId="bottom-nav-indicator"
                  className="absolute top-0 left-1/2 -translate-x-1/2 w-10 h-0.5 bg-indigo-600 rounded-full"
                  transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                />
              )}
              <motion.div
                whileTap={{ scale: 0.85 }}
                className={`flex flex-col items-center gap-0.5 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`}
              >
                <Icon size={20} strokeWidth={isActive ? 2.5 : 1.8} />
                <span className={`text-[10px] font-bold ${isActive ? 'text-indigo-600' : 'text-slate-400'}`}>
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
