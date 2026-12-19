'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { RotateCcw, BookOpen, Home, CheckCircle, XCircle, Loader2, Target, Play, Share2, Check, Award, BarChart3 } from 'lucide-react';
import { playSound } from '@/lib/soundEffects';
import {
  TryoutResult,
  TryoutSectionScore,
  TRYOUT_MODE_INFO,
  TRYOUT_SOURCE_INFO,
  FORMASI_PASSING_RULES,
  isSkdTryoutMode,
} from '@/lib/tryoutTypes';
import { formatSubkategori } from '@/lib/gameLogic';
import { hitungPersentase } from '@/lib/tryoutLogic';
import { buildTryoutReviewEntries, computeTopicBreakdown } from '@/lib/studyReview';

interface TryoutResultViewProps {
  result: TryoutResult;
  onUlang: () => void;
  onRetryWrong?: () => void;
  onRetrySameSet?: () => void;
  onPembahasan: () => void;
  onBackToMenu: () => void;
  onPracticeWeakTopic?: (pilarOrModule: string, topicLabel: string) => void;
  isStartingSolo?: boolean;
  startError?: string;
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
  passing: number | null;
  lulus: boolean;
  color: string;
  delay: number;
  noThresholdNote?: string;
}

function PilarBar({ label, skor, max, passing, lulus, color, delay, noThresholdNote }: PilarBarProps) {
  const pct = hitungPersentase(skor, max);
  const passingPct = passing !== null ? hitungPersentase(passing, max) : null;
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.22, ease: [0.2, 0, 0, 1] }}
      className="bg-surface rounded-[20px] border border-line p-4 sm:p-5"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full text-ink ${color}`}>{label}</span>
          {passing !== null && (
            lulus
              ? <CheckCircle className="w-4 h-4 text-success" />
              : <XCircle className="w-4 h-4 text-danger" />
          )}
        </div>
        <span className="font-display font-bold text-ink text-lg tabular-nums">
          {skor}<span className="text-ink-2 text-sm font-medium">/{max}</span>
        </span>
      </div>

      {/* Bar */}
      <div className="relative w-full h-3.5 bg-surface-2 rounded-full overflow-visible mt-5">
        {passing !== null && passingPct !== null && (
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-danger z-10"
            style={{ left: `${passingPct}%` }}
          >
            <span
              className={`absolute -top-5 text-[11px] font-semibold text-danger whitespace-nowrap ${
                passingPct > 75 ? 'right-0' : passingPct < 20 ? 'left-0' : '-translate-x-1/2 left-0'
              }`}
            >
              PG: {passing}
            </span>
          </div>
        )}
        {/* Score bar */}
        <motion.div
          className={`h-full rounded-full ${
            passing === null ? 'bg-primary' : lulus ? 'bg-success' : 'bg-danger'
          }`}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ delay: delay + 0.15, duration: 0.7, ease: 'easeOut' }}
        />
      </div>

      <p
        className={`text-xs font-semibold mt-2.5 ${
          passing === null ? 'text-ink-2' : lulus ? 'text-on-success-soft' : 'text-danger'
        }`}
      >
        {passing === null
          ? (noThresholdNote ?? 'Tanpa ambang pilar (masuk target total formasi)')
          : lulus
          ? 'Lulus ambang batas'
          : `Kurang ${passing - skor} poin dari ambang batas`}
      </p>
    </motion.div>
  );
}

export default function TryoutResultView({
  result,
  onUlang,
  onRetryWrong,
  onRetrySameSet,
  onPembahasan,
  onBackToMenu,
  onPracticeWeakTopic,
  isStartingSolo = false,
  startError = '',
}: TryoutResultViewProps) {
  const [shareCopied, setShareCopied] = useState(false);
  useEffect(() => {
    if (result.lulusSemua) {
      confetti({ particleCount: 150, spread: 90, origin: { y: 0.5 }, colors: ['#6366f1', '#10b981', '#f59e0b', '#ef4444'] });
      setTimeout(() => confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } }), 700);
    }
  }, [result.lulusSemua]);

  const totalMaxSkor =
    result.totalMaxSkor ?? result.maxTWK + result.maxTIU + result.maxTKP;
  const totalPct = hitungPersentase(result.skorTotal, totalMaxSkor);
  const modeInfo = TRYOUT_MODE_INFO[result.mode ?? 'full'];
  const isSkdMode = isSkdTryoutMode(result.mode);
  const hasSectionBreakdown =
    !isSkdMode && Array.isArray(result.sectionBreakdown) && result.sectionBreakdown.length > 0;
  const SECTION_COLORS: Record<NonNullable<TryoutSectionScore['color']>, string> = {
    sky: 'bg-sky-500',
    amber: 'bg-amber-500',
    emerald: 'bg-emerald-500',
    violet: 'bg-violet-500',
    rose: 'bg-rose-500',
    teal: 'bg-teal-500',
  };
  const formasiInfo = FORMASI_PASSING_RULES[result.formasi ?? 'umum'];
  const passingTWK = result.passingGradeTWK !== undefined ? result.passingGradeTWK : isSkdMode ? 65 : null;
  const passingTIU = result.passingGradeTIU !== undefined ? result.passingGradeTIU : isSkdMode ? 80 : null;
  const passingTKP = result.passingGradeTKP !== undefined ? result.passingGradeTKP : isSkdMode ? 166 : null;
  const passingTotal = result.passingGradeTotal ?? null;
  const totalQCount = Math.max(1, result.questions.length);
  const avgSecPerQ = Math.round(result.durasiDetik / totalQCount);
  const flaggedCount = result.answers.filter((a) => a.status === 'flagged').length;
  const weakTopics = computeTopicBreakdown(buildTryoutReviewEntries(result))
    .filter((t) => t.needsReviewCount > 0)
    .slice(0, 3);

  const handleShareScorecard = async () => {
    playSound('click');
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://duel-pejuang-nip.vercel.app';
    const trackLabel = isSkdMode ? formasiInfo.label : modeInfo.shortLabel;
    const shareUrl =
      `${origin}/share?mode=tryout` +
      `&name=${encodeURIComponent(result.nickname || 'Pejuang NIP')}` +
      `&formasi=${encodeURIComponent(trackLabel)}` +
      `&total=${result.skorTotal}&max=${totalMaxSkor}` +
      `&twk=${result.skorTWK}&tiu=${result.skorTIU}&tkp=${result.skorTKP}` +
      `&pass=${result.lulusSemua ? '1' : '0'}`;
    const shareText = isSkdMode
      ? `Skor Tryout CAT SKD saya: ${result.skorTotal}/${totalMaxSkor} (TWK ${result.skorTWK} · TIU ${result.skorTIU} · TKP ${result.skorTKP}). Coba kalahkan di: ${shareUrl}`
      : `Skor Tryout ${modeInfo.label} saya: ${result.skorTotal}/${totalMaxSkor} (${totalPct}%). Coba kalahkan di: ${shareUrl}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Kartu Skor Tryout CAT BKN', text: shareText, url: shareUrl });
      } else {
        await navigator.clipboard?.writeText(shareText);
      }
      playSound('correct');
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    } catch {
      try {
        await navigator.clipboard?.writeText(shareText);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2500);
      } catch {
        // ignore
      }
    }
  };

  return (
    <div className="md:rounded-[24px] bg-background md:bg-surface md:border md:border-line overflow-hidden">
      {/* Header */}
      <div className={`py-6 sm:py-8 px-4 text-center border-b border-line ${result.lulusSemua ? 'bg-gradient-to-b from-emerald-950/90 to-[#11192c]' : 'bg-gradient-to-b from-slate-900 to-[#11192c]'}`}>
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 16 }}
          className={`w-16 h-16 mx-auto mb-3 rounded-2xl border flex items-center justify-center ${
            result.lulusSemua
              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
              : 'bg-sky-500/15 border-sky-400/40 text-sky-300'
          }`}
        >
          {result.lulusSemua ? <Award className="w-8 h-8" /> : <BarChart3 className="w-8 h-8" />}
        </motion.div>
        <div className="flex flex-wrap items-center justify-center gap-1.5 mb-2">
          <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/35 text-sky-200">
            {modeInfo.label}
          </span>
          <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/35 text-amber-200">
            {isSkdMode ? formasiInfo.label : (result.passingRuleLabel ?? modeInfo.shortLabel)}
          </span>
          {result.sourcePool && result.sourcePool !== 'all' && (
            <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-200">
              {TRYOUT_SOURCE_INFO[result.sourcePool].shortLabel}
            </span>
          )}
        </div>
        <motion.h1
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-3xl font-display font-black text-ink"
        >
          {result.lulusSemua ? 'SELAMAT! LULUS!' : 'Hasil Tryout'}
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.35 }}
          className="text-ink-2 font-semibold mt-1 text-sm"
        >
          {result.nickname} · {new Date(result.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
        </motion.p>

        {/* Skor Total */}
        <motion.div
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.4, type: 'spring' }}
          className="mt-4 inline-block bg-surface border border-line rounded-2xl px-8 py-4 shadow-xl"
        >
          <p className="text-ink-2 text-xs uppercase tracking-wider font-bold">TOTAL SKOR</p>
          <p className="text-5xl font-display font-black text-ink tabular-nums mt-0.5">
            <CountUp target={result.skorTotal} />
            <span className="text-2xl text-ink-2">/{totalMaxSkor}</span>
          </p>
          <p className="text-sky-700 text-sm font-bold mt-1">{totalPct}% dari skor maksimal</p>
          {passingTotal !== null && (
            <p className={`text-xs font-extrabold mt-1 ${result.lulusTotal !== false ? 'text-emerald-700' : 'text-rose-700'}`}>
              Target Total {isSkdMode ? formasiInfo.label : modeInfo.shortLabel}: ≥ {passingTotal}
            </p>
          )}
        </motion.div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-5 flex flex-col gap-3.5">
        {/* Stats ringkas */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="grid grid-cols-3 gap-2"
        >
          {[
            { label: 'Benar', val: result.totalBenar, color: 'text-emerald-300', bg: 'bg-emerald-500/15 border-emerald-500/35' },
            { label: 'Salah', val: result.totalSalah, color: 'text-rose-300', bg: 'bg-rose-500/15 border-rose-500/35' },
            { label: 'Kosong', val: result.totalKosong, color: 'text-ink-2', bg: 'bg-surface border-line' },
          ].map((s) => (
            <div key={s.label} className={`rounded-2xl border p-3 text-center ${s.bg}`}>
              <p className={`text-2xl font-display font-black tabular-nums ${s.color}`}>{s.val}</p>
              <p className="text-xs font-bold text-ink-2">{s.label}</p>
            </div>
          ))}
        </motion.div>

        {/* Per bagian / per pilar */}
        {hasSectionBreakdown ? (
          result.sectionBreakdown!.map((sec, idx) => (
            <PilarBar
              key={sec.key}
              label={sec.label}
              skor={sec.skor}
              max={sec.maxSkor}
              passing={sec.passingGrade}
              lulus={sec.lulus}
              color={SECTION_COLORS[sec.color ?? 'sky']}
              delay={0.4 + idx * 0.08}
              noThresholdNote="Mengikuti target gabungan paket ini"
            />
          ))
        ) : (
          <>
            {result.maxTWK > 0 && (
              <PilarBar label="TWK" skor={result.skorTWK} max={result.maxTWK} passing={passingTWK} lulus={result.lulusTWK} color="bg-sky-500" delay={0.4} />
            )}
            {result.maxTIU > 0 && (
              <PilarBar label="TIU" skor={result.skorTIU} max={result.maxTIU} passing={passingTIU} lulus={result.lulusTIU} color="bg-amber-500" delay={0.5} />
            )}
            {result.maxTKP > 0 && (
              <PilarBar label="TKP" skor={result.skorTKP} max={result.maxTKP} passing={passingTKP} lulus={result.lulusTKP} color="bg-emerald-500" delay={0.6} />
            )}
          </>
        )}

        {/* Durasi & Pacing */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
          className="text-center text-sm text-ink-2 font-semibold"
        >
          ⏱ Waktu pengerjaan: {Math.floor(result.durasiDetik / 60)} menit {result.durasiDetik % 60} detik · rata-rata {avgSecPerQ} detik/soal
        </motion.p>

        {/* Topik Prioritas Evaluasi + Antrean Spaced Repetition */}
        {(weakTopics.length > 0 || flaggedCount > 0 || result.totalSalah > 0) && (
          <div className="rounded-2xl border border-indigo-500/35 bg-surface p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-xs font-display font-black text-amber-800">
                <Target className="w-4 h-4 text-amber-400" />
                Topik Prioritas Evaluasi
              </span>
              <span className="text-[10px] font-bold text-indigo-200 bg-indigo-500/15 border border-indigo-400/30 px-2 py-0.5 rounded-full">
                {result.totalSalah} salah{flaggedCount > 0 ? ` · ${flaggedCount} ragu` : ''} → Antrean Ulang 1–3–7h
              </span>
            </div>

            {weakTopics.length > 0 && (
              <div className="flex flex-col gap-1.5">
                {weakTopics.map((topic) => (
                  <div
                    key={topic.key}
                    className="flex items-center justify-between gap-2 rounded-xl bg-background border border-line px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-ink truncate">
                        {topic.kategori} · {topic.label}
                      </p>
                      <p className="text-[10px] font-semibold text-ink-2">
                        Akurasi {topic.accuracyPct}% ({topic.needsReviewCount} perlu diulang)
                      </p>
                    </div>
                    {onPracticeWeakTopic && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetSlug = isSkdMode
                            ? topic.kategori
                            : result.questions.find(
                                (q) =>
                                  q.kategori === topic.kategori &&
                                  formatSubkategori(q.subkategori) === topic.label &&
                                  q.moduleSlug
                              )?.moduleSlug ??
                              result.questions.find((q) => q.kategori === topic.kategori && q.moduleSlug)
                                ?.moduleSlug ??
                              topic.kategori;
                          onPracticeWeakTopic(targetSlug, topic.label);
                        }}
                        className="flex-shrink-0 px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white font-display font-black text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3 h-3" /> Latih
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tombol aksi */}
        <div className="flex flex-col gap-2.5 mt-1 pb-4">
          {startError && (
            <p role="alert" className="text-xs font-bold text-rose-200 bg-rose-500/15 border border-rose-500/40 rounded-xl px-3 py-2 text-center">
              {startError}
            </p>
          )}
          <motion.button
            type="button"
            onClick={onPembahasan}
            disabled={isStartingSolo}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.75 }}
            className="flex items-center justify-center gap-2 w-full min-h-[44px] py-3.5 bg-sky-500 hover:bg-sky-400 text-white font-display font-black text-base rounded-2xl border-b-4 border-sky-700 active:border-b-0 transition-all disabled:opacity-50 cursor-pointer"
            whileTap={{ y: 3 }}
          >
            <BookOpen className="w-5 h-5" /> Bedah Soal &amp; Pembahasan
          </motion.button>
          {(onRetryWrong || onRetrySameSet) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {onRetryWrong && result.totalSalah + result.totalKosong > 0 && (
                <motion.button
                  type="button"
                  onClick={onRetryWrong}
                  disabled={isStartingSolo}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.8 }}
                  className="flex items-center justify-center gap-2 w-full min-h-[44px] py-3 px-4 bg-warning hover:bg-warning/90 text-slate-950 font-display font-black text-sm rounded-2xl border-b-4 border-amber-600 active:border-b-0 transition-all disabled:opacity-60 cursor-pointer"
                  whileTap={{ y: 3 }}
                >
                  <Target className="w-4 h-4 flex-shrink-0" />
                  <span>Ulangi Salah ({result.totalSalah + result.totalKosong})</span>
                </motion.button>
              )}
              {onRetrySameSet && (
                <motion.button
                  type="button"
                  onClick={onRetrySameSet}
                  disabled={isStartingSolo}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.82 }}
                  className="flex items-center justify-center gap-2 w-full min-h-[44px] py-3 px-4 bg-surface hover:bg-surface-2 text-ink font-display font-black text-sm rounded-2xl border border-line transition-all disabled:opacity-60 cursor-pointer"
                  whileTap={{ y: 2 }}
                >
                  <RotateCcw className="w-4 h-4 flex-shrink-0" />
                  <span>Ulangi Paket Ini</span>
                </motion.button>
              )}
            </div>
          )}
          <motion.button
            type="button"
            onClick={onUlang}
            disabled={isStartingSolo}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.85 }}
            className="flex items-center justify-center gap-2 w-full min-h-[44px] py-3.5 bg-emerald-500 hover:bg-emerald-400 text-white font-display font-black text-base rounded-2xl border-b-4 border-emerald-700 active:border-b-0 transition-all disabled:opacity-60 cursor-pointer"
            whileTap={{ y: 3 }}
          >
            {isStartingSolo ? <Loader2 className="w-5 h-5 animate-spin" /> : <RotateCcw className="w-5 h-5" />}
            {isStartingSolo ? 'Menyiapkan tryout…' : 'Tryout Lagi'}
          </motion.button>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <motion.button
              type="button"
              onClick={handleShareScorecard}
              disabled={isStartingSolo}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9 }}
              className={`flex items-center justify-center gap-2 w-full min-h-[44px] py-3 px-4 rounded-2xl border font-display font-extrabold text-sm transition-colors cursor-pointer disabled:opacity-50 ${
                shareCopied
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'bg-surface hover:bg-surface-2 border-sky-500/40 text-sky-700'
              }`}
              whileTap={{ y: 2 }}
            >
              {shareCopied ? <Check className="w-4 h-4 flex-shrink-0" /> : <Share2 className="w-4 h-4 flex-shrink-0" />}
              <span className="truncate">{shareCopied ? 'Link Tersalin!' : 'Bagikan Kartu Skor'}</span>
            </motion.button>
            <motion.button
              type="button"
              onClick={onBackToMenu}
              disabled={isStartingSolo}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.95 }}
              className="flex items-center justify-center gap-2 w-full min-h-[44px] py-3 px-4 bg-surface-2 hover:bg-primary-soft text-ink font-display font-black text-sm rounded-2xl border border-line transition-all disabled:opacity-50 cursor-pointer"
              whileTap={{ y: 2 }}
            >
              <Home className="w-4 h-4 flex-shrink-0" /> Kembali ke Menu
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
}
