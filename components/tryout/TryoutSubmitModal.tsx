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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4">
      <motion.div
        className="bg-white rounded-2xl border-2 border-slate-900 shadow-[6px_6px_0px_0px_#0f172a] w-full max-w-sm"
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 26 }}
      >
        {/* Header */}
        <div className="p-5 border-b-2 border-slate-100">
          <h2 className="font-black text-slate-900 text-xl">Konfirmasi Kirim Jawaban</h2>
          <p className="text-slate-500 text-sm mt-1">
            Waktu tersisa: <span className="font-black text-indigo-600">{fmt(timeLeftSeconds)}</span>
          </p>
        </div>

        {/* Ringkasan */}
        <div className="p-5 grid grid-cols-3 gap-3">
          <div className="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-3 text-center">
            <CheckCircle className="w-5 h-5 text-emerald-500 mx-auto mb-1" />
            <p className="text-2xl font-black text-emerald-700">{answered}</p>
            <p className="text-xs font-bold text-emerald-600">Dijawab</p>
          </div>
          <div className="bg-yellow-50 border-2 border-yellow-200 rounded-2xl p-3 text-center">
            <Flag className="w-5 h-5 text-yellow-500 mx-auto mb-1" />
            <p className="text-2xl font-black text-yellow-700">{flagged}</p>
            <p className="text-xs font-bold text-yellow-600">Ragu-ragu</p>
          </div>
          <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-3 text-center">
            <AlertCircle className="w-5 h-5 text-red-400 mx-auto mb-1" />
            <p className="text-2xl font-black text-red-600">{unanswered}</p>
            <p className="text-xs font-bold text-red-500">Belum</p>
          </div>
        </div>

        {unanswered > 0 && (
          <div className="px-5 pb-2">
            <div className="bg-orange-50 border border-orange-200 rounded-xl p-3 text-xs text-orange-700 font-semibold">
              ⚠️ Masih ada <strong>{unanswered} soal</strong> yang belum dijawab. Soal kosong tidak mendapat poin.
            </div>
          </div>
        )}

        {/* Tombol */}
        <div className="p-5 flex flex-col gap-2.5">
          <motion.button
            onClick={onConfirm}
            className="flex items-center justify-center gap-2 w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-base rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-1 active:shadow-none transition-all"
            whileTap={{ y: 4 }}
          >
            <Send className="w-5 h-5" />
            Ya, Kirim Sekarang
          </motion.button>
          <button
            onClick={onCancel}
            className="w-full py-3 font-bold text-slate-600 hover:text-slate-900 transition-colors text-sm"
          >
            Batal, Kembali ke Soal
          </button>
        </div>
      </motion.div>
    </div>
  );
}
