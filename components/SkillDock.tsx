'use client';

import { motion } from 'framer-motion';
import { THEME as T } from '@/lib/theme';

interface SkillDockProps {
  energy: number;
  onSkill1: () => void;
  onSkill2: () => void;
  onUltimate: () => void;
  disabled: boolean;
  alreadyHidden?: boolean;
}

const MAX_ENERGY = 4;

export default function SkillDock({
  energy,
  onSkill1,
  onSkill2,
  onUltimate,
  disabled,
  alreadyHidden = false,
}: SkillDockProps) {
  const canSkill1 = energy >= 1 && !disabled && !alreadyHidden;
  const canSkill2 = energy >= 2 && !disabled;
  const canUltimate = energy >= 4 && !disabled;

  return (
    <div
      className="p-3"
      style={{
        backgroundColor: T.arenaCard,
        border: `2px solid ${T.arenaLine}`,
        borderRadius: '14px',
      }}
    >
      {/* Energy indicators */}
      <div className="flex items-center justify-between mb-2.5 px-1">
        <span
          className="text-[11px] font-black uppercase tracking-wider"
          style={{ color: T.amber, fontFamily: 'var(--font-syne)' }}
        >
          Energi Skill
        </span>
        <div className="flex gap-1.5">
          {Array.from({ length: MAX_ENERGY }).map((_, i) => (
            <motion.div
              key={i}
              className="w-5 h-3 rounded-sm"
              style={{
                backgroundColor: i < energy ? T.amber : T.arenaBg,
                border: `1.5px solid ${i < energy ? '#ffffff' : T.arenaLine}`,
              }}
              animate={i < energy ? { scale: [1, 1.1, 1] } : { scale: 1 }}
              transition={
                i < energy
                  ? { repeat: Infinity, duration: 1.4, ease: 'easeInOut', delay: i * 0.12 }
                  : {}
              }
            />
          ))}
        </div>
      </div>

      {/* Skill buttons — Solid tactile */}
      <div className="grid grid-cols-3 gap-2">
        {/* Skill 1 */}
        <motion.button
          onClick={() => { if (canSkill1) onSkill1(); }}
          disabled={!canSkill1}
          aria-disabled={!canSkill1}
          className="flex flex-col items-center gap-0.5 py-2.5 px-2 font-black text-xs transition-opacity disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          style={{
            backgroundColor: canSkill1 ? T.teal : T.arenaBg,
            color: '#ffffff',
            border: `2px solid ${canSkill1 ? T.tealDark : T.arenaLine}`,
            borderRadius: '12px',
            boxShadow: canSkill1 ? `0 4px 0 0 ${T.tealDark}` : 'none',
          }}
          whileTap={canSkill1 ? { y: 4, boxShadow: '0 0 0 0' } : {}}
        >
          <span className="text-[11px] tracking-widest opacity-80" style={{ fontFamily: 'var(--font-syne)' }}>50:50</span>
          <span style={{ fontFamily: 'var(--font-syne)' }}>Coret 2</span>
          <span className="text-[10px] font-bold" style={{ color: T.amber }}>1 EN</span>
        </motion.button>

        {/* Skill 2 */}
        <motion.button
          onClick={() => { if (canSkill2) onSkill2(); }}
          disabled={!canSkill2}
          aria-disabled={!canSkill2}
          className="flex flex-col items-center gap-0.5 py-2.5 px-2 font-black text-xs transition-opacity disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          style={{
            backgroundColor: canSkill2 ? T.red : T.arenaBg,
            color: '#ffffff',
            border: `2px solid ${canSkill2 ? T.redDark : T.arenaLine}`,
            borderRadius: '12px',
            boxShadow: canSkill2 ? `0 4px 0 0 ${T.redDark}` : 'none',
          }}
          whileTap={canSkill2 ? { y: 4, boxShadow: '0 0 0 0' } : {}}
        >
          <span className="text-[11px] tracking-widest opacity-80" style={{ fontFamily: 'var(--font-syne)' }}>LAG</span>
          <span style={{ fontFamily: 'var(--font-syne)' }}>Server Sibuk</span>
          <span className="text-[10px] font-bold" style={{ color: T.amber }}>2 EN</span>
        </motion.button>

        {/* Ultimate */}
        <motion.button
          onClick={() => { if (canUltimate) onUltimate(); }}
          disabled={!canUltimate}
          aria-disabled={!canUltimate}
          className="flex flex-col items-center gap-0.5 py-2.5 px-2 font-black text-xs transition-opacity disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          style={{
            backgroundColor: canUltimate ? T.amber : T.arenaBg,
            color: canUltimate ? T.ink : '#ffffff',
            border: `2px solid ${canUltimate ? T.amberDark : T.arenaLine}`,
            borderRadius: '12px',
            boxShadow: canUltimate ? `0 4px 0 0 ${T.amberDark}` : 'none',
          }}
          animate={canUltimate ? { scale: [1, 1.03, 1] } : { scale: 1 }}
          transition={canUltimate ? { repeat: Infinity, duration: 1.5, ease: 'easeInOut' } : {}}
          whileTap={canUltimate ? { y: 4, boxShadow: '0 0 0 0' } : {}}
        >
          <span className="text-[11px] tracking-widest opacity-80" style={{ fontFamily: 'var(--font-syne)' }}>ULT</span>
          <span style={{ fontFamily: 'var(--font-syne)' }}>Jalur Dalam</span>
          <span className="text-[10px] font-black">4 EN</span>
        </motion.button>
      </div>
    </div>
  );
}
