'use client';

// components/shell/SideNav.tsx
// Sidebar navigasi untuk Desktop (≥768px) — Duolingo × MLBB style

import { motion } from 'framer-motion';
import { Swords, BookOpen, Trophy, Camera, Home, GraduationCap, Pencil, Gamepad2 } from 'lucide-react';
import { PlayerProfile, TIER_RANKS } from '@/lib/types';
import { getTierRank } from '@/lib/gameLogic';
import { playSound } from '@/lib/soundEffects';
import RankEmblem from '../RankEmblem';
import PlayerAvatar from '../PlayerAvatar';

type View =
  | 'menu' | 'study' | 'lobby' | 'waiting' | 'arena' | 'result' | 'guide' | 'leaderboard'
  | 'tryout-menu' | 'tryout-exam' | 'tryout-result' | 'tryout-review'
  | 'tryout-room' | 'tryout-room-exam' | 'tryout-room-result'
  | 'study-room'
  | 'photobooth' | 'photobooth-wall' | 'arcade';

interface SideNavProps {
  currentView: View;
  profile: PlayerProfile;
  onNavigate: (view: View) => void;
  onOpenProfile?: () => void;
}

const NAV_ITEMS = [
  { view: 'menu' as View, icon: Home, label: 'Beranda' },
  { view: 'study' as View, icon: GraduationCap, label: 'Ruang Belajar' },
  { view: 'arcade' as View, icon: Gamepad2, label: 'Game Center' },
  { view: 'lobby' as View, icon: Swords, label: 'Arena Mabar' },
  { view: 'tryout-menu' as View, icon: BookOpen, label: 'Tryout SKD' },
  { view: 'leaderboard' as View, icon: Trophy, label: 'Leaderboard' },
  { view: 'photobooth-wall' as View, icon: Camera, label: 'Wall Pejuang' },
];

export default function SideNav({ currentView, profile, onNavigate, onOpenProfile }: SideNavProps) {
  const tier = getTierRank(profile.rankPoints);
  const tierInfo = TIER_RANKS[tier];
  const hasNickname = Boolean(profile.nickname.trim());

  return (
    <aside className="hidden lg:flex flex-col w-60 h-screen sticky top-0 bg-[#11192c] border-r border-slate-800 flex-shrink-0">
      {/* Logo */}
      <div className="px-4 py-3.5 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-500 border-b-4 border-emerald-700 flex items-center justify-center text-white shadow-sm">
            <Swords size={16} strokeWidth={2.5} />
          </div>
          <div>
            <p className="font-display font-black text-base text-white tracking-tight leading-none">
              PEJUANG NIP
            </p>
            <p className="text-[11px] font-bold text-amber-400 mt-0.5">SKD ARENA 2026</p>
          </div>
        </div>
      </div>

      {/* Mini Profile (selalu tampil: klik untuk atur profil/nickname) */}
      <button
        type="button"
        onClick={() => {
          playSound('click');
          onOpenProfile?.();
        }}
        aria-label={hasNickname ? `Atur profil ${profile.nickname}` : 'Atur Nickname dan Role'}
        className="mx-3 mt-2.5 p-2.5 rounded-2xl bg-[#18233d] hover:bg-[#1e2c4c] border border-slate-700/70 text-left transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5">
          <PlayerAvatar nickname={profile.nickname} size="sm" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-1">
              <p className="font-extrabold text-xs text-white truncate">
                {hasNickname ? profile.nickname : 'Pejuang Tamu'}
              </p>
              <Pencil className="w-3 h-3 text-slate-400 flex-shrink-0" />
            </div>
            <p className="text-[11px] text-amber-400 font-bold flex items-center gap-1.5 mt-0.5 truncate">
              <RankEmblem tier={tier} size={14} />
              {tierInfo.label} · {profile.rankPoints} RP
            </p>
            {!hasNickname && (
              <p className="text-[10px] font-bold text-sky-300 mt-0.5">Klik untuk atur nickname</p>
            )}
          </div>
        </div>
      </button>

      {/* Nav items */}
      <nav aria-label="Navigasi utama" className="flex-1 py-2.5 px-3 space-y-1">
        {NAV_ITEMS.map(({ view, icon: Icon, label }) => {
          const isActive =
            currentView === view ||
            (view === 'tryout-menu' && currentView.startsWith('tryout')) ||
            (view === 'lobby' && ['lobby', 'waiting', 'arena', 'result'].includes(currentView)) ||
            (view === 'photobooth-wall' && currentView === 'photobooth');

          return (
            <motion.button
              key={view}
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                playSound('click');
                onNavigate(view);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-xl font-extrabold text-sm transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 ${
                isActive
                  ? 'bg-sky-500 text-white border-b-4 border-sky-700'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100 border-b-4 border-transparent'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon size={18} strokeWidth={2.3} />
              <span className="font-display">{label}</span>
            </motion.button>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-slate-800/80">
        <p className="text-[11px] text-slate-400 text-center font-bold">85.000 Soal Aktif · Live</p>
      </div>
    </aside>
  );
}
