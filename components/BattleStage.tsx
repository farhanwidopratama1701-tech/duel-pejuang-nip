'use client';

import { motion, AnimatePresence } from 'framer-motion';
import type { Formasi } from '@/lib/types';
import { THEME as T } from '@/lib/theme';
import FighterSprite, { type FighterRole } from './FighterSprite';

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

const ATTACK_EASE = [0, 0.14, 0.4, 0.55, 1];

function lunge(direction: 1 | -1, reach: number) {
  const d = direction;
  return {
    x: [0, d * -16, d * reach, d * (reach - 22), 0],
    scale: [1, 0.92, 1.06, 1.02, 1],
    rotate: [0, d * -8, d * 10, d * 2, 0],
  };
}

function recoil(direction: 1 | -1) {
  const d = direction;
  return {
    x: [0, 0, d * 26, d * -8, 0],
    rotate: [0, 0, d * -14, d * 6, 0],
    scale: [1, 1, 0.94, 1.02, 1],
  };
}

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
  const oppRole: FighterRole = isBot ? 'bot' : oppFormasi;
  const isPlayerAttacking = event?.type === 'player_attack' || event?.type === 'player_crit';
  const isEnemyAttacking = event?.type === 'enemy_attack';
  const isCrit = event?.type === 'player_crit';
  const isHeal = event?.type === 'player_heal';
  const isUlt = event?.type === 'ultimate';
  const isMiss = event?.type === 'player_miss';
  const showImpact = isPlayerAttacking || isEnemyAttacking || isUlt;
  const reach = isUlt || isCrit ? 128 : 104;

  const myAnimate = isPlayerAttacking || isUlt
    ? lunge(1, reach)
    : isMiss
    ? { x: [0, 22, 40, 6, 0], rotate: [0, -10, 16, -4, 0], scale: [1, 1, 1.04, 1, 1] }
    : isEnemyAttacking
    ? recoil(-1)
    : isStunned
    ? { x: [-4, 4, -4, 4, 0], rotate: [-4, 4, -4, 4, 0] }
    : { y: [0, -7, 0] };

  const oppAnimate = isEnemyAttacking
    ? lunge(-1, reach)
    : isPlayerAttacking || isUlt
    ? recoil(1)
    : { y: [0, -7, 0] };

  const strikeTransition = { duration: isUlt ? 0.86 : 0.78, times: ATTACK_EASE, ease: 'easeOut' as const };
  const idleTransition = { repeat: Infinity, duration: isStunned ? 0.28 : 2.4, ease: 'easeInOut' as const };

  const impactColor = isCrit || isUlt ? T.amber : isEnemyAttacking ? T.red : '#ffffff';
  const hpText =
    event && event.value
      ? `${isHeal ? '+' : '-'}${event.value}`
      : isUlt
      ? 'ULT'
      : isMiss
      ? 'MISS'
      : '';

  return (
    <div
      className="relative h-[30vh] overflow-hidden lg:h-full"
      style={{
        backgroundColor: '#24386a',
        borderRadius: '18px',
        boxShadow: isSuddenDeath || isFinalClash ? `inset 0 0 0 2px ${T.red}` : 'inset 0 0 0 1px rgba(255,255,255,0.16)',
      }}
    >
      <div
        className="absolute inset-0"
        style={{ background: 'radial-gradient(ellipse at 50% 18%, #4d68b8 0%, #24386a 46%, #1a2d5c 100%)' }}
      />
      <motion.div
        className="absolute left-1/2 bottom-[16%] h-14 w-[78%] -translate-x-1/2 rounded-[100%]"
        style={{ background: 'rgba(245,166,35,0.55)', filter: 'blur(10px)' }}
        animate={{ opacity: [0.45, 0.8, 0.45], scaleX: [1, 1.04, 1] }}
        transition={{ repeat: Infinity, duration: 3.2, ease: 'easeInOut' }}
      />
      <div className="absolute left-1/2 bottom-[18%] h-16 w-[68%] -translate-x-1/2 rounded-[100%] border border-amber-200/25" />

      <div className="relative z-10 flex items-center justify-center gap-2 min-h-7 pt-3 px-3 flex-wrap">
        {isSuddenDeath && (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wider text-white" style={{ backgroundColor: T.red, fontFamily: 'var(--font-syne)' }}>
            SUDDEN DEATH
          </span>
        )}
        {!isSuddenDeath && isFinalClash && (
          <motion.span
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ repeat: Infinity, duration: 1.1 }}
            className="px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wider text-white"
            style={{ backgroundColor: T.red, fontFamily: 'var(--font-syne)' }}
          >
            FINAL CLASH
          </motion.span>
        )}
        <AnimatePresence mode="wait">
          {combo >= 2 ? (
            <motion.div
              key={`combo-${combo}`}
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.7, opacity: 0 }}
              className="px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wide"
              style={{
                backgroundColor: combo >= 4 ? T.red : T.amber,
                color: combo >= 4 ? '#ffffff' : T.ink,
                fontFamily: 'var(--font-syne)',
              }}
            >
              COMBO {combo}X · {combo >= 4 ? '+50%' : '+25%'}
            </motion.div>
          ) : !isFinalClash && !isSuddenDeath ? (
            <span className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: T.arenaMuted, fontFamily: 'var(--font-syne)' }}>
              Arena
            </span>
          ) : null}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {showImpact && event && (
          <motion.div
            key={`flash-${event.id}`}
            className="absolute inset-0 z-20 pointer-events-none"
            style={{ backgroundColor: impactColor }}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.38, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.32, delay: 0.28 }}
          />
        )}
      </AnimatePresence>

      <div className="relative z-10 flex items-end justify-between px-3 sm:px-8 pb-3 h-[calc(100%-2rem)]">
        <motion.div
          className="relative flex flex-col items-center w-[34%] max-w-[180px]"
          animate={myAnimate}
          transition={isPlayerAttacking || isUlt || isMiss || isEnemyAttacking ? strikeTransition : idleTransition}
        >
          <FighterSprite
            role={myFormasi}
            facing="right"
            stunned={isStunned}
            className="h-[18vh] w-auto max-w-full lg:h-52 drop-shadow-[0_12px_12px_rgba(0,0,0,0.45)]"
          />
          <span className="mt-1 text-[11px] font-black max-w-[120px] truncate" style={{ color: '#f4efe6', fontFamily: 'var(--font-syne)' }}>
            {myName || 'Kamu'}
          </span>
        </motion.div>

        <div className="relative flex-1 flex items-center justify-center h-24 pointer-events-none">
          <AnimatePresence>
            {showImpact && event && (
              <motion.svg
                key={`slash-${event.id}`}
                viewBox="0 0 120 120"
                className="absolute w-28 h-28 sm:w-36 sm:h-36"
                initial={{ scale: 0.2, opacity: 0, rotate: isEnemyAttacking ? 20 : -20 }}
                animate={{ scale: [0.2, 1.15, 1], opacity: [0, 1, 0], rotate: isEnemyAttacking ? [20, 0, 8] : [-20, 0, -8] }}
                transition={{ duration: 0.42, delay: 0.26, ease: 'easeOut' }}
              >
                <path d="M20 90 Q60 10 100 40" fill="none" stroke={impactColor} strokeWidth="8" strokeLinecap="round" />
                <path d="M28 78 Q60 28 92 48" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
              </motion.svg>
            )}
          </AnimatePresence>
          <AnimatePresence mode="popLayout">
            {event && event.type !== 'idle' && (
              <motion.div
                key={event.id}
                initial={{ scale: 0.4, opacity: 0, y: 10 }}
                animate={{ scale: isCrit || isUlt ? 1.2 : 1, opacity: 1, y: -8 }}
                exit={{ scale: 0.8, opacity: 0, y: -28 }}
                transition={{ type: 'spring', stiffness: 420, damping: 18, delay: showImpact ? 0.28 : 0 }}
                className="relative z-10 flex flex-col items-center text-center"
              >
                <span
                  className="font-black leading-none"
                  style={{
                    fontFamily: 'var(--font-syne)',
                    fontSize: isCrit || isUlt ? '32px' : '26px',
                    color: isHeal ? '#34d399' : isMiss ? T.red : impactColor,
                    textShadow: '0 3px 0 #000',
                  }}
                >
                  {hpText}
                </span>
                {event.label && (
                  <span className="mt-1 text-[10px] font-black px-2 py-0.5 rounded-full" style={{ backgroundColor: '#000', color: T.amber }}>
                    {event.label}
                  </span>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <motion.div
          className="relative flex flex-col items-center w-[34%] max-w-[180px]"
          animate={oppAnimate}
          transition={isEnemyAttacking || isPlayerAttacking || isUlt ? strikeTransition : { ...idleTransition, delay: 0.35 }}
        >
          <FighterSprite
            role={oppRole}
            facing="left"
            className="h-[18vh] w-auto max-w-full lg:h-52 drop-shadow-[0_12px_12px_rgba(0,0,0,0.45)]"
          />
          <span className="mt-1 text-[11px] font-black max-w-[120px] truncate" style={{ color: '#f4efe6', fontFamily: 'var(--font-syne)' }}>
            {oppName}
          </span>
        </motion.div>
      </div>
    </div>
  );
}
