'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { AnswerSlot, TryoutQuestion } from '@/lib/tryoutTypes';

interface TryoutNavPanelProps {
  isOpen: boolean;
  onClose: () => void;
  answers: AnswerSlot[];
  questions: TryoutQuestion[];
  currentIndex: number;
  onNavigate: (index: number) => void;
}

const PILAR_STYLE: Record<'TWK' | 'TIU' | 'TKP', string> = {
  TWK: 'bg-blue-500',
  TIU: 'bg-orange-500',
  TKP: 'bg-emerald-500',
};

export default function TryoutNavPanel({
  isOpen,
  onClose,
  answers,
  questions,
  currentIndex,
  onNavigate,
}: TryoutNavPanelProps) {
  const answered = answers.filter((a) => a.answer !== null).length;
  const flagged = answers.filter((a) => a.status === 'flagged').length;
  const unanswered = answers.filter((a) => a.answer === null && a.status !== 'flagged').length;

  const pilarSections = (['TWK', 'TIU', 'TKP'] as const)
    .map((label) => ({
      label,
      color: PILAR_STYLE[label],
      indices: questions
        .map((q, idx) => (q.kategori === label && idx < answers.length ? idx : -1))
        .filter((idx) => idx >= 0),
    }))
    .filter((section) => section.indices.length > 0);

  function getButtonStyle(index: number): string {
    const slot = answers[index];
    const isCurrent = index === currentIndex;

    if (isCurrent) return 'bg-indigo-600 text-white border-indigo-700 shadow-[2px_2px_0px_0px_#3730a3]';
    if (!slot) return 'bg-white text-slate-700 border-slate-300 shadow-[1px_1px_0px_0px_#cbd5e1]';
    if (slot.status === 'flagged') return 'bg-yellow-400 text-slate-900 border-yellow-600 shadow-[2px_2px_0px_0px_#92400e]';
    if (slot.answer !== null) return 'bg-emerald-400 text-white border-emerald-600 shadow-[2px_2px_0px_0px_#065f46]';
    return 'bg-white text-slate-700 border-slate-300 shadow-[1px_1px_0px_0px_#cbd5e1]';
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 bg-black/40 z-40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          {/* Panel slide up */}
          <motion.div
            className="fixed bottom-0 left-0 right-0 z-50 flex max-h-[min(80vh,calc(100dvh-1rem))] flex-col overflow-hidden rounded-t-3xl border-t-2 border-slate-900 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_0px_0px_#0f172a]"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          >
            {/* Header panel */}
            <div className="flex items-center justify-between px-4 py-3 border-b-2 border-slate-100 flex-shrink-0">
              <h3 className="font-black text-slate-900 text-base">📋 Panel Soal</h3>
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-xl border-2 border-slate-200 flex items-center justify-center hover:bg-slate-100 transition-colors"
              >
                <X className="w-4 h-4 text-slate-600" />
              </button>
            </div>

            {/* Legenda */}
            <div className="flex items-center gap-3 px-4 py-2 border-b border-slate-100 flex-shrink-0 text-xs font-semibold flex-wrap">
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded bg-emerald-400 inline-block" /> Dijawab ({answered})
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded bg-yellow-400 inline-block" /> Ragu ({flagged})
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded bg-white border border-slate-300 inline-block" /> Belum ({unanswered})
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded bg-indigo-600 inline-block" /> Sekarang
              </span>
            </div>

            {/* Grid nomor soal per pilar */}
            <div className="overflow-y-auto flex-1 px-4 py-3 space-y-4">
              {pilarSections.map((pilar) => {
                const firstNum = pilar.indices[0] + 1;
                const lastNum = pilar.indices[pilar.indices.length - 1] + 1;
                return (
                  <div key={pilar.label}>
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`text-xs font-black px-2 py-0.5 rounded-lg text-white ${pilar.color}`}>
                        {pilar.label}
                      </span>
                      <span className="text-xs text-slate-600 font-bold">
                        Soal {firstNum}–{lastNum} ({pilar.indices.length})
                      </span>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {pilar.indices.map((idx) => (
                        <button
                          key={idx}
                          onClick={() => { onNavigate(idx); onClose(); }}
                          className={`w-full aspect-square rounded-lg border-2 font-black text-xs transition-all active:scale-95 ${getButtonStyle(idx)}`}
                        >
                          {idx + 1}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
