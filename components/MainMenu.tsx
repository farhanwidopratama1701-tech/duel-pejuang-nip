'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { PlayerProfile } from '@/lib/types';
import { TIER_RANKS } from '@/lib/types';
import { getTierRank } from '@/lib/gameLogic';
import { playSound, isSoundMuted, setSoundMuted } from '@/lib/soundEffects';
import { THEME as C } from '@/lib/theme';
import { Volume2, VolumeX } from 'lucide-react';
import FighterSprite from './FighterSprite';

interface MainMenuProps {
  profile: PlayerProfile;
  onPlay: () => void;
  onGuide: () => void;
  onLeaderboard: () => void;
  onTryout: () => void;
  onPhotobooth?: () => void;
}

const EMBERS = [
  { left: '12%', delay: 0, duration: 4.2 },
  { left: '22%', delay: 1.1, duration: 5 },
  { left: '38%', delay: 0.4, duration: 3.8 },
  { left: '54%', delay: 1.8, duration: 4.6 },
  { left: '68%', delay: 0.7, duration: 5.2 },
  { left: '80%', delay: 1.4, duration: 4 },
];

export default function MainMenu({
  profile,
  onPlay,
  onGuide,
  onLeaderboard,
  onTryout,
  onPhotobooth,
}: MainMenuProps) {
  const hasNickname = Boolean(profile.nickname.trim());
  const [mounted, setMounted] = useState(false);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setMuted(isSoundMuted());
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

  const nickname = mounted && hasNickname ? profile.nickname : 'Pejuang';
  const points = mounted ? profile.rankPoints : 0;
  const tier = TIER_RANKS[getTierRank(points)];
  const formasi = profile.selectedFormasi || 'umum';

  return (
    <div className="relative h-[100dvh] overflow-hidden text-white" style={{ backgroundColor: '#1a2d5c' }}>
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(180deg, #6d86d6 0%, #3d569c 38%, #1a2d5c 100%)' }}
      />
      <motion.div
        className="absolute -left-16 top-10 h-64 w-64 rounded-full"
        style={{ background: 'rgba(160,186,255,0.45)', filter: 'blur(40px)' }}
        animate={{ x: [0, 28, 0], y: [0, 12, 0] }}
        transition={{ repeat: Infinity, duration: 14, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute right-0 top-1/4 h-72 w-72 rounded-full"
        style={{ background: 'rgba(245,166,35,0.38)', filter: 'blur(48px)' }}
        animate={{ x: [0, -24, 0] }}
        transition={{ repeat: Infinity, duration: 16, ease: 'easeInOut' }}
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 h-[42vh] md:bottom-0 md:right-[400px] md:h-auto">
        <motion.div
          className="absolute bottom-[8%] left-1/2 h-20 w-[78%] -translate-x-1/2 rounded-[100%] border border-amber-100/50"
          style={{ background: 'rgba(245,166,35,0.45)' }}
          animate={{ scaleX: [1, 1.05, 1], opacity: [0.7, 1, 0.7] }}
          transition={{ repeat: Infinity, duration: 3.4, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute bottom-[14%] left-[8%] w-36 sm:w-48 md:w-60"
          animate={{ y: [0, -8, 0] }}
          transition={{ repeat: Infinity, duration: 2.6, ease: 'easeInOut' }}
        >
          <FighterSprite role={formasi} facing="right" className="h-auto w-full drop-shadow-[0_18px_18px_rgba(0,0,0,0.5)]" />
        </motion.div>
        <motion.div
          className="absolute bottom-[14%] right-[6%] w-36 sm:w-48 md:w-60"
          animate={{ y: [0, -8, 0] }}
          transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut', delay: 0.4 }}
        >
          <FighterSprite role="bot" facing="left" className="h-auto w-full drop-shadow-[0_18px_18px_rgba(0,0,0,0.5)]" />
        </motion.div>
        <div className="absolute left-1/2 top-[28%] -translate-x-1/2 font-black text-4xl sm:text-5xl" style={{ color: C.amber, fontFamily: 'var(--font-syne)', textShadow: '0 4px 0 #000' }}>
          VS
        </div>
        {EMBERS.map((ember) => (
          <motion.span
            key={ember.left}
            className="absolute bottom-[18%] h-1.5 w-1.5 rounded-full"
            style={{ left: ember.left, backgroundColor: C.amber }}
            animate={{ y: [0, -140], opacity: [0, 0.9, 0] }}
            transition={{ repeat: Infinity, duration: ember.duration, delay: ember.delay, ease: 'easeOut' }}
          />
        ))}
      </div>

      <div className="relative z-10 flex h-full min-h-0 flex-col">
        <header className="flex items-center justify-between gap-3 p-4 sm:p-6">
          <div className="flex items-center gap-3 rounded-full border border-white/10 bg-black/40 px-3 py-2 backdrop-blur-md">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-black"
              style={{ backgroundColor: '#1b2438', border: `2px solid ${C.amber}`, fontFamily: 'var(--font-syne)' }}
            >
              {nickname.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-black" style={{ fontFamily: 'var(--font-syne)' }}>{nickname}</p>
              <p className="text-[11px] font-bold" style={{ color: C.amber }}>
                {tier.emoji} {tier.label} · {points} RP
              </p>
            </div>
          </div>
          <button
            onClick={toggleMute}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/40"
            aria-label={muted ? 'Aktifkan suara' : 'Bisukan suara'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </header>

        <div className="min-h-0 flex-1 md:hidden" />

        <div className="mt-auto flex max-h-[62vh] flex-col gap-2.5 overflow-y-auto rounded-t-3xl bg-[#24386a]/95 px-4 pb-6 pt-5 shadow-[0_-12px_40px_rgba(10,20,50,0.35)] sm:px-6 md:absolute md:right-8 md:top-1/2 md:mt-0 md:max-h-[90vh] md:w-[340px] md:-translate-y-1/2 md:rounded-3xl md:p-5">
          <p className="text-[11px] font-black uppercase tracking-[0.28em]" style={{ color: C.amber, fontFamily: 'var(--font-syne)' }}>
            Pejuang NIP · SKD 2026
          </p>
          <button
            onClick={() => handleClick('play')}
            className="rounded-2xl px-5 py-4 text-left cursor-pointer"
            style={{
              background: 'linear-gradient(180deg, #ffe08a 0%, #e0a322 100%)',
              color: '#1a1204',
              boxShadow: '0 10px 28px rgba(224,163,34,0.35)',
            }}
          >
            <span className="block text-lg font-black" style={{ fontFamily: 'var(--font-syne)' }}>Mulai Bertanding</span>
            <span className="text-xs font-bold opacity-70">Duel 1v1 atau lawan Bot BKN</span>
          </button>
          {[
            { id: 'tryout', label: 'Tryout SKD', sub: '110 soal · 100 menit' },
            { id: 'leaderboard', label: 'Leaderboard', sub: 'Ranking para pejuang' },
            { id: 'guide', label: 'Panduan', sub: 'Cara main dan formasi' },
            { id: 'photobooth', label: 'Wall Pejuang', sub: 'Foto dan komunitas' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => handleClick(item.id)}
              className="rounded-2xl px-5 py-3 text-left cursor-pointer"
              style={{ backgroundColor: '#314984', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.22)' }}
            >
              <span className="block text-sm font-black" style={{ fontFamily: 'var(--font-syne)' }}>{item.label}</span>
              <span className="text-[11px] font-semibold" style={{ color: '#b7b3c9' }}>{item.sub}</span>
            </button>
          ))}
          {mounted && profile.winStreak >= 2 && (
            <p className="text-xs font-black" style={{ color: C.amber }}>Streak menang {profile.winStreak}x</p>
          )}
        </div>
      </div>
    </div>
  );
}
