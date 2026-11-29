'use client';

// components/shell/SideNav.tsx
// Sidebar navigasi untuk Desktop (≥768px)

import { motion } from 'framer-motion';
import { Swords, BookOpen, Trophy, Camera, Home, Shield } from 'lucide-react';
import { PlayerProfile } from '@/lib/types';
import { getTierRank } from '@/lib/gameLogic';
import { THEME as T } from '@/lib/theme';
import { playSound } from '@/lib/soundEffects';

type View =
  | 'menu' | 'lobby' | 'waiting' | 'arena' | 'result' | 'guide' | 'leaderboard'
  | 'tryout-menu' | 'tryout-exam' | 'tryout-result' | 'tryout-review'
  | 'tryout-room' | 'tryout-room-exam' | 'tryout-room-result'
  | 'photobooth' | 'photobooth-wall';

interface SideNavProps {
  currentView: View;
  profile: PlayerProfile;
  onNavigate: (view: View) => void;
}

const NAV_ITEMS = [
  { view: 'menu' as View, icon: Home, label: 'Menu Utama', tag: 'HOME' },
  { view: 'lobby' as View, icon: Swords, label: 'Duel Arena', tag: '1V1' },
  { view: 'tryout-menu' as View, icon: BookOpen, label: 'Tryout SKD', tag: '110' },
  { view: 'leaderboard' as View, icon: Trophy, label: 'Leaderboard', tag: 'TOP' },
  { view: 'photobooth-wall' as View, icon: Camera, label: 'Wall Pejuang', tag: 'CAM' },
];

export default function SideNav({ currentView, profile, onNavigate }: SideNavProps) {
  const tier = getTierRank(profile.rankPoints);

  return (
    <aside
      className="hidden md:flex flex-col w-56 min-h-screen bg-white flex-shrink-0"
      style={{
        borderRight: `2px solid ${T.ink}`,
        boxShadow: `3px 0 0 0 ${T.ink}`,
      }}
    >
      {/* Logo */}
      <div className="p-4" style={{ borderBottom: `1.5px solid ${T.line}` }}>
        <p
          className="text-[10px] font-black uppercase tracking-[0.2em]"
          style={{ color: T.red, fontFamily: 'var(--font-syne)' }}
        >
          SKD CPNS 2026
        </p>
        <p
          className="font-black text-base leading-tight"
          style={{ color: T.ink, fontFamily: 'var(--font-syne)' }}
        >
          PEJUANG NIP
        </p>
      </div>

      {/* Profile mini */}
      {profile.nickname && (
        <div className="p-3.5" style={{ backgroundColor: T.paper, borderBottom: `1.5px solid ${T.line}` }}>
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black text-white flex-shrink-0"
              style={{
                backgroundColor: T.ink,
                fontFamily: 'var(--font-syne)',
              }}
            >
              {profile.nickname.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-black text-xs truncate" style={{ color: T.ink }}>
                {profile.nickname}
              </p>
              <p className="text-[10px] font-bold flex items-center gap-1 uppercase" style={{ color: T.teal }}>
                <Shield size={9} />
                {tier} · {profile.rankPoints} RP
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Nav items */}
      <nav className="flex-1 py-3 px-2.5 space-y-1.5">
        {NAV_ITEMS.map(({ view, icon: Icon, label }) => {
          const isActive =
            currentView === view ||
            (view === 'tryout-menu' && currentView.startsWith('tryout')) ||
            (view === 'lobby' && ['lobby', 'waiting', 'arena', 'result'].includes(currentView)) ||
            (view === 'photobooth-wall' && currentView === 'photobooth');

          return (
            <motion.button
              key={view}
              whileHover={{ x: 2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                playSound('click');
                onNavigate(view);
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 font-black text-sm transition-colors cursor-pointer"
              style={{
                backgroundColor: isActive ? T.red : 'transparent',
                color: isActive ? '#ffffff' : T.ink,
                border: `2px solid ${isActive ? T.redDark : 'transparent'}`,
                borderRadius: isActive ? '12px' : '8px',
                boxShadow: isActive ? `2px 2px 0 0 ${T.redDark}` : 'none',
                fontFamily: isActive ? 'var(--font-syne)' : undefined,
              }}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon size={16} strokeWidth={2.2} />
              <span>{label}</span>
            </motion.button>
          );
        })}
      </nav>

      {/* Footer version */}
      <div className="p-3" style={{ borderTop: `1.5px solid ${T.line}` }}>
        <p className="text-[10px] text-center font-bold" style={{ color: T.muted }}>
          v1.1 · 1.584 Soal SKD
        </p>
      </div>
    </aside>
  );
}
