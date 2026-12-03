'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Flag } from 'lucide-react';
import { formatSubkategori } from '@/lib/gameLogic';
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
  TWK: 'bg-blue-500 text-white',
  TIU: 'bg-orange-500 text-white',
  TKP: 'bg-emerald-500 text-white',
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
        className="bg-white rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] p-4 w-full"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-xs font-black px-2 py-0.5 rounded-lg ${KATEGORI_STYLE[question.kategori]}`}>
              {question.kategori}
            </span>
            <span className="text-xs font-semibold text-slate-600">{formatSubkategori(question.subkategori)}</span>
          </div>
          <span className="text-xs font-bold text-slate-600">No. {questionNumber}</span>
        </div>

        {/* Pertanyaan & Diagram Figural SVG */}
        <p className="font-semibold text-slate-900 text-sm leading-relaxed mb-4 whitespace-pre-wrap">
          {question.pertanyaan}
        </p>
        <div className="mb-4 empty:hidden">
          <FiguralDiagram questionId={question.id} theme="light" />
        </div>

        {/* Pilihan */}
        <div className="flex flex-col gap-2.5 mb-4">
          {OPTION_KEYS.filter((k) => question.pilihan[k]).map((key) => {
            const isSelected = slot.answer === key;
            return (
              <motion.button
                key={key}
                onClick={() => onAnswer(key)}
                className={`flex items-start gap-3 w-full text-left px-4 py-3 rounded-xl border-2 font-semibold text-sm transition-all active:translate-y-0.5 ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-50 shadow-[3px_3px_0px_0px_#6366f1] text-indigo-900'
                    : 'border-slate-900 bg-slate-50 hover:bg-slate-100 shadow-[2px_2px_0px_0px_#0f172a] text-slate-900 active:shadow-none'
                }`}
                whileTap={{ scale: 0.98 }}
              >
                {/* Radio indicator */}
                <div className={`flex-shrink-0 mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                  isSelected ? 'border-indigo-500 bg-indigo-500' : 'border-slate-400 bg-white'
                }`}>
                  {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
                </div>
                <span className="font-black text-sm flex-shrink-0">{key}.</span>
                <span className="flex-1 leading-relaxed">
                  <FiguralOptionText text={question.pilihan[key]} subkategori={question.subkategori} theme="light" />
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Tombol Ragu-ragu */}
        <motion.button
          onClick={onToggleFlag}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl border-2 font-bold text-sm transition-all active:translate-y-0.5 ${
            isFlagged
              ? 'border-yellow-500 bg-yellow-50 text-yellow-700 shadow-[2px_2px_0px_0px_#ca8a04] active:shadow-none'
              : 'border-slate-300 bg-white text-slate-500 hover:border-yellow-400 hover:text-yellow-600'
          }`}
          whileTap={{ scale: 0.96 }}
        >
          <Flag className={`w-4 h-4 ${isFlagged ? 'fill-yellow-500 text-yellow-500' : ''}`} />
          {isFlagged ? 'Ditandai Ragu-ragu' : 'Tandai Ragu-ragu'}
        </motion.button>
      </motion.div>
    </AnimatePresence>
  );
}
