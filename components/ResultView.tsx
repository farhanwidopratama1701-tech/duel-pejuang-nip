'use client';

import { useEffect } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { RotateCcw, Home } from 'lucide-react';
import RankBadge from './RankBadge';

interface ResultViewProps {
  won: boolean;
  myHp: number;
  opponentHp: number;
  pointsChange: number;
  newRankPoints: number;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

export default function ResultView({
  won,
  myHp,
  opponentHp,
  pointsChange,
  newRankPoints,
  onPlayAgain,
  onBackToLobby,
}: ResultViewProps) {
  useEffect(() => {
    if (won) {
      const fire = () => {
        confetti({
          particleCount: 120,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#6366f1', '#f59e0b', '#10b981', '#ef4444', '#ec4899'],
        });
      };
      fire();
      const t = setTimeout(fire, 600);
      return () => clearTimeout(t);
    }
  }, [won]);

  const bg = won
    ? 'from-emerald-400 to-teal-500'
    : 'from-slate-600 to-slate-800';

  return (
    <div className={`min-h-screen bg-gradient-to-b ${bg} flex flex-col items-center justify-center p-6`}>
      {/* Result banner */}
      <motion.div
        initial={{ scale: 0, rotate: -10 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        className="text-center mb-8"
      >
        <div className="text-8xl mb-4">{won ? '🏆' : '😔'}</div>
        <h1 className="text-5xl font-black text-white drop-shadow-lg" style={{ fontFamily: 'var(--font-syne)' }}>
          {won ? 'MENANG!' : 'KALAH'}
        </h1>
        <p className="text-white/80 font-bold mt-2 text-lg">
          {won ? 'Jalurmu terbuka, Pejuang!' : 'Jangan menyerah, coba lagi!'}
        </p>
      </motion.div>

      {/* Stats card */}
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="w-full max-w-sm bg-white rounded-2xl border-2 border-slate-900 shadow-[6px_6px_0px_0px_#0f172a] p-5 mb-6"
      >
        <h2 className="font-black text-slate-900 mb-4 text-center">📊 Hasil Duel</h2>

        {/* HP comparison */}
        <div className="flex justify-around mb-4">
          <div className="text-center">
            <p className="text-xs font-bold text-slate-600">HP Kamu</p>
            <p className={`text-3xl font-black ${myHp > 0 ? 'text-emerald-600' : 'text-red-500'}`}>
              {myHp}
            </p>
          </div>
          <div className="text-4xl self-center">⚔️</div>
          <div className="text-center">
            <p className="text-xs font-bold text-slate-600">HP Lawan</p>
            <p className={`text-3xl font-black ${opponentHp > 0 ? 'text-orange-500' : 'text-red-500'}`}>
              {opponentHp}
            </p>
          </div>
        </div>

        {/* Points change */}
        <div className="bg-slate-50 rounded-xl border-2 border-slate-200 p-3 text-center mb-3">
          <p className="text-sm font-bold text-slate-600">Perubahan Poin SKD</p>
          <motion.p
            className={`text-4xl font-black ${pointsChange >= 0 ? 'text-emerald-600' : 'text-red-600'}`}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.6, type: 'spring' }}
          >
            {pointsChange >= 0 ? '+' : ''}{pointsChange}
          </motion.p>
          {pointsChange >= 50 && (
            <p className="text-xs text-emerald-600 font-bold mt-1">🔥 Win Streak Bonus x2!</p>
          )}
        </div>

        {/* New rank */}
        <div className="text-center">
          <p className="text-xs font-bold text-slate-600 mb-2">RANK SEKARANG</p>
          <div className="flex justify-center">
            <RankBadge points={newRankPoints} size="lg" showPoints />
          </div>
        </div>
      </motion.div>

      {/* Action buttons */}
      <div className="w-full max-w-sm flex flex-col gap-3">
        <motion.button
          onClick={onPlayAgain}
          className="flex items-center justify-center gap-3 w-full py-4 bg-indigo-500 hover:bg-indigo-600 text-white font-black text-lg rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-1 active:shadow-none transition-all"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          whileTap={{ y: 4 }}
        >
          <RotateCcw className="w-5 h-5" />
          Main Lagi
        </motion.button>

        <motion.button
          onClick={onBackToLobby}
          className="flex items-center justify-center gap-3 w-full py-4 bg-white hover:bg-slate-50 text-slate-900 font-black text-lg rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-1 active:shadow-none transition-all"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          whileTap={{ y: 4 }}
        >
          <Home className="w-5 h-5" />
          Kembali ke Lobby
        </motion.button>
      </div>
    </div>
  );
}
