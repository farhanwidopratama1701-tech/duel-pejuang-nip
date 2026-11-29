'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ChevronDown, ChevronUp, CheckCircle, XCircle, Flag } from 'lucide-react';
import { TryoutResult, TryoutQuestion, AnswerSlot } from '@/lib/tryoutTypes';
import { hitungSkorSoal } from '@/lib/tryoutLogic';

interface TryoutReviewViewProps {
  result: TryoutResult;
  onBack: () => void;
}

type Filter = 'semua' | 'salah' | 'ragu';

const KATEGORI_COLOR: Record<string, string> = {
  TWK: 'bg-blue-500 text-white',
  TIU: 'bg-orange-500 text-white',
  TKP: 'bg-emerald-500 text-white',
};

function ReviewItem({ question, slot, number }: { question: TryoutQuestion; slot: AnswerSlot; number: number }) {
  const [open, setOpen] = useState(false);
  const skor = hitungSkorSoal(question, slot.answer);
  const isBenar = question.kategori === 'TKP' ? skor >= 4 : skor > 0;
  const isFlagged = slot.status === 'flagged';

  const optionKeys = ['A', 'B', 'C', 'D', 'E'] as const;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-2xl border-2 overflow-hidden ${
        isBenar
          ? 'border-emerald-200 shadow-[2px_2px_0px_0px_#a7f3d0]'
          : 'border-red-200 shadow-[2px_2px_0px_0px_#fecaca]'
      }`}
    >
      {/* Header soal */}
      <button
        onClick={() => setOpen(!open)}
        className={`w-full flex items-start gap-3 p-4 text-left ${isBenar ? 'bg-emerald-50' : 'bg-red-50'}`}
      >
        {/* Status icon */}
        <div className="flex-shrink-0 mt-0.5">
          {isBenar
            ? <CheckCircle className="w-5 h-5 text-emerald-500" />
            : <XCircle className="w-5 h-5 text-red-500" />}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="font-black text-slate-600 text-xs">No. {number}</span>
            <span className={`text-xs font-black px-1.5 py-0.5 rounded ${KATEGORI_COLOR[question.kategori]}`}>
              {question.kategori}
            </span>
            {isFlagged && <Flag className="w-3.5 h-3.5 text-yellow-500 fill-yellow-400" />}
            {question.kategori === 'TKP' && (
              <span className="text-xs font-bold text-slate-500">Skor: {skor}/5</span>
            )}
          </div>
          <p className="text-sm font-semibold text-slate-800 line-clamp-2">{question.pertanyaan}</p>
        </div>

        {/* Jawaban singkat */}
        <div className="flex-shrink-0 text-right">
          <span className={`text-xs font-black px-2 py-1 rounded-lg ${
            slot.answer
              ? isBenar ? 'bg-emerald-200 text-emerald-800' : 'bg-red-200 text-red-800'
              : 'bg-slate-200 text-slate-500'
          }`}>
            {slot.answer ?? '—'}
          </span>
          {open ? <ChevronUp className="w-4 h-4 text-slate-400 mt-1 ml-auto" /> : <ChevronDown className="w-4 h-4 text-slate-400 mt-1 ml-auto" />}
        </div>
      </button>

      {/* Detail pembahasan */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="bg-white p-4 border-t border-slate-100">
              {/* Pilihan */}
              <div className="flex flex-col gap-1.5 mb-4">
                {optionKeys.filter((k) => question.pilihan[k]).map((k) => {
                  const isJawaban = question.kategori !== 'TKP' && k === question.jawaban;
                  const isUserPick = k === slot.answer;
                  const tkpSkor = question.tkpScores?.[k] ?? 0;

                  return (
                    <div
                      key={k}
                      className={`flex items-start gap-2 px-3 py-2 rounded-xl text-sm border ${
                        isJawaban
                          ? 'border-emerald-400 bg-emerald-50 font-bold text-emerald-800'
                          : isUserPick && !isJawaban
                          ? 'border-red-400 bg-red-50 font-semibold text-red-800'
                          : 'border-slate-100 bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span className="font-black flex-shrink-0 w-5">{k}.</span>
                      <span className="flex-1">{question.pilihan[k]}</span>
                      {question.kategori === 'TKP' && (
                        <span className="font-black text-slate-500 flex-shrink-0 text-xs">({tkpSkor})</span>
                      )}
                      {isJawaban && <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0" />}
                      {isUserPick && !isJawaban && <XCircle className="w-4 h-4 text-red-500 flex-shrink-0" />}
                    </div>
                  );
                })}
              </div>

              {/* Pembahasan */}
              {question.pembahasan && (
                <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3">
                  <p className="text-xs font-black text-indigo-700 mb-1">💡 Pembahasan</p>
                  <p className="text-sm text-indigo-900 font-semibold leading-relaxed">{question.pembahasan}</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function TryoutReviewView({ result, onBack }: TryoutReviewViewProps) {
  const [filter, setFilter] = useState<Filter>('semua');

  const filteredPairs = result.questions
    .map((q, i) => ({ q, slot: result.answers[i], number: i + 1 }))
    .filter(({ q, slot }) => {
      const skor = hitungSkorSoal(q, slot.answer);
      const isBenar = q.kategori === 'TKP' ? skor >= 4 : skor > 0;
      if (filter === 'salah') return !isBenar;
      if (filter === 'ragu') return slot.status === 'flagged';
      return true;
    });

  const filters: { key: Filter; label: string }[] = [
    { key: 'semua', label: `Semua (${result.questions.length})` },
    { key: 'salah', label: `Salah/Kurang (${result.questions.filter((q, i) => {
      const skor = hitungSkorSoal(q, result.answers[i].answer);
      return q.kategori === 'TKP' ? skor < 4 : skor === 0;
    }).length})` },
    { key: 'ragu', label: `Ragu-ragu (${result.answers.filter((a) => a.status === 'flagged').length})` },
  ];

  return (
    <div className="rounded-3xl bg-slate-50 overflow-hidden">
      {/* Header sticky */}
      <div className="sticky top-0 z-20 bg-white border-b-2 border-slate-900 shadow-[0_3px_0px_0px_#0f172a]">
        <div className="flex items-center gap-3 px-4 py-3 max-w-xl mx-auto">
          <motion.button
            onClick={onBack}
            aria-label="Kembali"
            className="w-9 h-9 rounded-xl border-2 border-slate-900 bg-slate-100 flex items-center justify-center shadow-[2px_2px_0px_0px_#0f172a] active:translate-y-0.5 active:shadow-none transition-all"
            whileTap={{ scale: 0.9 }}
          >
            <ArrowLeft className="w-5 h-5 text-slate-900" />
          </motion.button>
          <h1 className="font-black text-slate-900 text-lg">📝 Pembahasan</h1>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 px-4 pb-3 overflow-x-auto max-w-xl mx-auto">
          {filters.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-xl border-2 font-bold text-xs transition-all ${
                filter === key
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* List soal */}
      <div className="max-w-xl mx-auto px-4 py-4 flex flex-col gap-3">
        {filteredPairs.length === 0 ? (
          <div className="text-center py-16 text-slate-400">
            <p className="text-4xl mb-2">🎯</p>
            <p className="font-bold">Tidak ada soal di kategori ini</p>
          </div>
        ) : (
          filteredPairs.map(({ q, slot, number }) => (
            <ReviewItem key={q.id} question={q} slot={slot} number={number} />
          ))
        )}
      </div>
    </div>
  );
}
