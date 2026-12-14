'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Play, Users, Clock, BookOpen, TrendingUp, RotateCcw, Trash2, Loader2, AlertCircle, FileSearch, Calendar, Trophy } from 'lucide-react';
import {
  getTryoutAkbarSchedule,
  loadAkbarRecordForEdition,
  type TryoutAkbarRecord,
  type TryoutAkbarScheduleInfo,
} from '@/lib/tryoutAkbar';
import { PlayerProfile } from '@/lib/types';
import {
  TryoutSesiRingkas,
  TryoutMode,
  TryoutTrackCategory,
  TryoutFocusCluster,
  TRYOUT_FOCUS_BY_MODE,
  TRYOUT_MODE_INFO,
  TRYOUT_TRACK_GROUPS,
  FORMASI_PASSING_RULES,
  isSkdTryoutMode,
} from '@/lib/tryoutTypes';
import { loadSesiFromDB } from '@/lib/tryoutSupabase';
import {
  evaluateTryoutPassingGrade,
  loadTryoutAutosave,
  clearTryoutAutosave,
  type TryoutAutosave,
} from '@/lib/tryoutLogic';
import { isSupabaseConfigured } from '@/lib/supabase';
import { playSound } from '@/lib/soundEffects';

interface TryoutMenuViewProps {
  profile: PlayerProfile;
  onStartSolo: (mode: TryoutMode, focusCluster?: TryoutFocusCluster) => void;
  onStartAkbar?: (editionKey: string) => void;
  onResumeSolo?: (autosave: TryoutAutosave) => void;
  onOpenHistoryReview?: (sesi: TryoutSesiRingkas) => Promise<void> | void;
  onStartRoom: () => void;
  onBack: () => void;
  isStartingSolo?: boolean;
  startError?: string;
  onClearStartError?: () => void;
}

function ScoreTrendChart({ sessions }: { sessions: TryoutSesiRingkas[] }) {
  const chronological = [...sessions].slice(0, 10).reverse();
  if (chronological.length === 0) return null;

  const width = 320;
  const height = 104;
  const padX = 16;
  const padY = 14;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const points = chronological.map((sesi, idx) => {
    const maxScore = sesi.totalMaxSkor && sesi.totalMaxSkor > 0 ? sesi.totalMaxSkor : 550;
    const pct = Math.max(0, Math.min(100, Math.round((sesi.skorTotal / maxScore) * 100)));
    const x =
      chronological.length === 1
        ? width / 2
        : padX + (idx / (chronological.length - 1)) * plotW;
    const y = padY + ((100 - pct) / 100) * plotH;
    return {
      x,
      y,
      pct,
      skor: sesi.skorTotal,
      maxScore,
      lulus: sesi.lulusSemua,
      dateLabel: new Date(sesi.tanggal).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
      }),
    };
  });

  const polylinePts = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPts =
    points.length > 1
      ? `${points[0].x.toFixed(1)},${height - padY} ${polylinePts} ${points[points.length - 1].x.toFixed(1)},${height - padY}`
      : '';

  return (
    <div className="mb-3 rounded-xl border border-slate-800 bg-[#0b1120] p-3">
      <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 mb-1.5">
        <span>Tren Persentase Skor ({chronological.length} sesi terakhir)</span>
        <span className="text-sky-300">0% – 100%</span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-24 overflow-visible"
        role="img"
        aria-label="Grafik tren skor tryout dari waktu ke waktu"
      >
        <defs>
          <linearGradient id="dpnTrendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {/* Guide lines */}
        {[0, 50, 100].map((val) => {
          const y = padY + ((100 - val) / 100) * plotH;
          return (
            <line
              key={val}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="#1e293b"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          );
        })}
        {areaPts && <polygon points={areaPts} fill="url(#dpnTrendGrad)" />}
        {points.length > 1 && (
          <polyline
            fill="none"
            stroke="#38bdf8"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePts}
          />
        )}
        {points.map((p, idx) => (
          <g key={idx}>
            <circle
              cx={p.x}
              cy={p.y}
              r={4.5}
              fill={p.lulus ? '#34d399' : '#fbbf24'}
              stroke="#0b1120"
              strokeWidth="2"
            >
              <title>{`${p.dateLabel}: ${p.skor}/${p.maxScore} (${p.pct}%)`}</title>
            </circle>
          </g>
        ))}
      </svg>
      {points.length === 1 && (
        <p className="text-[11px] text-slate-400 text-center mt-1">
          Selesaikan 1 sesi lagi untuk menampilkan garis tren perkembangan.
        </p>
      )}
    </div>
  );
}

export default function TryoutMenuView({
  profile,
  onStartSolo,
  onStartAkbar,
  onResumeSolo,
  onOpenHistoryReview,
  onStartRoom,
  onBack,
  isStartingSolo = false,
  startError = '',
  onClearStartError,
}: TryoutMenuViewProps) {
  const [selectedTrack, setSelectedTrack] = useState<TryoutTrackCategory>('skd-cpns');
  const [selectedMode, setSelectedMode] = useState<TryoutMode>('full');
  const [selectedFocus, setSelectedFocus] = useState<TryoutFocusCluster>('all');
  const [riwayat, setRiwayat] = useState<TryoutSesiRingkas[]>([]);
  const [autosave, setAutosave] = useState<TryoutAutosave | null>(null);
  const [openingHistoryIdx, setOpeningHistoryIdx] = useState<number | null>(null);
  const [akbarInfo, setAkbarInfo] = useState<TryoutAkbarScheduleInfo | null>(null);
  const [akbarRecord, setAkbarRecord] = useState<TryoutAkbarRecord | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setAutosave(loadTryoutAutosave());
      const schedule = getTryoutAkbarSchedule();
      setAkbarInfo(schedule);
      setAkbarRecord(loadAkbarRecordForEdition(schedule.editionKey));
    });
    loadSesiFromDB(profile.nickname || 'Pejuang').then((rows) => {
      if (!cancelled) setRiwayat(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [profile.nickname]);

  const activeTrackGroup =
    TRYOUT_TRACK_GROUPS.find((g) => g.track === selectedTrack) ?? TRYOUT_TRACK_GROUPS[0];
  const activeModeCfg = TRYOUT_MODE_INFO[selectedMode];
  const isSkdSelected = isSkdTryoutMode(selectedMode);
  const focusOptions = TRYOUT_FOCUS_BY_MODE[selectedMode] ?? [];
  const activeFocusOption = focusOptions.find((f) => f.id === selectedFocus) ?? focusOptions[0] ?? null;
  const activeFormasi = profile.selectedFormasi ?? 'umum';
  const formasiRule = FORMASI_PASSING_RULES[activeFormasi];
  const scaledThresholds = evaluateTryoutPassingGrade({
    skorTWK: 0,
    skorTIU: 0,
    skorTKP: 0,
    countTWK: activeModeCfg.composition.TWK,
    countTIU: activeModeCfg.composition.TIU,
    countTKP: activeModeCfg.composition.TKP,
    formasi: activeFormasi,
  });

  const bestScore = riwayat.length > 0 ? Math.max(...riwayat.map((r) => r.skorTotal)) : null;
  const avgScore =
    riwayat.length > 0
      ? Math.round(riwayat.reduce((s, r) => s + r.skorTotal, 0) / riwayat.length)
      : null;

  const durationMinutes = Math.round(activeModeCfg.durationSeconds / 60);
  const compParts = isSkdSelected
    ? [
        activeModeCfg.composition.TWK > 0 ? `${activeModeCfg.composition.TWK} TWK` : null,
        activeModeCfg.composition.TIU > 0 ? `${activeModeCfg.composition.TIU} TIU` : null,
        activeModeCfg.composition.TKP > 0 ? `${activeModeCfg.composition.TKP} TKP` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : (activeModeCfg.moduleQuotas ?? [])
        .map((q) => `${q.count} ${q.label}`)
        .join(' · ');

  const visibleModes = activeTrackGroup.modes;
  const modeGridClass = visibleModes.length === 4 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3';

  return (
    <div className="flex flex-col gap-4 p-4 pb-5 md:p-6 bg-[#0b1120] md:bg-[#11192c] md:rounded-3xl md:border md:border-slate-800">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => {
            playSound('click');
            onBack();
          }}
          aria-label="Kembali"
          className="w-11 h-11 rounded-xl bg-[#18233d] border border-slate-700 flex items-center justify-center text-slate-200 hover:bg-slate-800 cursor-pointer flex-shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="font-display font-black text-lg text-white leading-none">Tryout CAT BKN</h1>
          <p className="text-[11px] font-bold text-amber-400 mt-0.5">
            {activeModeCfg.label} · {activeModeCfg.composition.TOTAL} soal · {durationMinutes} menit
          </p>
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
            disabled={isStartingSolo}
            whileTap={!isStartingSolo ? { y: 3 } : undefined}
            onClick={() => {
              playSound('click');
              onResumeSolo(autosave);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-600 active:border-b-0 py-2.5 text-sm font-display font-black text-slate-950 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-4 h-4" />
            Lanjutkan Tryout Terakhir
          </motion.button>
        </motion.div>
      )}

      {/* Layout utama 2-kolom di desktop agar pemilih paket + tombol Mulai tampil bersamaan di atas lipatan */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[1.14fr_0.86fr] lg:gap-4 lg:items-start">
        {/* Kolom kiri: Pemilih Track/Paket & Event Tryout Akbar */}
        <div className="flex flex-col gap-4 min-w-0">
          {/* Pemilih Track & Mode Tryout */}
          <div className="rounded-2xl border border-slate-800 bg-[#131c31] p-3.5 sm:p-4">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">
              Pilih Jalur Seleksi CASN &amp; Kedinasan
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mb-3.5">
              {TRYOUT_TRACK_GROUPS.map((group) => {
                const isTrackActive = selectedTrack === group.track;
                return (
                  <button
                    key={group.track}
                    type="button"
                    aria-pressed={isTrackActive}
                    onClick={() => {
                      playSound('click');
                      onClearStartError?.();
                      setSelectedTrack(group.track);
                      setSelectedMode(group.modes[0]);
                      setSelectedFocus('all');
                    }}
                    className={`min-h-[44px] rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer min-w-0 ${
                      isTrackActive
                        ? 'border-amber-400/80 bg-amber-500/15 text-amber-100 shadow-sm'
                        : 'border-slate-700/70 bg-[#0f172a] text-slate-300 hover:bg-[#18233d]'
                    }`}
                  >
                    <p className="font-display font-black text-xs leading-tight truncate">{group.label}</p>
                    <p className="text-[10px] font-bold text-slate-400 mt-0.5 truncate">{group.badge}</p>
                  </button>
                );
              })}
            </div>

            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">
              Pilih Paket Tryout · {activeTrackGroup.poolLabel}
            </p>
            <div className={`grid ${modeGridClass} gap-2`}>
              {visibleModes.map((modeKey, idx) => {
                const cfg = TRYOUT_MODE_INFO[modeKey];
                const isActive = selectedMode === modeKey;
                const spanClass =
                  idx === 0 && visibleModes.length === 5
                    ? 'col-span-2 sm:col-span-2'
                    : idx === 0 && visibleModes.length === 7
                      ? 'col-span-2 sm:col-span-3'
                      : '';
                return (
                  <button
                    key={modeKey}
                    type="button"
                    onClick={() => {
                      playSound('click');
                      onClearStartError?.();
                      setSelectedMode(modeKey);
                      setSelectedFocus('all');
                    }}
                    className={`min-h-[46px] rounded-xl border px-3 py-2 text-left transition-all cursor-pointer min-w-0 ${spanClass} ${
                      isActive
                        ? 'border-sky-400 bg-sky-500/20 text-white shadow-sm'
                        : 'border-slate-700/80 bg-[#18233d] text-slate-300 hover:bg-[#1e2c4c]'
                    }`}
                  >
                    <p className="font-display font-black text-xs leading-tight truncate">{cfg.shortLabel}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                      {cfg.composition.TOTAL} soal · {Math.round(cfg.durationSeconds / 60)} menit
                    </p>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-300 mt-2.5 leading-relaxed">{activeModeCfg.description}</p>

            {focusOptions.length > 0 ? (
              <div className="mt-3 pt-3 border-t border-slate-800/80">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300 mb-2">
                  Fokus Rumpun Materi Soal
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {focusOptions.map((opt, idx) => {
                    const isOptActive = (activeFocusOption?.id ?? 'all') === opt.id;
                    const focusSpan = idx === 0 && focusOptions.length % 2 === 1 ? 'col-span-2' : '';
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          playSound('click');
                          onClearStartError?.();
                          setSelectedFocus(opt.id);
                        }}
                        className={`min-h-[42px] rounded-xl border px-2.5 py-2 text-left transition-colors cursor-pointer min-w-0 ${focusSpan} ${
                          isOptActive
                            ? 'border-amber-400/75 bg-amber-500/15 text-amber-100'
                            : 'border-slate-800 bg-[#0b1120]/80 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <p className="font-display font-extrabold text-[11px] leading-tight truncate">{opt.label}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">{opt.hint}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="mt-2.5 rounded-xl bg-[#0b1120]/70 border border-slate-800/90 px-3 py-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold text-slate-300">
                <span className="font-display font-extrabold text-sky-300">
                  {isSkdSelected ? 'Sebaran Kisi-Kisi BKN:' : 'Struktur Modul Paket:'}
                </span>
                <span>
                  {isSkdSelected
                    ? 'Pilar Negara · Nasionalisme · Verbal · Numerik · Figural SVG · 6 Aspek TKP'
                    : `${compParts}${
                        activeModeCfg.moduleQuotas?.some(
                          (q) =>
                            q.packSlug.startsWith('pppk-man') ||
                            q.packSlug.startsWith('pppk-sos') ||
                            q.packSlug.startsWith('pppk-waw')
                        )
                          ? ' · Skala 1–4'
                          : ''
                      }`}
                </span>
              </div>
            )}
          </div>

          {/* Tryout Akbar Nasional Akhir Pekan (hanya di track SKD CPNS) */}
          {selectedTrack === 'skd-cpns' && akbarInfo && onStartAkbar && (
            <div className="rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-500/12 via-[#131c31] to-indigo-950/50 p-4 flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-display font-black uppercase tracking-wider text-amber-300">
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  Tryout Akbar Nasional · {akbarInfo.editionLabel}
                </span>
                <span
                  className={`text-[10px] font-display font-black px-2 py-0.5 rounded-full border ${
                    akbarInfo.isWeekendWindowOpen
                      ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-300'
                      : 'bg-sky-500/15 border-sky-400/35 text-sky-300'
                  }`}
                >
                  {akbarInfo.countdownText}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed flex items-start gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-300 flex-shrink-0 mt-0.5" />
                <span>{akbarInfo.scheduleSummary}</span>
              </p>
              {akbarRecord && (
                <p className="text-[11px] font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-1.5">
                  Skormu pekan ini: {akbarRecord.skorTotal}/550 ({akbarRecord.lulusSemua ? 'Lulus Passing Grade' : 'Belum Lulus PG'})
                </p>
              )}
              <button
                type="button"
                disabled={isStartingSolo}
                onClick={() => {
                  playSound('click');
                  onStartAkbar(akbarInfo.editionKey);
                }}
                className="w-full min-h-[42px] py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-600 active:border-b-0 text-slate-950 font-display font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Trophy className="w-4 h-4" />
                {akbarRecord ? 'Ulangi Paket Akbar Pekan Ini (110 Soal)' : 'Ikut Tryout Akbar Serentak (110 Soal)'}
              </button>
            </div>
          )}
        </div>

        {/* Kolom kanan: Tombol Aksi Utama & Spesifikasi Ujian */}
        <div className="flex flex-col gap-4 min-w-0">
          {/* Primary Action Buttons */}
          <div className="flex flex-col gap-2.5">
            {startError && (
              <div
                role="alert"
                className="flex items-start justify-between gap-2.5 rounded-2xl bg-red-500/15 border border-red-500/40 px-4 py-3 text-xs font-bold text-red-200"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                  <span>{startError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClearStartError?.();
                    onStartSolo(selectedMode, activeFocusOption?.id ?? 'all');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-red-500/25 hover:bg-red-500/40 text-red-100 font-display font-black text-[11px] flex-shrink-0 cursor-pointer"
                >
                  Coba Lagi
                </button>
              </div>
            )}

            <motion.button
              type="button"
              disabled={isStartingSolo}
              onClick={() => {
                if (isStartingSolo) return;
                playSound('click');
                onStartSolo(selectedMode, activeFocusOption?.id ?? 'all');
              }}
              whileTap={!isStartingSolo ? { y: 4 } : undefined}
              className="flex w-full cursor-pointer items-center gap-3.5 rounded-2xl bg-sky-500 hover:bg-sky-400 border-b-[5px] border-sky-700 active:border-b-0 px-4 sm:px-5 py-3.5 sm:py-4 text-left text-white disabled:opacity-65 disabled:cursor-not-allowed"
            >
              <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
                {isStartingSolo ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Play className="w-5 h-5 fill-white" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-display font-black text-sm sm:text-base leading-tight">
                  {isStartingSolo ? 'MENYIAPKAN TRYOUT…' : `MULAI ${activeModeCfg.label.toUpperCase()}`}
                </p>
                <p className="text-[11px] sm:text-xs font-bold text-sky-50/85 mt-0.5">
                  {isStartingSolo
                    ? `Mengambil ${activeModeCfg.composition.TOTAL} soal & menyusun paket ujian`
                    : `${activeModeCfg.composition.TOTAL} soal · ${durationMinutes} menit · soal acak tidak terulang`}
                </p>
              </div>
            </motion.button>

            <motion.button
              type="button"
              onClick={() => {
                playSound('click');
                onStartRoom();
              }}
              disabled={!isSupabaseConfigured || isStartingSolo}
              whileTap={isSupabaseConfigured && !isStartingSolo ? { y: 3 } : undefined}
              className="flex w-full cursor-pointer items-center gap-3.5 rounded-2xl bg-[#18233d] hover:bg-[#1e2c4c] border border-slate-700 border-b-4 border-b-slate-900 active:border-b px-4 sm:px-5 py-3 text-left text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <div className="w-10 h-10 rounded-xl bg-amber-400/15 flex items-center justify-center text-amber-400 flex-shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-display font-extrabold text-sm leading-tight">Tryout Bareng (Room)</p>
                <p className="text-[11px] font-semibold text-slate-400 mt-0.5">Ujian serentak &amp; ranking bersama</p>
              </div>
            </motion.button>
          </div>

          {/* Info Simulasi */}
          <div className="rounded-2xl border border-slate-800 bg-[#131c31] p-4">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-3">
              Spesifikasi Ujian
            </p>
            <div className="grid grid-cols-2 gap-2">
              {[
                {
                  icon: BookOpen,
                  color: 'text-sky-400',
                  label: `${activeModeCfg.composition.TOTAL} Soal`,
                  sub: compParts,
                },
                {
                  icon: Clock,
                  color: 'text-amber-400',
                  label: `${durationMinutes} Menit`,
                  sub: 'Timer sesi aktif',
                },
                { icon: TrendingUp, color: 'text-emerald-400', label: 'Navigasi Bebas', sub: 'Loncat soal kapan saja' },
                { icon: BookOpen, color: 'text-violet-400', label: 'Pembahasan', sub: 'Lengkap tiap nomor' },
              ].map((item, i) => {
                const Icon = item.icon;
                return (
                  <div key={i} className="bg-[#18233d] border border-slate-800 rounded-xl p-2.5 min-w-0">
                    <div className="flex items-center gap-1.5 text-white mb-0.5">
                      <Icon className={`w-4 h-4 flex-shrink-0 ${item.color}`} />
                      <span className="font-display font-extrabold text-xs truncate">{item.label}</span>
                    </div>
                    <p className="text-slate-400 text-[11px] leading-snug">{item.sub}</p>
                  </div>
                );
              })}
            </div>

            {/* Dynamic Formasi / Track Passing Grade */}
            <div className="mt-3 bg-[#0b1120] border border-slate-800 rounded-xl p-3">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  {isSkdSelected
                    ? `Ambang Batas (${formasiRule.label})`
                    : `Ambang Batas (${activeModeCfg.shortLabel})`}
                </p>
                {isSkdSelected && selectedMode !== 'full' && (
                  <span className="text-[10px] font-bold text-amber-300">Skala proporsional</span>
                )}
              </div>
              {isSkdSelected ? (
                <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs font-display font-black text-white">
                  {scaledThresholds.passingGradeTWK !== null && (
                    <span className="text-sky-400">TWK ≥ {scaledThresholds.passingGradeTWK}</span>
                  )}
                  {scaledThresholds.passingGradeTIU !== null && (
                    <span className="text-amber-400">TIU ≥ {scaledThresholds.passingGradeTIU}</span>
                  )}
                  {scaledThresholds.passingGradeTKP !== null && (
                    <span className="text-emerald-400">TKP ≥ {scaledThresholds.passingGradeTKP}</span>
                  )}
                  {scaledThresholds.passingGradeTotal !== null && (
                    <span className="text-violet-300">Total ≥ {scaledThresholds.passingGradeTotal}</span>
                  )}
                </div>
              ) : (
                <p className="text-xs font-display font-black text-emerald-300">
                  {activeModeCfg.passingSummary ?? 'Standar kelulusan resmi paket'}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Statistik + Tren + Bedah Soal */}
      {riwayat.length > 0 && (
        <div className="rounded-2xl border border-slate-800 bg-[#131c31] p-4">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-3">
            Riwayat & Statistik Kamu
          </p>
          <ScoreTrendChart sessions={riwayat} />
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

          <div className="flex flex-col gap-2">
            {riwayat.slice(0, 6).map((sesi, i) => {
              const modeTag = sesi.mode ? TRYOUT_MODE_INFO[sesi.mode].shortLabel : 'Tryout';
              const canReplay = Boolean(
                onOpenHistoryReview && Array.isArray(sesi.questionIds) && sesi.questionIds.length > 0
              );
              const isOpening = openingHistoryIdx === i;
              return (
                <div
                  key={sesi.id ?? `${sesi.tanggal}-${i}`}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-slate-800 last:border-0"
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs text-slate-200 font-bold">
                        {new Date(sesi.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                      </p>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                        {modeTag}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {!sesi.mode || isSkdTryoutMode(sesi.mode)
                        ? `TWK ${sesi.skorTWK} · TIU ${sesi.skorTIU} · TKP ${sesi.skorTKP}`
                        : `Skor ${sesi.skorTotal}/${sesi.totalMaxSkor ?? TRYOUT_MODE_INFO[sesi.mode].composition.TOTAL * 5} · ${TRYOUT_MODE_INFO[sesi.mode].composition.TOTAL} soal`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-display font-black text-white tabular-nums">{sesi.skorTotal}</span>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                        sesi.lulusSemua ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {sesi.lulusSemua ? 'LULUS' : 'BELUM'}
                    </span>
                    {canReplay && (
                      <button
                        type="button"
                        disabled={isOpening || openingHistoryIdx !== null}
                        onClick={async () => {
                          if (!onOpenHistoryReview) return;
                          playSound('click');
                          setOpeningHistoryIdx(i);
                          try {
                            await onOpenHistoryReview(sesi);
                          } finally {
                            setOpeningHistoryIdx(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-300 text-[11px] font-display font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        {isOpening ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <FileSearch className="w-3.5 h-3.5" />
                        )}
                        Bedah Soal
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

    </div>
  );
}
