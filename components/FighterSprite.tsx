'use client';

import type { Formasi } from '@/lib/types';

export type FighterRole = Formasi | 'bot';

const PALETTE: Record<FighterRole, { body: string; dark: string; accent: string; blade: string }> = {
  cumlaude: { body: '#ffc14d', dark: '#a86b07', accent: '#fff6dc', blade: '#ffe08a' },
  umum: { body: '#7ea2ee', dark: '#2d4f96', accent: '#f4f7ff', blade: '#d5e4ff' },
  daerah: { body: '#2ec4b6', dark: '#0b6e68', accent: '#e8fffc', blade: '#9dfff4' },
  bot: { body: '#ff5a4f', dark: '#9e1c15', accent: '#ffe8e5', blade: '#ffc7c2' },
};

interface FighterSpriteProps {
  role: FighterRole;
  facing?: 'left' | 'right';
  stunned?: boolean;
  className?: string;
}

export default function FighterSprite({
  role,
  facing = 'right',
  stunned = false,
  className = '',
}: FighterSpriteProps) {
  const c = PALETTE[role];
  const wide = role === 'umum';

  return (
    <svg
      viewBox="0 0 120 160"
      className={className}
      style={{ transform: facing === 'left' ? 'scaleX(-1)' : undefined }}
      aria-hidden="true"
    >
      <ellipse cx="60" cy="150" rx="28" ry="6" fill="#000" opacity="0.35" />
      {role === 'daerah' && (
        <ellipse cx="60" cy="92" rx="40" ry="48" fill={c.blade} opacity="0.18" />
      )}
      <path
        d={wide ? 'M38 148 L44 108 L76 108 L82 148 Z' : 'M46 148 L50 110 L70 110 L74 148 Z'}
        fill={c.dark}
        stroke="#fff4d6"
        strokeWidth="2"
      />
      <path
        d={wide
          ? 'M30 112 C30 78 40 64 60 64 C80 64 90 78 90 112 L78 118 L42 118 Z'
          : 'M40 112 C40 74 46 60 60 60 C74 60 80 74 80 112 L72 118 L48 118 Z'}
        fill={c.body}
        stroke="#fff4d6"
        strokeWidth="3"
      />
      <path
        d="M48 92 C52 100 68 100 72 92"
        fill="none"
        stroke={c.dark}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="60" cy="46" r="20" fill={c.body} stroke="#fff4d6" strokeWidth="3" />
      <path d="M42 46 Q60 34 78 46 Q60 54 42 46 Z" fill={c.dark} />
      <path d="M46 44 Q60 40 74 44" fill="none" stroke={c.accent} strokeWidth="2" />
      {stunned ? (
        <text x="60" y="52" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">
          zz
        </text>
      ) : (
        <>
          <circle cx="53" cy="48" r="2" fill={c.accent} />
          <circle cx="67" cy="48" r="2" fill={c.accent} />
        </>
      )}
      {role === 'umum' ? (
        <path d="M78 78 L98 70 L98 112 L78 104 Z" fill={c.accent} stroke={c.dark} strokeWidth="3" />
      ) : (
        <g>
          <path d="M74 86 L108 58" stroke={c.dark} strokeWidth="5" strokeLinecap="round" />
          <path d="M86 74 L112 50 L116 58 L90 82 Z" fill={c.blade} stroke={c.dark} strokeWidth="2" />
        </g>
      )}
      <path d="M46 100 L28 118" stroke={c.dark} strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}
