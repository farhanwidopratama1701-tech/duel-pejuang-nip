'use client';

import { useEffect, useState } from 'react';
import TryoutConfirmation from './TryoutConfirmation';
import { motion } from 'framer-motion';
import { ArrowLeft, Play, Users, Clock, BookOpen, TrendingUp, RotateCcw, Trash2, Loader2, AlertCircle, FileSearch, Calendar, Trophy, Target, Layers } from 'lucide-react';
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
  TryoutPilarSource,
  TryoutSourcePool,
  TryoutSourceSelection,
  TryoutSourceStockMatrix,
  TRYOUT_PILAR_SOURCE_INFO,
  TRYOUT_SOURCE_INFO,
  TRYOUT_FOCUS_BY_MODE,
  TRYOUT_MODE_INFO,
  TRYOUT_TRACK_GROUPS,
  FORMASI_PASSING_RULES,
  PASSING_GRADE,
  MAX_SKOR,
  isSkdTryoutMode,
} from '@/lib/tryoutTypes';
import { loadSesiFromDB } from '@/lib/tryoutSupabase';
import { loadSkdOverview } from '@/lib/skdClient';
import {
  evaluateTryoutPassingGrade,
  formatSourceShortageMessage,
  getAvailableStockForPilarSource,
  loadTryoutAutosave,
  getTryoutAutosaveDeadline,
  clearTryoutAutosave,
  validateSkdSourceSelection,
  type TryoutAutosave,
} from '@/lib/tryoutLogic';
import { isSupabaseConfigured } from '@/lib/supabase';
import { playSound } from '@/lib/soundEffects';

interface TryoutMenuViewProps {
  profile: PlayerProfile;
  onStartSolo: (mode: TryoutMode, focusCluster?: TryoutFocusCluster, sourcePool?: TryoutSourcePool, sourceSelection?: TryoutSourceSelection) => void;
  onStartAkbar?: (editionKey: string) => void;
  onResumeSolo?: (autosave: TryoutAutosave) => void;
  onOpenHistoryReview?: (sesi: TryoutSesiRingkas) => Promise<void> | void;
  onRetryHistory?: (sesi: TryoutSesiRingkas, onlyWrong: boolean) => Promise<void> | void;
  onStartRoom: () => void;
  onBack: () => void;
  isStartingSolo?: boolean;
  startError?: string;
  onClearStartError?: () => void;
}

// Warna pilar konsisten dengan TryoutResultView: TWK=sky, TIU=amber, TKP=emerald
const PILLAR_META = [
  { key: 'TWK' as const, max: MAX_SKOR.TWK, passing: PASSING_GRADE.TWK, line: '#38bdf8', text: 'text-sky-400', bar: 'bg-sky-500' },
  { key: 'TIU' as const, max: MAX_SKOR.TIU, passing: PASSING_GRADE.TIU, line: '#fbbf24', text: 'text-amber-400', bar: 'bg-amber-500' },
  { key: 'TKP' as const, max: MAX_SKOR.TKP, passing: PASSING_GRADE.TKP, line: '#34d399', text: 'text-emerald-400', bar: 'bg-emerald-500' },
] as const;

type PillarKey = (typeof PILLAR_META)[number]['key'];

function pillarSkor(sesi: TryoutSesiRingkas, pillar: PillarKey): number {
  return sesi[`skor${pillar}`];
}

// Sesi yang benar-benar memuat pilar ini (drill SKD per pilar & tryout tanpa mode dianggap full)
function sessionIncludesPillar(sesi: TryoutSesiRingkas, pillar: PillarKey): boolean {
  if (sesi.mode && !isSkdTryoutMode(sesi.mode)) return false;
  const cfg = sesi.mode ? TRYOUT_MODE_INFO[sesi.mode] : TRYOUT_MODE_INFO.full;
  return cfg.composition[pillar] > 0;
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

  // Tren per pilar (% dari skor maks pilar), hanya sesi SKD yang memuat pilar tsb.
  const pillarLines = PILLAR_META.map((meta) => {
    const pts = chronological
      .map((sesi, idx) => {
        if (!sessionIncludesPillar(sesi, meta.key)) return null;
        const pct = Math.max(
          0,
          Math.min(100, Math.round((pillarSkor(sesi, meta.key) / meta.max) * 100))
        );
        const x =
          chronological.length === 1
            ? width / 2
            : padX + (idx / (chronological.length - 1)) * plotW;
        const y = padY + ((100 - pct) / 100) * plotH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .filter((v): v is string => v !== null);
    return { ...meta, pts };
  }).filter((l) => l.pts.length > 1);

  return (
    <div className="mb-3 rounded-xl border border-line bg-background p-3">
      <div className="flex items-center justify-between text-[10px] font-bold text-ink-2 mb-1.5">
        <span>Tren Persentase Skor ({chronological.length} sesi terakhir)</span>
        <span className="text-sky-700">0% – 100%</span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-24 overflow-visible"
        role="img"
        aria-label="Grafik tren skor tryout dari waktu ke waktu"
      >
        <defs>
          <linearGradient id="dpnTrendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e2e8f0" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#e2e8f0" stopOpacity="0.02" />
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
            stroke="#e2e8f0"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePts}
          />
        )}
        {pillarLines.map((line) => (
          <polyline
            key={line.key}
            fill="none"
            stroke={line.line}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.9"
            points={line.pts.join(' ')}
          />
        ))}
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
      <div className="flex items-center justify-center gap-3 flex-wrap mt-1">
        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-ink-2">
          <span className="w-3 h-[2.5px] rounded-full bg-slate-200 inline-block" /> Total
        </span>
        {pillarLines.map((line) => (
          <span
            key={line.key}
            className="inline-flex items-center gap-1 text-[10px] font-bold text-ink-2"
          >
            <span
              className="w-3 h-[2px] rounded-full inline-block"
              style={{ backgroundColor: line.line }}
            />
            {line.key}
          </span>
        ))}
      </div>
      {points.length === 1 && (
        <p className="text-[11px] text-ink-2 text-center mt-1">
          Selesaikan 1 sesi lagi untuk menampilkan garis tren perkembangan.
        </p>
      )}
    </div>
  );
}

// Rata-rata skor per pilar (maks 5 sesi terakhir) dibanding ambang batas BKN
function PillarProgressRows({ sessions }: { sessions: TryoutSesiRingkas[] }) {
  const rows = PILLAR_META.map((meta) => {
    const withPillar = sessions.filter((s) => sessionIncludesPillar(s, meta.key));
    const recent = withPillar.slice(0, 5);
    if (recent.length === 0) return null;

    const avg = Math.round(
      recent.reduce((sum, s) => sum + pillarSkor(s, meta.key), 0) / recent.length
    );
    const newest = pillarSkor(recent[0], meta.key);
    const prevAvg =
      recent.length > 1
        ? Math.round(
            recent.slice(1).reduce((sum, s) => sum + pillarSkor(s, meta.key), 0) /
              (recent.length - 1)
          )
        : null;
    const delta = prevAvg !== null ? newest - prevAvg : null;
    const pct = Math.max(0, Math.min(100, Math.round((avg / meta.max) * 100)));
    const passingPct = Math.max(0, Math.min(100, Math.round((meta.passing / meta.max) * 100)));
    const lulus = avg >= meta.passing;
    return { ...meta, count: recent.length, avg, delta, pct, passingPct, lulus };
  }).filter((r): r is NonNullable<typeof r> => r !== null);

  if (rows.length === 0) return null;

  // Pilar terlemah = paling jauh (dalam persen) di bawah ambangnya
  const weakest = rows
    .filter((r) => !r.lulus)
    .sort((a, b) => b.passingPct - b.pct - (a.passingPct - a.pct))[0];

  return (
    <div className="mb-3 rounded-xl border border-line bg-background p-3">
      <div className="flex items-center justify-between text-[10px] font-bold text-ink-2 mb-2">
        <span>Rata-rata per Pilar ({rows[0].count} sesi terakhir) vs Ambang BKN</span>
        <span className="text-ink-2/75">garis putih = ambang</span>
      </div>
      <div className="flex flex-col gap-2.5">
        {rows.map((r) => (
          <div key={r.key}>
            <div className="flex items-center justify-between mb-1">
              <span className={`text-[11px] font-extrabold ${r.text}`}>{r.key}</span>
              <span className="text-[11px] font-bold text-ink-2 tabular-nums">
                {r.avg}/{r.max}
                {r.delta !== null && r.delta !== 0 && (
                  <span className={r.delta > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                    {' '}
                    {r.delta > 0 ? '▲' : '▼'} {Math.abs(r.delta)}
                  </span>
                )}
              </span>
            </div>
            <div className="relative h-2.5 rounded-full bg-surface-2">
              <div
                className={`h-full rounded-full ${r.bar} ${r.lulus ? '' : 'opacity-70'}`}
                style={{ width: `${r.pct}%` }}
              />
              <div
                className="absolute top-[-3px] h-[16px] w-[2px] bg-slate-100 rounded"
                style={{ left: `${r.passingPct}%` }}
                title={`Ambang ${r.key}: ${r.passing}`}
              />
            </div>
          </div>
        ))}
      </div>
      {weakest && (
        <p className="text-[10px] text-ink-2 mt-2.5 leading-snug">
          Fokus latihan{' '}
          <span className={`font-extrabold ${weakest.text}`}>{weakest.key}</span> — rata-rata{' '}
          {weakest.passing - weakest.avg} poin di bawah ambang batasnya.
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
  onRetryHistory,
  onStartRoom,
  onBack,
  isStartingSolo = false,
  startError = '',
  onClearStartError,
}: TryoutMenuViewProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [selectedTrack, setSelectedTrack] = useState<TryoutTrackCategory>('skd-cpns');
  const [selectedMode, setSelectedMode] = useState<TryoutMode>('full');
  const [selectedFocus, setSelectedFocus] = useState<TryoutFocusCluster>('all');
  const [selectedSource, setSelectedSource] = useState<TryoutSourcePool>('all');
  const [sourceSelection, setSourceSelection] = useState<TryoutSourceSelection>({ TWK: 'model-lama', TIU: 'model-lama', TKP: 'model-lama' });
  const [riwayat, setRiwayat] = useState<TryoutSesiRingkas[]>([]);
  const [autosave, setAutosave] = useState<TryoutAutosave | null>(null);
  const [autosaveMinutes, setAutosaveMinutes] = useState(0);
  const [openingHistoryIdx, setOpeningHistoryIdx] = useState<number | null>(null);
  const [retryingHistoryKey, setRetryingHistoryKey] = useState<string | null>(null);
  const [akbarInfo, setAkbarInfo] = useState<TryoutAkbarScheduleInfo | null>(null);
  const [akbarRecord, setAkbarRecord] = useState<TryoutAkbarRecord | null>(null);
  const [sourceStock, setSourceStock] = useState<TryoutSourceStockMatrix | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      const saved = loadTryoutAutosave();
      setAutosave(saved);
      setAutosaveMinutes(saved ? Math.max(0, Math.ceil((getTryoutAutosaveDeadline(saved) - Date.now()) / 60000)) : 0);
      const schedule = getTryoutAkbarSchedule();
      setAkbarInfo(schedule);
      setAkbarRecord(loadAkbarRecordForEdition(schedule.editionKey));
    });
    loadSesiFromDB(profile.nickname || 'Pejuang').then((rows) => {
      if (!cancelled) setRiwayat(rows);
    });
    loadSkdOverview()
      .then((overview) => {
        if (!cancelled && overview.sourceStock) {
          setSourceStock(overview.sourceStock);
        }
      })
      .catch(() => {});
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
  const PILAR_SOURCE_ORDER: TryoutPilarSource[] = ['model-lama', 'yudi', 'mixed', 'tegar'];
  const stockValidation = isSkdSelected && sourceStock
    ? validateSkdSourceSelection(sourceStock, selectedMode, selectedSource, sourceSelection)
    : { ok: true, shortages: [] };
  const hasStockShortage = stockValidation.shortages.length > 0;
  const stockShortageText = formatSourceShortageMessage(stockValidation.shortages);
  const activeSourceSummaryText = isSkdSelected
    ? (['TWK', 'TIU', 'TKP'] as const)
        .filter((p) => activeModeCfg.composition[p] > 0)
        .map((p) => {
          const src = sourceSelection[p];
          const label = TRYOUT_PILAR_SOURCE_INFO[src].shortLabel;
          const avail = sourceStock ? getAvailableStockForPilarSource(sourceStock, p, src) : null;
          return avail !== null ? `${p}: ${label} (stok ${avail.toLocaleString('id-ID')})` : `${p}: ${label}`;
        })
        .join(' · ')
    : selectedMode === 'skb-prakom-irittech' || (selectedMode === 'skb-komputer' && selectedSource === 'irittech')
      ? `Sumber: Irit Tech ID · SKB Prakom (${sourceStock?.iritTechCount ?? 90} soal)`
      : null;

  return (
    <div className="stitch-tryout flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => {
            playSound('click');
            onBack();
          }}
          aria-label="Kembali"
          className="w-11 h-11 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-ink hover:bg-surface-2 cursor-pointer flex-shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="font-display text-2xl font-bold text-ink leading-tight sm:text-[28px]">Simulasi Ujian CAT</h1>
          <p className="text-sm text-ink-2 mt-1">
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
              <p className="font-display font-black text-amber-800 text-sm">Sesi Tryout Tersimpan</p>
              <p className="text-xs text-ink-2 mt-0.5">
                {autosave.answers.filter((a) => a.answer !== null).length}/{autosave.questions.length} terjawab · sisa{' '}
                {autosaveMinutes} menit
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

      <div className="border-b border-[#8890a8] pb-4">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-ink-2 mb-2">
              Pilih Jalur Seleksi CASN &amp; Kedinasan
            </p>
            <div className="flex flex-wrap gap-2">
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
                      setSelectedSource('all');
                    }}
                    className={`min-h-[44px] rounded-md border-2 px-4 py-2 text-left transition-all cursor-pointer ${
                      isTrackActive
                        ? 'border-[#172033] bg-secondary text-ink shadow-[3px_3px_0_#172033]'
                        : 'border-[#172033] bg-surface text-ink hover:bg-surface-2'
                    }`}
                  >
                    <p className="font-display font-black text-xs leading-tight truncate">{group.label}</p>
                    <p className="text-[10px] font-bold text-ink-2 mt-0.5 truncate">{group.badge}</p>
                  </button>
                );
              })}
            </div>

      </div>

      {/* Layout utama 2-kolom di desktop agar pemilih paket + tombol Mulai tampil bersamaan di atas lipatan */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[1.14fr_0.86fr] lg:gap-4 lg:items-start">
        {/* Kolom kiri: Pemilih Track/Paket & Event Tryout Akbar */}
        <div className="flex flex-col gap-4 min-w-0">
          {/* Pemilih Track & Mode Tryout */}
          <div className="rounded-md bg-surface">
            <h2 className="mb-3 font-display text-xl font-bold text-ink">
              1. Pilih Paket Tryout · {activeTrackGroup.poolLabel}
            </h2>
            <div className="stitch-package-list">
              {visibleModes.map((modeKey) => {
                const cfg = TRYOUT_MODE_INFO[modeKey];
                const active = selectedMode === modeKey;
                return (
                  <button key={modeKey} type="button" aria-pressed={active} onClick={() => {
                    playSound('click');
                    onClearStartError?.();
                    setSelectedMode(modeKey);
                    setSelectedFocus('all');
                    setSelectedSource('all');
                  }} className={`stitch-package-row ${active ? 'is-selected' : ''}`}>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2 font-display text-base font-bold text-ink">
                        {cfg.label}
                        {active && <span className="rounded-sm border border-[#172033] bg-primary px-2 py-0.5 text-xs text-white">Terpilih</span>}
                      </span>
                      <span className="mt-1 block text-sm text-ink-2">{cfg.description}</span>
                    </span>
                    <span className="shrink-0 rounded-sm border border-[#172033] bg-background px-2 py-1 font-mono-tabular text-xs font-bold">
                      {Math.round(cfg.durationSeconds / 60)} Menit
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Sumber Soal SKB Prakom: Bank SKB vs Irit Tech ID */}
            {selectedMode === 'skb-komputer' && (
              <div className="mt-3 pt-3 border-t border-line">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-ink-2">
                    <Layers className="w-3.5 h-3.5 text-primary" />
                    Sumber Soal SKB Prakom
                  </p>
                  <span className="text-[10px] font-bold text-primary bg-primary-soft px-2 py-0.5 rounded-full">
                    Tetap {activeModeCfg.composition.TOTAL} soal
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {([
                    { id: 'all' as TryoutSourcePool, label: 'Bank SKB (5.000)' },
                    { id: 'irittech' as TryoutSourcePool, label: `Irit Tech ID (50/${sourceStock?.iritTechCount ?? 90})` },
                  ]).map((opt) => {
                    const isSrcActive = selectedSource === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={isSrcActive}
                        onClick={() => {
                          playSound('click');
                          onClearStartError?.();
                          setSelectedSource(opt.id);
                        }}
                        className={`min-h-[40px] rounded-xl border px-2.5 py-2 text-center transition-all cursor-pointer ${
                          isSrcActive
                            ? opt.id === 'irittech'
                              ? 'border-warning bg-warning-soft text-on-warning-soft shadow-sm'
                              : 'border-primary bg-primary-soft text-on-primary-soft shadow-sm'
                            : 'border-line bg-surface-2 text-ink-2 hover:bg-primary-soft/60'
                        }`}
                      >
                        <p className="font-display font-extrabold text-[11px] leading-tight truncate">
                          {opt.label}
                        </p>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-ink-2 mt-1.5 leading-snug">
                  {selectedSource === 'irittech'
                    ? TRYOUT_SOURCE_INFO.irittech.hint
                    : 'Pool lengkap 5.000+ soal SKB Kekomputeran (termasuk SPBE, SQL, Jaringan, OWASP).'}
                </p>
              </div>
            )}

            {/* Sumber soal dipilih terpisah untuk tiap pilar SKD. */}
            {isSkdSelected && (
              <div className="mt-3 pt-3 border-t border-line">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-ink-2">
                    <Layers className="w-3.5 h-3.5 text-primary" />
                    Sumber Soal per Subtes
                  </p>
                  <span className="text-[10px] font-bold text-primary bg-primary-soft px-2 py-0.5 rounded-full">
                    Tetap {activeModeCfg.composition.TOTAL} soal
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(['TWK', 'TIU', 'TKP'] as const).map((pilar) => {
                    const needed = activeModeCfg.composition[pilar];
                    const activeForMode = needed > 0;
                    const currentSource = sourceSelection[pilar];
                    const currentAvail = sourceStock
                      ? getAvailableStockForPilarSource(sourceStock, pilar, currentSource)
                      : null;
                    const isShort = activeForMode && currentAvail !== null && currentAvail < needed;
                    return (
                      <label
                        key={pilar}
                        className={`rounded-xl border p-2 ${
                          isShort
                            ? 'border-rose-500/60 bg-rose-500/10'
                            : activeForMode
                              ? 'border-line bg-surface-2'
                              : 'border-line/60 bg-surface-2/40 opacity-60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="font-display font-extrabold text-[11px] text-ink">{pilar}</span>
                          <span className="text-[10px] font-bold text-ink-2 tabular-nums">
                            {activeForMode ? `butuh ${needed}` : 'tidak dipakai'}
                          </span>
                        </div>
                        <select
                          value={currentSource}
                          disabled={!activeForMode}
                          onChange={(event) => {
                            playSound('click');
                            onClearStartError?.();
                            setSourceSelection((current) => ({ ...current, [pilar]: event.target.value as TryoutPilarSource }));
                          }}
                          className="w-full rounded-lg border border-line bg-background px-2 py-2 text-[11px] font-semibold text-ink disabled:cursor-not-allowed"
                        >
                          {PILAR_SOURCE_ORDER.map((srcKey) => {
                            const info = TRYOUT_PILAR_SOURCE_INFO[srcKey];
                            const avail = sourceStock
                              ? getAvailableStockForPilarSource(sourceStock, pilar, srcKey)
                              : null;
                            const insufficient = activeForMode && avail !== null && avail < needed;
                            const suffix = avail === null
                              ? ''
                              : insufficient
                                ? ` (${avail} — kurang ${needed - avail})`
                                : ` (${avail.toLocaleString('id-ID')})`;
                            return (
                              <option
                                key={srcKey}
                                value={srcKey}
                                disabled={insufficient && srcKey !== currentSource}
                              >
                                {info.shortLabel}{suffix}
                              </option>
                            );
                          })}
                        </select>
                        {isShort && currentAvail !== null && (
                          <p className="mt-1 text-[10px] font-bold text-rose-700 leading-snug">
                            Stok {currentAvail}/{needed} (kurang {needed - currentAvail} soal).
                          </p>
                        )}
                      </label>
                    );
                  })}
                </div>
                {hasStockShortage && (
                  <div
                    role="alert"
                    className="mt-2 rounded-xl border border-rose-500/50 bg-rose-500/10 px-3 py-2 text-[11px] font-semibold text-rose-800 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                    <span>{stockShortageText}</span>
                  </div>
                )}
                <p className="text-[10px] text-ink-2 mt-1.5 leading-snug">
                  <strong>Semua sumber SKD</strong>: acak terstratifikasi dari seluruh SKD terkurasi (Yudi + Sahatu).{' '}
                  <strong>Campuran</strong>: porsi seimbang ~50% Yudi + ~50% Sahatu/Tegar lalu diacak.{' '}
                  Soal SKB Prakom (Irit Tech ID) terpisah di jalur <strong>SKB &amp; Psikotes</strong>.
                </p>
              </div>
            )}

            {focusOptions.length > 0 ? (
              <div className="mt-3 pt-3 border-t border-line">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 mb-2">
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
                            ? 'border-amber-500 bg-amber-500/15 text-amber-900'
                            : 'border-line bg-background text-ink-2 hover:border-line'
                        }`}
                      >
                        <p className="font-display font-extrabold text-[11px] leading-tight truncate">{opt.label}</p>
                        <p className="text-[10px] text-ink-2 mt-0.5 line-clamp-1">{opt.hint}</p>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-ink-2 mt-1.5">Jika soal fokus kurang, sisa kuota diisi dari kategori yang sama.</p>
              </div>
            ) : (
              <div className="mt-2.5 rounded-xl bg-surface-2/60 border border-line/90 px-3 py-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold text-ink-2">
                <span className="font-display font-extrabold text-sky-700">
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
            <div className="rounded-2xl border border-amber-500/40 bg-warning-soft/50 p-4 flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-display font-black uppercase tracking-wider text-amber-800">
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  Tryout Akbar Nasional · {akbarInfo.editionLabel}
                </span>
                <span
                  className={`text-[10px] font-display font-black px-2 py-0.5 rounded-full border ${
                    akbarInfo.isWeekendWindowOpen
                      ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-300'
                      : 'bg-primary-soft border-primary/30 text-on-primary-soft'
                  }`}
                >
                  {akbarInfo.countdownText}
                </span>
              </div>
              <p className="text-xs text-ink-2 leading-relaxed flex items-start gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-800 flex-shrink-0 mt-0.5" />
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
        <div className="stitch-tryout-summary flex flex-col gap-4 min-w-0">
          {/* Primary Action Buttons */}
          <div className="stitch-tryout-actions flex flex-col gap-2.5">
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
                    onStartSolo(
                      selectedMode,
                      activeFocusOption?.id ?? 'all',
                      isSkdSelected || selectedMode === 'skb-komputer' ? selectedSource : 'all',
                      isSkdSelected ? sourceSelection : undefined
                    );
                  }}
                  className="px-2.5 py-1 rounded-lg bg-red-500/25 hover:bg-red-500/40 text-red-100 font-display font-black text-[11px] flex-shrink-0 cursor-pointer"
                >
                  Coba Lagi
                </button>
              </div>
            )}

            <motion.button
              type="button"
              disabled={isStartingSolo || hasStockShortage}
              onClick={() => {
                if (isStartingSolo || hasStockShortage) return;
                playSound('click');
                setConfirmOpen(true);
              }}
              whileTap={!isStartingSolo && !hasStockShortage ? { y: 4 } : undefined}
              className="flex w-full cursor-pointer items-center gap-3.5 rounded-md bg-primary hover:bg-primary border-2 border-[#172033] shadow-[3px_3px_0_#172033] px-4 sm:px-5 py-3.5 sm:py-4 text-left text-white disabled:opacity-65 disabled:cursor-not-allowed"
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
                <p className="text-[11px] sm:text-xs font-bold text-white/90 mt-0.5">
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
              className="flex w-full cursor-pointer items-center gap-3.5 rounded-2xl bg-surface hover:bg-surface-2 border border-line px-4 sm:px-5 py-3 text-left text-ink transition-colors disabled:cursor-not-allowed disabled:opacity-40"
            >
              <div className="w-10 h-10 rounded-xl bg-warning-soft flex items-center justify-center text-warning flex-shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-display font-extrabold text-sm leading-tight">Tryout Bareng (Room)</p>
                <p className="text-[11px] font-semibold text-ink-2 mt-0.5">Ujian serentak &amp; ranking bersama</p>
              </div>
            </motion.button>
          </div>

          {/* Info Simulasi */}
          <div className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="mb-3 font-display text-lg font-bold text-ink">Ringkasan Paket Terpilih</h2>
            <p className="mb-3 border-y border-[#8890a8] py-3 text-sm font-bold text-ink">
              {activeModeCfg.label}
              {activeSourceSummaryText && (
                <span className="mt-1 block text-[11px] font-semibold text-ink-2 leading-snug">
                  {activeSourceSummaryText}
                </span>
              )}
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
                  <div key={i} className="bg-surface-2 border border-line rounded-xl p-2.5 min-w-0">
                    <div className="flex items-center gap-1.5 text-ink mb-0.5">
                      <Icon className={`w-4 h-4 flex-shrink-0 ${item.color}`} />
                      <span className="font-display font-extrabold text-xs truncate">{item.label}</span>
                    </div>
                    <p className="text-ink-2 text-[11px] leading-snug">{item.sub}</p>
                  </div>
                );
              })}
            </div>

            {/* Dynamic Formasi / Track Passing Grade */}
            <div className="mt-3 bg-background border border-line rounded-xl p-3">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-2">
                  {isSkdSelected
                    ? `Ambang Batas (${formasiRule.label})`
                    : `Ambang Batas (${activeModeCfg.shortLabel})`}
                </p>
                {isSkdSelected && selectedMode !== 'full' && (
                  <span className="text-[10px] font-bold text-amber-800">Skala proporsional</span>
                )}
              </div>
              {isSkdSelected ? (
                <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs font-display font-black text-ink">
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
                <p className="text-xs font-display font-black text-emerald-700">
                  {activeModeCfg.passingSummary ?? 'Standar kelulusan resmi paket'}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {confirmOpen && <TryoutConfirmation config={activeModeCfg}
        sources={isSkdSelected ? sourceSelection : undefined}
        sourceStock={sourceStock ?? undefined}
        shortages={stockValidation.shortages}
        sourceLabelOverride={
          selectedMode === 'skb-prakom-irittech' || (selectedMode === 'skb-komputer' && selectedSource === 'irittech')
            ? `Irit Tech ID · SKB Prakom (${sourceStock?.iritTechCount ?? 90} soal)`
            : undefined
        }
        busy={isStartingSolo}
        onCancel={() => setConfirmOpen(false)} onConfirm={() => {
          setConfirmOpen(false);
          onStartSolo(selectedMode, activeFocusOption?.id ?? 'all',
            selectedMode === 'skb-prakom-irittech'
              ? 'irittech'
              : isSkdSelected || selectedMode === 'skb-komputer'
                ? selectedSource
                : 'all',
            isSkdSelected ? sourceSelection : undefined);
        }} />}

      {/* Statistik + Tren + Bedah Soal */}
      {riwayat.length > 0 && (
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-ink-2 mb-3">
            Riwayat & Statistik Kamu
          </p>
          <ScoreTrendChart sessions={riwayat} />
          <PillarProgressRows sessions={riwayat} />
          <div className="grid grid-cols-3 gap-2 mb-3">
            <div className="bg-surface-2 rounded-xl p-2 text-center">
              <p className="font-display text-xl font-black text-sky-400">{riwayat.length}</p>
              <p className="text-[10px] text-ink-2 font-bold">Sesi</p>
            </div>
            <div className="bg-surface-2 rounded-xl p-2 text-center">
              <p className="font-display text-xl font-black text-emerald-400">{bestScore}</p>
              <p className="text-[10px] text-ink-2 font-bold">Terbaik</p>
            </div>
            <div className="bg-surface-2 rounded-xl p-2 text-center">
              <p className="font-display text-xl font-black text-amber-400">{avgScore}</p>
              <p className="text-[10px] text-ink-2 font-bold">Rata-rata</p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {riwayat.slice(0, 8).map((sesi, i) => {
              const modeTag = sesi.mode ? TRYOUT_MODE_INFO[sesi.mode].shortLabel : 'Tryout';
              const srcTag =
                sesi.sourcePool && sesi.sourcePool !== 'all'
                  ? TRYOUT_SOURCE_INFO[sesi.sourcePool].shortLabel
                  : null;
              const canReplay = Boolean(
                Array.isArray(sesi.questionIds) && sesi.questionIds.length > 0
              );
              const isOpening = openingHistoryIdx === i;
              const isRetryingAll = retryingHistoryKey === `all-${i}`;
              const isRetryingWrong = retryingHistoryKey === `wrong-${i}`;
              const isBusy = openingHistoryIdx !== null || retryingHistoryKey !== null;
              return (
                <div
                  key={sesi.id ?? `${sesi.tanggal}-${i}`}
                  className="flex flex-col gap-2 py-2.5 border-b border-line last:border-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-xs text-ink font-bold">
                          {new Date(sesi.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                        </p>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-surface-2 text-ink-2">
                          {modeTag}
                        </span>
                        {srcTag && (
                          <span
                            className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded ${
                              sesi.sourcePool === 'yudi' || sesi.sourcePool === 'irittech' || sesi.sourcePool?.startsWith('sahatu-')
                                ? 'bg-warning-soft text-on-warning-soft'
                                : 'bg-primary-soft text-on-primary-soft'
                            }`}
                          >
                            {srcTag}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-ink-2 mt-0.5">
                        {!sesi.mode || isSkdTryoutMode(sesi.mode)
                          ? `TWK ${sesi.skorTWK} · TIU ${sesi.skorTIU} · TKP ${sesi.skorTKP}`
                          : `Skor ${sesi.skorTotal}/${sesi.totalMaxSkor ?? TRYOUT_MODE_INFO[sesi.mode].composition.TOTAL * 5} · ${TRYOUT_MODE_INFO[sesi.mode].composition.TOTAL} soal`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-display font-black text-ink tabular-nums">{sesi.skorTotal}</span>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                          sesi.lulusSemua
                            ? 'bg-success-soft text-on-success-soft'
                            : 'bg-danger-soft text-danger'
                        }`}
                      >
                        {sesi.lulusSemua ? 'LULUS' : 'BELUM'}
                      </span>
                    </div>
                  </div>
                  {canReplay && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {onOpenHistoryReview && (
                        <button
                          type="button"
                          disabled={isBusy}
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
                          className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg bg-primary-soft hover:bg-primary/20 border border-primary/25 text-on-primary-soft text-[11px] font-display font-extrabold cursor-pointer disabled:opacity-50"
                        >
                          {isOpening ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <FileSearch className="w-3.5 h-3.5" />
                          )}
                          Bedah Soal
                        </button>
                      )}
                      {onRetryHistory && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              playSound('click');
                              setRetryingHistoryKey(`wrong-${i}`);
                              try {
                                await onRetryHistory(sesi, true);
                              } finally {
                                setRetryingHistoryKey(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg bg-warning-soft hover:bg-warning/20 border border-warning/30 text-on-warning-soft text-[11px] font-display font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            {isRetryingWrong ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Target className="w-3.5 h-3.5" />
                            )}
                            Ulangi Salah
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              playSound('click');
                              setRetryingHistoryKey(`all-${i}`);
                              try {
                                await onRetryHistory(sesi, false);
                              } finally {
                                setRetryingHistoryKey(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg bg-surface-2 hover:bg-primary-soft border border-line text-ink-2 text-[11px] font-display font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            {isRetryingAll ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <RotateCcw className="w-3.5 h-3.5" />
                            )}
                            Ulangi Semua
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

    </div>
  );
}
