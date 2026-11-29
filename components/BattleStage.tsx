'use client';

// components/BattleStage.tsx
// Arena pertarungan visual 1v1: karakter bereaksi (serang, kena hit, crit, heal, combo)

import { motion, AnimatePresence } from 'framer-motion';
import type { Formasi } from '@/lib/types';

export type BattleEventType =
  | 'idle'
  | 'player_attack'
  | 'player_crit'
  | 'enemy_attack'
  | 'player_heal'
  | 'ultimate';

export interface BattleEvent {
  id: number;
  type: BattleEventType;
  value?: number;
  label?: string;
}

interface BattleStageProps {
  myName: string;
  myFormasi: Formasi;
  oppName: string;
  oppFormasi: Formasi;
  isBot: boolean;
  combo: number;
  isStunned: boolean;
  event: BattleEvent | null;
}

const FORMASI_AVATAR: Record<Formasi, { emoji: string; bg: string }> = {
  cumlaude: { emoji: '⚡', bg: 'from-amber-400 to-orange-500' },
  umum: { emoji: '🛡️', bg: 'from-indigo-500 to-blue-600' },
  daerah: { emoji: '💚', bg: 'from-emerald-400 to-teal-600' },
};

export default function BattleStage({
  myName,
  myFormasi,
  oppName,
  oppFormasi,
  isBot,
  combo,
  isStunned,
  event,
}: BattleStageProps) {
  const myAv = FORMASI_AVATAR[myFormasi];
  const oppAv = isBot ? { emoji: '🤖', bg: 'from-rose-500 to-red-600' } : FORMASI_AVATAR[oppFormasi];

  const isPlayerAttacking = event?.type === 'player_attack' || event?.type === 'player_crit';
  const isEnemyAttacking = event?.type === 'enemy_attack';
  const isCrit = event?.type === 'player_crit';
  const isHeal = event?.type === 'player_heal';
  const isUlt = event?.type === 'ultimate';

  return (
    <div className="relative overflow-hidden rounded-2xl border-2 border-white/15 bg-gradient-to-b from-slate-800/90 via-indigo-950/90 to-slate-900/95 px-4 py-3 shadow-inner">
      {/* Arena floor glow */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-indigo-500/20 to-transparent" />

      {/* Combo Pill */}
      <div className="flex items-center justify-center min-h-[22px] mb-1">
        <AnimatePresence mode="wait">
          {combo >= 2 ? (
            <motion.div
              key={`combo-${combo}`}
              initial={{ scale: 0.6, opacity: 0, y: -6 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 20 }}
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black tracking-wide border ${
                combo >= 4
                  ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white border-yellow-300 shadow-[0_0_14px_rgba(249,115,22,0.7)]'
                  : 'bg-amber-400 text-slate-950 border-amber-200 shadow-[0_0_10px_rgba(251,191,36,0.5)]'
              }`}
            >
              <span>{combo >= 4 ? '🔥🔥' : '🔥'}</span>
              <span>COMBO {combo}x</span>
              <span className="opacity-85">({combo >= 4 ? '+50%' : '+25%'} DMG)</span>
            </motion.div>
          ) : (
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
              ⚔️ Arena Pejuang NIP
            </span>
          )}
        </AnimatePresence>
      </div>

      {/* Fighters row */}
      <div className="relative flex items-center justify-between px-3 py-1">
        {/* Player Avatar (Left) */}
        <motion.div
          className="relative flex flex-col items-center"
          animate={
            isPlayerAttacking
              ? { x: [0, 36, 0], scale: [1, 1.15, 1] }
              : isEnemyAttacking
              ? { x: [0, -10, 6, -4, 0], rotate: [0, -8, 4, 0] }
              : isStunned
              ? { x: [-3, 3, -3, 3, 0] }
              : { y: [0, -3, 0] }
          }
          transition={
            isPlayerAttacking || isEnemyAttacking
              ? { duration: 0.38, ease: 'easeOut' }
              : { repeat: Infinity, duration: isStunned ? 0.4 : 2.4, ease: 'easeInOut' }
          }
        >
          {/* Combo / Heal aura */}
          {(combo >= 2 || isHeal) && (
            <motion.div
              className={`absolute -inset-1.5 rounded-2xl blur-md ${
                isHeal ? 'bg-emerald-400/50' : 'bg-amber-400/40'
              }`}
              animate={{ opacity: [0.4, 0.85, 0.4], scale: [0.95, 1.06, 0.95] }}
              transition={{ repeat: Infinity, duration: 1.4 }}
            />
          )}
          <div
            className={`relative w-12 h-12 rounded-2xl bg-gradient-to-br ${myAv.bg} border-2 border-white/80 shadow-lg flex items-center justify-center text-2xl`}
          >
            {isStunned ? '💫' : myAv.emoji}
          </div>
          <span className="mt-1 text-[10px] font-extrabold text-slate-200 max-w-[76px] truncate">
            {myName || 'Kamu'}
          </span>
        </motion.div>

        {/* Center impact / Floating battle text */}
        <div className="relative flex-1 flex items-center justify-center h-14">
          <AnimatePresence mode="popLayout">
            {event && event.type !== 'idle' && (
              <motion.div
                key={event.id}
                initial={{ scale: 0.4, opacity: 0, y: 10 }}
                animate={{ scale: isCrit || isUlt ? 1.18 : 1, opacity: 1, y: -4 }}
                exit={{ scale: 0.7, opacity: 0, y: -16 }}
                transition={{ type: 'spring', stiffness: 460, damping: 20 }}
                className="flex flex-col items-center text-center pointer-events-none"
              >
                <span
                  className={`font-black text-base drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)] ${
                    isCrit
                      ? 'text-yellow-300'
                      : isHeal
                      ? 'text-emerald-300'
                      : isUlt
                      ? 'text-purple-300'
                      : isEnemyAttacking
                      ? 'text-rose-400'
                      : 'text-sky-300'
                  }`}
                >
                  {isCrit && '💥 CRIT '}
                  {isHeal && '💚 +'}
                  {isUlt && '⚡ SABOTAGE!'}
                  {!isUlt && event.value !== undefined && `${isHeal ? '' : '-'}${event.value} HP`}
                </span>
                {event.label && (
                  <span className="text-[10px] font-black text-amber-200 bg-black/40 px-2 py-0.5 rounded-full">
                    {event.label}
                  </span>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Opponent Avatar (Right) */}
        <motion.div
          className="relative flex flex-col items-center"
          animate={
            isEnemyAttacking
              ? { x: [0, -36, 0], scale: [1, 1.15, 1] }
              : isPlayerAttacking || isUlt
              ? { x: [0, 12, -6, 4, 0], rotate: [0, 10, -5, 0] }
              : { y: [0, -3, 0] }
          }
          transition={
            isEnemyAttacking || isPlayerAttacking || isUlt
              ? { duration: 0.38, ease: 'easeOut' }
              : { repeat: Infinity, duration: 2.6, ease: 'easeInOut', delay: 0.3 }
          }
        >
          <div
            className={`relative w-12 h-12 rounded-2xl bg-gradient-to-br ${oppAv.bg} border-2 border-white/80 shadow-lg flex items-center justify-center text-2xl`}
          >
            {oppAv.emoji}
          </div>
          <span className="mt-1 text-[10px] font-extrabold text-slate-200 max-w-[76px] truncate">
            {oppName}
          </span>
        </motion.div>
      </div>
    </div>
  );
}
