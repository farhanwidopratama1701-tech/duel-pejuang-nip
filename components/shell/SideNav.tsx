'use client';

// components/shell/SideNav.tsx
// Sidebar navigasi Desktop (≥1024px) — Zest (Stitch) × Game Identity (PlayerAvatar + RankEmblem)

import { motion } from 'framer-motion';
import Link from 'next/link';
import {
  Swords,
  BookOpen,
  Trophy,
  Camera,
  Home,
  GraduationCap,
  Gamepad2,
  Users,
  HelpCircle,
  Zap,
  Calendar,
  LayoutDashboard,
} from 'lucide-react';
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
  | 'photobooth' | 'photobooth-wall' | 'arcade' | 'jadwal';

interface SideNavProps {
  currentView: View;
  profile: PlayerProfile;
  onNavigate: (view: View) => void;
  onOpenProfile?: () => void;
}

const PRIMARY_NAV = [
  { view: 'menu' as View, icon: Home, label: 'Beranda' },
  { view: 'study' as View, icon: GraduationCap, label: 'Belajar' },
  { view: 'tryout-menu' as View, icon: BookOpen, label: 'Tryout CAT' },
  { view: 'lobby' as View, icon: Swords, label: 'Arena' },


];

const SECONDARY_NAV = [
  { view: 'arcade' as View, icon: Gamepad2, label: 'Game Center' },
  { view: 'leaderboard' as View, icon: Trophy, label: 'Peringkat' },
  { view: 'jadwal' as View, icon: Calendar, label: 'Jadwal CPNS' },
  { view: 'study-room' as View, icon: Users, label: 'Teman & Ruang' },
  { view: 'photobooth-wall' as View, icon: Camera, label: 'Photobooth' },
  { view: 'guide' as View, icon: HelpCircle, label: 'Panduan' },
];

function isNavActive(view: View, currentView: View) {
  return (
    currentView === view ||
    (view === 'tryout-menu' && currentView.startsWith('tryout')) ||
    (view === 'lobby' && ['lobby', 'waiting', 'arena', 'result'].includes(currentView)) ||
    (view === 'photobooth-wall' && currentView === 'photobooth')
  );
}

export default function SideNav({ currentView, profile, onNavigate, onOpenProfile }: SideNavProps) {
  const tier = getTierRank(profile.rankPoints);
  const tierInfo = TIER_RANKS[tier];
  const hasNickname = Boolean(profile.nickname.trim());

  const renderItem = ({ view, icon: Icon, label }: { view: View; icon: typeof Home; label: string }) => {
    const active = isNavActive(view, currentView);
    return (
      <motion.button
        key={view}
        type="button"
        whileTap={{ scale: 0.98 }}
        onClick={() => {
          playSound('click');
          onNavigate(view);
        }}
        className={`w-full flex items-center gap-3.5 px-4 py-2.5 rounded-md border-2 font-label text-sm font-bold transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
          active
            ? 'border-[#172033] bg-primary text-on-primary shadow-[3px_3px_0_#172033]'
            : 'border-transparent text-ink hover:border-[#172033] hover:bg-surface-2'
        }`}
        aria-current={active ? 'page' : undefined}
      >
        <Icon size={19} strokeWidth={active ? 2.4 : 2} className="shrink-0" />
        <span className="truncate">{label}</span>
      </motion.button>
    );
  };

  return (
    <aside className="hidden lg:flex flex-col justify-between w-[264px] h-screen sticky top-0 bg-surface border-r-2 border-[#172033] p-6 flex-shrink-0">
      <div className="flex flex-col gap-6 min-h-0 overflow-y-auto scrollbar-hidden">
        {/* Brand */}
        <button
          type="button"
          onClick={() => {
            playSound('click');
            onNavigate('menu');
          }}
          className="flex items-center gap-3 rounded-md border-2 border-[#172033] bg-secondary p-2 text-left shadow-[3px_3px_0_#172033] cursor-pointer"
        >
          <div className="w-10 h-10 rounded-sm border-2 border-[#172033] bg-primary text-on-primary flex items-center justify-center shrink-0">
            <Zap size={20} strokeWidth={2.4} />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-display font-bold text-base text-ink leading-tight truncate">
              Duel Pejuang NIP
            </span>
            <span className="text-xs font-medium text-ink-2 truncate">SIAP CASN 2026</span>
          </div>
        </button>

        {/* Primary & Secondary Navigation */}
        <nav aria-label="Navigasi utama" className="flex flex-col gap-1">
          <span className="px-4 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-2">
            Utama
          </span>
          {PRIMARY_NAV.map(renderItem)}

          <div className="my-2.5 border-t-2 border-[#172033]" />
          <span className="px-4 mb-1 text-[11px] font-bold uppercase tracking-wider text-ink-2">Pendukung</span>

          {SECONDARY_NAV.map(renderItem)}
          <Link href="/pusat-belajar" className="flex items-center gap-3.5 rounded-md border-2 border-transparent px-4 py-2.5 text-sm font-bold text-ink hover:border-[#172033] hover:bg-surface-2">
            <LayoutDashboard size={19} /> Pusat Belajar
          </Link>
        </nav>
      </div>

      {/* Mini Profile Card — Zest surface-2 with legacy PlayerAvatar & RankEmblem */}
      <button
        type="button"
        onClick={() => {
          playSound('click');
          onOpenProfile?.();
        }}
        aria-label={hasNickname ? `Atur profil ${profile.nickname}` : 'Atur Nickname dan Role'}
        className="mt-4 flex items-center gap-3 p-2.5 rounded-md bg-surface-2 hover:bg-primary-soft border border-line/60 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <PlayerAvatar nickname={profile.nickname} size="sm" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-ink truncate leading-tight">
            {hasNickname ? profile.nickname : 'Pejuang Tamu'}
          </p>
          <p className="text-xs font-semibold text-ink-2 flex items-center gap-1.5 mt-0.5 truncate tabular-nums">
            <RankEmblem tier={tier} size={14} />
            <span>
              {tierInfo.label} · {profile.rankPoints.toLocaleString('id-ID')} RP
            </span>
          </p>
        </div>
      </button>
    </aside>
  );
}
