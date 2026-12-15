'use client';

import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import type { Formasi } from '@/lib/types';
import { FORMASI_TO_ROLE, HERO_ROLE_META } from '@/lib/heroModels';

const HeroShowcaseScene = dynamic(() => import('./HeroShowcaseScene'));

export interface ActiveUltimateCutscene {
  id: number;
  formasi: Formasi;
  casterName: string;
  isEnemy: boolean;
  damage: number;
  heal?: number;
}

interface UltimateCutsceneOverlayProps {
  cutscene: ActiveUltimateCutscene;
}

const SPEED_LINES = [
  { top: '14%', delay: 0, width: '72%', opacity: 0.45 },
  { top: '26%', delay: 0.06, width: '88%', opacity: 0.35 },
  { top: '38%', delay: 0.03, width: '64%', opacity: 0.5 },
  { top: '54%', delay: 0.09, width: '92%', opacity: 0.4 },
  { top: '68%', delay: 0.04, width: '76%', opacity: 0.35 },
  { top: '81%', delay: 0.08, width: '84%', opacity: 0.45 },
];

export default function UltimateCutsceneOverlay({ cutscene }: UltimateCutsceneOverlayProps) {
  const role = FORMASI_TO_ROLE[cutscene.formasi];
  const meta = HERO_ROLE_META[role];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-tooltip flex items-center justify-center overflow-hidden bg-slate-950/92 backdrop-blur-sm select-none pointer-events-none"
    >
      {/* Top & bottom cinematic 2.39:1 letterbox bars */}
      <motion.div
        initial={{ y: '-100%' }}
        animate={{ y: 0 }}
        exit={{ y: '-100%' }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="absolute inset-x-0 top-0 h-12 sm:h-16 bg-black border-b border-white/10 z-sticky flex items-center justify-between px-5"
      >
        <span className="font-display text-[11px] font-black uppercase tracking-[0.28em] text-slate-300">
          ULTIMATE BURST
        </span>
        <span
          className={`text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
            cutscene.isEnemy
              ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
              : 'bg-sky-500/20 border-sky-400/50 text-sky-300'
          }`}
        >
          {cutscene.casterName}
        </span>
      </motion.div>

      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="absolute inset-x-0 bottom-0 h-12 sm:h-16 bg-black border-t border-white/10 z-sticky flex items-center justify-center gap-3 px-4"
      >
        <span className="font-display font-black text-base sm:text-xl text-amber-300">
          -{cutscene.damage} HP LAWAN
        </span>
        {cutscene.heal ? (
          <span className="font-display font-black text-sm sm:text-base text-emerald-300">
            · +{cutscene.heal} HP TIM
          </span>
        ) : null}
      </motion.div>

      {/* Radial glow & animated diagonal speed-lines */}
      <div
        className="absolute inset-0 opacity-45"
        style={{
          background: `radial-gradient(circle at 50% 48%, ${meta.ultColorHex}44 0%, transparent 64%)`,
        }}
      />

      <div className="absolute inset-0 -skew-y-6 overflow-hidden">
        {SPEED_LINES.map((line, index) => (
          <motion.div
            key={index}
            initial={{ x: cutscene.isEnemy ? '100%' : '-100%', opacity: 0 }}
            animate={{ x: cutscene.isEnemy ? '-120%' : '120%', opacity: [0, line.opacity, 0] }}
            transition={{
              duration: 0.62,
              delay: line.delay,
              repeat: Infinity,
              ease: 'linear',
            }}
            style={{
              top: line.top,
              width: line.width,
              backgroundColor: meta.ultColorHex,
            }}
            className="absolute h-[2px] rounded-full shadow-[0_0_12px_currentColor]"
          />
        ))}
      </div>

      {/* Center stage 3D Cut-in Camera + Skill Title Slam */}
      <div className="relative z-dropdown flex w-full max-w-2xl flex-col items-center justify-center px-4">
        <motion.div
          initial={{ scale: 0.82, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          className="relative w-64 h-64 sm:w-80 sm:h-80"
        >
          <HeroShowcaseScene
            formasi={cutscene.formasi}
            mode="cutscene"
            className="w-full h-full rounded-3xl"
          />
        </motion.div>

        <motion.div
          initial={{ scale: 1.35, y: 18, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          transition={{ duration: 0.26, delay: 0.08, ease: 'easeOut' }}
          className="mt-1 text-center"
        >
          <p
            className="font-display font-black text-2xl sm:text-4xl italic tracking-tight uppercase drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)]"
            style={{ color: meta.ultColorHex }}
          >
            {meta.ultTitle}
          </p>
          <p className="text-xs sm:text-sm font-bold text-slate-200 tracking-wide mt-1">
            {meta.ultSubtitle}
          </p>
        </motion.div>
      </div>
    </motion.div>
  );
}
