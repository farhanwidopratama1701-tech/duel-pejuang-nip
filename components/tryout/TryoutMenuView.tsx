'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Play, Users, Clock, BookOpen, TrendingUp, RotateCcw, Trash2 } from 'lucide-react';
import { PlayerProfile } from '@/lib/types';
import { TryoutSesiRingkas, PASSING_GRADE, SOAL_COMPOSITION } from '@/lib/tryoutTypes';
import { loadSesiFromDB } from '@/lib/tryoutSupabase';
import { loadTryoutAutosave, clearTryoutAutosave, type TryoutAutosave } from '@/lib/tryoutLogic';
import { isSupabaseConfigured } from '@/lib/supabase';
import { playSound } from '@/lib/soundEffects';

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
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setAutosave(loadTryoutAutosave());
    });
    if (profile.nickname) {
      loadSesiFromDB(profile.nickname).then((rows) => {
        if (!cancelled) setRiwayat(rows);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [profile.nickname]);

  const bestScore = riwayat.length > 0 ? Math.max(...riwayat.map((r) => r.skorTotal)) : null;
  const avgScore =
    riwayat.length > 0
      ? Math.round(riwayat.reduce((s, r) => s + r.skorTotal, 0) / riwayat.length)
      : null;

  return (
    <div className="min-h-[calc(100vh-4rem)] md:min-h-0 flex flex-col gap-4 p-4 md:p-5 bg-[#0b1120] md:bg-[#11192c] md:rounded-3xl md:border md:border-slate-800">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => {
            playSound('click');
            onBack();
          }}
          aria-label="Kembali"
          className="w-9 h-9 rounded-xl bg-[#18233d] border border-slate-700 flex items-center justify-center text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="font-display font-black text-lg text-white leading-none">Tryout CAT BKN</h1>
          <p className="text-[11px] font-bold text-amber-400 mt-0.5">Simulasi resmi 110 soal · 100 menit</p>
        </div>
      </div>

      {/* Resume Autosave Card — fixed readable contrast */}
      {autosave && onResumeSolo && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4"
        >
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <p className="font-display font-black text-amber-300 text-sm">Sesi Tryout Tersimpan</p>
              <p className="text-xs text-slate-300 mt-0.5">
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
              className="p-1.5 rounded-lg text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <motion.button
            type="button"
            whileTap={{ y: 3 }}
            onClick={() => {
              playSound('click');
              onResumeSolo(autosave);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-600 active:border-b-0 py-2.5 text-sm font-display font-black text-slate-950 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Lanjutkan Tryout Terakhir
          </motion.button>
        </motion.div>
      )}

      {/* Info Simulasi */}
      <div className="rounded-2xl border border-slate-800 bg-[#131c31] p-4">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-3">
          Spesifikasi Ujian
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          {[
            {
              icon: BookOpen,
              color: 'text-sky-400',
              label: `${SOAL_COMPOSITION.TOTAL} Soal`,
              sub: `${SOAL_COMPOSITION.TWK} TWK · ${SOAL_COMPOSITION.TIU} TIU · ${SOAL_COMPOSITION.TKP} TKP`,
            },
            { icon: Clock, color: 'text-amber-400', label: '100 Menit', sub: 'Timer satu sesi penuh' },
            { icon: TrendingUp, color: 'text-emerald-400', label: 'Navigasi Bebas', sub: 'Loncat soal kapan saja' },
            { icon: BookOpen, color: 'text-violet-400', label: 'Pembahasan', sub: 'Lengkap tiap nomor' },
          ].map((item, i) => {
            const Icon = item.icon;
            return (
              <div key={i} className="bg-[#18233d] border border-slate-800 rounded-xl p-2.5">
                <div className="flex items-center gap-1.5 text-white mb-0.5">
                  <Icon className={`w-4 h-4 ${item.color}`} />
                  <span className="font-display font-extrabold text-xs">{item.label}</span>
                </div>
                <p className="text-slate-400 text-[11px]">{item.sub}</p>
              </div>
            );
          })}
        </div>

        {/* Passing grade */}
        <div className="mt-3 bg-[#0b1120] border border-slate-800 rounded-xl p-3">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
            Passing Grade SKD
          </p>
          <div className="flex justify-between text-xs font-display font-black text-white">
            <span className="text-sky-400">TWK ≥ {PASSING_GRADE.TWK}</span>
            <span className="text-amber-400">TIU ≥ {PASSING_GRADE.TIU}</span>
            <span className="text-emerald-400">TKP ≥ {PASSING_GRADE.TKP}</span>
          </div>
        </div>
      </div>

      {/* Statistik — fixed readable contrast */}
      {riwayat.length > 0 && (
        <div className="rounded-2xl border border-slate-800 bg-[#131c31] p-4">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-3">
            Riwayat & Statistik Kamu
          </p>
          <div className="grid grid-cols-3 gap-2 mb-3">
            <div className="bg-[#18233d] rounded-xl p-2 text-center">
              <p className="font-display text-xl font-black text-sky-400">{riwayat.length}</p>
              <p className="text-[10px] text-slate-400 font-bold">Sesi</p>
            </div>
            <div className="bg-[#18233d] rounded-xl p-2 text-center">
              <p className="font-display text-xl font-black text-emerald-400">{bestScore}</p>
              <p className="text-[10px] text-slate-400 font-bold">Terbaik</p>
            </div>
            <div className="bg-[#18233d] rounded-xl p-2 text-center">
              <p className="font-display text-xl font-black text-amber-400">{avgScore}</p>
              <p className="text-[10px] text-slate-400 font-bold">Rata-rata</p>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            {riwayat.slice(0, 5).map((sesi, i) => (
              <div
                key={i}
                className="flex items-center justify-between py-2 border-b border-slate-800 last:border-0"
              >
                <div>
                  <p className="text-xs text-slate-300 font-bold">
                    {new Date(sesi.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    TWK {sesi.skorTWK} · TIU {sesi.skorTIU} · TKP {sesi.skorTKP}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-display font-black text-white">{sesi.skorTotal}</span>
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                      sesi.lulusSemua ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {sesi.lulusSemua ? 'LULUS' : 'BELUM'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Primary Action Buttons */}
      <div className="flex flex-col gap-3">
        <motion.button
          onClick={() => {
            playSound('click');
            onStartSolo();
          }}
          whileTap={{ y: 4 }}
          className="flex w-full cursor-pointer items-center gap-4 rounded-2xl bg-sky-500 hover:bg-sky-400 border-b-[5px] border-sky-700 active:border-b-0 px-5 py-4 text-left text-white"
        >
          <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
            <Play className="w-5 h-5 fill-white" />
          </div>
          <div className="flex-1">
            <p className="font-display font-black text-base leading-tight">MULAI TRYOUT SOLO</p>
            <p className="text-xs font-bold text-sky-50/85 mt-0.5">110 soal · soal acak tidak terulang</p>
          </div>
        </motion.button>

        <motion.button
          onClick={() => {
            playSound('click');
            onStartRoom();
          }}
          disabled={!isSupabaseConfigured}
          whileTap={isSupabaseConfigured ? { y: 3 } : undefined}
          className="flex w-full cursor-pointer items-center gap-4 rounded-2xl bg-[#18233d] hover:bg-[#1e2c4c] border border-slate-700 border-b-4 border-b-slate-900 active:border-b px-5 py-3.5 text-left text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-400/15 flex items-center justify-center text-amber-400 flex-shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <p className="font-display font-extrabold text-sm leading-tight">Tryout Bareng (Room)</p>
            <p className="text-[11px] font-semibold text-slate-400 mt-0.5">Ujian serentak & ranking bersama</p>
          </div>
        </motion.button>
      </div>
    </div>
  );
}
