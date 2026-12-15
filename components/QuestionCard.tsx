'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Question } from '@/lib/types';
import { formatSubkategori, getBestTkpOption } from '@/lib/gameLogic';
import SabotageModal from './SabotageModal';
import { FiguralDiagram, FiguralOptionText } from './FiguralVisual';
import { useReducedMotion } from '@/lib/useReducedMotion';

interface QuestionCardProps {
  question: Question;
  timeLeft: number;
  totalSeconds?: number;
  questionNumber: number;
  totalQuestions: number;
  onAnswer: (option: string) => void;
  hiddenOptions?: string[];
  isStunned: boolean;
  stunSecondsLeft: number;
  isSabotaged: boolean;
  onSabotageCleared: () => void;
  isLocked?: boolean;
  selectedOption?: string | null;
  isSuddenDeath?: boolean;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E'] as const;

const KATEGORI_BADGE: Record<string, string> = {
  TWK: 'bg-sky-500 text-white',
  TIU: 'bg-amber-500 text-slate-950',
  TKP: 'bg-emerald-500 text-white',
};

export default function QuestionCard({
  question,
  timeLeft,
  totalSeconds = 20,
  questionNumber,
  totalQuestions,
  onAnswer,
  hiddenOptions = [],
  isStunned,
  stunSecondsLeft,
  isSabotaged,
  onSabotageCleared,
  isLocked = false,
  selectedOption = null,
  isSuddenDeath = false,
}: QuestionCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const safeTotal = Math.max(1, totalSeconds);
  const timerPct = Math.max(0, Math.min(100, (timeLeft / safeTotal) * 100));
  const isPanic = timeLeft <= Math.min(5, Math.max(3, Math.floor(safeTotal * 0.25))) && timeLeft > 0 && !selectedOption;
  const isWarn = timeLeft <= Math.max(6, Math.round(safeTotal * 0.45)) && !isPanic;
  const timerBarColor = isPanic ? 'bg-red-500' : isWarn ? 'bg-amber-500' : 'bg-emerald-500';
  const bestTkpKey = question.kategori === 'TKP' ? getBestTkpOption(question) : null;
  const chosenTkpVal =
    selectedOption && question.kategori === 'TKP' && question.tkpScores
      ? (question.tkpScores[selectedOption as 'A' | 'B' | 'C' | 'D' | 'E'] ?? 0)
      : null;

  return (
    <motion.div
      key={question.id}
      className={`relative bg-white rounded-2xl border-2 border-b-4 p-3 sm:p-3.5 w-full overflow-hidden shadow-xl ${
        isPanic || isSuddenDeath ? 'border-red-400 border-b-red-600' : 'border-slate-200 border-b-slate-300'
      }`}
      initial={{ opacity: 0.72, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
    >
        {/* Panic red vignette overlay */}
        <AnimatePresence>
          {isPanic && !prefersReducedMotion && (
            <motion.div
              className="absolute inset-0 pointer-events-none z-10 rounded-2xl"
              style={{ boxShadow: 'inset 0 0 24px 6px rgba(239,68,68,0.22)' }}
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.4, 1, 0.4] }}
              exit={{ opacity: 0 }}
              transition={{ repeat: Infinity, duration: 0.65 }}
            />
          )}
          {isPanic && prefersReducedMotion && (
            <div
              className="absolute inset-0 pointer-events-none z-10 rounded-2xl"
              style={{ boxShadow: 'inset 0 0 24px 6px rgba(239,68,68,0.5)' }}
            />
          )}
        </AnimatePresence>

        {/* Sabotage overlay */}
        {isSabotaged && <SabotageModal onDismiss={onSabotageCleared} />}

        {/* Stun overlay */}
        {isStunned && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-red-600/95 rounded-2xl">
            <p className="font-display font-black text-white text-3xl tracking-tight">TERKENA STUN!</p>
            <p className="font-display font-black text-red-100 text-lg mt-1">{stunSecondsLeft}s</p>
          </div>
        )}

        {/* Header */}
        <div className="relative z-10 flex items-center justify-between mb-2.5 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`font-display text-[11px] font-black px-2 py-0.5 rounded-lg flex-shrink-0 ${
                KATEGORI_BADGE[question.kategori] ?? 'bg-slate-800 text-white'
              }`}
            >
              {question.kategori}
            </span>
            {isSuddenDeath && (
              <span className="font-display text-[10px] font-black px-2 py-0.5 rounded-lg bg-red-500 text-white flex-shrink-0">
                SUDDEN DEATH
              </span>
            )}
            <span className="text-xs font-bold text-muted-safe truncate">
              {formatSubkategori(question.subkategori)}
            </span>
          </div>
          <span className="font-display text-xs font-black text-slate-700 tabular-nums flex-shrink-0">
            {questionNumber}/{totalQuestions}
          </span>
        </div>

        {/* Timer */}
        <div className="mb-3 relative z-10">
          <div className="flex justify-between items-baseline mb-1">
            <span className="text-[11px] font-bold text-muted-safe">Sisa Waktu</span>
            <AnimatePresence mode="popLayout">
              <motion.span
                key={timeLeft}
                className={`font-display font-black tabular-nums leading-none ${
                  isPanic ? 'text-red-600 text-xl' : isWarn ? 'text-amber-600 text-sm' : 'text-emerald-600 text-sm'
                }`}
                initial={isPanic && !prefersReducedMotion ? { scale: 1.3, opacity: 0.6 } : { scale: 1 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.85, opacity: 0 }}
                transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.14 }}
              >
                {timeLeft}s
              </motion.span>
            </AnimatePresence>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
            <motion.div
              className={`h-full rounded-full transition-colors duration-300 ${timerBarColor}`}
              animate={{ width: `${timerPct}%` }}
              transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.9, ease: 'linear' }}
            />
          </div>
        </div>

        {/* Question text & optional Figural SVG diagram */}
        <p className="relative z-10 font-bold text-slate-900 text-[13px] sm:text-sm leading-snug sm:leading-relaxed mb-2.5 whitespace-pre-line">
          {question.pertanyaan}
        </p>
        {question.imageSrc && (
          <div className="relative z-10 mb-2.5 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <img
              src={question.imageSrc}
              alt={question.imageAlt || `Gambar soal ${question.id}`}
              className="block h-auto w-full max-h-[420px] object-contain"
              loading="lazy"
            />
          </div>
        )}
        <div className="relative z-10 mb-2.5 empty:hidden">
          <FiguralDiagram questionId={question.id} theme="light" />
        </div>

        {/* Options — Duolingo tactile 3D buttons + instant reveal */}
        <div className={`relative z-10 flex flex-col gap-1.5 ${isLocked ? 'pointer-events-none' : ''}`}>
          {OPTION_KEYS.filter((k) =>
            question.pilihan[k] !== undefined && !hiddenOptions.includes(k)
          ).map((key) => {
            const isRevealed = Boolean(selectedOption);
            const isChosen = selectedOption === key;
            const isTkp = question.kategori === 'TKP' && question.tkpScores;
            const tkpVal = isTkp ? question.tkpScores![key] : 0;
            const isCorrectKey = !isTkp && question.jawaban === key;

            let btnStyle = 'bg-white hover:bg-sky-50 border-slate-200 border-b-slate-300 text-slate-800';
            let keyStyle = 'bg-slate-100 text-slate-700 border-slate-200';
            let statusTag: string | null = null;

            if (isRevealed) {
              if (isTkp) {
                if (isChosen) {
                  btnStyle =
                    tkpVal >= 4
                      ? 'bg-emerald-500 border-emerald-700 text-white'
                      : 'bg-amber-400 border-amber-600 text-slate-950';
                  keyStyle = 'bg-black/15 border-transparent text-current';
                  statusTag = `${tkpVal}/5`;
                } else {
                  btnStyle = 'bg-slate-50 border-slate-200 text-slate-400 opacity-55';
                }
              } else if (isCorrectKey) {
                btnStyle = 'bg-emerald-500 border-emerald-700 text-white';
                keyStyle = 'bg-white/20 border-transparent text-white';
                statusTag = 'BENAR';
              } else if (isChosen) {
                btnStyle = 'bg-red-500 border-red-700 text-white';
                keyStyle = 'bg-white/20 border-transparent text-white';
                statusTag = 'SALAH';
              } else {
                btnStyle = 'bg-slate-50 border-slate-200 text-slate-400 opacity-55';
              }
            }

            return (
              <motion.button
                key={key}
                onClick={() => !isLocked && !isStunned && !isSabotaged && onAnswer(key)}
                disabled={isLocked || isStunned || isSabotaged}
                whileTap={!isLocked && !isStunned && !isSabotaged ? { y: 2 } : undefined}
                className={`flex items-center gap-2.5 w-full text-left px-3 py-1.5 sm:py-2 rounded-xl border-2 border-b-4 font-bold text-[13px] sm:text-sm transition-all cursor-pointer active:border-b-2 ${btnStyle}`}
              >
                <span
                  className={`w-7 h-7 rounded-lg border flex items-center justify-center font-display font-black text-xs flex-shrink-0 ${keyStyle}`}
                >
                  {key}
                </span>
                <span className="leading-snug flex-1">
                  <FiguralOptionText text={question.pilihan[key]} subkategori={question.subkategori} theme="light" />
                </span>
                {statusTag && (
                  <span className="font-display text-[10px] font-black px-2 py-0.5 rounded-md bg-black/20 flex-shrink-0">
                    {statusTag}
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>

        {/* 1-Line Instant Learning Feedback During Reveal */}
        {selectedOption && (
          <div
            className={`relative z-10 mt-2.5 rounded-xl px-3 py-1.5 text-[11px] sm:text-xs font-extrabold border ${
              question.kategori === 'TKP'
                ? chosenTkpVal === 5
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-amber-50 border-amber-300 text-amber-900'
                : selectedOption === question.jawaban
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-rose-50 border-rose-300 text-rose-800'
            }`}
          >
            {question.kategori === 'TKP'
              ? chosenTkpVal === 5
                ? `Top! Kamu dapat skor maksimal 5/5 (Opsi ${selectedOption}).`
                : `Skor kamu ${chosenTkpVal ?? 1}/5 · Pilihan terbaik poin 5 ada di Opsi ${bestTkpKey ?? '-'}.`
              : selectedOption === question.jawaban
                ? `Benar! Kunci jawaban ${question.jawaban}.`
                : `Kurang tepat · Kunci benarnya ${question.jawaban} (pembahasan lengkap tersedia di Bedah Soal).`}
          </div>
        )}
      </motion.div>
  );
}
