'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { RotateCcw, BookOpen, Home, CheckCircle, XCircle } from 'lucide-react';
import { TryoutResult, PASSING_GRADE, MAX_SKOR } from '@/lib/tryoutTypes';
import { hitungPersentase } from '@/lib/tryoutLogic';

interface TryoutResultViewProps {
  result: TryoutResult;
  onUlang: () => void;
  onPembahasan: () => void;
  onBackToMenu: () => void;
}

function CountUp({ target, duration = 1200 }: { target: number; duration?: number }) {
  const [val, setVal] = useState(target);
  useEffect(() => {
    const start = performance.now();
    let rafId = 0;
    const tick = (now: number) => {
      if (target <= 0) {
        setVal(0);
        return;
      }
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      if (progress < 1) {
        setVal(Math.round(eased * target));
        rafId = requestAnimationFrame(tick);
      } else {
        setVal(target);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration]);
  return <>{val}</>;
}

interface PilarBarProps {
  label: string;
  skor: number;
  max: number;
  passing: number;
  lulus: boolean;
  color: string;
  delay: number;
}

function PilarBar({ label, skor, max, passing, lulus, color, delay }: PilarBarProps) {
  const pct = hitungPersentase(skor, max);
  const passingPct = hitungPersentase(passing, max);
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: 'spring' }}
      className="bg-white rounded-2xl border-2 border-slate-200 p-4 shadow-[2px_2px_0px_0px_#cbd5e1]"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className={`text-xs font-black px-2 py-0.5 rounded-lg text-white ${color}`}>{label}</span>
          {lulus
            ? <CheckCircle className="w-4 h-4 text-emerald-500" />
            : <XCircle className="w-4 h-4 text-red-500" />}
        </div>
        <span className="font-black text-slate-900 text-lg">{skor}<span className="text-slate-400 text-sm font-semibold">/{max}</span></span>
      </div>

      {/* Bar */}
      <div className="relative w-full h-4 bg-slate-100 rounded-full border border-slate-200 overflow-visible">
        {/* Passing grade marker */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-red-400 z-10"
          style={{ left: `${passingPct}%` }}
        >
          <span className="absolute -top-5 left-1 text-xs font-bold text-red-500 whitespace-nowrap">
            PG: {passing}
          </span>
        </div>
        {/* Score bar */}
        <motion.div
          className={`h-full rounded-full ${lulus ? 'bg-emerald-400' : 'bg-red-400'}`}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ delay: delay + 0.2, duration: 0.8, ease: 'easeOut' }}
        />
      </div>

      <p className={`text-xs font-bold mt-2 ${lulus ? 'text-emerald-600' : 'text-red-500'}`}>
        {lulus ? '✅ LULUS passing grade' : `❌ Kurang ${passing - skor} poin dari passing grade`}
      </p>
    </motion.div>
  );
}

export default function TryoutResultView({
  result,
  onUlang,
  onPembahasan,
  onBackToMenu,
}: TryoutResultViewProps) {
  useEffect(() => {
    if (result.lulusSemua) {
      confetti({ particleCount: 150, spread: 90, origin: { y: 0.5 }, colors: ['#6366f1', '#10b981', '#f59e0b', '#ef4444'] });
      setTimeout(() => confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } }), 700);
    }
  }, [result.lulusSemua]);

  const totalMaxSkor =
    (result.maxTWK || MAX_SKOR.TWK) +
    (result.maxTIU || MAX_SKOR.TIU) +
    (result.maxTKP || MAX_SKOR.TKP);
  const totalPct = hitungPersentase(result.skorTotal, totalMaxSkor);

  return (
    <div className="rounded-3xl bg-gradient-to-b from-slate-50 to-indigo-50 overflow-hidden">
      {/* Header */}
      <div className={`py-8 px-4 text-center ${result.lulusSemua ? 'bg-gradient-to-b from-emerald-500 to-teal-600' : 'bg-gradient-to-b from-slate-700 to-slate-900'}`}>
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 15 }}
          className="text-6xl mb-3"
        >
          {result.lulusSemua ? '🎉' : '📊'}
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-3xl font-black text-white"
          style={{ fontFamily: 'var(--font-syne)' }}
        >
          {result.lulusSemua ? 'SELAMAT! LULUS!' : 'Hasil Tryout'}
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.35 }}
          className="text-white/80 font-semibold mt-1 text-sm"
        >
          {result.nickname} · {new Date(result.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
        </motion.p>

        {/* Skor Total */}
        <motion.div
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.4, type: 'spring' }}
          className="mt-4 inline-block bg-white/20 backdrop-blur-sm border-2 border-white/40 rounded-2xl px-8 py-4"
        >
          <p className="text-white/70 text-sm font-bold">TOTAL SKOR</p>
          <p className="text-5xl font-black text-white tabular-nums">
            <CountUp target={result.skorTotal} />
            <span className="text-2xl text-white/60">/{totalMaxSkor}</span>
          </p>
          <p className="text-white/80 text-sm font-bold mt-1">{totalPct}% dari skor maksimal</p>
        </motion.div>
      </div>

      <div className="max-w-xl mx-auto px-4 py-5 flex flex-col gap-4">
        {/* Stats ringkas */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="grid grid-cols-3 gap-2"
        >
          {[
            { label: 'Benar', val: result.totalBenar, color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-200' },
            { label: 'Salah', val: result.totalSalah, color: 'text-red-600', bg: 'bg-red-50 border-red-200' },
            { label: 'Kosong', val: result.totalKosong, color: 'text-slate-500', bg: 'bg-slate-50 border-slate-200' },
          ].map((s) => (
            <div key={s.label} className={`rounded-2xl border-2 p-3 text-center ${s.bg}`}>
              <p className={`text-2xl font-black ${s.color}`}>{s.val}</p>
              <p className="text-xs font-bold text-slate-500">{s.label}</p>
            </div>
          ))}
        </motion.div>

        {/* Per pilar */}
        <PilarBar label="TWK" skor={result.skorTWK} max={result.maxTWK || MAX_SKOR.TWK} passing={PASSING_GRADE.TWK} lulus={result.lulusTWK} color="bg-blue-500" delay={0.4} />
        <PilarBar label="TIU" skor={result.skorTIU} max={result.maxTIU || MAX_SKOR.TIU} passing={PASSING_GRADE.TIU} lulus={result.lulusTIU} color="bg-orange-500" delay={0.5} />
        <PilarBar label="TKP" skor={result.skorTKP} max={result.maxTKP || MAX_SKOR.TKP} passing={PASSING_GRADE.TKP} lulus={result.lulusTKP} color="bg-emerald-500" delay={0.6} />

        {/* Durasi */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
          className="text-center text-sm text-slate-500 font-semibold"
        >
          ⏱ Waktu pengerjaan: {Math.floor(result.durasiDetik / 60)} menit {result.durasiDetik % 60} detik
        </motion.p>

        {/* Tombol aksi */}
        <div className="flex flex-col gap-2.5 mt-2">
          <motion.button
            onClick={onPembahasan}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.75 }}
            className="flex items-center justify-center gap-2 w-full py-4 bg-indigo-500 hover:bg-indigo-600 text-white font-black text-base rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-1 active:shadow-none transition-all"
            whileTap={{ y: 4 }}
          >
            <BookOpen className="w-5 h-5" /> Lihat Pembahasan
          </motion.button>
          <motion.button
            onClick={onUlang}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.85 }}
            className="flex items-center justify-center gap-2 w-full py-4 bg-emerald-400 hover:bg-emerald-500 text-white font-black text-base rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-1 active:shadow-none transition-all"
            whileTap={{ y: 4 }}
          >
            <RotateCcw className="w-5 h-5" /> Tryout Lagi
          </motion.button>
          <motion.button
            onClick={onBackToMenu}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.95 }}
            className="flex items-center justify-center gap-2 w-full py-4 bg-white hover:bg-slate-50 text-slate-900 font-black text-base rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-1 active:shadow-none transition-all"
            whileTap={{ y: 4 }}
          >
            <Home className="w-5 h-5" /> Kembali ke Menu
          </motion.button>
        </div>
      </div>
    </div>
  );
}
