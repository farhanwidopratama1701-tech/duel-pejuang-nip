'use client';

// components/shell/BottomNav.tsx
// Navigasi bawah untuk tampilan Mobile (<768px)

import { motion } from 'framer-motion';
import { Swords, BookOpen, Trophy, Camera, Home } from 'lucide-react';
import { THEME as T } from '@/lib/theme';
import { playSound } from '@/lib/soundEffects';

type View =
  | 'menu' | 'lobby' | 'waiting' | 'arena' | 'result' | 'guide' | 'leaderboard'
  | 'tryout-menu' | 'tryout-exam' | 'tryout-result' | 'tryout-review'
  | 'tryout-room' | 'tryout-room-exam' | 'tryout-room-result'
  | 'photobooth' | 'photobooth-wall';

interface BottomNavProps {
  currentView: View;
  onNavigate: (view: View) => void;
  placement?: 'top' | 'bottom';
  nickname?: string;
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

export default function BottomNav({ currentView, onNavigate, placement = 'bottom', nickname }: BottomNavProps) {
  if (HIDDEN_VIEWS.includes(currentView)) return null;

  const isTop = placement === 'top';

  return (
    <nav
      className={isTop
        ? 'sticky top-0 z-40 hidden border-b border-white/10 md:block'
        : 'fixed bottom-0 left-0 right-0 z-50 border-t border-white/10 md:hidden'}
      style={{ backgroundColor: '#1a2d5c' }}
    >
      <div className={`mx-auto flex items-stretch ${isTop ? 'h-14 max-w-3xl px-2' : 'h-16'}`}>
        {NAV_ITEMS.map(({ view, icon: Icon, label }) => {
          const isActive =
            currentView === view ||
            (view === 'tryout-menu' && currentView.startsWith('tryout')) ||
            (view === 'lobby' && ['lobby', 'waiting', 'arena', 'result'].includes(currentView));

          return (
            <button
              key={view}
              onClick={() => {
                playSound('click');
                onNavigate(view);
              }}
              className="flex-1 flex flex-col items-center justify-center gap-0.5 relative cursor-pointer"
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
            >
              {isActive && (
                <motion.div
                  layoutId={`nav-indicator-${placement}`}
                  className="absolute top-0 left-1/2 -translate-x-1/2 w-10 h-[3px]"
                  style={{ backgroundColor: T.amber }}
                  transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                />
              )}
              <motion.div
                whileTap={{ scale: 0.85 }}
                className={`flex items-center gap-0.5 ${isTop ? 'flex-row gap-2' : 'flex-col'}`}
                style={{ color: isActive ? T.amber : '#d5dced' }}
              >
                <Icon size={19} strokeWidth={isActive ? 2.5 : 1.8} />
                <span
                  className={isTop ? 'text-xs font-black' : 'text-[10px] font-black'}
                  style={{ fontFamily: 'var(--font-syne)' }}
                >
                  {label}
                </span>
              </motion.div>
            </button>
          );
        })}
        {isTop && nickname && (
          <div className="ml-auto flex items-center px-3 text-xs font-black text-white" style={{ fontFamily: 'var(--font-syne)' }}>
            {nickname}
          </div>
        )}
      </div>
    </nav>
  );
}
