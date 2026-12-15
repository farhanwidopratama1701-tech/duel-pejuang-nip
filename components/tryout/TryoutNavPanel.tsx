'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { getQuestionBadgeLabel } from '@/lib/gameLogic';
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
  TWK: 'bg-sky-500/20 border border-sky-400/40 text-sky-300',
  TIU: 'bg-amber-500/20 border border-amber-400/40 text-amber-300',
  TKP: 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300',
};

interface TryoutNavPanelGridProps {
  answers: AnswerSlot[];
  questions: TryoutQuestion[];
  currentIndex: number;
  onSelect: (index: number) => void;
  columnsClass?: string;
}

export function TryoutNavPanelGrid({
  answers,
  questions,
  currentIndex,
  onSelect,
  columnsClass = 'grid-cols-7 sm:grid-cols-10',
}: TryoutNavPanelGridProps) {
  const answered = answers.filter((a) => a.answer !== null).length;
  const flagged = answers.filter((a) => a.status === 'flagged').length;
  const unanswered = answers.filter((a) => a.answer === null && a.status !== 'flagged').length;

  const hasMultiTrackModules = questions.some(
    (q) =>
      Boolean(q.moduleSlug) &&
      q.moduleSlug !== 'twk' &&
      q.moduleSlug !== 'tiu' &&
      q.moduleSlug !== 'tkp'
  );

  const SECTION_STYLES = [
    'bg-sky-500/20 border border-sky-400/40 text-sky-300',
    'bg-amber-500/20 border border-amber-400/40 text-amber-300',
    'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300',
    'bg-violet-500/20 border border-violet-400/40 text-violet-300',
  ];

  const pilarSections = hasMultiTrackModules
    ? (() => {
        const grouped = new Map<string, { label: string; indices: number[] }>();
        questions.forEach((q, idx) => {
          if (idx >= answers.length) return;
          const key = q.moduleSlug ?? q.kategori;
          const entry = grouped.get(key) ?? { label: getQuestionBadgeLabel(q), indices: [] };
          entry.indices.push(idx);
          grouped.set(key, entry);
        });
        return Array.from(grouped.values()).map((entry, sIdx) => ({
          label: entry.label,
          color: SECTION_STYLES[sIdx % SECTION_STYLES.length],
          indices: entry.indices,
        }));
      })()
    : (['TWK', 'TIU', 'TKP'] as const)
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

    if (isCurrent) return 'bg-sky-500 text-white border-sky-300 ring-2 ring-sky-400/40';
    if (!slot) return 'bg-[#18233d] text-slate-300 border-slate-700 hover:border-slate-500';
    if (slot.status === 'flagged') return 'bg-amber-400 text-slate-950 border-amber-300';
    if (slot.answer !== null) return 'bg-emerald-500 text-slate-950 border-emerald-400';
    return 'bg-[#18233d] text-slate-300 border-slate-700 hover:border-slate-500';
  }

  return (
    <>
      {/* Legenda (high contrast) */}
      <div className="flex items-center gap-2.5 px-4 py-2.5 border-b border-slate-800 flex-shrink-0 text-[11px] font-bold text-slate-200 flex-wrap bg-[#0d1527]/70">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded bg-emerald-500 inline-block" /> Dijawab ({answered})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded bg-amber-400 inline-block" /> Ragu ({flagged})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded bg-[#18233d] border border-slate-600 inline-block" /> Belum ({unanswered})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded bg-sky-500 inline-block" /> Aktif
        </span>
      </div>

      {/* Grid nomor soal */}
      <div className="overflow-y-auto flex-1 px-4 py-3 space-y-4">
        {pilarSections.map((pilar) => {
          const firstNum = pilar.indices[0] + 1;
          const lastNum = pilar.indices[pilar.indices.length - 1] + 1;
          return (
            <div key={pilar.label}>
              <div className="flex items-center gap-2 mb-2">
                <span className={`text-[11px] font-black px-2 py-0.5 rounded-lg ${pilar.color}`}>
                  {pilar.label}
                </span>
                <span className="text-xs text-slate-300 font-bold tabular-nums">
                  Soal {firstNum}–{lastNum} ({pilar.indices.length})
                </span>
              </div>
              <div className={`grid ${columnsClass} gap-1.5`}>
                {pilar.indices.map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSelect(idx)}
                    className={`w-full h-9 rounded-lg border font-display font-black text-xs tabular-nums transition-all active:scale-95 cursor-pointer ${getButtonStyle(idx)}`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

export default function TryoutNavPanel({
  isOpen,
  onClose,
  answers,
  questions,
  currentIndex,
  onNavigate,
}: TryoutNavPanelProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-popover"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          {/* Compact modal on desktop, slide-up sheet on mobile */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tryout-nav-panel-title"
            className="fixed bottom-0 left-0 right-0 md:bottom-auto md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[min(92vw,36rem)] md:rounded-3xl z-tooltip flex max-h-[min(82vh,calc(100dvh-1rem))] md:max-h-[85vh] flex-col overflow-hidden rounded-t-3xl border-t md:border border-slate-700 bg-[#131c31] pb-[env(safe-area-inset-bottom)] md:pb-0 shadow-2xl"
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            {/* Header panel */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 flex-shrink-0">
              <h3 id="tryout-nav-panel-title" className="font-display font-black text-white text-base">
                Panel Soal ({questions.length})
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup panel soal"
                className="w-11 h-11 rounded-xl border border-slate-700 bg-[#18233d] flex items-center justify-center text-slate-200 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <TryoutNavPanelGrid
              answers={answers}
              questions={questions}
              currentIndex={currentIndex}
              onSelect={(idx) => {
                onNavigate(idx);
                onClose();
              }}
            />
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
