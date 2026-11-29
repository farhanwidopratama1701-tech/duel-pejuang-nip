'use client';

import { motion } from 'framer-motion';
import { Zap } from 'lucide-react';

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
    <div className="bg-slate-900/85 backdrop-blur-md rounded-2xl border-2 border-white/15 shadow-xl p-3">
      {/* Energy indicators */}
      <div className="flex items-center justify-center gap-2 mb-2.5">
        <span className="text-[11px] font-black uppercase tracking-wider text-amber-300">⚡ Energi Skill</span>
        <div className="flex gap-1.5">
          {Array.from({ length: MAX_ENERGY }).map((_, i) => (
            <motion.div
              key={i}
              className={`w-5 h-5 rounded-full border-2 transition-colors ${
                i < energy
                  ? 'bg-gradient-to-br from-yellow-300 to-amber-500 border-yellow-200 shadow-[0_0_8px_rgba(251,191,36,0.7)]'
                  : 'bg-slate-800 border-slate-600'
              }`}
              animate={i < energy ? { scale: [1, 1.15, 1] } : { scale: 1 }}
              transition={
                i < energy
                  ? { repeat: Infinity, duration: 1.4, ease: 'easeInOut', delay: i * 0.12 }
                  : {}
              }
            />
          ))}
        </div>
      </div>

      {/* Skill buttons */}
      <div className="grid grid-cols-3 gap-2">
        {/* Skill 1 */}
        <motion.button
          onClick={() => { if (canSkill1) onSkill1(); }}
          disabled={!canSkill1}
          aria-disabled={!canSkill1}
          className={`flex flex-col items-center gap-0.5 py-2.5 px-2 rounded-xl border-2 border-b-4 font-black text-xs transition-all duration-100 active:border-b-2 active:translate-y-[2px] ${
            canSkill1
              ? 'bg-orange-500 hover:bg-orange-400 border-orange-700 text-white cursor-pointer shadow-lg'
              : 'bg-slate-800/70 border-slate-700 text-slate-500 opacity-55 cursor-not-allowed'
          }`}
          animate={canSkill1 ? { scale: [1, 1.04, 1] } : { scale: 1 }}
          transition={canSkill1 ? { duration: 0.35 } : {}}
          whileTap={canSkill1 ? { scale: 0.95 } : {}}
        >
          <span className="text-lg">✂️</span>
          <span>Coret 2</span>
          <span className="text-yellow-200 font-bold text-[10px]">1⚡</span>
        </motion.button>

        {/* Skill 2 */}
        <motion.button
          onClick={() => { if (canSkill2) onSkill2(); }}
          disabled={!canSkill2}
          aria-disabled={!canSkill2}
          className={`flex flex-col items-center gap-0.5 py-2.5 px-2 rounded-xl border-2 border-b-4 font-black text-xs transition-all duration-100 active:border-b-2 active:translate-y-[2px] ${
            canSkill2
              ? 'bg-sky-500 hover:bg-sky-400 border-sky-700 text-white cursor-pointer shadow-lg'
              : 'bg-slate-800/70 border-slate-700 text-slate-500 opacity-55 cursor-not-allowed'
          }`}
          animate={canSkill2 ? { scale: [1, 1.04, 1] } : { scale: 1 }}
          transition={canSkill2 ? { duration: 0.35 } : {}}
          whileTap={canSkill2 ? { scale: 0.95 } : {}}
        >
          <span className="text-lg">🌐</span>
          <span>Server Sibuk</span>
          <span className="text-yellow-200 font-bold text-[10px]">2⚡</span>
        </motion.button>

        {/* Ultimate */}
        <motion.button
          onClick={() => { if (canUltimate) onUltimate(); }}
          disabled={!canUltimate}
          aria-disabled={!canUltimate}
          className={`flex flex-col items-center gap-0.5 py-2.5 px-2 rounded-xl border-2 border-b-4 font-black text-xs transition-all duration-100 active:border-b-2 active:translate-y-[2px] ${
            canUltimate
              ? 'bg-gradient-to-b from-amber-400 to-orange-500 border-orange-700 text-white cursor-pointer shadow-[0_0_16px_rgba(245,158,11,0.5)]'
              : 'bg-slate-800/70 border-slate-700 text-slate-500 opacity-55 cursor-not-allowed'
          }`}
          animate={canUltimate ? { scale: [1, 1.03, 1] } : { scale: 1 }}
          transition={canUltimate ? { repeat: Infinity, duration: 1.5, ease: 'easeInOut' } : {}}
          whileTap={canUltimate ? { scale: 0.95 } : {}}
        >
          <span className="text-lg">⭐</span>
          <span>Jalur Dalam</span>
          <span className="text-white font-bold text-[10px]">4⚡</span>
        </motion.button>
      </div>
    </div>
  );
}
