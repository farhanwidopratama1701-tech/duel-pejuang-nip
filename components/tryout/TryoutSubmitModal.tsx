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
    <div className="fixed inset-0 z-tooltip flex items-center justify-center bg-inverse/50 backdrop-blur-sm p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tryout-submit-modal-title"
        className="bg-surface rounded-[24px] border border-line shadow-2xl w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto"
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
      >
        {/* Header */}
        <div className="p-5 border-b border-line">
          <h2 id="tryout-submit-modal-title" className="font-display font-bold text-ink text-xl">
            Konfirmasi Kirim Jawaban
          </h2>
          <p className="text-ink-2 text-sm mt-1">
            Waktu tersisa:{' '}
            <span className="font-mono-tabular font-semibold text-primary">{fmt(timeLeftSeconds)}</span>
          </p>
        </div>

        {/* Ringkasan */}
        <div className="p-5 grid grid-cols-3 gap-2.5">
          <div className="bg-success-soft border border-success/20 rounded-[16px] p-3 text-center">
            <CheckCircle className="w-5 h-5 text-success mx-auto mb-1" />
            <p className="text-2xl font-display font-bold text-on-success-soft tabular-nums">{answered}</p>
            <p className="text-xs font-semibold text-on-success-soft/80">Dijawab</p>
          </div>
          <div className="bg-warning-soft border border-warning/20 rounded-[16px] p-3 text-center">
            <Flag className="w-5 h-5 text-warning mx-auto mb-1" />
            <p className="text-2xl font-display font-bold text-on-warning-soft tabular-nums">{flagged}</p>
            <p className="text-xs font-semibold text-on-warning-soft/80">Ragu-ragu</p>
          </div>
          <div className="bg-danger-soft border border-danger/20 rounded-[16px] p-3 text-center">
            <AlertCircle className="w-5 h-5 text-danger mx-auto mb-1" />
            <p className="text-2xl font-display font-bold text-on-danger-soft tabular-nums">{unanswered}</p>
            <p className="text-xs font-semibold text-on-danger-soft/80">Belum</p>
          </div>
        </div>

        <div className="px-5 pb-4">
          <p className="mb-2 text-xs font-bold text-ink-2">Nomor yang perlu diperiksa</p>
          {unanswered === 0 && flagged === 0 ? (
            <p className="text-sm text-success">Semua soal sudah dijawab tanpa tanda ragu.</p>
          ) : (
            <div className="grid max-h-32 grid-cols-8 gap-1.5 overflow-y-auto">
              {answers.map((slot, index) => slot.answer === null || slot.status === 'flagged' ? (
                <span key={index} title={slot.status === 'flagged' ? 'Ragu-ragu' : 'Belum dijawab'}
                  className={'grid min-h-8 place-items-center rounded border text-xs font-bold ' +
                    (slot.status === 'flagged' ? 'border-warning/40 bg-warning-soft text-on-warning-soft' : 'border-danger/30 bg-danger-soft text-on-danger-soft')}>
                  {index + 1}
                </span>
              ) : null)}
            </div>
          )}
        </div>

        {unanswered > 0 && (
          <div className="px-5 pb-1">
            <div className="bg-warning-soft border border-warning/30 rounded-[14px] p-3 text-xs text-on-warning-soft font-medium">
              Masih ada <strong>{unanswered} soal</strong> yang belum dijawab. Soal kosong tidak mendapat poin.
            </div>
          </div>
        )}

        {/* Tombol */}
        <div className="p-5 flex flex-col gap-2.5">
          <motion.button
            type="button"
            onClick={onConfirm}
            className="flex items-center justify-center gap-2 w-full min-h-[46px] py-3 bg-primary hover:bg-inverse text-on-primary font-semibold text-sm rounded-full transition-colors cursor-pointer"
            whileTap={{ scale: 0.98 }}
          >
            <Send className="w-4 h-4" />
            Ya, Kirim Sekarang
          </motion.button>
          <button
            type="button"
            onClick={onCancel}
            className="w-full min-h-[44px] py-2.5 rounded-full bg-surface-2 hover:bg-primary-soft font-semibold text-ink transition-colors text-sm cursor-pointer"
          >
            Batal, Kembali ke Soal
          </button>
        </div>
      </motion.div>
    </div>
  );
}
