'use client';

import { motion } from 'framer-motion';
import { CheckCircle, AlertCircle, Flag, Send } from 'lucide-react';
import { AnswerSlot } from '@/lib/tryoutTypes';

interface TryoutSubmitModalProps {
  answers: AnswerSlot[];
  timeLeftSeconds: number;
  onConfirm: () => void;
  onCancel: () => void;
}

function fmt(s: number) {
  const m = Math.floor(s / 60).toString().padStart(2, '0');
  const sc = (s % 60).toString().padStart(2, '0');
  return `${m}:${sc}`;
}

export default function TryoutSubmitModal({
  answers,
  timeLeftSeconds,
  onConfirm,
  onCancel,
}: TryoutSubmitModalProps) {
  const total = answers.length;
  const answered = answers.filter((a) => a.answer !== null).length;
  const flagged = answers.filter((a) => a.status === 'flagged').length;
  const unanswered = total - answered;

  return (
    <div className="fixed inset-0 z-tooltip flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tryout-submit-modal-title"
        className="bg-[#131c31] rounded-3xl border border-slate-700 shadow-2xl w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto"
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      >
        {/* Header */}
        <div className="p-5 border-b border-slate-800">
          <h2 id="tryout-submit-modal-title" className="font-display font-black text-white text-xl">
            Konfirmasi Kirim Jawaban
          </h2>
          <p className="text-slate-400 text-sm mt-1">
            Waktu tersisa: <span className="font-display font-black text-sky-400 tabular-nums">{fmt(timeLeftSeconds)}</span>
          </p>
        </div>

        {/* Ringkasan */}
        <div className="p-5 grid grid-cols-3 gap-2.5">
          <div className="bg-emerald-500/15 border border-emerald-500/35 rounded-2xl p-3 text-center">
            <CheckCircle className="w-5 h-5 text-emerald-400 mx-auto mb-1" />
            <p className="text-2xl font-display font-black text-emerald-300 tabular-nums">{answered}</p>
            <p className="text-xs font-bold text-emerald-200/80">Dijawab</p>
          </div>
          <div className="bg-amber-500/15 border border-amber-500/35 rounded-2xl p-3 text-center">
            <Flag className="w-5 h-5 text-amber-400 mx-auto mb-1" />
            <p className="text-2xl font-display font-black text-amber-300 tabular-nums">{flagged}</p>
            <p className="text-xs font-bold text-amber-200/80">Ragu-ragu</p>
          </div>
          <div className="bg-rose-500/15 border border-rose-500/35 rounded-2xl p-3 text-center">
            <AlertCircle className="w-5 h-5 text-rose-400 mx-auto mb-1" />
            <p className="text-2xl font-display font-black text-rose-300 tabular-nums">{unanswered}</p>
            <p className="text-xs font-bold text-rose-200/80">Belum</p>
          </div>
        </div>

        {unanswered > 0 && (
          <div className="px-5 pb-2">
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-xs text-amber-200 font-semibold">
              ⚠️ Masih ada <strong>{unanswered} soal</strong> yang belum dijawab. Soal kosong tidak mendapat poin.
            </div>
          </div>
        )}

        {/* Tombol */}
        <div className="p-5 flex flex-col gap-2.5">
          <motion.button
            type="button"
            onClick={onConfirm}
            className="flex items-center justify-center gap-2 w-full min-h-[44px] py-3.5 bg-emerald-500 hover:bg-emerald-400 text-white font-display font-black text-base rounded-2xl border-b-4 border-emerald-700 active:border-b-0 transition-all cursor-pointer"
            whileTap={{ y: 3 }}
          >
            <Send className="w-5 h-5" />
            Ya, Kirim Sekarang
          </motion.button>
          <button
            type="button"
            onClick={onCancel}
            className="w-full min-h-[44px] py-3 rounded-xl bg-[#18233d] hover:bg-[#1f2d4f] border border-slate-700 font-display font-extrabold text-slate-200 transition-colors text-sm cursor-pointer"
          >
            Batal, Kembali ke Soal
          </button>
        </div>
      </motion.div>
    </div>
  );
}
