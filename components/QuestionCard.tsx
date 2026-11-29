'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Question } from '@/lib/types';
import { THEME as T } from '@/lib/theme';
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
  selectedOption?: string | null;
  isSuddenDeath?: boolean;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E'] as const;

const KATEGORI_TAG: Record<string, { bg: string; fg: string }> = {
  TWK: { bg: T.teal, fg: '#ffffff' },
  TIU: { bg: T.red, fg: '#ffffff' },
  TKP: { bg: T.amber, fg: T.ink },
};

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
  selectedOption = null,
  isSuddenDeath = false,
}: QuestionCardProps) {
  const timerPct = (timeLeft / 20) * 100;
  const isPanic = timeLeft <= 5 && timeLeft > 0 && !selectedOption;
  const isWarn = timeLeft <= 10 && !isPanic;
  const timerColor = isPanic ? T.red : isWarn ? T.amber : T.teal;
  const katStyle = KATEGORI_TAG[question.kategori] ?? { bg: T.ink, fg: '#ffffff' };

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={question.id}
        className="relative p-4 w-full overflow-hidden"
        style={{
          backgroundColor: T.paper,
          border: `2px solid ${isPanic || isSuddenDeath ? T.red : T.ink}`,
          borderRadius: '18px',
          boxShadow: `4px 4px 0 0 ${isPanic || isSuddenDeath ? T.red : '#000000'}`,
        }}
        initial={{ scale: 0.97, opacity: 0, y: 10 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.97, opacity: 0, y: -10 }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      >
        {/* Panic red vignette overlay */}
        <AnimatePresence>
          {isPanic && (
            <motion.div
              className="absolute inset-0 pointer-events-none z-10"
              style={{
                borderRadius: '16px',
                boxShadow: 'inset 0 0 24px 6px rgba(230,51,41,0.28)',
              }}
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.4, 1, 0.4] }}
              exit={{ opacity: 0 }}
              transition={{ repeat: Infinity, duration: 0.65 }}
            />
          )}
        </AnimatePresence>

        {/* Sabotage overlay */}
        {isSabotaged && <SabotageModal onDismiss={onSabotageCleared} />}

        {/* Stun overlay */}
        {isStunned && (
          <div
            className="absolute inset-0 z-40 flex flex-col items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'rgba(230,51,41,0.92)' }}
          >
            <p
              className="text-white font-black text-3xl tracking-wider"
              style={{ fontFamily: 'var(--font-syne)' }}
            >
              STUNNED!
            </p>
            <p className="text-white/90 text-lg font-black mt-1" style={{ fontFamily: 'var(--font-syne)' }}>
              {stunSecondsLeft}s
            </p>
          </div>
        )}

        {/* Header */}
        <div className="relative z-10 flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-2">
            <span
              className="text-[11px] font-black px-2 py-0.5 rounded-md uppercase"
              style={{ backgroundColor: katStyle.bg, color: katStyle.fg, fontFamily: 'var(--font-syne)' }}
            >
              {question.kategori}
            </span>
            {isSuddenDeath && (
              <span
                className="text-[10px] font-black px-2 py-0.5 rounded-md uppercase text-white"
                style={{ backgroundColor: T.red, fontFamily: 'var(--font-syne)' }}
              >
                SUDDEN DEATH
              </span>
            )}
            <span className="text-xs font-bold truncate max-w-[140px]" style={{ color: T.muted }}>
              {question.subkategori}
            </span>
          </div>
          <span
            className="text-xs font-black tabular-nums"
            style={{ color: T.ink, fontFamily: 'var(--font-syne)' }}
          >
            {questionNumber}/{totalQuestions}
          </span>
        </div>

        {/* Timer */}
        <div className="mb-3 relative z-10">
          <div className="flex justify-between items-baseline mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: T.muted }}>
              Sisa Waktu
            </span>
            <AnimatePresence mode="popLayout">
              <motion.span
                key={timeLeft}
                className="font-black tabular-nums leading-none"
                style={{
                  fontFamily: 'var(--font-syne)',
                  color: timerColor,
                  fontSize: isPanic ? '24px' : '15px',
                }}
                initial={isPanic ? { scale: 1.35, opacity: 0.6 } : { scale: 1 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.85, opacity: 0 }}
                transition={{ duration: 0.14 }}
              >
                {timeLeft}s
              </motion.span>
            </AnimatePresence>
          </div>
          <div
            className="w-full h-2.5 rounded-full overflow-hidden"
            style={{ backgroundColor: T.line, border: `1.5px solid ${T.ink}` }}
          >
            <motion.div
              className="h-full"
              style={{ backgroundColor: timerColor }}
              animate={{ width: `${timerPct}%` }}
              transition={{ duration: 0.9, ease: 'linear' }}
            />
          </div>
        </div>

        {/* Question text */}
        <p className="relative z-10 font-bold text-sm leading-relaxed mb-3.5" style={{ color: T.ink }}>
          {question.pertanyaan}
        </p>

        {/* Options — Tactile solid push buttons + instant answer reveal */}
        <div className={`relative z-10 flex flex-col gap-2 ${isLocked ? 'pointer-events-none' : ''}`}>
          {OPTION_KEYS.filter((k) =>
            question.pilihan[k] !== undefined && !hiddenOptions.includes(k)
          ).map((key) => {
            const isRevealed = Boolean(selectedOption);
            const isChosen = selectedOption === key;
            const isTkp = question.kategori === 'TKP' && question.tkpScores;
            const tkpVal = isTkp ? question.tkpScores![key] : 0;
            const isCorrectKey = !isTkp && question.jawaban === key;

            let bgColor = '#ffffff';
            let textColor: string = T.ink;
            let borderColor: string = T.ink;
            let badgeBg: string = T.paper;
            let badgeText: string = T.ink;
            let statusTag: string | null = null;
            let dim = false;

            if (isRevealed) {
              if (isTkp) {
                if (isChosen) {
                  bgColor = tkpVal >= 4 ? T.teal : T.amber;
                  textColor = tkpVal >= 4 ? '#ffffff' : T.ink;
                  borderColor = tkpVal >= 4 ? T.tealDark : T.amberDark;
                  badgeBg = 'rgba(0,0,0,0.16)';
                  badgeText = textColor;
                  statusTag = `${tkpVal}/5`;
                } else {
                  dim = true;
                }
              } else {
                if (isCorrectKey) {
                  bgColor = T.teal;
                  textColor = '#ffffff';
                  borderColor = T.tealDark;
                  badgeBg = 'rgba(255,255,255,0.22)';
                  badgeText = '#ffffff';
                  statusTag = 'BENAR';
                } else if (isChosen) {
                  bgColor = T.red;
                  textColor = '#ffffff';
                  borderColor = T.redDark;
                  badgeBg = 'rgba(255,255,255,0.22)';
                  badgeText = '#ffffff';
                  statusTag = 'SALAH';
                } else {
                  dim = true;
                }
              }
            }

            return (
              <motion.button
                key={key}
                onClick={() => !isLocked && !isStunned && !isSabotaged && onAnswer(key)}
                disabled={isLocked || isStunned || isSabotaged}
                className={`group flex items-center gap-3 w-full text-left px-3.5 py-2.5 font-semibold text-sm transition-colors cursor-pointer ${
                  dim ? 'opacity-45' : ''
                }`}
                style={{
                  backgroundColor: bgColor,
                  color: textColor,
                  border: `2px solid ${borderColor}`,
                  borderRadius: '12px',
                  boxShadow: isRevealed && (isChosen || isCorrectKey)
                    ? `0 0 0 0 ${borderColor}`
                    : `2px 2px 0 0 ${borderColor}`,
                }}
                whileTap={!isLocked && !isStunned && !isSabotaged ? { x: 2, y: 2, boxShadow: '0 0 0 0' } : undefined}
              >
                <span
                  className="w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs flex-shrink-0"
                  style={{
                    backgroundColor: badgeBg,
                    color: badgeText,
                    border: `1.5px solid ${isRevealed && (isChosen || isCorrectKey) ? 'transparent' : T.ink}`,
                    fontFamily: 'var(--font-syne)',
                  }}
                >
                  {key}
                </span>
                <span className="leading-snug flex-1">{question.pilihan[key]}</span>
                {statusTag && (
                  <span
                    className="text-[10px] font-black px-2 py-0.5 rounded uppercase flex-shrink-0"
                    style={{
                      backgroundColor: 'rgba(0,0,0,0.2)',
                      color: textColor,
                      fontFamily: 'var(--font-syne)',
                    }}
                  >
                    {statusTag}
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
