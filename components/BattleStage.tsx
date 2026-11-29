'use client';

// components/BattleStage.tsx
// Arena pertarungan visual 1v1: karakter bereaksi (serang, kena hit, crit, heal, combo, Final Clash)

import { motion, AnimatePresence } from 'framer-motion';
import type { Formasi } from '@/lib/types';
import { THEME as T } from '@/lib/theme';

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
  isFinalClash?: boolean;
  isSuddenDeath?: boolean;
  event: BattleEvent | null;
}

const FORMASI_STYLE: Record<Formasi, { tag: string; bg: string }> = {
  cumlaude: { tag: 'ATK+', bg: T.amber },
  umum: { tag: 'BAL', bg: T.teal },
  daerah: { tag: 'HEAL', bg: '#15803d' },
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
  const myStyle = FORMASI_STYLE[myFormasi];
  const oppStyle = isBot ? { tag: 'BOT', bg: T.red } : FORMASI_STYLE[oppFormasi];

  const isPlayerAttacking = event?.type === 'player_attack' || event?.type === 'player_crit';
  const isEnemyAttacking = event?.type === 'enemy_attack';
  const isCrit = event?.type === 'player_crit';
  const isHeal = event?.type === 'player_heal';
  const isUlt = event?.type === 'ultimate';

  return (
    <div
      className="relative overflow-hidden px-4 py-3 transition-colors"
      style={{
        backgroundColor: T.arenaCard,
        border: `2px solid ${isSuddenDeath || isFinalClash ? T.red : T.arenaLine}`,
        borderRadius: '14px',
      }}
    >
      {/* Status Strip: Sudden Death / Final Clash / Combo */}
      <div className="flex items-center justify-center gap-2 min-h-[24px] mb-1.5 flex-wrap">
        {isSuddenDeath && (
          <span
            className="px-2.5 py-0.5 rounded-md text-[10px] font-black tracking-wider text-white"
            style={{ backgroundColor: T.red, fontFamily: 'var(--font-syne)' }}
          >
            SUDDEN DEATH · PENENTUAN
          </span>
        )}
        {!isSuddenDeath && isFinalClash && (
          <motion.span
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ repeat: Infinity, duration: 1.1 }}
            className="px-2.5 py-0.5 rounded-md text-[10px] font-black tracking-wider text-white"
            style={{ backgroundColor: T.red, fontFamily: 'var(--font-syne)' }}
          >
            FINAL CLASH · 1.5X DMG
          </motion.span>
        )}

        <AnimatePresence mode="wait">
          {combo >= 2 ? (
            <motion.div
              key={`combo-${combo}`}
              initial={{ scale: 0.7, opacity: 0, y: -4 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.7, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 22 }}
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-black tracking-wide"
              style={{
                backgroundColor: combo >= 4 ? T.red : T.amber,
                color: combo >= 4 ? '#ffffff' : T.ink,
                fontFamily: 'var(--font-syne)',
              }}
            >
              <span>COMBO {combo}X</span>
              <span className="opacity-80">({combo >= 4 ? '+50%' : '+25%'})</span>
            </motion.div>
          ) : !isFinalClash && !isSuddenDeath ? (
            <span
              className="text-[10px] font-bold uppercase tracking-[0.2em]"
              style={{ color: T.arenaMuted, fontFamily: 'var(--font-syne)' }}
            >
              ARENA DUEL 1V1
            </span>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Fighters row */}
      <div className="relative flex items-center justify-between px-2 py-1">
        {/* Player Token (Left) */}
        <motion.div
          className="relative flex flex-col items-center"
          animate={
            isPlayerAttacking
              ? { x: [0, 36, 0], scale: [1, 1.12, 1] }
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
            className="w-12 h-12 rounded-xl flex items-center justify-center font-black text-xs tracking-tight text-white"
            style={{
              backgroundColor: isStunned ? T.red : myStyle.bg,
              border: '2px solid #000000',
              boxShadow: '2px 2px 0 0 #000000',
              fontFamily: 'var(--font-syne)',
              color: myFormasi === 'cumlaude' && !isStunned ? T.ink : '#ffffff',
            }}
          >
            {isStunned ? 'STUN' : (myName || 'KM').slice(0, 2).toUpperCase()}
          </div>
          <span className="mt-1 text-[10px] font-bold max-w-[76px] truncate" style={{ color: T.paper }}>
            {myName || 'Kamu'}
          </span>
        </motion.div>

        {/* Center Impact / Floating Event */}
        <div className="relative flex-1 flex items-center justify-center h-14">
          <AnimatePresence mode="popLayout">
            {event && event.type !== 'idle' && (
              <motion.div
                key={event.id}
                initial={{ scale: 0.5, opacity: 0, y: 8 }}
                animate={{ scale: isCrit || isUlt ? 1.15 : 1, opacity: 1, y: -2 }}
                exit={{ scale: 0.75, opacity: 0, y: -14 }}
                transition={{ type: 'spring', stiffness: 460, damping: 22 }}
                className="flex flex-col items-center text-center pointer-events-none"
              >
                <span
                  className="font-black text-lg leading-none"
                  style={{
                    fontFamily: 'var(--font-syne)',
                    color: isCrit
                      ? T.amber
                      : isHeal
                      ? '#34d399'
                      : isUlt
                      ? T.amber
                      : isEnemyAttacking
                      ? T.red
                      : '#ffffff',
                    textShadow: '0 2px 0 #000000',
                  }}
                >
                  {isCrit && 'CRIT '}
                  {isHeal && '+'}
                  {isUlt && 'ULTIMATE! '}
                  {!isUlt && event.value !== undefined && `${isHeal ? '' : '-'}${event.value} HP`}
                </span>
                {event.label && (
                  <span
                    className="mt-1 text-[10px] font-black px-2 py-0.5 rounded"
                    style={{ backgroundColor: '#000000', color: T.amber }}
                  >
                    {event.label}
                  </span>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Opponent Token (Right) */}
        <motion.div
          className="relative flex flex-col items-center"
          animate={
            isEnemyAttacking
              ? { x: [0, -36, 0], scale: [1, 1.12, 1] }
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
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center font-black text-xs tracking-tight text-white"
            style={{
              backgroundColor: oppStyle.bg,
              border: '2px solid #000000',
              boxShadow: '2px 2px 0 0 #000000',
              fontFamily: 'var(--font-syne)',
            }}
          >
            {isBot ? 'BKN' : oppName.slice(0, 2).toUpperCase()}
          </div>
          <span className="mt-1 text-[10px] font-bold max-w-[76px] truncate" style={{ color: T.paper }}>
            {oppName}
          </span>
        </motion.div>
      </div>
    </div>
  );
}
