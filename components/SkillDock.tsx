'use client';

import { motion } from 'framer-motion';
import { Scissors, WifiOff, Crown, Zap } from 'lucide-react';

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
              className={`w-4 h-4 rounded-full border-2 ${
                i < energy
                  ? 'bg-amber-400 border-amber-200'
                  : 'bg-slate-900 border-slate-700'
              }`}
              animate={i < energy ? { scale: [1, 1.12, 1] } : { scale: 1 }}
              transition={
                i < energy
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
          className={`flex flex-col items-center gap-0.5 py-2.5 px-2 rounded-xl border-b-4 font-display font-black text-xs transition-all ${
            canSkill1
              ? 'bg-sky-500 hover:bg-sky-400 border-sky-700 text-white cursor-pointer active:border-b-0'
              : 'bg-slate-800/70 border-slate-900 text-slate-500 opacity-50 cursor-not-allowed'
          }`}
        >
          <Scissors className="w-4 h-4" />
          <span>Coret 2</span>
          <span className="text-[10px] font-bold opacity-85">1 Energi</span>
        </motion.button>

        <motion.button
          onClick={() => { if (canSkill2) onSkill2(); }}
          disabled={!canSkill2}
          aria-disabled={!canSkill2}
          whileTap={canSkill2 ? { y: 3 } : undefined}
          className={`flex flex-col items-center gap-0.5 py-2.5 px-2 rounded-xl border-b-4 font-display font-black text-xs transition-all ${
            canSkill2
              ? 'bg-rose-500 hover:bg-rose-400 border-rose-700 text-white cursor-pointer active:border-b-0'
              : 'bg-slate-800/70 border-slate-900 text-slate-500 opacity-50 cursor-not-allowed'
          }`}
        >
          <WifiOff className="w-4 h-4" />
          <span>Server Lag</span>
          <span className="text-[10px] font-bold opacity-85">2 Energi</span>
        </motion.button>

        <motion.button
          onClick={() => { if (canUltimate) onUltimate(); }}
          disabled={!canUltimate}
          aria-disabled={!canUltimate}
          whileTap={canUltimate ? { y: 3 } : undefined}
          animate={canUltimate ? { scale: [1, 1.03, 1] } : { scale: 1 }}
          transition={canUltimate ? { repeat: Infinity, duration: 1.5, ease: 'easeInOut' } : {}}
          className={`flex flex-col items-center gap-0.5 py-2.5 px-2 rounded-xl border-b-4 font-display font-black text-xs transition-all ${
            canUltimate
              ? 'bg-amber-400 hover:bg-amber-300 border-amber-600 text-slate-950 cursor-pointer active:border-b-0'
              : 'bg-slate-800/70 border-slate-900 text-slate-500 opacity-50 cursor-not-allowed'
          }`}
        >
          <Crown className="w-4 h-4" />
          <span>Jalur Dalam</span>
          <span className="text-[10px] font-bold opacity-85">4 Energi</span>
        </motion.button>
      </div>
    </div>
  );
}
