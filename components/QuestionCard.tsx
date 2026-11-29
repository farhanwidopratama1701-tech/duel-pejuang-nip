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

const OPTION_STYLES = [
  'bg-white hover:bg-indigo-50 border-slate-200 border-b-slate-300',
  'bg-white hover:bg-sky-50 border-slate-200 border-b-slate-300',
  'bg-white hover:bg-emerald-50 border-slate-200 border-b-slate-300',
  'bg-white hover:bg-amber-50 border-slate-200 border-b-slate-300',
  'bg-white hover:bg-purple-50 border-slate-200 border-b-slate-300',
];

const KEY_BADGE_STYLES = [
  'bg-indigo-100 text-indigo-700 border-indigo-300',
  'bg-sky-100 text-sky-700 border-sky-300',
  'bg-emerald-100 text-emerald-700 border-emerald-300',
  'bg-amber-100 text-amber-700 border-amber-300',
  'bg-purple-100 text-purple-700 border-purple-300',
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
  const isPanic = timeLeft <= 5 && timeLeft > 0;
  const isWarn = timeLeft <= 10 && !isPanic;
  const timerColor = isPanic ? 'bg-red-500' : isWarn ? 'bg-yellow-500' : 'bg-emerald-500';

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={question.id}
        className="relative bg-white rounded-2xl border-2 border-slate-200 border-b-4 border-b-slate-300 shadow-xl p-4 w-full overflow-hidden"
        initial={{ scale: 0.96, opacity: 0, y: 14 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.96, opacity: 0, y: -12 }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      >
        {/* Panic red vignette overlay */}
        <AnimatePresence>
          {isPanic && (
            <motion.div
              className="absolute inset-0 rounded-2xl pointer-events-none z-10"
              style={{
                boxShadow: 'inset 0 0 30px 10px rgba(239,68,68,0.35)',
              }}
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.5, 1, 0.5] }}
              exit={{ opacity: 0 }}
              transition={{ repeat: Infinity, duration: 0.7 }}
            />
          )}
        </AnimatePresence>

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

        {/* Timer — dramatic panic display */}
        <div className="mb-3 relative z-10">
          <div className="flex justify-between items-center mb-1">
            <span className="text-xs font-bold text-slate-500">⏱ Waktu</span>
            {/* Big panic number */}
            <AnimatePresence mode="popLayout">
              <motion.span
                key={timeLeft}
                className={`font-black tabular-nums transition-colors ${
                  isPanic ? 'text-red-600 text-2xl' : isWarn ? 'text-yellow-600 text-base' : 'text-slate-700 text-sm'
                }`}
                initial={isPanic ? { scale: 1.4, opacity: 0.6 } : { scale: 1 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                transition={{ duration: 0.15 }}
              >
                {timeLeft}s
              </motion.span>
            </AnimatePresence>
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
        <p className="relative z-10 font-bold text-slate-900 text-sm leading-relaxed mb-4">
          {question.pertanyaan}
        </p>

        {/* Options — Tactile 3D push buttons */}
        <div className={`relative z-10 flex flex-col gap-2 ${isLocked ? 'pointer-events-none' : ''}`}>
          {OPTION_KEYS.filter((k) =>
            question.pilihan[k] !== undefined && !hiddenOptions.includes(k)
          ).map((key, idx) => (
            <motion.button
              key={key}
              onClick={() => !isLocked && !isStunned && !isSabotaged && onAnswer(key)}
              disabled={isLocked || isStunned || isSabotaged}
              className={`group flex items-center gap-3 w-full text-left px-3.5 py-2.5 rounded-xl border-2 border-b-4 font-semibold text-sm text-slate-800 transition-all duration-100 disabled:opacity-50 disabled:cursor-not-allowed active:border-b-2 active:translate-y-[2px] ${OPTION_STYLES[idx]}`}
              whileHover={!isLocked && !isStunned && !isSabotaged ? { scale: 1.01 } : undefined}
              whileTap={!isLocked && !isStunned && !isSabotaged ? { scale: 0.985 } : undefined}
            >
              <span className={`w-7 h-7 rounded-lg border flex items-center justify-center font-black text-xs flex-shrink-0 transition-transform group-hover:scale-105 ${KEY_BADGE_STYLES[idx]}`}>
                {key}
              </span>
              <span className="leading-snug">{question.pilihan[key]}</span>
            </motion.button>
          ))}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
