'use client';

import { useId } from 'react';
import type { TierRank } from '@/lib/types';

interface RankEmblemProps {
  tier: TierRank;
  size?: number;
  className?: string;
}

const TIER_SVG_THEME: Record<
  TierRank,
  { top: string; bottom: string; rim: string; accent: string; core: string; crown: boolean; wings: boolean }
> = {
  honorer:   { top: '#64748b', bottom: '#334155', rim: '#94a3b8', accent: '#cbd5e1', core: '#94a3b8', crown: false, wings: false },
  cpns:      { top: '#d97706', bottom: '#78350f', rim: '#f59e0b', accent: '#fcd34d', core: '#fde68a', crown: false, wings: false },
  pelaksana: { top: '#e2e8f0', bottom: '#64748b', rim: '#f8fafc', accent: '#38bdf8', core: '#bae6fd', crown: false, wings: true },
  analis:    { top: '#0ea5e9', bottom: '#1e3a8a', rim: '#7dd3fc', accent: '#38bdf8', core: '#e0f2fe', crown: false, wings: true },
  kasi:      { top: '#a855f7', bottom: '#4c1d95', rim: '#d8b4fe', accent: '#f0abfc', core: '#fae8ff', crown: true,  wings: true },
  eselon:    { top: '#fbbf24', bottom: '#b45309', rim: '#fef08a', accent: '#fffbeb', core: '#34d399', crown: true,  wings: true },
};

export default function RankEmblem({ tier, size = 18, className = '' }: RankEmblemProps) {
  const uid = useId().replace(/:/g, '');
  const t = TIER_SVG_THEME[tier];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={`flex-shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={`grad-${uid}`} x1="16" y1="3" x2="16" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={t.top} />
          <stop offset="100%" stopColor={t.bottom} />
        </linearGradient>
      </defs>

      {/* Sayap pangkat samping untuk tier menengah/tinggi */}
      {t.wings && (
        <g opacity="0.9">
          <path d="M5 10L1 13L5 17L7 13Z" fill={t.accent} />
          <path d="M27 10L31 13L27 17L25 13Z" fill={t.accent} />
        </g>
      )}

      {/* Mahkota untuk Kepala Seksi & Eselon I */}
      {t.crown && (
        <path
          d="M9 6.5L11.5 2.5L16 5.5L20.5 2.5L23 6.5Z"
          fill={t.rim}
          stroke={t.bottom}
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
      )}

      {/* Perisai utama ber-bevel */}
      <path
        d="M16 5L26 8.5V16.2C26 22.1 21.5 26.8 16 29C10.5 26.8 6 22.1 6 16.2V8.5L16 5Z"
        fill={`url(#grad-${uid})`}
        stroke={t.rim}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* Kilau diagonal kiri-atas */}
      <path
        d="M8.5 10L16 7.4V26.2C11.8 24.3 8.5 20.6 8.5 16.2V10Z"
        fill="#ffffff"
        opacity="0.14"
      />

      {/* Inti permata / chevron */}
      {tier === 'honorer' && (
        <rect x="12" y="14" width="8" height="3.2" rx="1" fill={t.core} />
      )}
      {tier === 'cpns' && (
        <path d="M11 16L16 11.5L21 16L19.4 17.6L16 14.5L12.6 17.6Z" fill={t.core} />
      )}
      {tier === 'pelaksana' && (
        <>
          <path d="M11 14.5L16 10.5L21 14.5L19.5 16L16 13.2L12.5 16Z" fill={t.core} />
          <path d="M11 19L16 15L21 19L19.5 20.5L16 17.7L12.5 20.5Z" fill={t.core} />
        </>
      )}
      {(tier === 'analis' || tier === 'kasi' || tier === 'eselon') && (
        <path
          d="M16 10.5L20.5 16L16 22L11.5 16Z"
          fill={t.core}
          stroke={t.rim}
          strokeWidth="1"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
