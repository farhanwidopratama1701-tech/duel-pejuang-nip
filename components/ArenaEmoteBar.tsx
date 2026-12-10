'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Smile } from 'lucide-react';
import {
  ARENA_EMOTES,
  ActiveArenaEmote,
  ArenaEmoteId,
  ArenaEmoteMotion,
  ArenaEmotePreset,
  getArenaEmotePreset,
} from '@/lib/types';

const TONE_BADGE_CLASS: Record<ArenaEmotePreset['tone'], string> = {
  emerald: 'border-emerald-400/70 bg-slate-950/95 text-emerald-100 shadow-emerald-500/25',
  amber: 'border-amber-400/70 bg-slate-950/95 text-amber-100 shadow-amber-500/25',
  orange: 'border-orange-400/70 bg-slate-950/95 text-orange-100 shadow-orange-500/25',
  sky: 'border-sky-400/70 bg-slate-950/95 text-sky-100 shadow-sky-500/25',
  rose: 'border-rose-400/70 bg-slate-950/95 text-rose-100 shadow-rose-500/25',
  violet: 'border-violet-400/70 bg-slate-950/95 text-violet-100 shadow-violet-500/25',
};

const TONE_BUTTON_CLASS: Record<ArenaEmotePreset['tone'], string> = {
  emerald: 'hover:border-emerald-500/60 hover:bg-emerald-500/15 hover:text-emerald-200',
  amber: 'hover:border-amber-500/60 hover:bg-amber-500/15 hover:text-amber-200',
  orange: 'hover:border-orange-500/60 hover:bg-orange-500/15 hover:text-orange-200',
  sky: 'hover:border-sky-500/60 hover:bg-sky-500/15 hover:text-sky-200',
  rose: 'hover:border-rose-500/60 hover:bg-rose-500/15 hover:text-rose-200',
  violet: 'hover:border-violet-500/60 hover:bg-violet-500/15 hover:text-violet-200',
};

function getEmojiAnimation(motionType: ArenaEmoteMotion) {
  switch (motionType) {
    case 'wiggle':
      return {
        rotate: [0, -16, 16, -12, 12, -5, 0],
        scale: [1, 1.14, 1.1, 1.14, 1],
      };
    case 'bounce':
      return {
        y: [0, -7, 0, -5, 0],
        scale: [1, 1.15, 0.96, 1.1, 1],
      };
    case 'pulse':
      return {
        scale: [1, 1.24, 1, 1.2, 1],
        rotate: [0, 5, -5, 4, 0],
      };
    case 'pop':
    default:
      return {
        scale: [0.8, 1.26, 0.96, 1.1, 1],
        rotate: [-8, 10, -4, 0],
      };
  }
}

interface FloatingEmoteBubbleProps {
  activeEmote: ActiveArenaEmote | null | undefined;
  align: 'left' | 'right';
  compact?: boolean;
}

/**
 * Animated speech-bubble overlay shown above a team or player during emotes/taunts.
 */
export function FloatingEmoteBubble({
  activeEmote,
  align,
  compact = false,
}: FloatingEmoteBubbleProps) {
  const preset = getArenaEmotePreset(activeEmote?.emoteId);
  const isLeft = align === 'left';

  return (
    <AnimatePresence mode="wait">
      {activeEmote && preset && (
        <motion.div
          key={activeEmote.seq}
          data-testid={`emote-bubble-${align}`}
          initial={{
            opacity: 0,
            scale: 0.45,
            y: 16,
            rotate: isLeft ? -8 : 8,
          }}
          animate={{
            opacity: 1,
            scale: [0.45, 1.12, 1],
            y: [16, -3, 0],
            rotate: [isLeft ? -6 : 6, isLeft ? 2 : -2, 0],
          }}
          exit={{
            opacity: 0,
            scale: 0.72,
            y: -14,
          }}
          transition={{
            duration: 0.3,
            ease: [0.23, 1, 0.32, 1],
          }}
          className={`pointer-events-none relative max-w-[165px] sm:max-w-[210px] select-none rounded-2xl border px-2.5 py-1.5 shadow-xl backdrop-blur-md ${TONE_BADGE_CLASS[preset.tone]}`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <motion.span
              aria-hidden="true"
              animate={getEmojiAnimation(preset.motion)}
              transition={{
                duration: 0.9,
                repeat: 2,
                ease: 'easeInOut',
              }}
              className={`inline-flex shrink-0 items-center justify-center ${
                compact ? 'text-xl' : 'text-2xl sm:text-[26px]'
              }`}
            >
              {preset.emoji}
            </motion.span>
            <div className="min-w-0 flex-1 text-left">
              <div className="flex items-center gap-1 min-w-0">
                <span className="truncate font-display text-[10px] font-black uppercase tracking-wider text-white/95">
                  {activeEmote.senderName}
                </span>
                <Sparkles className="h-2.5 w-2.5 shrink-0 text-amber-300" />
              </div>
              <p className="truncate font-display text-[11px] sm:text-xs font-extrabold leading-tight">
                {preset.tauntText}
              </p>
            </div>
          </div>
          {/* Speech bubble pointer */}
          <span
            aria-hidden="true"
            className={`absolute -bottom-1.5 h-3 w-3 rotate-45 border-b border-r bg-slate-950/95 ${
              isLeft ? 'left-5' : 'right-5'
            } border-inherit`}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface ArenaEmoteBarProps {
  onSendEmote: (emoteId: ArenaEmoteId) => void;
  cooldownLeftMs?: number;
  disabled?: boolean;
  variant?: 'arena' | 'waiting';
}

/**
 * Compact 1-tap animated taunt bar shared between Arena battle and Waiting Room lobby.
 */
export function ArenaEmoteBar({
  onSendEmote,
  cooldownLeftMs = 0,
  disabled = false,
  variant = 'arena',
}: ArenaEmoteBarProps) {
  const isCoolingDown = cooldownLeftMs > 0;
  const isBlocked = disabled || isCoolingDown;
  const secondsLabel = (cooldownLeftMs / 1000).toFixed(1);

  return (
    <div
      data-testid={`emote-bar-${variant}`}
      className="rounded-xl border border-slate-800 bg-[#131c31]/90 p-2 sm:p-2.5 shadow-sm"
    >
      <div className="mb-1.5 flex items-center justify-between gap-2 px-0.5">
        <span className="inline-flex items-center gap-1.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
          <Smile className="h-3.5 w-3.5 text-amber-400" />
          Taunt Emote
        </span>
        <span
          className={`font-display text-[10px] font-bold px-2 py-0.5 rounded-full border ${
            isCoolingDown
              ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
              : 'border-slate-700 bg-slate-900/70 text-slate-400'
          }`}
        >
          {isCoolingDown ? `Cooldown ${secondsLabel}d` : 'Klik untuk goda lawan'}
        </span>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
        {ARENA_EMOTES.map((preset) => (
          <motion.button
            key={preset.id}
            type="button"
            whileTap={isBlocked ? undefined : { scale: 0.92 }}
            whileHover={isBlocked ? undefined : { y: -2 }}
            disabled={isBlocked}
            onClick={() => onSendEmote(preset.id)}
            aria-label={`Kirim emote ${preset.label}: ${preset.tauntText}`}
            title={preset.tauntText}
            data-testid={`emote-btn-${preset.id}`}
            className={`group flex min-h-[36px] items-center justify-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/75 px-2 py-1.5 font-display text-[11px] font-extrabold text-slate-200 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${TONE_BUTTON_CLASS[preset.tone]}`}
          >
            <span
              aria-hidden="true"
              className="text-sm leading-none transition-transform duration-150 group-hover:scale-125"
            >
              {preset.emoji}
            </span>
            <span className="truncate">{preset.label}</span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
