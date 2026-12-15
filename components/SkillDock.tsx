'use client';

import { motion } from 'framer-motion';
import { Scissors, WifiOff, Shield, HeartHandshake, Crown, Zap } from 'lucide-react';
import type { Formasi } from '@/lib/types';
import { useReducedMotion } from '@/lib/useReducedMotion';

interface SkillDockProps {
  energy: number;
  formasi?: Formasi;
  onSkill1: () => void;
  onSkill2: () => void;
  onUltimate: () => void;
  disabled: boolean;
  alreadyHidden?: boolean;
}

const ROLE_SKILL2_UI: Record<
  Formasi,
  { label: string; hint: string; bgClass: string; Icon: typeof WifiOff }
> = {
  cumlaude: {
    label: 'Serang Lag',
    hint: '2 En · +15 DMG',
    bgClass: 'bg-rose-500 hover:bg-rose-400 border-rose-700 text-white',
    Icon: WifiOff,
  },
  umum: {
    label: 'Perisai BKN',
    hint: '2 En · +18 HP',
    bgClass: 'bg-indigo-500 hover:bg-indigo-400 border-indigo-700 text-white',
    Icon: Shield,
  },
  daerah: {
    label: 'Harmoni Tim',
    hint: '2 En · +22 HP',
    bgClass: 'bg-emerald-500 hover:bg-emerald-400 border-emerald-700 text-white',
    Icon: HeartHandshake,
  },
};

const MAX_ENERGY = 4;

export default function SkillDock({
  energy,
  formasi = 'umum',
  onSkill1,
  onSkill2,
  onUltimate,
  disabled,
  alreadyHidden = false,
}: SkillDockProps) {
  const prefersReducedMotion = useReducedMotion();
  const canSkill1 = energy >= 1 && !disabled && !alreadyHidden;
  const canSkill2 = energy >= 2 && !disabled;
  const canUltimate = energy >= 4 && !disabled;
  const skill2Meta = ROLE_SKILL2_UI[formasi];
  const Skill2Icon = skill2Meta.Icon;

  return (
    <div className="bg-[#131c31] border border-slate-800 rounded-2xl p-3">
      {/* Energy orbs */}
      <div className="flex items-center justify-between mb-2.5 px-1">
        <span className="inline-flex items-center gap-1 font-display font-extrabold text-[11px] uppercase tracking-wider text-amber-400">
          <Zap className="w-3.5 h-3.5 fill-amber-400" />
          Energi Skill
        </span>
        <div className="flex gap-1.5">
          {Array.from({ length: MAX_ENERGY }).map((_, i) => (
            <motion.div
              key={i}
              className={`w-5 h-5 sm:w-4 sm:h-4 rounded-full border-2 ${
                i < energy
                  ? 'bg-amber-400 border-amber-200'
                  : 'bg-slate-900 border-slate-700'
              }`}
              animate={i < energy && !prefersReducedMotion ? { scale: [1, 1.12, 1] } : { scale: 1 }}
              transition={
                i < energy && !prefersReducedMotion
                  ? { repeat: Infinity, duration: 1.4, ease: 'easeInOut', delay: i * 0.12 }
                  : {}
              }
            />
          ))}
        </div>
      </div>

      {/* 3 Tactile Skill Buttons */}
      <div className="grid grid-cols-3 gap-2">
        <motion.button
          onClick={() => { if (canSkill1) onSkill1(); }}
          disabled={!canSkill1}
          aria-disabled={!canSkill1}
          whileTap={canSkill1 ? { y: 3 } : undefined}
          className={`relative overflow-hidden flex flex-col items-center gap-0.5 py-2.5 px-2 rounded-xl border-b-4 font-display font-black text-xs transition-all ${
            canSkill1
              ? 'bg-gradient-to-b from-sky-400 to-sky-600 hover:from-sky-300 hover:to-sky-500 border-sky-800 text-white shadow-[0_0_14px_rgba(56,189,248,0.28)] cursor-pointer active:border-b-0'
              : 'bg-slate-800/70 border-slate-900 text-slate-500 opacity-50 cursor-not-allowed'
          }`}
        >
          <span className="w-7 h-7 rounded-lg bg-black/20 border border-white/15 flex items-center justify-center mb-0.5">
            <Scissors className="w-4 h-4" />
          </span>
          <span>Coret 2</span>
          <span className="text-[10px] font-bold opacity-90">1 Energi</span>
        </motion.button>

        <motion.button
          onClick={() => { if (canSkill2) onSkill2(); }}
          disabled={!canSkill2}
          aria-disabled={!canSkill2}
          whileTap={canSkill2 ? { y: 3 } : undefined}
          className={`relative overflow-hidden flex flex-col items-center gap-0.5 py-2.5 px-2 rounded-xl border-b-4 font-display font-black text-xs transition-all ${
            canSkill2
              ? `${skill2Meta.bgClass} shadow-md cursor-pointer active:border-b-0`
              : 'bg-slate-800/70 border-slate-900 text-slate-500 opacity-50 cursor-not-allowed'
          }`}
        >
          <span className="w-7 h-7 rounded-lg bg-black/20 border border-white/15 flex items-center justify-center mb-0.5">
            <Skill2Icon className="w-4 h-4" />
          </span>
          <span>{skill2Meta.label}</span>
          <span className="text-[10px] font-bold opacity-90">{skill2Meta.hint}</span>
        </motion.button>

        <motion.button
          onClick={() => { if (canUltimate) onUltimate(); }}
          disabled={!canUltimate}
          aria-disabled={!canUltimate}
          whileTap={canUltimate ? { y: 3 } : undefined}
          animate={canUltimate && !prefersReducedMotion ? { scale: [1, 1.03, 1] } : { scale: 1 }}
          transition={canUltimate && !prefersReducedMotion ? { repeat: Infinity, duration: 1.5, ease: 'easeInOut' } : {}}
          className={`relative overflow-hidden flex flex-col items-center gap-0.5 py-2.5 px-2 rounded-xl border-b-4 font-display font-black text-xs transition-all ${
            canUltimate
              ? 'bg-gradient-to-b from-amber-300 to-amber-500 hover:from-amber-200 hover:to-amber-400 border-amber-700 text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.45)] cursor-pointer active:border-b-0'
              : 'bg-slate-800/70 border-slate-900 text-slate-500 opacity-50 cursor-not-allowed'
          }`}
        >
          <span className="w-7 h-7 rounded-lg bg-black/15 border border-black/15 flex items-center justify-center mb-0.5">
            <Crown className="w-4 h-4" />
          </span>
          <span>Jalur Dalam</span>
          <span className="text-[10px] font-bold opacity-90">4 Energi</span>
        </motion.button>
      </div>
    </div>
  );
}
