'use client';

import { motion } from 'framer-motion';
import { Clock } from 'lucide-react';
import { formatCountdown } from '@/lib/tryoutLogic';
import { EXAM_DURATION_SECONDS } from '@/lib/tryoutTypes';

interface TryoutTimerBarProps {
  timeLeftSeconds: number;
  totalSeconds?: number;
  answeredCount: number;
  totalQuestions: number;
  modeLabel?: string;
}

export default function TryoutTimerBar({
  timeLeftSeconds,
  totalSeconds = EXAM_DURATION_SECONDS,
  answeredCount,
  totalQuestions,
  modeLabel,
}: TryoutTimerBarProps) {
  const safeTotal = Math.max(1, totalSeconds);
  const pct = Math.max(0, Math.min(100, (timeLeftSeconds / safeTotal) * 100));
  const warningThreshold = Math.min(10 * 60, Math.round(safeTotal * 0.25));
  const dangerThreshold = Math.min(3 * 60, Math.round(safeTotal * 0.1));
  const isWarning = timeLeftSeconds <= warningThreshold;
  const isDanger = timeLeftSeconds <= dangerThreshold;
  const isShake = timeLeftSeconds <= 60 && timeLeftSeconds > 0; // < 1 menit

  const barColor = isDanger
    ? 'bg-rose-500'
    : isWarning
    ? 'bg-amber-400'
    : 'bg-emerald-500';

  return (
    <motion.div
      className="bg-[#11192c] border-b border-slate-800 px-3 sm:px-4 py-2 flex-shrink-0"
      animate={isShake ? { x: [-2, 2, -2, 2, 0] } : { x: 0 }}
      transition={isShake ? { duration: 0.3, ease: 'easeInOut', repeat: Infinity, repeatDelay: 0.7 } : {}}
    >
      <div className="flex items-center justify-between mb-1">
        {/* Timer */}
        <motion.div
          className={`flex items-center gap-1.5 font-display font-black text-lg sm:text-xl tabular-nums ${
            isDanger ? 'text-rose-400' : isWarning ? 'text-amber-400' : 'text-white'
          }`}
          animate={isDanger ? { scale: [1, 1.05, 1] } : { scale: 1 }}
          transition={{ repeat: isDanger ? Infinity : 0, duration: 0.6 }}
        >
          <Clock className="w-5 h-5 flex-shrink-0" />
          {formatCountdown(timeLeftSeconds)}
        </motion.div>

        {/* Progress soal */}
        <div className="flex items-center gap-2 text-sm font-bold text-slate-400 tabular-nums">
          {modeLabel && (
            <span className="hidden sm:inline-block rounded-lg border border-slate-700 bg-[#18233d] px-2 py-0.5 text-[11px] font-extrabold text-sky-300">
              {modeLabel}
            </span>
          )}
          <span>
            <span className="text-white font-black">{answeredCount}</span>
            <span>/{totalQuestions} dijawab</span>
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-full h-2 bg-slate-800 rounded-full border border-slate-700/80 overflow-hidden">
        <motion.div
          className={`h-full rounded-full transition-colors duration-500 ${barColor}`}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: 'linear' }}
        />
      </div>

      {/* Warning text */}
      {isWarning && (
        <motion.p
          className={`text-xs font-bold mt-1 text-center ${isDanger ? 'text-rose-400' : 'text-amber-300'}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          {isDanger ? '⚠️ Waktu hampir habis!' : '⏳ Sisa waktu < 10 menit'}
        </motion.p>
      )}
    </motion.div>
  );
}
