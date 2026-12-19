'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Flag } from 'lucide-react';
import { formatSubkategori, getQuestionBadgeLabel } from '@/lib/gameLogic';
import { TryoutQuestion, AnswerSlot } from '@/lib/tryoutTypes';
import { FiguralDiagram, FiguralOptionText } from '../FiguralVisual';
import RichMathText, { renderMathInline } from '../RichMathText';

interface TryoutQuestionCardProps {
  question: TryoutQuestion;
  questionNumber: number;
  slot: AnswerSlot;
  onAnswer: (option: string) => void;
  onToggleFlag: () => void;
  direction: 'left' | 'right';
}

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E'] as const;

const KATEGORI_STYLE: Record<string, string> = {
  TWK: 'bg-primary-soft text-on-primary-soft',
  TIU: 'bg-warning-soft text-on-warning-soft',
  TKP: 'bg-success-soft text-on-success-soft',
};

export default function TryoutQuestionCard({
  question,
  questionNumber,
  slot,
  onAnswer,
  onToggleFlag,
  direction,
}: TryoutQuestionCardProps) {
  const isFlagged = slot.status === 'flagged';

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={question.id}
        initial={{ opacity: 0, x: direction === 'right' ? 40 : -40 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: direction === 'right' ? -40 : 40 }}
        transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
        className="bg-surface rounded-[24px] border border-line p-4 sm:p-6 w-full"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-3 sm:mb-4 gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${KATEGORI_STYLE[question.kategori] ?? 'bg-primary-soft text-on-primary-soft'}`}>
              {getQuestionBadgeLabel(question)}
            </span>
            {question.scoreScale === '1-4' && (
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-success-soft text-on-success-soft">
                Skala 1–4
              </span>
            )}
            <span className="text-xs font-medium text-ink-2">{formatSubkategori(question.subkategori)}</span>
          </div>
          <span className="text-xs font-semibold text-ink-2 tabular-nums flex-shrink-0">No. {questionNumber}</span>
        </div>

        {/* Pertanyaan & Diagram Figural SVG */}
        <div className="font-medium text-ink text-sm sm:text-base leading-relaxed mb-4">
          <RichMathText text={question.pertanyaan} />
        </div>
        {question.imageSrc && (
          <div className="mb-4 overflow-hidden rounded-[16px] border border-line bg-surface-2/40">
            <img
              src={question.imageSrc}
              alt={question.imageAlt || `Gambar soal ${question.id}`}
              className="block h-auto w-full max-h-[420px] object-contain"
              loading="lazy"
            />
          </div>
        )}
        <div className="mb-4 empty:hidden">
          <FiguralDiagram questionId={question.id} theme="light" />
        </div>

        {/* Pilihan */}
        <div className="flex flex-col gap-2.5 mb-5" role="radiogroup" aria-label="Pilihan Jawaban">
          {OPTION_KEYS.filter((k) => question.pilihan[k]).map((key) => {
            const isSelected = slot.answer === key;
            return (
              <motion.button
                key={key}
                type="button"
                onClick={() => onAnswer(key)}
                className={`flex items-start gap-3 w-full min-h-[52px] text-left px-4 py-3 rounded-[16px] border text-sm transition-colors duration-150 cursor-pointer ${
                  isSelected
                    ? 'border-2 border-primary bg-primary-soft/50 text-on-primary-soft font-semibold'
                    : 'border border-line bg-surface hover:bg-surface-2 text-ink font-medium'
                }`}
                whileTap={{ scale: 0.99 }}
              >
                {/* Radio indicator */}
                <div className={`flex-shrink-0 mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                  isSelected ? 'border-primary bg-primary' : 'border-line bg-surface'
                }`}>
                  {isSelected && <div className="w-2 h-2 rounded-full bg-on-primary" />}
                </div>
                <span className={`font-bold text-sm flex-shrink-0 ${isSelected ? 'text-primary' : 'text-ink-2'}`}>
                  {key}.
                </span>
                <span className="flex-1 leading-relaxed">
                  {question.subkategori?.toLowerCase().includes('figural') ? (
                    <FiguralOptionText text={question.pilihan[key]} subkategori={question.subkategori} theme="light" />
                  ) : (
                    renderMathInline(question.pilihan[key], `tryout-opt-${question.id}-${key}`)
                  )}
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Tombol Ragu-ragu */}
        <motion.button
          type="button"
          onClick={onToggleFlag}
          className={`flex items-center gap-2 px-4 min-h-[42px] py-2 rounded-full border font-semibold text-xs sm:text-sm transition-colors cursor-pointer ${
            isFlagged
              ? 'border-warning/50 bg-warning-soft text-on-warning-soft'
              : 'border-line bg-surface-2/60 text-ink-2 hover:bg-warning-soft/60 hover:text-on-warning-soft'
          }`}
          whileTap={{ scale: 0.97 }}
        >
          <Flag className={`w-4 h-4 ${isFlagged ? 'fill-warning text-warning' : ''}`} />
          {isFlagged ? 'Ditandai Ragu-ragu' : 'Tandai Ragu-ragu'}
        </motion.button>
      </motion.div>
    </AnimatePresence>
  );
}
