'use client';

import { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { RotateCcw, Home, BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import RankBadge from './RankBadge';
import type { DuelStats } from './ArenaView';
import { playSound } from '@/lib/soundEffects';
import { THEME as T } from '@/lib/theme';

interface ResultViewProps {
  won: boolean;
  myHp: number;
  opponentHp: number;
  pointsChange: number;
  newRankPoints: number;
  stats?: DuelStats | null;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

function AnimatedBar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div
      className="w-full h-3 rounded-full overflow-hidden"
      style={{ backgroundColor: T.line, border: `1.5px solid ${T.ink}` }}
    >
      <motion.div
        className="h-full"
        style={{ backgroundColor: color }}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ delay: 0.45, duration: 0.7, ease: 'easeOut' }}
      />
    </div>
  );
}

export default function ResultView({
  won,
  myHp,
  opponentHp,
  pointsChange,
  newRankPoints,
  stats,
  onPlayAgain,
  onBackToLobby,
}: ResultViewProps) {
  const [showReview, setShowReview] = useState(false);
  const [showContent, setShowContent] = useState(false);
  const [bannerPhase, setBannerPhase] = useState<'title' | 'done'>('title');
  const fireRef = useRef(false);

  useEffect(() => {
    const t1 = setTimeout(() => {
      setBannerPhase('done');
      setShowContent(true);
    }, 1050);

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
          colors: [T.red, T.amber, T.teal, T.ink],
        });
      };
      const tC1 = setTimeout(fire, 350);
      const tC2 = setTimeout(() => {
        confetti({ particleCount: 50, angle: 60, spread: 55, origin: { x: 0 }, colors: [T.teal, T.amber] });
        confetti({ particleCount: 50, angle: 120, spread: 55, origin: { x: 1 }, colors: [T.red, T.ink] });
      }, 950);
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

  const maxHp = Math.max(myHp, opponentHp, 1);
  const accuracy =
    stats && stats.correctCount + stats.wrongCount > 0
      ? Math.round((stats.correctCount / (stats.correctCount + stats.wrongCount)) * 100)
      : 0;
  const accent = won ? T.teal : T.red;
  const accentDark = won ? T.tealDark : T.redDark;

  return (
    <div className="min-h-full flex flex-col items-center justify-start relative rounded-3xl overflow-hidden" style={{ backgroundColor: T.paper }}>
      {/* Dramatic full-screen editorial splash */}
      <AnimatePresence>
        {bannerPhase === 'title' && (
          <motion.div
            className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center"
            style={{ backgroundColor: accent }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <motion.p
              className="text-xs font-black uppercase tracking-[0.28em] text-white/80 mb-2"
              style={{ fontFamily: 'var(--font-syne)' }}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              HASIL PERTANDINGAN
            </motion.p>
            <motion.h1
              className="font-black text-6xl tracking-tight text-white leading-none"
              style={{ fontFamily: 'var(--font-syne)' }}
              initial={{ scale: 0.75, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 360, damping: 20 }}
            >
              {won ? 'MENANG!' : 'KALAH'}
            </motion.h1>
            <motion.p
              className="text-white/90 font-bold text-sm mt-3"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              {won ? 'Jalurmu terbuka, Pejuang.' : 'Evaluasi salahnya, hajar lagi!'}
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <AnimatePresence>
        {showContent && (
          <motion.div
            className="w-full max-w-xl mx-auto px-4 pt-6 pb-8 flex flex-col gap-3.5"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            {/* Editorial Result Header Poster */}
            <div
              className="p-5 text-white relative overflow-hidden"
              style={{
                backgroundColor: accent,
                border: `2px solid ${T.ink}`,
                borderRadius: '20px',
                boxShadow: `4px 4px 0 0 ${T.ink}`,
              }}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p
                    className="text-[11px] font-black uppercase tracking-[0.2em] opacity-80"
                    style={{ fontFamily: 'var(--font-syne)' }}
                  >
                    {won ? 'VICTORY' : 'DEFEAT'}
                  </p>
                  <h1
                    className="text-4xl font-black leading-none mt-1"
                    style={{ fontFamily: 'var(--font-syne)', letterSpacing: '-0.03em' }}
                  >
                    {won ? 'MENANG!' : 'KALAH'}
                  </h1>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">SKOR RP</p>
                  <p
                    className="text-3xl font-black leading-none tabular-nums mt-0.5"
                    style={{ fontFamily: 'var(--font-syne)' }}
                  >
                    {pointsChange >= 0 ? '+' : ''}{pointsChange}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between pt-3" style={{ borderTop: '1px solid rgba(255,255,255,0.22)' }}>
                <span className="text-xs font-bold opacity-90">
                  {pointsChange >= 50 ? 'Win Streak Bonus x2 aktif' : won ? 'Pertahankan konsistensi!' : 'Coba duel ulang sekarang'}
                </span>
                <RankBadge points={newRankPoints} size="sm" />
              </div>
            </div>

            {/* HP Comparison Card */}
            <div
              className="bg-white p-4"
              style={{
                border: `2px solid ${T.ink}`,
                borderRadius: '14px',
                boxShadow: `3px 3px 0 0 ${T.ink}`,
              }}
            >
              <p
                className="text-[11px] font-black uppercase tracking-[0.16em] mb-3"
                style={{ color: T.muted, fontFamily: 'var(--font-syne)' }}
              >
                Perbandingan HP Akhir
              </p>

              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                <div>
                  <div className="flex items-baseline justify-between mb-1">
                    <span className="text-xs font-bold" style={{ color: T.muted }}>Kamu</span>
                    <span
                      className="text-2xl font-black tabular-nums"
                      style={{ color: myHp > 0 ? T.teal : T.red, fontFamily: 'var(--font-syne)' }}
                    >
                      {myHp}
                    </span>
                  </div>
                  <AnimatedBar value={myHp} max={maxHp} color={myHp > 0 ? T.teal : T.red} />
                </div>

                <span
                  className="text-[10px] font-black px-1.5 py-0.5 rounded"
                  style={{ backgroundColor: T.paper, color: T.ink, fontFamily: 'var(--font-syne)' }}
                >
                  VS
                </span>

                <div>
                  <div className="flex items-baseline justify-between mb-1">
                    <span className="text-xs font-bold" style={{ color: T.muted }}>Lawan</span>
                    <span
                      className="text-2xl font-black tabular-nums"
                      style={{ color: opponentHp > 0 ? T.amberDark : T.red, fontFamily: 'var(--font-syne)' }}
                    >
                      {opponentHp}
                    </span>
                  </div>
                  <AnimatedBar value={opponentHp} max={maxHp} color={opponentHp > 0 ? T.amber : T.red} />
                </div>
              </div>
            </div>

            {/* 4-column Duel Stats */}
            {stats && (
              <div
                className="bg-white p-4"
                style={{
                  border: `2px solid ${T.ink}`,
                  borderRadius: '14px',
                  boxShadow: `3px 3px 0 0 ${T.ink}`,
                }}
              >
                <p
                  className="text-[11px] font-black uppercase tracking-[0.16em] mb-3"
                  style={{ color: T.muted, fontFamily: 'var(--font-syne)' }}
                >
                  Statistik Pertandingan
                </p>
                <div className="grid grid-cols-4 gap-2 text-center">
                  {[
                    { label: 'BENAR', value: stats.correctCount, color: T.teal },
                    { label: 'SALAH', value: stats.wrongCount, color: T.red },
                    { label: 'AKURASI', value: `${accuracy}%`, color: T.ink },
                    { label: 'DAMAGE', value: stats.totalDamage, color: T.amberDark },
                  ].map((s) => (
                    <div
                      key={s.label}
                      className="py-2 px-1 rounded-xl"
                      style={{ backgroundColor: T.paper, border: `1.5px solid ${T.line}` }}
                    >
                      <p
                        className="text-lg font-black tabular-nums leading-tight"
                        style={{ color: s.color, fontFamily: 'var(--font-syne)' }}
                      >
                        {s.value}
                      </p>
                      <p className="text-[9px] font-black tracking-wider mt-0.5" style={{ color: T.muted }}>
                        {s.label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Wrong Answers Review */}
            {stats && stats.wrongAnswers.length > 0 && (
              <div>
                <button
                  onClick={() => {
                    playSound('click');
                    setShowReview((v) => !v);
                  }}
                  className="w-full flex items-center justify-between px-4 py-3 bg-white font-black text-sm cursor-pointer"
                  style={{
                    color: T.ink,
                    border: `2px solid ${T.ink}`,
                    borderRadius: '12px',
                    boxShadow: `2px 2px 0 0 ${T.ink}`,
                    fontFamily: 'var(--font-syne)',
                  }}
                >
                  <span className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4" style={{ color: T.red }} />
                    Pembahasan Soal Salah ({stats.wrongAnswers.length})
                  </span>
                  {showReview ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>

                {showReview && (
                  <div className="mt-2 flex flex-col gap-2 max-h-72 overflow-y-auto pr-1">
                    {stats.wrongAnswers.map((item, idx) => (
                      <div
                        key={item.question.id + '-' + idx}
                        className="bg-white p-3 text-left"
                        style={{
                          border: `2px solid ${T.ink}`,
                          borderRadius: '12px',
                        }}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span
                            className="text-[10px] font-black px-2 py-0.5 rounded text-white"
                            style={{ backgroundColor: T.ink, fontFamily: 'var(--font-syne)' }}
                          >
                            {item.question.kategori}
                          </span>
                          <span className="text-[11px] font-bold" style={{ color: T.red }}>
                            Kamu: {item.chosen}
                            {item.question.jawaban ? ` · Kunci: ${item.question.jawaban}` : ''}
                          </span>
                        </div>
                        <p className="text-xs font-bold mb-1.5" style={{ color: T.ink }}>
                          {item.question.pertanyaan}
                        </p>
                        {item.question.pembahasan && (
                          <p
                            className="text-xs rounded-lg p-2"
                            style={{ backgroundColor: T.paper, color: T.muted, border: `1px solid ${T.line}` }}
                          >
                            {item.question.pembahasan}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col gap-2.5 mt-1">
              <motion.button
                onClick={() => {
                  playSound('click');
                  onPlayAgain();
                }}
                className="flex items-center justify-center gap-2.5 w-full py-4 text-white font-black text-base cursor-pointer"
                style={{
                  backgroundColor: accent,
                  border: `2px solid ${accentDark}`,
                  borderRadius: '20px',
                  boxShadow: `4px 4px 0 0 ${accentDark}`,
                  fontFamily: 'var(--font-syne)',
                }}
                whileTap={{ x: 4, y: 4, boxShadow: '0 0 0 0' }}
              >
                <RotateCcw className="w-5 h-5" />
                MAIN LAGI
              </motion.button>

              <motion.button
                onClick={() => {
                  playSound('click');
                  onBackToLobby();
                }}
                className="flex items-center justify-center gap-2.5 w-full py-3 bg-white font-black text-sm cursor-pointer"
                style={{
                  color: T.ink,
                  border: `2px solid ${T.ink}`,
                  borderRadius: '12px',
                  boxShadow: `2px 2px 0 0 ${T.ink}`,
                  fontFamily: 'var(--font-syne)',
                }}
                whileTap={{ x: 2, y: 2, boxShadow: '0 0 0 0' }}
              >
                <Home className="w-4 h-4" />
                Kembali ke Lobby
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
