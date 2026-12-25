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
    ? 'bg-danger'
    : isWarning
    ? 'bg-warning'
    : 'bg-secondary';

  return (
    <motion.div
      className="bg-surface border-b border-line px-4 sm:px-6 py-3 flex-shrink-0"
      animate={isShake ? { x: [-2, 2, -2, 2, 0] } : { x: 0 }}
      transition={isShake ? { duration: 0.3, ease: 'easeInOut', repeat: Infinity, repeatDelay: 0.7 } : {}}
    >
      <div className="flex items-center justify-between mb-2">
        {/* Timer */}
        <motion.div
          className={`flex items-center gap-2 font-mono-tabular font-bold text-lg sm:text-xl px-3 py-1 rounded-md border border-[#172033] ${
            isDanger
              ? 'bg-danger-soft text-on-danger-soft'
              : isWarning
              ? 'bg-warning-soft text-on-warning-soft'
              : 'bg-secondary text-ink'
          }`}
          animate={isDanger ? { scale: [1, 1.04, 1] } : { scale: 1 }}
          transition={{ repeat: isDanger ? Infinity : 0, duration: 0.6 }}
        >
          <Clock className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
          {formatCountdown(timeLeftSeconds)}
        </motion.div>

        {/* Progress soal */}
        <div className="flex items-center gap-2.5 text-sm font-semibold text-ink-2 tabular-nums">
          {modeLabel && (
            <span className="hidden sm:inline-block rounded-full bg-primary-soft px-3 py-0.5 text-xs font-semibold text-on-primary-soft">
              {modeLabel}
            </span>
          )}
          <span>
            <span className="text-ink font-bold">{answeredCount}</span>
            <span>/{totalQuestions} dijawab</span>
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-full h-2 bg-surface-2 rounded-full overflow-hidden">
        <motion.div
          className={`h-full rounded-full transition-colors duration-500 ${barColor}`}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: 'linear' }}
        />
      </div>

      {/* Warning text */}
      {isWarning && (
        <motion.p
          className={`text-xs font-semibold mt-1.5 text-center ${isDanger ? 'text-danger' : 'text-on-warning-soft'}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          {isDanger ? 'Waktu hampir habis! Segera periksa jawabanmu.' : 'Sisa waktu kurang dari 10 menit'}
        </motion.p>
      )}
    </motion.div>
  );
}
