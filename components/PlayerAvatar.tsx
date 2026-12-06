'use client';

import { Bot, User } from 'lucide-react';
import { getAvatarInitials } from '@/lib/gameLogic';

type AvatarTone = 'amber' | 'sky' | 'rose' | 'neutral' | 'bot' | 'indigo' | 'slate';

interface PlayerAvatarProps {
  nickname?: string | null;
  isBot?: boolean;
  tone?: AvatarTone;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLS: Record<NonNullable<PlayerAvatarProps['size']>, { box: string; text: string; icon: number }> = {
  xs: { box: 'w-7 h-7 rounded-lg', text: 'text-[10px]', icon: 14 },
  sm: { box: 'w-9 h-9 rounded-xl', text: 'text-xs', icon: 16 },
  md: { box: 'w-11 h-11 rounded-xl', text: 'text-base', icon: 20 },
  lg: { box: 'w-12 h-12 rounded-2xl', text: 'text-lg', icon: 22 },
};

const TONE_CLS: Record<AvatarTone, string> = {
  amber: 'bg-gradient-to-b from-amber-400 to-amber-500 border-b-[3px] border-amber-700 text-slate-950',
  sky: 'bg-sky-500 border-b-2 border-sky-700 text-white',
  rose: 'bg-rose-500 border-b-2 border-rose-700 text-white',
  neutral: 'bg-slate-700/90 border-b-[3px] border-slate-900 text-slate-200',
  bot: 'bg-slate-800 border border-slate-700 text-slate-300',
  indigo: 'bg-indigo-500 border-2 border-slate-900 text-white',
  slate: 'bg-slate-600 border-2 border-slate-900 text-white',
};

/**
 * Avatar pemain yang konsisten: menampilkan inisial yang valid atau ikon netral
 * ketika nama belum diatur/kosong (tidak pernah menampilkan placeholder "??").
 */
export default function PlayerAvatar({
  nickname,
  isBot = false,
  tone,
  size = 'md',
  className = '',
}: PlayerAvatarProps) {
  const initials = getAvatarInitials(nickname);
  const resolvedTone: AvatarTone = tone ?? (isBot ? 'bot' : initials ? 'amber' : 'neutral');
  const dim = SIZE_CLS[size];

  return (
    <div
      aria-hidden="true"
      className={`flex items-center justify-center font-display font-black flex-shrink-0 select-none ${dim.box} ${dim.text} ${TONE_CLS[resolvedTone]} ${className}`}
    >
      {isBot ? (
        <Bot size={dim.icon} strokeWidth={2.2} />
      ) : initials ? (
        initials
      ) : (
        <User size={dim.icon} strokeWidth={2.2} />
      )}
    </div>
  );
}
