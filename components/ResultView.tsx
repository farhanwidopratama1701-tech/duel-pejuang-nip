'use client';

import { useEffect, useState, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { RotateCcw, Home, BookOpen, ChevronRight, Trophy, Skull, Share2, Check } from 'lucide-react';
import RankBadge from './RankBadge';
import type { DuelStats } from './ArenaView';
import QuestionReviewExplorer from './QuestionReviewExplorer';
import { getTierRank } from '@/lib/gameLogic';
import { buildDuelReviewEntries, computeTopicBreakdown, evaluateReviewEntry } from '@/lib/studyReview';
import { TIER_RANKS } from '@/lib/types';
import { playSound } from '@/lib/soundEffects';

interface ResultViewProps {
  won: boolean;
  myHp: number;
  opponentHp: number;
  myMaxHp?: number;
  opponentMaxHp?: number;
  pointsChange: number;
  newRankPoints: number;
  nickname?: string;
  stats?: DuelStats | null;
  onPlayAgain: () => void;
  onPracticeQuestions?: (questionIds: string[]) => void;
  onBackToLobby: () => void;
}

function AnimatedBar({ value, max, colorClass }: { value: number; max: number; colorClass: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="w-full h-3 rounded-full bg-slate-800 overflow-hidden">
      <motion.div
        className={`h-full rounded-full ${colorClass}`}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ delay: 0.35, duration: 0.65, ease: 'easeOut' }}
      />
    </div>
  );
}

export default function ResultView({
  won,
  myHp,
  opponentHp,
  myMaxHp,
  opponentMaxHp,
  pointsChange,
  newRankPoints,
  nickname = 'Pejuang',
  stats,
  onPlayAgain,
  onPracticeQuestions,
  onBackToLobby,
}: ResultViewProps) {
  const [showReview, setShowReview] = useState(false);
  const [showContent, setShowContent] = useState(false);
  const [bannerPhase, setBannerPhase] = useState<'title' | 'done'>('title');
  const [shareState, setShareState] = useState<'idle' | 'shared'>('idle');
  const fireRef = useRef(false);

  const reviewEntries = useMemo(() => buildDuelReviewEntries(stats), [stats]);
  const topicBreakdown = useMemo(() => computeTopicBreakdown(reviewEntries), [reviewEntries]);
  const weakQuestionIds = useMemo(
    () =>
      Array.from(
        new Set(
          reviewEntries
            .filter((entry) => evaluateReviewEntry(entry).needsReview)
            .map((entry) => entry.question.id)
        )
      ),
    [reviewEntries]
  );

  useEffect(() => {
    const t1 = setTimeout(() => {
      setBannerPhase('done');
      setShowContent(true);
    }, 950);

    const tSound = setTimeout(() => {
      playSound(won ? 'win' : 'lose');
    }, 150);

    if (won && !fireRef.current) {
      fireRef.current = true;
      const fire = () => {
        confetti({
          particleCount: 90,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#22c55e', '#f59e0b', '#0ea5e9', '#ffffff'],
        });
      };
      const tC1 = setTimeout(fire, 320);
      const tC2 = setTimeout(() => {
        confetti({ particleCount: 50, angle: 60, spread: 55, origin: { x: 0 }, colors: ['#22c55e', '#f59e0b'] });
        confetti({ particleCount: 50, angle: 120, spread: 55, origin: { x: 1 }, colors: ['#0ea5e9', '#f59e0b'] });
      }, 900);
      return () => {
        clearTimeout(t1);
        clearTimeout(tSound);
        clearTimeout(tC1);
        clearTimeout(tC2);
      };
    }

    return () => {
      clearTimeout(t1);
      clearTimeout(tSound);
    };
  }, [won]);

  const fallbackMaxHp = Math.max(myHp, opponentHp, 1);
  const myBarMax = Math.max(myMaxHp ?? fallbackMaxHp, myHp, 1);
  const oppBarMax = Math.max(opponentMaxHp ?? fallbackMaxHp, opponentHp, 1);
  const accuracy =
    stats && stats.correctCount + stats.wrongCount > 0
      ? Math.round((stats.correctCount / (stats.correctCount + stats.wrongCount)) * 100)
      : 0;

  const handleShareResult = async () => {
    playSound('click');
    const tierLabel = TIER_RANKS[getTierRank(newRankPoints)].label;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://duel-pejuang-nip.vercel.app';
    const shareUrl = `${origin}/share?mode=duel&name=${encodeURIComponent(nickname)}&won=${won ? '1' : '0'}&rp=${newRankPoints}&acc=${accuracy}&dmg=${stats?.totalDamage ?? 0}`;
    const shareText = `${won ? '🏆 VICTORY' : '⚔️ DUEL SKD'} di Duel Pejuang NIP!\nPejuang: ${nickname} (${tierLabel} · ${newRankPoints} RP)\nHP Akhir: ${myHp} vs ${opponentHp}${stats ? ` · Akurasi ${accuracy}% · ${stats.totalDamage} DMG` : ''}\nKartu Skor & Tantangan: ${shareUrl}`;

    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1080;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const bg = ctx.createLinearGradient(0, 0, 1080, 1080);
        bg.addColorStop(0, '#0b1120');
        bg.addColorStop(1, won ? '#064e3b' : '#4c0519');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 1080, 1080);

        ctx.strokeStyle = won ? '#10b981' : '#f43f5e';
        ctx.lineWidth = 10;
        ctx.strokeRect(42, 42, 996, 996);

        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 34px sans-serif';
        ctx.fillText('DUEL PEJUANG NIP · SKD CPNS ARENA', 96, 136);

        ctx.fillStyle = won ? '#34d399' : '#fb7185';
        ctx.font = '900 108px sans-serif';
        ctx.fillText(won ? 'VICTORY!' : 'GOOD GAME!', 96, 280);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 54px sans-serif';
        ctx.fillText(nickname, 96, 388);

        // Shield emblem vector kecil di Share Card
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(124, 420);
        ctx.lineTo(150, 428);
        ctx.lineTo(150, 446);
        ctx.quadraticCurveTo(150, 464, 124, 474);
        ctx.quadraticCurveTo(98, 464, 98, 446);
        ctx.lineTo(98, 428);
        ctx.closePath();
        ctx.fillStyle = '#fbbf24';
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 38px sans-serif';
        ctx.fillText(`${tierLabel} · ${newRankPoints} RP (${pointsChange >= 0 ? `+${pointsChange}` : pointsChange})`, 170, 456);

        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.fillRect(96, 520, 888, 280);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 40px sans-serif';
        ctx.fillText(`HP Akhir Tim: ${myHp} vs ${opponentHp}`, 140, 610);
        if (stats) {
          ctx.fillStyle = '#38bdf8';
          ctx.fillText(`Akurasi: ${accuracy}%   ·   Damage: ${stats.totalDamage}`, 140, 690);
          ctx.fillStyle = '#34d399';
          ctx.fillText(`Benar: ${stats.correctCount}   ·   Salah: ${stats.wrongCount}`, 140, 760);
        }

        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 30px sans-serif';
        ctx.fillText('duel-pejuang-nip.vercel.app', 96, 956);

        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (blob && typeof File !== 'undefined' && navigator.share) {
          const file = new File([blob], 'hasil-duel-nip.png', { type: 'image/png' });
          if (navigator.canShare?.({ files: [file] })) {
            await navigator.share({ title: 'Hasil Duel Pejuang NIP', text: shareText, files: [file] });
            setShareState('shared');
            setTimeout(() => setShareState('idle'), 2500);
            return;
          }
        }
        if (blob) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'hasil-duel-nip.png';
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
      }
      await navigator.clipboard?.writeText(shareText);
      playSound('correct');
      setShareState('shared');
      setTimeout(() => setShareState('idle'), 2500);
    } catch {
      try {
        await navigator.clipboard?.writeText(shareText);
        setShareState('shared');
        setTimeout(() => setShareState('idle'), 2500);
      } catch {
        // ignore clipboard failure
      }
    }
  };

  if (showReview && reviewEntries.length > 0) {
    return (
      <QuestionReviewExplorer
        title="Bedah Soal Duel"
        subtitle={`${reviewEntries.length} soal tercatat · Akurasi ${accuracy}% · ${weakQuestionIds.length} perlu evaluasi`}
        entries={reviewEntries}
        onBack={() => setShowReview(false)}
        backLabel="Kembali ke Ringkasan Duel"
        initialFilter="all"
        onPracticeQuestions={onPracticeQuestions}
        practiceLabel={`Latih Ulang ${weakQuestionIds.length} Soal Salah / Belum Maks`}
      />
    );
  }

  return (
    <div className="min-h-[calc(100dvh-6.5rem)] md:min-h-0 flex flex-col items-center justify-start bg-[#0b1120]/85 md:bg-[#11192c]/90 md:rounded-3xl md:border md:border-slate-800/90">
      {/* Victory / Defeat Splash */}
      <AnimatePresence>
        {bannerPhase === 'title' && (
          <motion.div
            className={`fixed inset-0 z-[60] flex flex-col items-center justify-center px-6 text-center ${
              won ? 'bg-emerald-500' : 'bg-rose-600'
            }`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            <motion.div
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 360, damping: 20 }}
              className="w-20 h-20 rounded-3xl bg-white/20 flex items-center justify-center mb-4 text-white"
            >
              {won ? <Trophy className="w-10 h-10" /> : <Skull className="w-10 h-10" />}
            </motion.div>
            <h1 className="font-display font-black text-5xl text-white tracking-tight">
              {won ? 'VICTORY!' : 'DEFEAT'}
            </h1>
            <p className="text-white/90 font-bold text-sm mt-2">
              {won ? 'Jalurmu terbuka, Pejuang!' : 'Evaluasi salahnya, balas di match berikutnya!'}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <AnimatePresence>
        {showContent && (
          <motion.div
            className="w-full max-w-sm mx-auto px-4 pt-6 pb-8 flex flex-col gap-3.5"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            {/* Header Result Card */}
            <div
              className={`rounded-3xl p-5 border-b-4 text-white ${
                won ? 'bg-emerald-500 border-emerald-700' : 'bg-rose-500 border-rose-700'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-white/80">
                    {won ? 'Duel Selesai · Menang' : 'Duel Selesai · Kalah'}
                  </p>
                  <h1 className="font-display font-black text-3xl leading-none mt-1">
                    {won ? 'VICTORY!' : 'DEFEAT'}
                  </h1>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase text-white/80">Rank Points</p>
                  <p className="font-display font-black text-3xl leading-none tabular-nums mt-0.5">
                    {pointsChange >= 0 ? '+' : ''}{pointsChange}
                  </p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-white/20 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white/90">
                  {pointsChange >= 50 ? 'Win Streak Bonus x2!' : won ? 'Mantap, lanjutkan!' : 'Tetap semangat!'}
                </span>
                <RankBadge points={newRankPoints} size="sm" />
              </div>
            </div>

            {/* HP Comparison */}
            <div className="bg-[#131c31] border border-slate-800 rounded-2xl p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-3">
                Perbandingan HP Akhir
              </p>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                <div>
                  <div className="flex items-baseline justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-300">Kamu</span>
                    <span className={`font-display text-xl font-black tabular-nums ${myHp > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {myHp}
                      {myMaxHp ? (
                        <span className="text-[11px] font-bold text-slate-500 ml-0.5">/{myMaxHp}</span>
                      ) : null}
                    </span>
                  </div>
                  <AnimatedBar value={myHp} max={myBarMax} colorClass={myHp > 0 ? 'bg-emerald-500' : 'bg-red-500'} />
                </div>

                <span className="font-display text-[10px] font-black px-2 py-1 rounded-lg bg-slate-800 text-slate-400">
                  VS
                </span>

                <div>
                  <div className="flex items-baseline justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-300">Lawan</span>
                    <span className={`font-display text-xl font-black tabular-nums ${opponentHp > 0 ? 'text-amber-400' : 'text-red-400'}`}>
                      {opponentHp}
                      {opponentMaxHp ? (
                        <span className="text-[11px] font-bold text-slate-500 ml-0.5">/{opponentMaxHp}</span>
                      ) : null}
                    </span>
                  </div>
                  <AnimatedBar value={opponentHp} max={oppBarMax} colorClass={opponentHp > 0 ? 'bg-amber-500' : 'bg-red-500'} />
                </div>
              </div>
            </div>

            {/* Stats */}
            {stats && (
              <div className="bg-[#131c31] border border-slate-800 rounded-2xl p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-3">
                  Statistik Duel
                </p>
                <div className="grid grid-cols-4 gap-2 text-center">
                  {[
                    { label: 'Benar', value: stats.correctCount, color: 'text-emerald-400' },
                    { label: 'Salah', value: stats.wrongCount, color: 'text-rose-400' },
                    { label: 'Akurasi', value: `${accuracy}%`, color: 'text-sky-400' },
                    { label: 'Damage', value: stats.totalDamage, color: 'text-amber-400' },
                  ].map((s) => (
                    <div key={s.label} className="bg-[#18233d] border border-slate-800 rounded-xl py-2.5 px-1">
                      <p className={`font-display text-lg font-black tabular-nums leading-tight ${s.color}`}>
                        {s.value}
                      </p>
                      <p className="text-[10px] font-bold text-slate-400 mt-0.5">{s.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Full Study Review CTA & Weak Topic Preview */}
            {reviewEntries.length > 0 && (
              <div className="bg-[#131c31] border border-slate-800 rounded-2xl p-3.5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setShowReview(true);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#18233d] hover:bg-[#1f2d4f] border border-sky-500/40 rounded-xl text-left cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <span className="flex items-center gap-2 font-display font-extrabold text-sm text-white">
                      <BookOpen className="w-4 h-4 text-amber-400 flex-shrink-0" />
                      Bedah Soal &amp; Pembahasan
                    </span>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {reviewEntries.length} soal terjawab · {weakQuestionIds.length > 0 ? `${weakQuestionIds.length} perlu evaluasi` : 'Semua tepat/maksimal!'}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-sky-300 flex-shrink-0" />
                </button>

                {topicBreakdown.some((t) => t.needsReviewCount > 0) && (
                  <div className="flex flex-wrap gap-1.5">
                    {topicBreakdown
                      .filter((t) => t.needsReviewCount > 0)
                      .slice(0, 3)
                      .map((topic) => (
                        <span
                          key={topic.key}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-[#0b1120] border border-slate-800 text-slate-300"
                        >
                          <span className="text-amber-300 font-extrabold mr-1">{topic.kategori}</span>
                          {topic.label}: {topic.perfectCount}/{topic.total}
                        </span>
                      ))}
                  </div>
                )}

                {weakQuestionIds.length > 0 && onPracticeQuestions && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click');
                      onPracticeQuestions(weakQuestionIds);
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-300 font-display font-extrabold text-xs cursor-pointer transition-colors"
                  >
                    Latih Ulang {weakQuestionIds.length} Soal yang Perlu Evaluasi →
                  </button>
                )}
              </div>
            )}

            {/* Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-1">
              <motion.button
                onClick={() => {
                  playSound('click');
                  onPlayAgain();
                }}
                whileTap={{ y: 4 }}
                className="flex items-center justify-center gap-2 w-full py-3 bg-emerald-500 hover:bg-emerald-400 border-b-[5px] border-emerald-700 active:border-b-0 rounded-2xl text-white font-display font-black text-sm sm:text-base cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                MAIN LAGI
              </motion.button>

              <motion.button
                onClick={() => {
                  playSound('click');
                  onBackToLobby();
                }}
                whileTap={{ y: 2 }}
                className="flex items-center justify-center gap-2 w-full py-3 bg-[#18233d] hover:bg-[#1f2d4f] border border-slate-700 border-b-4 border-b-slate-900 active:border-b rounded-2xl text-slate-200 font-display font-extrabold text-sm cursor-pointer"
              >
                <Home className="w-4 h-4" />
                Kembali ke Beranda
              </motion.button>
            </div>

            <motion.button
              type="button"
              onClick={handleShareResult}
              whileTap={{ y: 2 }}
              className={`flex items-center justify-center gap-2 w-full py-2.5 rounded-2xl border font-display font-extrabold text-xs cursor-pointer transition-colors ${
                shareState === 'shared'
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'bg-[#131c31] hover:bg-[#18233d] border-sky-500/40 text-sky-300'
              }`}
            >
              {shareState === 'shared' ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              {shareState === 'shared'
                ? 'Kartu Hasil Diunduh & Teks Disalin!'
                : won
                  ? 'Bagikan Kartu Kemenangan'
                  : 'Bagikan Kartu Hasil Duel'}
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
