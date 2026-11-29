'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, type Variants } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { PlayerProfile } from '@/lib/types';
import { getTierRank } from '@/lib/gameLogic';
import { TIER_RANKS } from '@/lib/types';
import RankBadge from './RankBadge';

interface MainMenuProps {
  profile: PlayerProfile;
  onPlay: () => void;
  onGuide: () => void;
  onLeaderboard: () => void;
  onTryout: () => void;
  onPhotobooth?: () => void;
}

/* ─── Floating particle shapes (pure CSS, no lib) ─── */
const SHAPES = [
  { emoji: '⚔️', x: 8, y: 15, size: 28, delay: 0, duration: 7 },
  { emoji: '📋', x: 85, y: 10, size: 22, delay: 1.2, duration: 9 },
  { emoji: '🏆', x: 75, y: 70, size: 26, delay: 0.6, duration: 8 },
  { emoji: '⭐', x: 15, y: 75, size: 20, delay: 2, duration: 6 },
  { emoji: '💎', x: 50, y: 5, size: 18, delay: 0.3, duration: 10 },
  { emoji: '🛡️', x: 90, y: 45, size: 24, delay: 1.8, duration: 7.5 },
  { emoji: '⚡', x: 5, y: 50, size: 20, delay: 0.9, duration: 8.5 },
  { emoji: '📝', x: 60, y: 85, size: 22, delay: 1.5, duration: 9.5 },
  { emoji: '🎯', x: 30, y: 90, size: 18, delay: 2.5, duration: 7 },
];

/* ─── Menu buttons config ─── */
const MENU_ITEMS = [
  {
    id: 'play',
    label: 'MULAI BERTANDING',
    sub: 'Duel 1v1 atau vs Bot BKN',
    emoji: '⚔️',
    bg: 'from-indigo-500 to-purple-600',
    shadow: 'shadow-[5px_5px_0px_0px_#3730a3]',
    activeShadow: 'active:shadow-[2px_2px_0px_0px_#3730a3]',
    primary: true,
  },
  {
    id: 'tryout',
    label: 'TRYOUT SKD BKN',
    sub: '110 soal · 100 menit · soal tidak terulang',
    emoji: '🎯',
    bg: 'from-rose-500 to-orange-500',
    shadow: 'shadow-[5px_5px_0px_0px_#9f1239]',
    activeShadow: 'active:shadow-[2px_2px_0px_0px_#9f1239]',
    primary: false,
  },
  {
    id: 'leaderboard',
    label: 'LEADERBOARD',
    sub: 'Ranking para pejuang NIP',
    emoji: '🏆',
    bg: 'from-yellow-400 to-orange-500',
    shadow: 'shadow-[5px_5px_0px_0px_#92400e]',
    activeShadow: 'active:shadow-[2px_2px_0px_0px_#92400e]',
    primary: false,
  },
  {
    id: 'guide',
    label: 'PANDUAN MAIN',
    sub: 'Cara main, skill, formasi',
    emoji: '📖',
    bg: 'from-emerald-400 to-teal-500',
    shadow: 'shadow-[5px_5px_0px_0px_#065f46]',
    activeShadow: 'active:shadow-[2px_2px_0px_0px_#065f46]',
    primary: false,
  },
  {
    id: 'photobooth',
    label: 'WALL PEJUANG NIP',
    sub: 'Foto & galeri komunitas',
    emoji: '📸',
    bg: 'from-pink-500 to-fuchsia-500',
    shadow: 'shadow-[5px_5px_0px_0px_#86198f]',
    activeShadow: 'active:shadow-[2px_2px_0px_0px_#86198f]',
    primary: false,
  },
];

const containerVariants: Variants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.05, delayChildren: 0.08 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 18, scale: 0.95 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring' as const, stiffness: 400, damping: 25 },
  },
};

export default function MainMenu({ profile, onPlay, onGuide, onLeaderboard, onTryout, onPhotobooth }: MainMenuProps) {
  const tier = getTierRank(profile.rankPoints);
  const tierInfo = TIER_RANKS[tier];
  const hasNickname = Boolean(profile.nickname.trim());
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const handleClick = (id: string) => {
    if (id === 'play') onPlay();
    else if (id === 'guide') onGuide();
    else if (id === 'leaderboard') onLeaderboard();
    else if (id === 'tryout') onTryout();
    else if (id === 'photobooth') onPhotobooth?.();
  };

  return (
    <div className="relative min-h-screen md:min-h-[calc(100vh-3rem)] md:rounded-3xl overflow-hidden bg-slate-950 flex flex-col items-center justify-between py-6 px-4 gap-4 shadow-2xl">

      {/* ── Animated gradient background ── */}
      <motion.div
        className="absolute inset-0 opacity-30 pointer-events-none"
        animate={{ backgroundPosition: ['0% 0%', '100% 100%', '0% 0%'] }}
        transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
        style={{
          background: 'radial-gradient(ellipse at 20% 20%, #6366f1 0%, transparent 50%), radial-gradient(ellipse at 80% 80%, #ec4899 0%, transparent 50%), radial-gradient(ellipse at 50% 50%, #06b6d4 0%, transparent 60%)',
          backgroundSize: '200% 200%',
        }}
      />

      {/* ── Floating ornamental emojis ── */}
      {SHAPES.map((s, i) => (
        <motion.div
          key={i}
          aria-hidden="true"
          className="absolute select-none pointer-events-none blur-[0.5px]"
          style={{ left: `${s.x}%`, top: `${s.y}%`, fontSize: s.size }}
          animate={{ y: [0, -14, 0], rotate: [0, 5, -5, 0], opacity: [0.1, 0.2, 0.1] }}
          transition={{ duration: s.duration, delay: s.delay, repeat: Infinity, ease: 'easeInOut' }}
        >
          {s.emoji}
        </motion.div>
      ))}

      {/* ── TOP: Logo + tagline ── */}
      <div className="relative z-10 flex flex-col items-center mt-2">

        {/* Crown + pulse ring */}
        <motion.div
          className="relative mb-2"
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 200, damping: 14, delay: 0.1 }}
        >
          <motion.div
            className="absolute inset-0 rounded-full bg-indigo-500 opacity-20"
            animate={{ scale: [1, 1.5, 1], opacity: [0.3, 0, 0.3] }}
            transition={{ duration: 2.5, repeat: Infinity }}
          />
          <div className="text-6xl relative z-10">⚔️</div>
        </motion.div>

        {/* Title — Syne display font, game identity */}
        <motion.h1
          className="text-4xl font-black text-center leading-snug py-1"
          style={{ fontFamily: 'var(--font-syne)' }}
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, type: 'spring', stiffness: 200 }}
        >
          <span className="text-white">DUEL </span>
          <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            PEJUANG
          </span>
          <br />
          <motion.span
            className="text-yellow-400"
            animate={{ textShadow: ['0 0 8px #facc15', '0 0 24px #facc15', '0 0 8px #facc15'] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            NIP
          </motion.span>
        </motion.h1>

        <motion.p
          className="text-slate-300 font-semibold text-sm mt-2 text-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.45 }}
        >
          Jawab SKD · Kuras HP Lawan · Lolos NIP! 🎯
        </motion.p>

        {/* Animated divider */}
        <motion.div
          className="mt-4 h-0.5 bg-gradient-to-r from-transparent via-indigo-400 to-transparent"
          initial={{ width: 0 }}
          animate={{ width: '12rem' }}
          transition={{ delay: 0.55, duration: 0.6 }}
        />
      </div>

      {/* ── MIDDLE: Player card (clickable to edit profile) ── */}
      <motion.div
        className="relative z-10 w-full max-w-sm"
        initial={{ opacity: 0, scale: 0.88 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.5, type: 'spring', stiffness: 220, damping: 20 }}
      >
        <button
          type="button"
          onClick={onPlay}
          aria-label="Ubah profil dan nickname"
          className="w-full text-left bg-white/10 hover:bg-white/15 active:scale-[0.99] backdrop-blur-sm border border-white/20 rounded-2xl p-4 flex items-center gap-4 transition-all cursor-pointer"
        >
          {/* Avatar */}
          <div className="relative flex-shrink-0">
            <div className="w-14 h-14 rounded-2xl border-2 border-indigo-400 bg-indigo-600 flex items-center justify-center font-black text-white text-xl shadow-[3px_3px_0px_0px_#3730a3]">
              {mounted && hasNickname ? profile.nickname.slice(0, 2).toUpperCase() : '??'}
            </div>
            {/* Online dot */}
            <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-400 rounded-full border-2 border-slate-950" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-white font-black text-base truncate">
                {mounted && hasNickname ? profile.nickname : 'Belum ada nama'}
              </p>
              <span className="text-xs opacity-80" aria-hidden="true">✏️</span>
            </div>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <RankBadge points={mounted ? profile.rankPoints : 0} size="sm" />
              {mounted && profile.winStreak >= 2 && (
                <span className="inline-flex items-center gap-1 text-xs font-bold bg-orange-500/20 text-orange-300 border border-orange-500/40 px-1.5 py-0.5 rounded-lg">
                  🔥 {profile.winStreak} streak
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end flex-shrink-0">
            <span className="text-xs text-slate-300 font-semibold">POIN</span>
            <motion.span
              className="text-2xl font-black text-yellow-400"
              key={profile.rankPoints}
              initial={{ scale: 1.3, color: '#34d399' }}
              animate={{ scale: 1, color: '#facc15' }}
              transition={{ duration: 0.4 }}
            >
              {mounted ? profile.rankPoints : 0}
            </motion.span>
          </div>
        </button>
      </motion.div>

      {/* ── BOTTOM: Menu buttons ── */}
      <motion.div
        className="relative z-10 w-full max-w-sm flex flex-col gap-3"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {MENU_ITEMS.map((item) => {
          return (
            <motion.button
              key={item.id}
              variants={itemVariants}
              onClick={() => handleClick(item.id)}
              className={`relative w-full flex items-center gap-4 px-5 py-3.5 rounded-2xl border-2 border-white/20 border-b-[5px] border-b-black/45 bg-gradient-to-r ${item.bg} text-white shadow-lg font-black transition-all duration-100 active:border-b-2 active:translate-y-[3px] overflow-hidden cursor-pointer`}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.985 }}
            >
              {/* Shine sweep */}
              <motion.div
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent skew-x-12 pointer-events-none"
                initial={{ x: '-150%' }}
                whileHover={{ x: '150%' }}
                transition={{ duration: 0.5 }}
              />

              {/* Icon circle */}
              <div className="w-11 h-11 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center flex-shrink-0 text-2xl">
                {item.emoji}
              </div>

              {/* Text */}
              <div className="flex flex-col items-start flex-1">
                <span className="text-base leading-tight">{item.label}</span>
                <span className="text-xs font-semibold opacity-80">{item.sub}</span>
              </div>

              <ChevronRight className="w-5 h-5 opacity-70 flex-shrink-0" />
            </motion.button>
          );
        })}

        {/* Version + credit */}
        <motion.p
          variants={itemVariants}
          className="text-center text-slate-600 text-xs mt-1"
        >
          v1.0 · Duel Pejuang NIP · SKD 2026
        </motion.p>
      </motion.div>
    </div>
  );
}
