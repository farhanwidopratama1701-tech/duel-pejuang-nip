'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Flag } from 'lucide-react';
import { formatSubkategori, getQuestionBadgeLabel } from '@/lib/gameLogic';
import { TryoutQuestion, AnswerSlot } from '@/lib/tryoutTypes';
import { FiguralDiagram, FiguralOptionText } from '../FiguralVisual';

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
  TWK: 'bg-sky-500/20 border border-sky-400/40 text-sky-300',
  TIU: 'bg-amber-500/20 border border-amber-400/40 text-amber-300',
  TKP: 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300',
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
        initial={{ opacity: 0, x: direction === 'right' ? 60 : -60 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: direction === 'right' ? -60 : 60 }}
        transition={{ type: 'spring', stiffness: 300, damping: 28 }}
        className="bg-[#131c31] rounded-2xl border border-slate-800 p-3.5 sm:p-4 w-full"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-2.5 sm:mb-3 gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-[11px] font-black px-2 py-0.5 rounded-lg ${KATEGORI_STYLE[question.kategori]}`}>
              {getQuestionBadgeLabel(question)}
            </span>
            {question.scoreScale === '1-4' && (
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-emerald-200">
                Skala 1–4
              </span>
            )}
            <span className="text-xs font-bold text-slate-300">{formatSubkategori(question.subkategori)}</span>
          </div>
          <span className="text-xs font-extrabold text-slate-400 tabular-nums flex-shrink-0">No. {questionNumber}</span>
        </div>

        {/* Pertanyaan & Diagram Figural SVG */}
        <p className="font-semibold text-white text-sm sm:text-base leading-relaxed mb-3 sm:mb-4 whitespace-pre-wrap">
          {question.pertanyaan}
        </p>
        {question.imageSrc && (
          <div className="mb-3 sm:mb-4 overflow-hidden rounded-xl border border-slate-700 bg-slate-950/40">
            <img
              src={question.imageSrc}
              alt={question.imageAlt || `Gambar soal ${question.id}`}
              className="block h-auto w-full max-h-[420px] object-contain"
              loading="lazy"
            />
          </div>
        )}
        <div className="mb-3 sm:mb-4 empty:hidden">
          <FiguralDiagram questionId={question.id} theme="dark" />
        </div>

        {/* Pilihan */}
        <div className="flex flex-col gap-2 sm:gap-2.5 mb-3 sm:mb-4">
          {OPTION_KEYS.filter((k) => question.pilihan[k]).map((key) => {
            const isSelected = slot.answer === key;
            return (
              <motion.button
                key={key}
                type="button"
                onClick={() => onAnswer(key)}
                className={`flex items-start gap-2.5 sm:gap-3 w-full min-h-[44px] text-left px-3 sm:px-3.5 py-2.5 sm:py-3 rounded-xl border font-semibold text-sm transition-all cursor-pointer ${
                  isSelected
                    ? 'border-sky-400 bg-sky-500/15 text-white shadow-[0_0_0_1px_rgba(56,189,248,0.4)]'
                    : 'border-slate-700 bg-[#18233d] hover:border-slate-500 text-slate-100'
                }`}
                whileTap={{ scale: 0.99 }}
              >
                {/* Radio indicator */}
                <div className={`flex-shrink-0 mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                  isSelected ? 'border-sky-400 bg-sky-400' : 'border-slate-500 bg-[#0b1120]'
                }`}>
                  {isSelected && <div className="w-2 h-2 rounded-full bg-slate-950" />}
                </div>
                <span className={`font-display font-black text-sm flex-shrink-0 ${isSelected ? 'text-sky-300' : 'text-slate-300'}`}>
                  {key}.
                </span>
                <span className="flex-1 leading-relaxed">
                  <FiguralOptionText text={question.pilihan[key]} subkategori={question.subkategori} theme="dark" />
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Tombol Ragu-ragu */}
        <motion.button
          type="button"
          onClick={onToggleFlag}
          className={`flex items-center gap-2 px-4 min-h-[44px] py-2 rounded-xl border font-display font-extrabold text-xs sm:text-sm transition-all cursor-pointer ${
            isFlagged
              ? 'border-amber-400 bg-amber-500/15 text-amber-300'
              : 'border-slate-700 bg-[#18233d] text-slate-300 hover:border-amber-400/60 hover:text-amber-200'
          }`}
          whileTap={{ scale: 0.97 }}
        >
          <Flag className={`w-4 h-4 ${isFlagged ? 'fill-amber-400 text-amber-400' : ''}`} />
          {isFlagged ? 'Ditandai Ragu-ragu' : 'Tandai Ragu-ragu'}
        </motion.button>
      </motion.div>
    </AnimatePresence>
  );
}
