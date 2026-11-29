'use client';

// components/shell/SideNav.tsx
// Sidebar navigasi untuk Desktop (≥768px)

import { motion } from 'framer-motion';
import { Swords, BookOpen, Trophy, Camera, Home, Shield } from 'lucide-react';
import { PlayerProfile } from '@/lib/types';
import { getTierRank } from '@/lib/gameLogic';
import { TIER_RANKS } from '@/lib/types';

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
  { view: 'menu' as View, icon: Home, label: 'Menu Utama', emoji: '🏠' },
  { view: 'lobby' as View, icon: Swords, label: 'Duel Arena', emoji: '⚔️' },
  { view: 'tryout-menu' as View, icon: BookOpen, label: 'Tryout SKD', emoji: '🎯' },
  { view: 'leaderboard' as View, icon: Trophy, label: 'Leaderboard', emoji: '🏆' },
  { view: 'photobooth-wall' as View, icon: Camera, label: 'Wall Pejuang', emoji: '📸' },
];

export default function SideNav({ currentView, profile, onNavigate }: SideNavProps) {
  const tier = getTierRank(profile.rankPoints);
  const tierInfo = TIER_RANKS[tier];

  return (
    <aside className="hidden md:flex flex-col w-56 min-h-screen bg-white border-r-2 border-slate-900 shadow-[4px_0px_0px_0px_#0f172a] flex-shrink-0">
      {/* Logo */}
      <div className="p-4 border-b-2 border-slate-900">
        <div className="flex items-center gap-2">
          <span className="text-2xl">⚔️</span>
          <div>
            <p className="font-black text-sm text-slate-900 font-syne leading-tight">PEJUANG NIP</p>
            <p className="text-[10px] text-slate-500 font-bold">SKD CPNS Simulator</p>
          </div>
        </div>
      </div>

      {/* Profile mini */}
      {profile.nickname && (
        <div className="p-3 border-b-2 border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-indigo-100 border-2 border-slate-900 flex items-center justify-center text-sm">
              {profile.nickname.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-black text-xs text-slate-900 truncate">{profile.nickname}</p>
              <p className="text-[10px] text-indigo-600 font-bold flex items-center gap-1">
                <Shield size={9} />
                {tier} · {profile.rankPoints} RP
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Nav items */}
      <nav className="flex-1 py-3 px-2 space-y-1">
        {NAV_ITEMS.map(({ view, label, emoji }) => {
          const isActive =
            currentView === view ||
            (view === 'tryout-menu' && currentView.startsWith('tryout')) ||
            (view === 'lobby' && ['lobby', 'waiting', 'arena', 'result'].includes(currentView)) ||
            (view === 'photobooth-wall' && currentView === 'photobooth');

          return (
            <motion.button
              key={view}
              whileHover={{ x: 3 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onNavigate(view)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border-2 font-bold text-sm transition-all ${
                isActive
                  ? 'bg-indigo-600 border-slate-900 text-white shadow-[3px_3px_0px_0px_#0f172a]'
                  : 'bg-white border-transparent text-slate-600 hover:bg-slate-100 hover:border-slate-300'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="text-base">{emoji}</span>
              <span>{label}</span>
            </motion.button>
          );
        })}
      </nav>

      {/* Footer version */}
      <div className="p-3 border-t-2 border-slate-200">
        <p className="text-[10px] text-slate-400 text-center font-bold">v1.0 · 1.584 Soal SKD</p>
      </div>
    </aside>
  );
}
