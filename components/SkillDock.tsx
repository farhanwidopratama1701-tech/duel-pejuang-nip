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

  const skills = [
    {
      key: 's1',
      ready: canSkill1,
      onClick: onSkill1,
      glyph: '½',
      name: 'Coret',
      cost: '1',
      color: T.teal,
      ring: T.tealDark,
    },
    {
      key: 's2',
      ready: canSkill2,
      onClick: onSkill2,
      glyph: '↯',
      name: 'Lag',
      cost: '2',
      color: T.red,
      ring: T.redDark,
    },
    {
      key: 'ult',
      ready: canUltimate,
      onClick: onUltimate,
      glyph: '✦',
      name: 'Ult',
      cost: '4',
      color: T.amber,
      ring: T.amberDark,
    },
  ];

  return (
    <div className="flex items-center justify-between gap-3 px-1 py-1">
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-black uppercase tracking-[0.16em]" style={{ color: T.amber, fontFamily: 'var(--font-syne)' }}>
          Energi
        </span>
        <div className="flex gap-1">
          {Array.from({ length: MAX_ENERGY }).map((_, i) => (
            <motion.div
              key={i}
              className="w-3.5 h-3.5 rounded-full"
              style={{
                backgroundColor: i < energy ? T.amber : '#1a2d5c',
                boxShadow: i < energy ? `0 0 8px ${T.amber}` : 'inset 0 0 0 1px rgba(255,255,255,0.16)',
              }}
              animate={i < energy ? { scale: [1, 1.15, 1] } : { scale: 1 }}
              transition={i < energy ? { repeat: Infinity, duration: 1.4, delay: i * 0.12 } : {}}
            />
          ))}
        </div>
      </div>

      <div className="flex items-end gap-2">
        {skills.map((skill) => (
          <button
            key={skill.key}
            type="button"
            onClick={() => { if (skill.ready) skill.onClick(); }}
            disabled={!skill.ready}
            aria-label={`${skill.name}, ${skill.cost} energi`}
            className="flex flex-col items-center gap-1 disabled:cursor-not-allowed cursor-pointer"
          >
            <motion.span
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center font-black text-lg"
              style={{
                backgroundColor: skill.ready ? skill.color : '#1a2d5c',
                color: skill.ready && skill.key === 'ult' ? T.ink : '#ffffff',
                boxShadow: skill.ready ? `0 0 0 3px ${skill.ring}, 0 8px 16px rgba(0,0,0,0.35)` : 'inset 0 0 0 2px rgba(255,255,255,0.08)',
                opacity: skill.ready ? 1 : 0.45,
                fontFamily: 'var(--font-syne)',
              }}
              animate={skill.ready && skill.key === 'ult' ? { scale: [1, 1.06, 1] } : { scale: 1 }}
              transition={skill.ready && skill.key === 'ult' ? { repeat: Infinity, duration: 1.2 } : {}}
              whileTap={skill.ready ? { scale: 0.92 } : {}}
            >
              {skill.glyph}
            </motion.span>
            <span className="text-[10px] font-black leading-none" style={{ color: '#d9d3c8', fontFamily: 'var(--font-syne)' }}>
              {skill.name} · {skill.cost}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
