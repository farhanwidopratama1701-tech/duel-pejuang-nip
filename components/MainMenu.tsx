'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, type Variants } from 'framer-motion';
import { ChevronRight, Volume2, VolumeX } from 'lucide-react';
import { PlayerProfile } from '@/lib/types';
import { getTierRank } from '@/lib/gameLogic';
import { TIER_RANKS } from '@/lib/types';
import RankBadge from './RankBadge';
import { playSound, isSoundMuted, setSoundMuted } from '@/lib/soundEffects';

interface MainMenuProps {
  profile: PlayerProfile;
  onPlay: () => void;
  onGuide: () => void;
  onLeaderboard: () => void;
  onTryout: () => void;
  onPhotobooth?: () => void;
}

/* ─── Menu buttons config ─── */
const MENU_ITEMS = [
  {
    id: 'play',
    label: 'MULAI BERTANDING',
    sub: 'Duel 1v1 atau vs Bot BKN',
    emoji: '⚔️',
    color: 'from-indigo-600 to-purple-700',
    glow: 'rgba(99,102,241,0.6)',
    shadow: '#312e81',
    primary: true,
  },
  {
    id: 'tryout',
    label: 'TRYOUT SKD BKN',
    sub: '110 soal · 100 menit',
    emoji: '🎯',
    color: 'from-rose-600 to-orange-600',
    glow: 'rgba(239,68,68,0.5)',
    shadow: '#7f1d1d',
    primary: false,
  },
  {
    id: 'leaderboard',
    label: 'LEADERBOARD',
    sub: 'Ranking para pejuang NIP',
    emoji: '🏆',
    color: 'from-yellow-500 to-amber-600',
    glow: 'rgba(234,179,8,0.5)',
    shadow: '#78350f',
    primary: false,
  },
  {
    id: 'guide',
    label: 'PANDUAN MAIN',
    sub: 'Cara main, skill, formasi',
    emoji: '📖',
    color: 'from-emerald-500 to-teal-600',
    glow: 'rgba(16,185,129,0.4)',
    shadow: '#065f46',
    primary: false,
  },
  {
    id: 'photobooth',
    label: 'WALL PEJUANG NIP',
    sub: 'Foto & galeri komunitas',
    emoji: '📸',
    color: 'from-pink-500 to-fuchsia-600',
    glow: 'rgba(236,72,153,0.5)',
    shadow: '#701a75',
    primary: false,
  },
];

// Chibi-style idle character frames
const CHIBI_FRAMES = ['🧑‍💼', '🧑‍💼', '💼', '📋', '🧑‍💼', '🧑‍💼', '📚', '🧑‍💼'];

const containerVariants: Variants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.07, delayChildren: 0.2 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, x: -24, scale: 0.95 },
  visible: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: { type: 'spring' as const, stiffness: 380, damping: 26 },
  },
};

export default function MainMenu({ profile, onPlay, onGuide, onLeaderboard, onTryout, onPhotobooth }: MainMenuProps) {
  const tier = getTierRank(profile.rankPoints);
  const tierInfo = TIER_RANKS[tier];
  const hasNickname = Boolean(profile.nickname.trim());
  const [mounted, setMounted] = useState(false);
  const [frameIdx, setFrameIdx] = useState(0);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setMuted(isSoundMuted());
  }, []);

  // Animate chibi character
  useEffect(() => {
    const t = setInterval(() => setFrameIdx((i) => (i + 1) % CHIBI_FRAMES.length), 400);
    return () => clearInterval(t);
  }, []);

  const handleClick = (id: string) => {
    playSound('click');
    if (id === 'play') onPlay();
    else if (id === 'guide') onGuide();
    else if (id === 'leaderboard') onLeaderboard();
    else if (id === 'tryout') onTryout();
    else if (id === 'photobooth') onPhotobooth?.();
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) playSound('click');
  };

  return (
    <div className="relative min-h-screen md:min-h-[calc(100vh-3rem)] md:rounded-3xl overflow-hidden bg-slate-950 flex flex-col items-center justify-between py-5 px-4 gap-4">

      {/* Pixel grid */}
      <div
        className="absolute inset-0 opacity-[0.07] pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(rgba(99,102,241,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(99,102,241,0.6) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />

      {/* CRT scanlines */}
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{
          backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.6) 2px, rgba(0,0,0,0.6) 4px)',
        }}
      />

      {/* Animated colour blobs */}
      <motion.div
        className="absolute top-0 left-0 w-72 h-72 rounded-full opacity-15 pointer-events-none blur-3xl"
        style={{ background: 'radial-gradient(circle, #6366f1, transparent 70%)' }}
        animate={{ x: [-10, 10, -10], y: [-10, 15, -10] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute bottom-0 right-0 w-64 h-64 rounded-full opacity-10 pointer-events-none blur-3xl"
        style={{ background: 'radial-gradient(circle, #ec4899, transparent 70%)' }}
        animate={{ x: [10, -10, 10], y: [10, -10, 10] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* ── TOP: Title + mute ── */}
      <div className="relative z-10 w-full max-w-sm flex items-center justify-between pt-1">
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          {/* Neon arcade title */}
          <p
            className="font-black text-lg tracking-[0.15em] uppercase"
            style={{
              fontFamily: 'monospace',
              color: '#a5f3fc',
              textShadow: '0 0 8px rgba(165,243,252,0.8), 0 0 20px rgba(165,243,252,0.4)',
            }}
          >
            DUEL PEJUANG NIP
          </p>
          <p className="text-slate-500 text-xs font-bold tracking-widest">◀ SKD 2026 ▶</p>
        </motion.div>

        <motion.button
          onClick={toggleMute}
          className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 flex items-center justify-center transition-colors"
          whileTap={{ scale: 0.9 }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          aria-label={muted ? 'Aktifkan suara' : 'Bisukan suara'}
        >
          {muted
            ? <VolumeX className="w-4 h-4 text-red-400" />
            : <Volume2 className="w-4 h-4 text-emerald-400" />}
        </motion.button>
      </div>

      {/* ── MIDDLE: Player card ── */}
      <motion.div
        className="relative z-10 w-full max-w-sm"
        initial={{ opacity: 0, scale: 0.88 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.15, type: 'spring', stiffness: 220, damping: 20 }}
      >
        <button
          type="button"
          onClick={() => { playSound('click'); onPlay(); }}
          aria-label="Ubah profil dan nickname"
          className="w-full text-left border-2 border-slate-700 rounded-2xl p-4 flex items-center gap-4 transition-all cursor-pointer hover:border-indigo-500"
          style={{
            background: 'linear-gradient(135deg, rgba(30,27,75,0.9) 0%, rgba(15,23,42,0.95) 100%)',
            boxShadow: '0 4px 0 0 #0f172a, 0 0 20px rgba(99,102,241,0.15)',
          }}
        >
          {/* Chibi character + avatar */}
          <div className="relative flex-shrink-0">
            <div className="w-14 h-14 rounded-2xl border-2 border-indigo-500 bg-indigo-900/60 flex items-center justify-center font-black text-white text-xl"
              style={{ boxShadow: '0 0 10px rgba(99,102,241,0.4), 0 3px 0 #312e81' }}>
              {mounted && hasNickname ? profile.nickname.slice(0, 2).toUpperCase() : '??'}
            </div>
            {/* Chibi idle on top-right */}
            <div className="absolute -top-3 -right-3 text-xl pointer-events-none select-none">
              {CHIBI_FRAMES[frameIdx]}
            </div>
            {/* Online dot */}
            <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-400 rounded-full border-2 border-slate-950" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-white font-black text-base truncate">
                {mounted && hasNickname ? profile.nickname : 'Belum ada nama'}
              </p>
              <span className="text-xs opacity-70" aria-hidden="true">✏️</span>
            </div>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <RankBadge points={mounted ? profile.rankPoints : 0} size="sm" />
              {mounted && profile.winStreak >= 2 && (
                <span className="inline-flex items-center gap-1 text-xs font-bold bg-orange-900/40 text-orange-300 border border-orange-700/50 px-1.5 py-0.5 rounded-lg">
                  🔥 {profile.winStreak}x
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end flex-shrink-0">
            <span className="text-xs text-slate-400 font-bold" style={{ fontFamily: 'monospace' }}>POIN</span>
            <motion.span
              className="text-2xl font-black"
              style={{ fontFamily: 'monospace', color: '#fbbf24', textShadow: '0 0 8px rgba(251,191,36,0.5)' }}
              key={profile.rankPoints}
              initial={{ scale: 1.3 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.35 }}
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
        {MENU_ITEMS.map((item) => (
          <motion.button
            key={item.id}
            variants={itemVariants}
            onClick={() => handleClick(item.id)}
            className={`relative w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl border border-white/10 bg-gradient-to-r ${item.color} text-white font-black transition-all duration-100 cursor-pointer overflow-hidden`}
            style={{
              boxShadow: `0 5px 0 0 ${item.shadow}, 0 0 15px ${item.glow}`,
            }}
            whileHover={{ scale: 1.02, boxShadow: `0 5px 0 0 ${item.shadow}, 0 0 25px ${item.glow}` }}
            whileTap={{ scale: 0.985, y: 5, boxShadow: `0 0 0 0 ${item.shadow}` }}
          >
            {/* Shine sweep */}
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent skew-x-12 pointer-events-none"
              initial={{ x: '-150%' }}
              whileHover={{ x: '150%' }}
              transition={{ duration: 0.5 }}
            />

            {/* Scanline on button */}
            <div
              className="absolute inset-0 opacity-10 pointer-events-none rounded-2xl"
              style={{
                backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 3px, rgba(0,0,0,0.3) 3px, rgba(0,0,0,0.3) 6px)',
              }}
            />

            {/* Icon */}
            <div className="w-11 h-11 rounded-xl bg-black/20 border border-white/20 flex items-center justify-center flex-shrink-0 text-2xl">
              {item.emoji}
            </div>

            {/* Text */}
            <div className="flex flex-col items-start flex-1">
              <span className="text-sm leading-tight tracking-wide" style={{ fontFamily: 'monospace' }}>{item.label}</span>
              <span className="text-xs font-semibold opacity-75 mt-0.5">{item.sub}</span>
            </div>

            <ChevronRight className="w-5 h-5 opacity-70 flex-shrink-0" />
          </motion.button>
        ))}

        {/* Version + credit */}
        <motion.p
          variants={itemVariants}
          className="text-center text-slate-600 text-xs mt-1 font-bold tracking-widest"
          style={{ fontFamily: 'monospace' }}
        >
          v1.1 · DUEL PEJUANG NIP · SKD 2026
        </motion.p>
      </motion.div>
    </div>
  );
}
