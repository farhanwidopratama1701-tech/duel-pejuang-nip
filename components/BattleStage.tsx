'use client';

// components/BattleStage.tsx
// Arena pertarungan visual 1v1 dengan karakter Chibi ber-rigging & efek serangan

import { motion, AnimatePresence } from 'framer-motion';
import { Flame } from 'lucide-react';
import type { BotDifficulty, Formasi } from '@/lib/types';
import RiggedFighter, { type FighterPose, type FighterVariant } from './RiggedFighter';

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
  botDifficulty?: BotDifficulty;
  combo: number;
  isStunned: boolean;
  isFinalClash?: boolean;
  isSuddenDeath?: boolean;
  event: BattleEvent | null;
}

const BOT_VARIANT: Record<BotDifficulty, FighterVariant> = {
  magang: 'bot_magang',
  pns: 'bot_pns',
  eselon: 'bot_eselon',
};

export default function BattleStage({
  myName,
  myFormasi,
  oppName,
  oppFormasi,
  isBot,
  botDifficulty = 'pns',
  combo,
  isStunned,
  isFinalClash = false,
  isSuddenDeath = false,
  event,
}: BattleStageProps) {
  const myVariant: FighterVariant = myFormasi;
  const oppVariant: FighterVariant = isBot ? BOT_VARIANT[botDifficulty] : oppFormasi;

  const isPlayerAttacking = event?.type === 'player_attack' || event?.type === 'player_crit';
  const isEnemyAttacking = event?.type === 'enemy_attack';
  const isCrit = event?.type === 'player_crit';
  const isMiss = event?.type === 'player_miss';
  const isHeal = event?.type === 'player_heal';
  const isUlt = event?.type === 'ultimate';

  const myPose: FighterPose = isUlt
    ? 'ultimate'
    : isCrit
    ? 'crit'
    : event?.type === 'player_attack'
    ? 'attack'
    : isHeal
    ? 'heal'
    : isEnemyAttacking
    ? 'hit'
    : isStunned
    ? 'stun'
    : 'idle';

  const oppPose: FighterPose = isEnemyAttacking
    ? 'attack'
    : isPlayerAttacking || isUlt
    ? 'hit'
    : 'idle';

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-[#131c31] border px-3 py-2 transition-colors ${
        isSuddenDeath || isFinalClash ? 'border-red-500/80' : 'border-slate-800'
      }`}
    >
      {/* Subtle arena floor strip */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-slate-950/45 border-t border-slate-800/60" />

      {/* Status Strip */}
      <div className="relative z-10 flex items-center justify-center gap-2 min-h-[20px] mb-0.5 flex-wrap">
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

      {/* Fighters Row */}
      <div className="relative z-10 flex items-end justify-between px-1">
        {/* Player Rigged Character */}
        <div className="flex flex-col items-center">
          <RiggedFighter variant={myVariant} pose={myPose} facing="right" size={76} />
          <span className="text-[10px] font-extrabold text-slate-200 max-w-[82px] truncate -mt-1">
            {myName || 'Kamu'}
          </span>
        </div>

        {/* Center Slash / VFX / Damage Callout */}
        <div className="relative flex-1 flex items-center justify-center h-20">
          {/* Slash SVG burst on attack/crit/ult */}
          <AnimatePresence>
            {(isPlayerAttacking || isUlt) && (
              <motion.svg
                key={`slash-${event?.id}`}
                viewBox="0 0 80 60"
                className="absolute w-16 h-12 pointer-events-none"
                initial={{ opacity: 0, scale: 0.5, x: -12 }}
                animate={{ opacity: [0.95, 0], scale: 1.25, x: 16 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.36, ease: 'easeOut' }}
              >
                <path
                  d="M10 46 Q42 12 72 18 Q44 26 16 52 Z"
                  fill={isCrit || isUlt ? '#fbbf24' : '#38bdf8'}
                />
              </motion.svg>
            )}
          </AnimatePresence>

          <AnimatePresence mode="popLayout">
            {event && event.type !== 'idle' && (
              <motion.div
                key={event.id}
                initial={{ scale: 0.5, opacity: 0, y: 8 }}
                animate={{ scale: isCrit || isUlt ? 1.12 : 1, opacity: 1, y: -4 }}
                exit={{ scale: 0.75, opacity: 0, y: -14 }}
                transition={{ type: 'spring', stiffness: 460, damping: 22 }}
                className="relative z-10 flex flex-col items-center text-center pointer-events-none"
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
                  <span className="mt-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-slate-900/95 text-amber-300 border border-slate-700 whitespace-nowrap">
                    {event.label}
                  </span>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Opponent Rigged Character */}
        <div className="flex flex-col items-center">
          <RiggedFighter variant={oppVariant} pose={oppPose} facing="left" size={76} />
          <span className="text-[10px] font-extrabold text-slate-200 max-w-[82px] truncate -mt-1">
            {oppName}
          </span>
        </div>
      </div>
    </div>
  );
}
