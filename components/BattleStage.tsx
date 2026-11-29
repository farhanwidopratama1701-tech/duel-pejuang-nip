'use client';

// components/BattleStage.tsx
// Arena pertarungan visual 1v1: karakter bereaksi (serang, kena hit, crit, heal, combo, Final Clash)

import { motion, AnimatePresence } from 'framer-motion';
import { Zap, Shield, Heart, Bot, Flame } from 'lucide-react';
import type { Formasi } from '@/lib/types';

export type BattleEventType =
  | 'idle'
  | 'player_attack'
  | 'player_crit'
  | 'player_miss'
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
  isFinalClash?: boolean;
  isSuddenDeath?: boolean;
  event: BattleEvent | null;
}

const FORMASI_BADGE: Record<Formasi, { icon: typeof Zap; bg: string; lip: string }> = {
  cumlaude: { icon: Zap, bg: 'bg-amber-400 text-slate-950', lip: 'border-amber-600' },
  umum: { icon: Shield, bg: 'bg-sky-500 text-white', lip: 'border-sky-700' },
  daerah: { icon: Heart, bg: 'bg-emerald-500 text-white', lip: 'border-emerald-700' },
};

export default function BattleStage({
  myName,
  myFormasi,
  oppName,
  oppFormasi,
  isBot,
  combo,
  isStunned,
  isFinalClash = false,
  isSuddenDeath = false,
  event,
}: BattleStageProps) {
  const myUi = FORMASI_BADGE[myFormasi];
  const oppUi = isBot
    ? { icon: Bot, bg: 'bg-rose-500 text-white', lip: 'border-rose-700' }
    : FORMASI_BADGE[oppFormasi];

  const MyIcon = myUi.icon;
  const OppIcon = oppUi.icon;

  const isPlayerAttacking = event?.type === 'player_attack' || event?.type === 'player_crit';
  const isEnemyAttacking = event?.type === 'enemy_attack';
  const isCrit = event?.type === 'player_crit';
  const isMiss = event?.type === 'player_miss';
  const isHeal = event?.type === 'player_heal';
  const isUlt = event?.type === 'ultimate';

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-[#131c31] border px-4 py-3 transition-colors ${
        isSuddenDeath || isFinalClash ? 'border-red-500/80' : 'border-slate-800'
      }`}
    >
      {/* Status Strip */}
      <div className="flex items-center justify-center gap-2 min-h-[24px] mb-1.5 flex-wrap">
        {isSuddenDeath && (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-display font-black uppercase tracking-wider bg-red-500 text-white">
            Sudden Death
          </span>
        )}
        {!isSuddenDeath && isFinalClash && (
          <motion.span
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ repeat: Infinity, duration: 1.1 }}
            className="px-2.5 py-0.5 rounded-full text-[10px] font-display font-black uppercase tracking-wider bg-red-500 text-white"
          >
            Final Clash · 1.5x DMG
          </motion.span>
        )}

        <AnimatePresence mode="wait">
          {combo >= 2 ? (
            <motion.div
              key={`combo-${combo}`}
              initial={{ scale: 0.7, opacity: 0, y: -4 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.7, opacity: 0 }}
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-display font-black ${
                combo >= 4 ? 'bg-rose-500 text-white' : 'bg-amber-400 text-slate-950'
              }`}
            >
              <Flame className="w-3 h-3" />
              <span>COMBO {combo}x</span>
              <span className="opacity-80">({combo >= 4 ? '+50%' : '+25%'})</span>
            </motion.div>
          ) : !isFinalClash && !isSuddenDeath ? (
            <span className="text-[10px] font-display font-bold uppercase tracking-widest text-slate-400">
              Pertarungan SKD
            </span>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Fighters row */}
      <div className="relative flex items-center justify-between px-2 py-1">
        {/* Player Token */}
        <motion.div
          className="relative flex flex-col items-center"
          animate={
            isPlayerAttacking
              ? { x: [0, 34, 0], scale: [1, 1.12, 1] }
              : isEnemyAttacking
              ? { x: [0, -10, 6, -4, 0], rotate: [0, -8, 4, 0] }
              : isStunned
              ? { x: [-3, 3, -3, 3, 0] }
              : { y: [0, -2, 0] }
          }
          transition={
            isPlayerAttacking || isEnemyAttacking
              ? { duration: 0.35, ease: 'easeOut' }
              : { repeat: Infinity, duration: isStunned ? 0.35 : 2.2, ease: 'easeInOut' }
          }
        >
          <div
            className={`w-12 h-12 rounded-2xl border-b-4 flex items-center justify-center shadow-md ${
              isStunned ? 'bg-red-500 border-red-700 text-white' : `${myUi.bg} ${myUi.lip}`
            }`}
          >
            {isStunned ? <Zap className="w-6 h-6" /> : <MyIcon className="w-6 h-6" strokeWidth={2.5} />}
          </div>
          <span className="mt-1 text-[10px] font-bold text-slate-300 max-w-[76px] truncate">
            {myName || 'Kamu'}
          </span>
        </motion.div>

        {/* Center Floating Impact */}
        <div className="relative flex-1 flex items-center justify-center h-14">
          <AnimatePresence mode="popLayout">
            {event && event.type !== 'idle' && (
              <motion.div
                key={event.id}
                initial={{ scale: 0.5, opacity: 0, y: 8 }}
                animate={{ scale: isCrit || isUlt ? 1.12 : 1, opacity: 1, y: -2 }}
                exit={{ scale: 0.75, opacity: 0, y: -12 }}
                transition={{ type: 'spring', stiffness: 460, damping: 22 }}
                className="flex flex-col items-center text-center pointer-events-none"
              >
                <span
                  className={`font-display font-black text-lg leading-none drop-shadow ${
                    isCrit || isUlt
                      ? 'text-amber-400'
                      : isHeal
                      ? 'text-emerald-400'
                      : isMiss || isEnemyAttacking
                      ? 'text-rose-400'
                      : 'text-sky-300'
                  }`}
                >
                  {isCrit && 'CRIT '}
                  {isMiss && 'MISS!'}
                  {isHeal && '+'}
                  {isUlt && 'ULTIMATE! '}
                  {!isUlt && !isMiss && event.value !== undefined && `${isHeal ? '' : '-'}${event.value} HP`}
                </span>
                {event.label && (
                  <span className="mt-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-slate-900/90 text-amber-300 border border-slate-700">
                    {event.label}
                  </span>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Opponent Token */}
        <motion.div
          className="relative flex flex-col items-center"
          animate={
            isEnemyAttacking
              ? { x: [0, -34, 0], scale: [1, 1.12, 1] }
              : isPlayerAttacking || isUlt
              ? { x: [0, 12, -6, 4, 0], rotate: [0, 10, -5, 0] }
              : { y: [0, -2, 0] }
          }
          transition={
            isEnemyAttacking || isPlayerAttacking || isUlt
              ? { duration: 0.35, ease: 'easeOut' }
              : { repeat: Infinity, duration: 2.5, ease: 'easeInOut', delay: 0.3 }
          }
        >
          <div className={`w-12 h-12 rounded-2xl border-b-4 flex items-center justify-center shadow-md ${oppUi.bg} ${oppUi.lip}`}>
            <OppIcon className="w-6 h-6" strokeWidth={2.5} />
          </div>
          <span className="mt-1 text-[10px] font-bold text-slate-300 max-w-[76px] truncate">
            {oppName}
          </span>
        </motion.div>
      </div>
    </div>
  );
}
