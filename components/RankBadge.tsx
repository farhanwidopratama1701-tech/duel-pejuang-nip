'use client';

import { motion } from 'framer-motion';
import { getTierRank } from '@/lib/gameLogic';
import { TIER_RANKS } from '@/lib/types';

interface RankBadgeProps {
  points: number;
  size?: 'sm' | 'md' | 'lg';
  showPoints?: boolean;
}

export default function RankBadge({ points, size = 'md', showPoints = false }: RankBadgeProps) {
  const tier = getTierRank(points);
  const info = TIER_RANKS[tier];

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5 gap-1',
    md: 'text-sm px-3 py-1 gap-1.5',
    lg: 'text-base px-4 py-2 gap-2',
  };

  const isEselon = tier === 'eselon';

  return (
    <motion.div
      className={`inline-flex items-center font-bold rounded-xl border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] ${info.bgColor} ${info.color} ${sizeClasses[size]}`}
      animate={
        isEselon
          ? {
              boxShadow: [
                '3px 3px 0px 0px #0f172a',
                '3px 3px 8px 2px #eab308',
                '3px 3px 0px 0px #0f172a',
              ],
            }
          : {}
      }
      transition={isEselon ? { repeat: Infinity, duration: 2, ease: 'easeInOut' } : {}}
    >
      <span>{info.emoji}</span>
      <span>{info.label}</span>
      {showPoints && (
        <span className="ml-1 opacity-70 font-normal">({points} poin)</span>
      )}
    </motion.div>
  );
}
