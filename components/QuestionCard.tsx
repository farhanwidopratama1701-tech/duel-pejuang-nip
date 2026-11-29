'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Question } from '@/lib/types';
import SabotageModal from './SabotageModal';

interface QuestionCardProps {
  question: Question;
  timeLeft: number;
  questionNumber: number;
  totalQuestions: number;
  onAnswer: (option: string) => void;
  hiddenOptions?: string[];
  isStunned: boolean;
  stunSecondsLeft: number;
  isSabotaged: boolean;
  onSabotageCleared: () => void;
  isLocked?: boolean;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E'] as const;

const KATEGORI_COLORS: Record<string, string> = {
  TWK: 'bg-blue-500 text-white',
  TIU: 'bg-orange-500 text-white',
  TKP: 'bg-emerald-500 text-white',
};

const OPTION_BG = [
  'bg-pink-100 hover:bg-pink-200',
  'bg-sky-100 hover:bg-sky-200',
  'bg-lime-100 hover:bg-lime-200',
  'bg-yellow-100 hover:bg-yellow-200',
  'bg-purple-100 hover:bg-purple-200',
];

export default function QuestionCard({
  question,
  timeLeft,
  questionNumber,
  totalQuestions,
  onAnswer,
  hiddenOptions = [],
  isStunned,
  stunSecondsLeft,
  isSabotaged,
  onSabotageCleared,
  isLocked = false,
}: QuestionCardProps) {
  const timerPct = (timeLeft / 20) * 100;
  const timerColor =
    timeLeft <= 5 ? 'bg-red-500' : timeLeft <= 10 ? 'bg-yellow-500' : 'bg-emerald-500';

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={question.id}
        className="relative bg-white rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] p-4 w-full"
        initial={{ scale: 0.85, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.85, opacity: 0, y: -20 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      >
        {/* Sabotage overlay */}
        {isSabotaged && <SabotageModal onDismiss={onSabotageCleared} />}

        {/* Stun overlay */}
        {isStunned && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-red-900/80 rounded-2xl">
            <motion.div
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ repeat: Infinity, duration: 0.5 }}
              className="text-5xl mb-2"
            >
              ⚡
            </motion.div>
            <p className="text-white font-black text-2xl">STUNNED!</p>
            <p className="text-red-200 text-lg font-bold">{stunSecondsLeft}s</p>
          </div>
        )}

        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className={`text-xs font-black px-2 py-0.5 rounded-lg ${KATEGORI_COLORS[question.kategori] ?? 'bg-slate-500 text-white'}`}>
              {question.kategori}
            </span>
            <span className="text-xs text-slate-600 font-semibold">{question.subkategori}</span>
          </div>
          <span className="text-xs font-bold text-slate-600">
            {questionNumber}/{totalQuestions}
          </span>
        </div>

        {/* Timer */}
        <div className="mb-3">
          <div className="flex justify-between text-xs font-bold text-slate-600 mb-1">
            <span>⏱ Waktu</span>
            <motion.span
              className={timeLeft <= 5 ? 'text-red-600' : ''}
              animate={timeLeft <= 5 ? { scale: [1, 1.2, 1] } : { scale: 1 }}
              transition={{ repeat: timeLeft <= 5 ? Infinity : 0, duration: 0.5 }}
            >
              {timeLeft}s
            </motion.span>
          </div>
          <div className="w-full h-2.5 bg-slate-200 rounded-full border border-slate-300 overflow-hidden">
            <motion.div
              className={`h-full rounded-full transition-colors duration-300 ${timerColor}`}
              animate={{ width: `${timerPct}%` }}
              transition={{ duration: 0.9, ease: 'linear' }}
            />
          </div>
        </div>

        {/* Question text */}
        <p className="font-bold text-slate-900 text-sm leading-relaxed mb-4">
          {question.pertanyaan}
        </p>

        {/* Options */}
        <div className={`flex flex-col gap-2 ${isLocked ? 'pointer-events-none' : ''}`}>
          {OPTION_KEYS.filter((k) =>
            question.pilihan[k] !== undefined && !hiddenOptions.includes(k)
          ).map((key, idx) => (
            <motion.button
              key={key}
              onClick={() => !isLocked && !isStunned && !isSabotaged && onAnswer(key)}
              disabled={isLocked || isStunned || isSabotaged}
              className={`flex items-start gap-3 w-full text-left px-4 py-3 rounded-xl border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] font-semibold text-sm text-slate-900 transition-all disabled:opacity-50 disabled:cursor-not-allowed active:translate-y-1 active:shadow-none ${OPTION_BG[idx]}`}
              whileTap={!isLocked && !isStunned && !isSabotaged ? { scale: 0.97 } : undefined}
            >
              <span className="font-black text-slate-700 flex-shrink-0 w-5">{key}.</span>
              <span>{question.pilihan[key]}</span>
            </motion.button>
          ))}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
