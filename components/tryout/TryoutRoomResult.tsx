'use client';

import { useEffect } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Home, BookOpen, RotateCcw } from 'lucide-react';
import type { TryoutParticipant } from '@/lib/tryoutTypes';
import { MAX_SKOR, PASSING_GRADE } from '@/lib/tryoutTypes';

interface TryoutRoomResultProps {
  participants: TryoutParticipant[];
  myUserId: string;
  onBackToMenu: () => void;
  onViewMyReview: () => void;
  onPlayAgain: () => void;
}

const MEDALS = ['🥇', '🥈', '🥉'];

export default function TryoutRoomResult({
  participants,
  myUserId,
  onBackToMenu,
  onViewMyReview,
  onPlayAgain,
}: TryoutRoomResultProps) {
  // Sort by total score desc
  const ranked = [...participants]
    .filter((p) => p.result)
    .sort((a, b) => (b.result?.skorTotal ?? 0) - (a.result?.skorTotal ?? 0));

  const myRank = ranked.findIndex((p) => p.userId === myUserId) + 1;
  const myResult = participants.find((p) => p.userId === myUserId)?.result;

  useEffect(() => {
    if (myRank === 1) {
      confetti({ particleCount: 180, spread: 90, origin: { y: 0.5 } });
      setTimeout(() => confetti({ particleCount: 100, spread: 60, origin: { y: 0.65 } }), 700);
    }
  }, [myRank]);

  return (
    <div className="rounded-3xl bg-gradient-to-b from-slate-900 to-indigo-950 overflow-hidden">
      {/* Header */}
      <div className="pt-10 pb-6 px-4 text-center">
        <motion.div
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 200, damping: 14 }}
          className="text-6xl mb-3"
        >
          🏆
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-3xl font-black text-white"
        >
          Hasil Tryout Bareng
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.35 }}
          className="text-slate-400 font-semibold mt-1 text-sm"
        >
          {ranked.length} peserta · Sesi selesai
        </motion.p>

        {/* My rank badge */}
        {myRank > 0 && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.5 }}
            className={`inline-block mt-4 px-5 py-2 rounded-2xl border-2 font-black text-lg ${
              myRank === 1
                ? 'bg-yellow-400 border-yellow-600 text-slate-900'
                : myRank <= 3
                ? 'bg-indigo-500 border-indigo-700 text-white'
                : 'bg-white/10 border-white/30 text-white'
            }`}
          >
            {myRank <= 3 ? MEDALS[myRank - 1] : `#${myRank}`} Posisiku
          </motion.div>
        )}
      </div>

      <div className="max-w-xl mx-auto px-4 pb-8 flex flex-col gap-4">

        {/* Leaderboard */}
        <div className="bg-white rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] overflow-hidden">
          <div className="bg-slate-50 px-4 py-3 border-b border-slate-100">
            <h2 className="font-black text-slate-900">📊 Leaderboard Sesi</h2>
          </div>

          {ranked.map((p, idx) => {
            const isMe = p.userId === myUserId;
            const r = p.result!;
            return (
              <motion.div
                key={p.userId}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 + idx * 0.07 }}
                className={`flex items-center gap-3 px-4 py-3 border-b border-slate-50 last:border-0 ${isMe ? 'bg-indigo-50' : ''}`}
              >
                {/* Rank */}
                <div className="w-8 text-center flex-shrink-0">
                  <span className="text-xl">{idx < 3 ? MEDALS[idx] : `#${idx + 1}`}</span>
                </div>

                {/* Avatar */}
                <div className={`w-9 h-9 rounded-xl border-2 border-slate-900 flex items-center justify-center font-black text-white text-sm flex-shrink-0 ${isMe ? 'bg-indigo-500' : 'bg-slate-600'}`}>
                  {p.nickname.slice(0, 2).toUpperCase()}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`font-bold text-sm truncate ${isMe ? 'text-indigo-700' : 'text-slate-900'}`}>
                      {p.nickname}{isMe ? ' (kamu)' : ''}
                    </span>
                    {r.lulusSemua && <span className="text-xs bg-emerald-100 text-emerald-700 font-black px-1.5 py-0.5 rounded-lg flex-shrink-0">LULUS</span>}
                  </div>
                  <p className="text-xs text-slate-500 font-semibold">
                    TWK {r.skorTWK} · TIU {r.skorTIU} · TKP {r.skorTKP}
                  </p>
                </div>

                {/* Total skor */}
                <div className="flex-shrink-0 text-right">
                  <span className={`font-black text-lg ${isMe ? 'text-indigo-600' : 'text-slate-900'}`}>
                    {r.skorTotal}
                  </span>
                  <p className="text-xs text-slate-400">/{MAX_SKOR.TOTAL}</p>
                </div>
              </motion.div>
            );
          })}

          {ranked.length === 0 && (
            <div className="px-4 py-8 text-center text-slate-400 text-sm font-semibold">
              Belum ada hasil tersedia
            </div>
          )}
        </div>

        {/* My score detail */}
        {myResult && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="bg-white rounded-2xl border-2 border-indigo-300 shadow-[3px_3px_0px_0px_#6366f1] p-4"
          >
            <h3 className="font-black text-indigo-700 mb-3">📝 Skorku Detail</h3>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'TWK', skor: myResult.skorTWK, max: myResult.maxTWK || MAX_SKOR.TWK, pg: PASSING_GRADE.TWK, lulus: myResult.lulusTWK, color: 'bg-blue-500' },
                { label: 'TIU', skor: myResult.skorTIU, max: myResult.maxTIU || MAX_SKOR.TIU, pg: PASSING_GRADE.TIU, lulus: myResult.lulusTIU, color: 'bg-orange-500' },
                { label: 'TKP', skor: myResult.skorTKP, max: myResult.maxTKP || MAX_SKOR.TKP, pg: PASSING_GRADE.TKP, lulus: myResult.lulusTKP, color: 'bg-emerald-500' },
              ].map((p) => (
                <div key={p.label} className={`rounded-xl border-2 p-2.5 text-center ${p.lulus ? 'border-emerald-200 bg-emerald-50' : 'border-red-200 bg-red-50'}`}>
                  <span className={`text-xs font-black px-1.5 py-0.5 rounded text-white ${p.color}`}>{p.label}</span>
                  <p className={`text-xl font-black mt-1 ${p.lulus ? 'text-emerald-700' : 'text-red-600'}`}>{p.skor}</p>
                  <p className="text-xs text-slate-400 font-semibold">/{p.max}</p>
                  <p className={`text-xs font-bold mt-0.5 ${p.lulus ? 'text-emerald-600' : 'text-red-500'}`}>
                    {p.lulus ? '✅' : `❌ PG:${p.pg}`}
                  </p>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Tombol aksi */}
        <div className="flex flex-col gap-2.5">
          {myResult && (
            <motion.button
              onClick={onViewMyReview}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.55 }}
              className="flex items-center justify-center gap-2 w-full py-4 bg-indigo-500 hover:bg-indigo-600 text-white font-black text-base rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-1 active:shadow-none transition-all"
              whileTap={{ y: 4 }}
            >
              <BookOpen className="w-5 h-5" /> Lihat Pembahasanku
            </motion.button>
          )}
          <motion.button
            onClick={onPlayAgain}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.65 }}
            className="flex items-center justify-center gap-2 w-full py-4 bg-emerald-400 hover:bg-emerald-500 text-white font-black text-base rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-1 active:shadow-none transition-all"
            whileTap={{ y: 4 }}
          >
            <RotateCcw className="w-5 h-5" /> Tryout Lagi
          </motion.button>
          <motion.button
            onClick={onBackToMenu}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.75 }}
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
