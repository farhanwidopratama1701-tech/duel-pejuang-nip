'use client';

import { useEffect, useState } from 'react';
import { motion, type Variants } from 'framer-motion';
import { PlayerProfile } from '@/lib/types';
import { getTierRank } from '@/lib/gameLogic';
import { TIER_RANKS } from '@/lib/types';
import RankBadge from './RankBadge';
import { playSound, isSoundMuted, setSoundMuted } from '@/lib/soundEffects';
import { Volume2, VolumeX } from 'lucide-react';

interface MainMenuProps {
  profile: PlayerProfile;
  onPlay: () => void;
  onGuide: () => void;
  onLeaderboard: () => void;
  onTryout: () => void;
  onPhotobooth?: () => void;
}

/*
  Design philosophy:
  - Solid colors only. No gradient on primary elements.
  - Two-font system: Syne (display, identity) + Nunito (body, friendly)
  - Asymmetric layout — primary CTA is visually heavier
  - Different border radii per element — not uniform
  - Custom hex values, not Tailwind palette defaults
  - White space as a design tool
*/

// Custom brand colors — not Tailwind defaults
const C = {
  ink:    '#0d0d14',  // near-black with blue cast
  paper:  '#f7f4ef',  // warm off-white — not pure white
  red:    '#e63329',  // bold red — primary action
  amber:  '#f5a623',  // warm amber — secondary
  teal:   '#0d7377',  // deep teal — calm action
  muted:  '#8b8ba7',  // muted purple-grey
  line:   '#e2ddd8',  // warm rule line
};

// Each menu item has its own visual weight
const MENU_ITEMS = [
  {
    id: 'play',
    label: 'Mulai Bertanding',
    sub: 'Duel 1v1 atau vs Bot BKN',
    tag: 'MAIN',
    bg: C.red,
    fg: '#ffffff',
    border: '#b01f17',
    size: 'large',   // bigger, more prominent
  },
  {
    id: 'tryout',
    label: 'Tryout SKD BKN',
    sub: '110 soal · 100 menit',
    tag: 'TES',
    bg: C.ink,
    fg: '#ffffff',
    border: '#000000',
    size: 'medium',
  },
  {
    id: 'leaderboard',
    label: 'Leaderboard',
    sub: 'Ranking para pejuang',
    tag: '#',
    bg: C.paper,
    fg: C.ink,
    border: C.line,
    size: 'small',
  },
  {
    id: 'guide',
    label: 'Panduan',
    sub: 'Cara main & formasi',
    tag: '?',
    bg: C.paper,
    fg: C.ink,
    border: C.line,
    size: 'small',
  },
  {
    id: 'photobooth',
    label: 'Wall Pejuang',
    sub: 'Foto & komunitas',
    tag: '♥',
    bg: C.teal,
    fg: '#ffffff',
    border: '#095255',
    size: 'small',
  },
];

const listVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06, delayChildren: 0.1 } },
};

const rowVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 500, damping: 32 } },
};

export default function MainMenu({
  profile,
  onPlay,
  onGuide,
  onLeaderboard,
  onTryout,
  onPhotobooth,
}: MainMenuProps) {
  const tier = getTierRank(profile.rankPoints);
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

  return (
    <div
      className="relative min-h-screen md:min-h-[calc(100vh-3rem)] md:rounded-3xl overflow-hidden flex flex-col"
      style={{ backgroundColor: C.paper }}
    >

      {/* ── TOP HEADER STRIP ── */}
      <div
        className="flex items-center justify-between px-5 pt-6 pb-4"
        style={{ borderBottom: `1.5px solid ${C.line}` }}
      >
        {/* Brand mark — editorial style */}
        <div>
          <p
            className="text-xs font-bold tracking-[0.2em] uppercase"
            style={{ color: C.muted, fontFamily: 'var(--font-syne)' }}
          >
            Pejuang NIP
          </p>
          <h1
            className="text-xl leading-none font-black -mt-0.5"
            style={{ color: C.ink, fontFamily: 'var(--font-syne)', letterSpacing: '-0.02em' }}
          >
            SKD 2026
          </h1>
        </div>

        {/* Right side — mute + version */}
        <div className="flex items-center gap-3">
          <span
            className="text-xs font-semibold hidden sm:block"
            style={{ color: C.muted }}
          >
            v1.1
          </span>
          <button
            onClick={toggleMute}
            className="w-8 h-8 rounded-full border flex items-center justify-center transition-opacity hover:opacity-70"
            style={{ borderColor: C.line, backgroundColor: 'transparent' }}
            aria-label={muted ? 'Aktifkan suara' : 'Bisukan suara'}
          >
            {muted
              ? <VolumeX className="w-3.5 h-3.5" style={{ color: C.muted }} />
              : <Volume2 className="w-3.5 h-3.5" style={{ color: C.muted }} />}
          </button>
        </div>
      </div>

      {/* ── HERO SECTION — left-aligned, editorial ── */}
      <motion.div
        className="px-5 pt-5 pb-4"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05, duration: 0.4 }}
      >
        {/* Big editorial number — visual element */}
        <div className="flex items-start gap-4">
          <div>
            {/* Player greeting */}
            <p
              className="text-sm font-semibold mb-1"
              style={{ color: C.muted }}
            >
              Halo,{' '}
              <span style={{ color: C.ink }}>
                {mounted && hasNickname ? profile.nickname : 'Pejuang'}
              </span>
              {' '}✏️
            </p>
            {/* Rank + points — compact, left aligned */}
            <div className="flex items-center gap-3">
              <RankBadge points={mounted ? profile.rankPoints : 0} size="sm" />
              <div>
                <span
                  className="font-black text-3xl leading-none"
                  style={{
                    color: C.ink,
                    fontFamily: 'var(--font-syne)',
                    letterSpacing: '-0.03em',
                  }}
                >
                  {mounted ? profile.rankPoints : 0}
                </span>
                <span
                  className="text-xs font-bold ml-1"
                  style={{ color: C.muted }}
                >
                  poin
                </span>
              </div>
            </div>
            {mounted && profile.winStreak >= 2 && (
              <p
                className="text-xs font-bold mt-1"
                style={{ color: C.amber }}
              >
                🔥 {profile.winStreak}x streak
              </p>
            )}
          </div>

          {/* Decorative counter — big number, faded */}
          <div
            className="ml-auto text-right leading-none select-none pointer-events-none"
            style={{
              fontFamily: 'var(--font-syne)',
              fontSize: '72px',
              fontWeight: 900,
              color: C.line,
              letterSpacing: '-0.04em',
              lineHeight: 1,
              marginTop: '-8px',
            }}
            aria-hidden="true"
          >
            {mounted ? (profile.rankPoints).toString().slice(-3).padStart(3, '0') : '000'}
          </div>
        </div>

        {/* Thin rule */}
        <div className="mt-4" style={{ height: '1px', backgroundColor: C.line }} />
      </motion.div>

      {/* ── MENU LIST ── */}
      <motion.div
        className="flex-1 flex flex-col px-5 pb-6 gap-2"
        variants={listVariants}
        initial="hidden"
        animate="visible"
      >
        {MENU_ITEMS.map((item, idx) => {
          const isLarge = item.size === 'large';
          const isMedium = item.size === 'medium';
          const isSmall = item.size === 'small';

          return (
            <motion.button
              key={item.id}
              variants={rowVariants}
              onClick={() => handleClick(item.id)}
              className="w-full text-left flex items-center gap-4 cursor-pointer transition-opacity hover:opacity-80 active:opacity-60"
              style={{
                backgroundColor: item.bg,
                color: item.fg,
                border: `2px solid ${item.border}`,
                // Variable border radius — not uniform
                borderRadius: idx === 0 ? '20px' : idx === 1 ? '14px' : '12px',
                // Variable padding based on size
                padding: isLarge ? '18px 20px' : isMedium ? '14px 18px' : '12px 16px',
                // Variable shadow — not identical
                boxShadow: isLarge
                  ? `4px 4px 0 0 ${item.border}`
                  : isMedium
                  ? `3px 3px 0 0 ${item.border}`
                  : `2px 2px 0 0 ${item.border}`,
              }}
              whileTap={{
                x: isLarge ? 4 : 3,
                y: isLarge ? 4 : 3,
                boxShadow: '0px 0px 0 0px',
              }}
            >
              {/* Tag pill — varies per item */}
              <span
                className="flex-shrink-0 font-black text-xs rounded-full flex items-center justify-center"
                style={{
                  width: isLarge ? '36px' : '28px',
                  height: isLarge ? '36px' : '28px',
                  backgroundColor: isLarge || isMedium
                    ? 'rgba(255,255,255,0.15)'
                    : 'rgba(0,0,0,0.06)',
                  fontFamily: 'var(--font-syne)',
                  fontSize: isLarge ? '14px' : '11px',
                  letterSpacing: '-0.01em',
                }}
              >
                {item.tag}
              </span>

              {/* Text — hierarchy varies */}
              <div className="flex-1 min-w-0">
                <p
                  className="font-black leading-tight truncate"
                  style={{
                    fontFamily: 'var(--font-syne)',
                    fontSize: isLarge ? '17px' : isMedium ? '15px' : '14px',
                    letterSpacing: '-0.02em',
                  }}
                >
                  {item.label}
                </p>
                {!isSmall || isLarge ? (
                  <p
                    className="text-xs font-semibold mt-0.5 opacity-70 truncate"
                    style={{ fontFamily: 'var(--font-nunito)' }}
                  >
                    {item.sub}
                  </p>
                ) : null}
              </div>

              {/* Arrow — size varies */}
              <span
                className="flex-shrink-0 font-black opacity-40"
                style={{
                  fontSize: isLarge ? '20px' : '14px',
                  fontFamily: 'var(--font-syne)',
                }}
              >
                →
              </span>
            </motion.button>
          );
        })}

        {/* ── FOOTER ── */}
        <div className="mt-auto pt-4 flex items-center justify-between">
          <p
            className="text-xs font-semibold"
            style={{ color: C.muted }}
          >
            Duel Pejuang NIP
          </p>
          {/* Small decorative mark */}
          <div className="flex gap-1" aria-hidden="true">
            {[C.red, C.amber, C.teal].map((c) => (
              <div
                key={c}
                className="rounded-full"
                style={{ width: '6px', height: '6px', backgroundColor: c, opacity: 0.6 }}
              />
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
