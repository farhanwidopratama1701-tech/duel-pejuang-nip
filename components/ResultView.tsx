'use client';

import { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { RotateCcw, Home, BookOpen, ChevronDown, ChevronUp, Zap } from 'lucide-react';
import RankBadge from './RankBadge';
import type { DuelStats } from './ArenaView';
import { playSound } from '@/lib/soundEffects';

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

// Pixel-art damage bar animation
function AnimatedBar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="w-full h-3 bg-slate-700 rounded-full border border-slate-600 overflow-hidden">
      <motion.div
        className={`h-full rounded-full ${color}`}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ delay: 0.6, duration: 0.8, ease: 'easeOut' }}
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
  const [bannerPhase, setBannerPhase] = useState<'hidden' | 'title' | 'done'>('hidden');
  const fireRef = useRef(false);

  useEffect(() => {
    // Phase 1: big dramatic banner
    const t1 = setTimeout(() => setBannerPhase('title'), 100);
    // Phase 2: show rest of content
    const t2 = setTimeout(() => {
      setBannerPhase('done');
      setShowContent(true);
    }, 1200);

    // Sounds
    const tSound = setTimeout(() => {
      playSound(won ? 'win' : 'lose');
    }, 200);

    // Confetti for win
    if (won && !fireRef.current) {
      fireRef.current = true;
      const fire = () => {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#6366f1', '#f59e0b', '#10b981', '#ef4444', '#ec4899', '#a5f3fc'],
        });
      };
      const tC1 = setTimeout(fire, 400);
      const tC2 = setTimeout(fire, 900);
      const tC3 = setTimeout(() => {
        // Side bursts
        confetti({ particleCount: 60, angle: 60, spread: 55, origin: { x: 0 }, colors: ['#6366f1', '#ec4899'] });
        confetti({ particleCount: 60, angle: 120, spread: 55, origin: { x: 1 }, colors: ['#f59e0b', '#10b981'] });
      }, 1300);
      return () => {
        clearTimeout(t1); clearTimeout(t2); clearTimeout(tSound);
        clearTimeout(tC1); clearTimeout(tC2); clearTimeout(tC3);
      };
    }
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(tSound); };
  }, [won]);

  const maxHp = Math.max(myHp, opponentHp, 1);
  const accuracy = stats && (stats.correctCount + stats.wrongCount) > 0
    ? Math.round((stats.correctCount / (stats.correctCount + stats.wrongCount)) * 100)
    : 0;

  return (
    <div className={`min-h-screen flex flex-col items-center justify-start relative overflow-hidden ${
      won ? 'bg-slate-950' : 'bg-slate-950'
    }`}>

      {/* Pixel grid bg */}
      <div
        className="absolute inset-0 opacity-10 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(rgba(99,102,241,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(99,102,241,0.3) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
      />

      {/* Win: gold glow / Lose: red glow */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: won
            ? 'radial-gradient(ellipse at 50% 0%, rgba(251,191,36,0.15) 0%, transparent 60%)'
            : 'radial-gradient(ellipse at 50% 0%, rgba(239,68,68,0.12) 0%, transparent 60%)',
        }}
      />

      {/* ── DRAMATIC BANNER ── */}
      <AnimatePresence>
        {bannerPhase === 'title' && (
          <motion.div
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            {won ? (
              <>
                <motion.div
                  className="text-9xl mb-4"
                  initial={{ scale: 0, rotate: -30 }}
                  animate={{ scale: [0, 1.3, 1], rotate: [0, 15, 0] }}
                  transition={{ type: 'spring', stiffness: 300, damping: 15 }}
                >
                  🏆
                </motion.div>
                <motion.p
                  className="font-black text-7xl tracking-widest"
                  style={{
                    color: '#fbbf24',
                    textShadow: '0 0 20px rgba(251,191,36,0.8), 0 4px 0 #92400e',
                    fontFamily: 'monospace',
                  }}
                  initial={{ y: 40, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.2, type: 'spring' }}
                >
                  MENANG!
                </motion.p>
                <motion.p
                  className="text-yellow-300 font-bold text-lg mt-3"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.6 }}
                >
                  Jalurmu terbuka, Pejuang! ⚡
                </motion.p>
              </>
            ) : (
              <>
                <motion.div
                  className="text-9xl mb-4"
                  initial={{ scale: 1.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 200, damping: 18 }}
                >
                  💀
                </motion.div>
                <motion.p
                  className="font-black text-7xl tracking-widest"
                  style={{
                    color: '#ef4444',
                    textShadow: '0 0 20px rgba(239,68,68,0.6), 0 4px 0 #7f1d1d',
                    fontFamily: 'monospace',
                  }}
                  initial={{ y: 40, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.2, type: 'spring' }}
                >
                  KALAH
                </motion.p>
                <motion.p
                  className="text-red-300 font-bold text-lg mt-3"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.6 }}
                >
                  Latih lagi, pejuang! 💪
                </motion.p>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── MAIN CONTENT ── */}
      <AnimatePresence>
        {showContent && (
          <motion.div
            className="relative z-10 w-full max-w-sm mx-auto px-4 pt-8 pb-6 flex flex-col gap-4"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            {/* Result header */}
            <div className="text-center">
              <div className="text-6xl mb-2">{won ? '🏆' : '💀'}</div>
              <h1 className="font-black text-4xl tracking-widest" style={{ fontFamily: 'monospace', color: won ? '#fbbf24' : '#ef4444', textShadow: won ? '0 2px 0 #92400e' : '0 2px 0 #7f1d1d' }}>
                {won ? 'MENANG!' : 'KALAH'}
              </h1>
              <p className="text-slate-400 font-bold text-sm mt-1">
                {won ? 'Jalurmu terbuka, Pejuang! ⚡' : 'Latih lagi, kamu pasti bisa! 💪'}
              </p>
            </div>

            {/* HP comparison — retro style */}
            <div className="bg-slate-900 border-2 border-slate-700 rounded-2xl p-4">
              <p className="text-slate-400 text-xs font-black tracking-widest text-center mb-3 uppercase">⚔ Hasil Pertempuran</p>
              <div className="flex justify-around items-center mb-3">
                <div className="text-center">
                  <p className="text-slate-400 text-xs font-bold mb-1">HP KAMU</p>
                  <p className={`text-4xl font-black tabular-nums ${myHp > 0 ? 'text-emerald-400' : 'text-red-500'}`} style={{ fontFamily: 'monospace', textShadow: myHp > 0 ? '0 0 8px rgba(52,211,153,0.5)' : '0 0 8px rgba(239,68,68,0.5)' }}>
                    {myHp}
                  </p>
                </div>
                <div className="text-3xl animate-pulse">⚔️</div>
                <div className="text-center">
                  <p className="text-slate-400 text-xs font-bold mb-1">HP LAWAN</p>
                  <p className={`text-4xl font-black tabular-nums ${opponentHp > 0 ? 'text-orange-400' : 'text-red-500'}`} style={{ fontFamily: 'monospace' }}>
                    {opponentHp}
                  </p>
                </div>
              </div>
              <div className="flex gap-3 items-center">
                <div className="flex-1">
                  <AnimatedBar value={myHp} max={maxHp} color="bg-emerald-500" />
                </div>
                <div className="w-4 flex-shrink-0" />
                <div className="flex-1">
                  <AnimatedBar value={opponentHp} max={maxHp} color="bg-orange-500" />
                </div>
              </div>
            </div>

            {/* Points change */}
            <div className="bg-slate-900 border-2 border-slate-700 rounded-2xl p-4 text-center">
              <p className="text-slate-400 text-xs font-black tracking-widest uppercase mb-2">📊 Perubahan Poin SKD</p>
              <motion.div
                className="flex items-center justify-center gap-2"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.3, type: 'spring', stiffness: 300 }}
              >
                {pointsChange !== 0 && (
                  <Zap className={`w-6 h-6 ${pointsChange > 0 ? 'text-yellow-400' : 'text-red-400'}`} />
                )}
                <p
                  className={`text-5xl font-black tabular-nums ${pointsChange >= 0 ? 'text-emerald-400' : 'text-red-400'}`}
                  style={{ fontFamily: 'monospace', textShadow: pointsChange >= 0 ? '0 0 10px rgba(52,211,153,0.5)' : '0 0 10px rgba(239,68,68,0.4)' }}
                >
                  {pointsChange >= 0 ? '+' : ''}{pointsChange}
                </p>
              </motion.div>
              {pointsChange >= 50 && (
                <p className="text-xs text-yellow-400 font-bold mt-1 animate-pulse">🔥 Win Streak Bonus x2!</p>
              )}
              <div className="mt-3 flex justify-center">
                <RankBadge points={newRankPoints} size="lg" showPoints />
              </div>
            </div>

            {/* Stats grid */}
            {stats && (
              <div className="bg-slate-900 border-2 border-slate-700 rounded-2xl p-4">
                <p className="text-slate-400 text-xs font-black tracking-widest uppercase text-center mb-3">📈 Statistik Duel</p>
                <div className="grid grid-cols-4 gap-2 text-center">
                  {[
                    { label: 'BENAR', value: stats.correctCount, color: 'text-emerald-400', bg: 'bg-emerald-900/40 border-emerald-700' },
                    { label: 'SALAH', value: stats.wrongCount, color: 'text-red-400', bg: 'bg-red-900/40 border-red-700' },
                    { label: 'AKURASI', value: `${accuracy}%`, color: 'text-indigo-400', bg: 'bg-indigo-900/40 border-indigo-700' },
                    { label: 'DAMAGE', value: stats.totalDamage, color: 'text-orange-400', bg: 'bg-orange-900/40 border-orange-700' },
                  ].map((s) => (
                    <motion.div
                      key={s.label}
                      className={`rounded-xl border p-2 ${s.bg}`}
                      initial={{ scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.5, type: 'spring' }}
                    >
                      <p className={`text-lg font-black tabular-nums ${s.color}`} style={{ fontFamily: 'monospace' }}>{s.value}</p>
                      <p className="text-slate-500 text-[9px] font-black">{s.label}</p>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {/* Review soal yang salah */}
            {stats && stats.wrongAnswers.length > 0 && (
              <div className="w-full">
                <button
                  onClick={() => setShowReview((v) => !v)}
                  className="w-full flex items-center justify-between px-4 py-3 bg-slate-900 rounded-2xl border-2 border-slate-700 font-black text-sm text-slate-200 hover:border-indigo-500 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-indigo-400" />
                    Pembahasan Soal Salah ({stats.wrongAnswers.length})
                  </span>
                  {showReview ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>

                {showReview && (
                  <div className="mt-2 flex flex-col gap-2 max-h-72 overflow-y-auto pr-1">
                    {stats.wrongAnswers.map((item, idx) => (
                      <div
                        key={item.question.id + '-' + idx}
                        className="bg-slate-900 rounded-xl border-2 border-slate-700 p-3 text-left"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] font-black px-2 py-0.5 rounded bg-indigo-900 text-indigo-300 border border-indigo-700">
                            {item.question.kategori}
                          </span>
                          <span className="text-[11px] font-bold text-red-400">
                            Jawabanmu: {item.chosen}
                            {item.question.jawaban ? ` · Kunci: ${item.question.jawaban}` : ''}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-slate-200 mb-1.5">{item.question.pertanyaan}</p>
                        {item.question.pembahasan && (
                          <p className="text-xs text-slate-400 bg-slate-800 rounded-lg p-2 border border-slate-700">
                            💡 {item.question.pembahasan}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Action buttons */}
            <div className="flex flex-col gap-3 mt-1">
              <motion.button
                onClick={onPlayAgain}
                className="flex items-center justify-center gap-3 w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-lg rounded-2xl border-2 border-indigo-400 transition-all"
                style={{ boxShadow: '0 6px 0 0 #3730a3' }}
                whileTap={{ y: 6, boxShadow: '0 0 0 0 #3730a3' }}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
              >
                <RotateCcw className="w-5 h-5" />
                MAIN LAGI
              </motion.button>

              <motion.button
                onClick={onBackToLobby}
                className="flex items-center justify-center gap-3 w-full py-3.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-black text-base rounded-2xl border-2 border-slate-600 transition-all"
                style={{ boxShadow: '0 4px 0 0 #1e293b' }}
                whileTap={{ y: 4, boxShadow: '0 0 0 0 #1e293b' }}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
              >
                <Home className="w-5 h-5" />
                Kembali ke Lobby
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
