'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Play, Users, Clock, BookOpen, TrendingUp, RotateCcw, Trash2 } from 'lucide-react';
import { PlayerProfile } from '@/lib/types';
import { TryoutSesiRingkas, PASSING_GRADE } from '@/lib/tryoutTypes';
import { loadSesiFromDB } from '@/lib/tryoutSupabase';
import { loadTryoutAutosave, clearTryoutAutosave, type TryoutAutosave } from '@/lib/tryoutLogic';
import { isSupabaseConfigured } from '@/lib/supabase';

interface TryoutMenuViewProps {
  profile: PlayerProfile;
  onStartSolo: () => void;
  onResumeSolo?: (autosave: TryoutAutosave) => void;
  onStartRoom: () => void;
  onBack: () => void;
}

export default function TryoutMenuView({
  profile,
  onStartSolo,
  onResumeSolo,
  onStartRoom,
  onBack,
}: TryoutMenuViewProps) {
  const [riwayat, setRiwayat] = useState<TryoutSesiRingkas[]>([]);
  const [autosave, setAutosave] = useState<TryoutAutosave | null>(null);

  useEffect(() => {
    setAutosave(loadTryoutAutosave());
    if (profile.nickname) {
      loadSesiFromDB(profile.nickname).then(setRiwayat);
    }
  }, [profile.nickname]);

  const bestScore = riwayat.length > 0 ? Math.max(...riwayat.map((r) => r.skorTotal)) : null;
  const avgScore = riwayat.length > 0
    ? Math.round(riwayat.reduce((s, r) => s + r.skorTotal, 0) / riwayat.length)
    : null;

  return (
    <div className="rounded-3xl bg-gradient-to-b from-indigo-50 to-sky-50 overflow-hidden">
      {/* Header */}
      <div className="bg-white border-b-2 border-slate-900 shadow-[0_3px_0px_0px_#0f172a] px-4 py-3">
        <div className="flex items-center gap-3 max-w-xl mx-auto">
          <motion.button
            onClick={onBack}
            aria-label="Kembali"
            className="w-9 h-9 rounded-xl border-2 border-slate-900 bg-slate-100 flex items-center justify-center shadow-[2px_2px_0px_0px_#0f172a] active:translate-y-0.5 active:shadow-none transition-all"
            whileTap={{ scale: 0.9 }}
          >
            <ArrowLeft className="w-5 h-5" />
          </motion.button>
          <div>
            <h1 className="font-black text-slate-900 text-xl flex items-center gap-2" style={{ fontFamily: 'var(--font-syne)' }}>🎯 Tryout SKD</h1>
            <p className="text-xs text-slate-600 font-semibold">Simulasi CAT BKN Resmi</p>
          </div>
        </div>
      </div>

      <div className="max-w-xl mx-auto px-4 py-5 flex flex-col gap-4">

        {/* Resume autosave card */}
        {autosave && onResumeSolo && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-amber-50 rounded-2xl border-2 border-amber-500 shadow-[4px_4px_0px_0px_#b45309] p-4"
          >
            <div className="flex items-start justify-between gap-2 mb-2">
              <div>
                <p className="font-black text-amber-900 text-sm">⏳ Sesi Tryout Tersimpan</p>
                <p className="text-xs text-amber-800 mt-0.5">
                  {autosave.answers.filter((a) => a.answer !== null).length}/{autosave.questions.length} terjawab · sisa{' '}
                  {Math.max(1, Math.ceil(autosave.timeLeftSeconds / 60))} menit
                </p>
              </div>
              <button
                type="button"
                aria-label="Hapus sesi tersimpan"
                onClick={() => {
                  clearTryoutAutosave();
                  setAutosave(null);
                }}
                className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-200/70 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => onResumeSolo(autosave)}
              className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-black text-sm rounded-xl border-2 border-slate-900 shadow-[2px_2px_0px_0px_#0f172a] flex items-center justify-center gap-2 active:translate-y-0.5 active:shadow-none transition-all"
            >
              <RotateCcw className="w-4 h-4" />
              Lanjutkan Tryout Terakhir
            </button>
          </motion.div>
        )}

        {/* Info simulasi */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-indigo-600 rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] p-4"
        >
          <h2 className="font-black text-white text-base mb-3">📋 Spesifikasi Ujian</h2>
          <div className="grid grid-cols-2 gap-2">
            {[
              { icon: <BookOpen className="w-4 h-4" />, label: '110 Soal', sub: '35 TWK · 35 TIU · 40 TKP' },
              { icon: <Clock className="w-4 h-4" />, label: '100 Menit', sub: 'Timer satu sesi penuh' },
              { icon: <TrendingUp className="w-4 h-4" />, label: 'Navigasi Bebas', sub: 'Loncat soal kapan saja' },
              { icon: <BookOpen className="w-4 h-4" />, label: 'Pembahasan', sub: 'Setiap soal ada penjelasan' },
            ].map((item, i) => (
              <div key={i} className="bg-white/20 rounded-xl p-2.5">
                <div className="flex items-center gap-1.5 text-white mb-0.5">
                  {item.icon}
                  <span className="font-black text-sm">{item.label}</span>
                </div>
                <p className="text-white/70 text-xs">{item.sub}</p>
              </div>
            ))}
          </div>

          {/* Passing grade */}
          <div className="mt-3 bg-white/20 rounded-xl p-2.5">
            <p className="text-white/70 text-xs font-bold mb-1">PASSING GRADE SKD</p>
            <div className="flex gap-3 text-white text-sm font-black">
              <span>TWK ≥ {PASSING_GRADE.TWK}</span>
              <span>TIU ≥ {PASSING_GRADE.TIU}</span>
              <span>TKP ≥ {PASSING_GRADE.TKP}</span>
            </div>
          </div>
        </motion.div>

        {/* Statistik */}
        {riwayat.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white rounded-2xl border-2 border-slate-200 shadow-[3px_3px_0px_0px_#cbd5e1] p-4"
          >
            <h3 className="font-black text-slate-900 mb-3">📈 Statistik Kamu</h3>
            <div className="grid grid-cols-3 gap-2 mb-3">
              <div className="text-center">
                <p className="text-2xl font-black text-indigo-600">{riwayat.length}</p>
                <p className="text-xs text-slate-500 font-semibold">Sesi</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-black text-emerald-600">{bestScore}</p>
                <p className="text-xs text-slate-500 font-semibold">Terbaik</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-black text-orange-500">{avgScore}</p>
                <p className="text-xs text-slate-500 font-semibold">Rata-rata</p>
              </div>
            </div>

            {/* Riwayat 5 sesi */}
            <div className="flex flex-col gap-1.5">
              {riwayat.slice(0, 5).map((sesi, i) => (
                <div key={i} className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0">
                  <div>
                    <p className="text-xs text-slate-500 font-semibold">
                      {new Date(sesi.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                    </p>
                    <p className="text-xs text-slate-500">
                      TWK {sesi.skorTWK} · TIU {sesi.skorTIU} · TKP {sesi.skorTKP}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-slate-900">{sesi.skorTotal}</span>
                    <span className={`text-xs font-black px-1.5 py-0.5 rounded-lg ${sesi.lulusSemua ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'}`}>
                      {sesi.lulusSemua ? 'LULUS' : 'BELUM'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Tombol utama */}
        <div className="flex flex-col gap-3">
          <motion.button
            onClick={onStartSolo}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="flex items-center gap-4 w-full px-5 py-4 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-2xl border-2 border-slate-900 shadow-[5px_5px_0px_0px_#0f172a] active:translate-y-1 active:shadow-[2px_2px_0px_0px_#0f172a] transition-all"
            whileTap={{ scale: 0.98 }}
          >
            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center text-2xl flex-shrink-0">
              🎯
            </div>
            <div className="text-left flex-1">
              <p className="font-black text-lg leading-tight">Tryout Sendiri</p>
              <p className="text-white/80 text-sm font-semibold">110 soal · 100 menit · soal tidak terulang</p>
            </div>
            <Play className="w-6 h-6 opacity-80 flex-shrink-0" />
          </motion.button>

          <motion.button
            onClick={onStartRoom}
            disabled={!isSupabaseConfigured}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="flex items-center gap-4 w-full px-5 py-4 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-2xl border-2 border-slate-900 shadow-[5px_5px_0px_0px_#0f172a] active:translate-y-1 active:shadow-[2px_2px_0px_0px_#0f172a] transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:active:translate-y-0 disabled:shadow-[5px_5px_0px_0px_#0f172a]"
            whileTap={isSupabaseConfigured ? { scale: 0.98 } : {}}
          >
            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center text-2xl flex-shrink-0">
              👥
            </div>
            <div className="text-left flex-1">
              <p className="font-black text-lg leading-tight">Tryout Bareng</p>
              <p className="text-white/80 text-sm font-semibold">Buat/gabung room · hasil bareng</p>
            </div>
            <Users className="w-6 h-6 opacity-80 flex-shrink-0" />
          </motion.button>
        </div>

        {!isSupabaseConfigured && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="text-center text-xs text-slate-500 font-semibold"
          >
            ⚠️ Tryout Bareng butuh Supabase. Tryout Sendiri tetap bisa!
          </motion.p>
        )}
      </div>
    </div>
  );
}
