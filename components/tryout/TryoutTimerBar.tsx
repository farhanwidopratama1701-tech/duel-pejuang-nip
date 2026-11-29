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
}

export default function TryoutTimerBar({
  timeLeftSeconds,
  totalSeconds = EXAM_DURATION_SECONDS,
  answeredCount,
  totalQuestions,
}: TryoutTimerBarProps) {
  const pct      = Math.max(0, Math.min(100, (timeLeftSeconds / totalSeconds) * 100));
  const isWarning = timeLeftSeconds <= 10 * 60;
  const isDanger  = timeLeftSeconds <= 3 * 60;
  const isShake   = timeLeftSeconds <= 60 && timeLeftSeconds > 0; // < 1 menit

  const barColor = isDanger
    ? 'bg-red-500'
    : isWarning
    ? 'bg-orange-400'
    : 'bg-emerald-500';

  return (
    <motion.div
      className="bg-white border-b-2 border-slate-900 shadow-[0_3px_0px_0px_#0f172a] px-4 py-2"
      animate={isShake ? { x: [-2, 2, -2, 2, 0] } : { x: 0 }}
      transition={isShake ? { duration: 0.3, ease: 'easeInOut', repeat: Infinity, repeatDelay: 0.7 } : {}}
    >
      <div className="flex items-center justify-between mb-1.5">
        {/* Timer */}
        <motion.div
          className={`flex items-center gap-1.5 font-black text-xl tabular-nums ${
            isDanger ? 'text-red-600' : isWarning ? 'text-orange-500' : 'text-slate-900'
          }`}
          animate={isDanger ? { scale: [1, 1.05, 1] } : { scale: 1 }}
          transition={{ repeat: isDanger ? Infinity : 0, duration: 0.6 }}
        >
          <Clock className="w-5 h-5 flex-shrink-0" />
          {formatCountdown(timeLeftSeconds)}
        </motion.div>

        {/* Progress soal */}
        <div className="text-sm font-bold text-slate-600">
          <span className="text-slate-900 font-black">{answeredCount}</span>
          <span className="text-slate-400">/{totalQuestions} dijawab</span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-full h-2 bg-slate-200 rounded-full border border-slate-300 overflow-hidden">
        <motion.div
          className={`h-full rounded-full transition-colors duration-500 ${barColor}`}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: 'linear' }}
        />
      </div>

      {/* Warning text */}
      {isWarning && (
        <motion.p
          className={`text-xs font-bold mt-1 text-center ${isDanger ? 'text-red-600' : 'text-orange-500'}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          {isDanger ? '⚠️ Waktu hampir habis!' : '⏳ Sisa waktu < 10 menit'}
        </motion.p>
      )}
    </motion.div>
  );
}
