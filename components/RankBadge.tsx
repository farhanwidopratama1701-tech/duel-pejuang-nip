'use client';

import { motion } from 'framer-motion';
import { getTierRank } from '@/lib/gameLogic';
import { TIER_RANKS, type TierRank } from '@/lib/types';
import RankEmblem from './RankEmblem';

interface RankBadgeProps {
  points: number;
  size?: 'sm' | 'md' | 'lg';
  showPoints?: boolean;
}

const TIER_PALETTE: Record<TierRank, { bg: string; border: string; text: string }> = {
  honorer:   { bg: 'bg-slate-800',   border: 'border-slate-600',  text: 'text-slate-200' },
  cpns:      { bg: 'bg-amber-950/90', border: 'border-amber-600/70', text: 'text-amber-300' },
  pelaksana: { bg: 'bg-sky-950/90',   border: 'border-sky-500/70', text: 'text-sky-300' },
  analis:    { bg: 'bg-cyan-950/90',  border: 'border-cyan-400/70', text: 'text-cyan-200' },
  kasi:      { bg: 'bg-violet-950/90',border: 'border-violet-400/70', text: 'text-violet-200' },
  eselon:    { bg: 'bg-amber-500/20', border: 'border-amber-400',  text: 'text-amber-300' },
};

export default function RankBadge({ points, size = 'md', showPoints = false }: RankBadgeProps) {
  const tier = getTierRank(points);
  const info = TIER_RANKS[tier];
  const pal = TIER_PALETTE[tier];

  const sizeClasses = {
    sm: 'text-[11px] px-2.5 py-1 gap-1.5',
    md: 'text-xs px-3 py-1.5 gap-1.5',
    lg: 'text-sm px-4 py-2 gap-2',
  };

  const isEselon = tier === 'eselon';

  return (
    <motion.div
      className={`inline-flex items-center font-extrabold rounded-full border ${pal.bg} ${pal.border} ${pal.text} ${sizeClasses[size]} whitespace-nowrap`}
      animate={isEselon ? { scale: [1, 1.03, 1] } : undefined}
      transition={isEselon ? { repeat: Infinity, duration: 2.2, ease: 'easeInOut' } : undefined}
    >
      <RankEmblem tier={tier} size={size === 'lg' ? 20 : size === 'md' ? 17 : 15} />
      <span className="font-display tracking-tight leading-none">{info.label}</span>
      {showPoints && (
        <span className="opacity-75 font-bold leading-none">· {points} RP</span>
      )}
    </motion.div>
  );
}
