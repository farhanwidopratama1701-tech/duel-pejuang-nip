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
    <div className="bg-white rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] p-3">
      {/* Energy indicators */}
      <div className="flex items-center justify-center gap-2 mb-3">
        <span className="text-xs font-black text-slate-700">⚡ ENERGI</span>
        <div className="flex gap-1.5">
          {Array.from({ length: MAX_ENERGY }).map((_, i) => (
            <motion.div
              key={i}
              className={`w-5 h-5 rounded-full border-2 border-slate-900 transition-colors ${
                i < energy ? 'bg-yellow-400' : 'bg-slate-200'
              }`}
              animate={i < energy ? { scale: [1, 1.18, 1] } : { scale: 1 }}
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
          className={`flex flex-col items-center gap-1 py-3 px-2 rounded-xl border-2 border-slate-900 font-black text-xs transition-all active:translate-y-1 active:shadow-none ${
            canSkill1
              ? 'bg-orange-400 hover:bg-orange-500 text-white shadow-[3px_3px_0px_0px_#0f172a] cursor-pointer'
              : 'bg-slate-200 text-slate-400 opacity-50 cursor-not-allowed shadow-none'
          }`}
          animate={canSkill1 ? { scale: [1, 1.06, 0.97, 1] } : { scale: 1 }}
          transition={canSkill1 ? { duration: 0.4, ease: [0.175, 0.885, 0.32, 1.275], times: [0, 0.4, 0.7, 1] } : {}}
          whileTap={canSkill1 ? { y: 2, scale: 0.94 } : {}}
        >
          <span className="text-lg">✂️</span>
          <span>Coret 2</span>
          <span className="text-yellow-200 font-bold">1⚡</span>
        </motion.button>

        {/* Skill 2 */}
        <motion.button
          onClick={() => { if (canSkill2) onSkill2(); }}
          disabled={!canSkill2}
          aria-disabled={!canSkill2}
          className={`flex flex-col items-center gap-1 py-3 px-2 rounded-xl border-2 border-slate-900 font-black text-xs transition-all active:translate-y-1 active:shadow-none ${
            canSkill2
              ? 'bg-blue-500 hover:bg-blue-600 text-white shadow-[3px_3px_0px_0px_#0f172a] cursor-pointer'
              : 'bg-slate-200 text-slate-400 opacity-50 cursor-not-allowed shadow-none'
          }`}
          animate={canSkill2 ? { scale: [1, 1.06, 0.97, 1] } : { scale: 1 }}
          transition={canSkill2 ? { duration: 0.4, ease: [0.175, 0.885, 0.32, 1.275], times: [0, 0.4, 0.7, 1] } : {}}
          whileTap={canSkill2 ? { y: 2, scale: 0.94 } : {}}
        >
          <span className="text-lg">🌐</span>
          <span>Server</span>
          <span>Sibuk</span>
          <span className="text-yellow-200 font-bold">2⚡</span>
        </motion.button>

        {/* Ultimate */}
        <motion.button
          onClick={() => { if (canUltimate) onUltimate(); }}
          disabled={!canUltimate}
          aria-disabled={!canUltimate}
          className={`flex flex-col items-center gap-1 py-3 px-2 rounded-xl border-2 border-slate-900 font-black text-xs transition-all active:translate-y-1 active:shadow-none ${
            canUltimate
              ? 'bg-gradient-to-b from-yellow-400 to-orange-500 text-white shadow-[3px_3px_0px_0px_#0f172a] cursor-pointer'
              : 'bg-slate-200 text-slate-400 opacity-50 cursor-not-allowed shadow-none'
          }`}
          animate={
            canUltimate
              ? {
                  boxShadow: [
                    '3px 3px 0px 0px #0f172a',
                    '3px 3px 16px 6px #f59e0b',
                    '3px 3px 0px 0px #0f172a',
                  ],
                  scale: [1, 1.03, 1],
                }
              : { boxShadow: 'none', scale: 1 }
          }
          transition={canUltimate ? { repeat: Infinity, duration: 1.6, ease: 'easeInOut' } : {}}
          whileTap={canUltimate ? { y: 2, scale: 0.95 } : {}}
        >
          <span className="text-lg">⭐</span>
          <span>Jalur</span>
          <span>Dalam</span>
          <span className="text-white font-bold">4⚡</span>
        </motion.button>
      </div>
    </div>
  );
}
