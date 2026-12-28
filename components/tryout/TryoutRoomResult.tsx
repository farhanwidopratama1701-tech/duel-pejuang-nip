'use client';

import { useEffect } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Home, BookOpen, RotateCcw } from 'lucide-react';
import type { TryoutParticipant } from '@/lib/tryoutTypes';
import { MAX_SKOR, PASSING_GRADE } from '@/lib/tryoutTypes';
import { getAvatarInitials } from '@/lib/gameLogic';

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
    <div className="md:rounded-[24px] bg-background md:bg-surface md:border md:border-line overflow-hidden">
      {/* Header */}
      <div className="pt-8 pb-6 px-4 text-center border-b border-line bg-surface">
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
          className="text-3xl font-display font-black text-ink"
        >
          Hasil Tryout Bareng
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.35 }}
          className="text-ink-2 font-semibold mt-1 text-sm"
        >
          {ranked.length} peserta · Sesi selesai
        </motion.p>

        {/* My rank badge */}
        {myRank > 0 && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.5 }}
            className={`inline-block mt-4 px-5 py-2 rounded-2xl border font-display font-black text-lg ${
              myRank === 1
                ? 'bg-amber-400 border-amber-300 text-slate-950'
                : myRank <= 3
                ? 'bg-sky-500 border-sky-400 text-white'
                : 'bg-surface-2 border-line text-ink'
            }`}
          >
            {myRank <= 3 ? MEDALS[myRank - 1] : `#${myRank}`} Posisiku
          </motion.div>
        )}
      </div>

      <div className="max-w-xl mx-auto px-4 py-5 pb-8 flex flex-col gap-4">

        {/* Leaderboard */}
        <div className="bg-surface rounded-2xl border border-line overflow-hidden">
          <div className="bg-surface-2/70 px-4 py-3 border-b border-line">
            <h2 className="font-display font-black text-ink text-sm">📊 Leaderboard Sesi</h2>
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
                className={`flex items-center gap-3 px-4 py-3 border-b border-line last:border-0 ${isMe ? 'bg-sky-500/10' : ''}`}
              >
                {/* Rank */}
                <div className="w-8 text-center flex-shrink-0">
                  <span className="text-xl">{idx < 3 ? MEDALS[idx] : `#${idx + 1}`}</span>
                </div>

                {/* Avatar */}
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center font-display font-black text-white text-sm flex-shrink-0 ${isMe ? 'bg-sky-500 border-sky-400' : 'bg-surface-2 border-line'}`}>
                  {getAvatarInitials(p.nickname) ?? 'P'}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`font-bold text-sm truncate ${isMe ? 'text-sky-700' : 'text-ink'}`}>
                      {p.nickname}{isMe ? ' (kamu)' : ''}
                    </span>
                    {r.lulusSemua && (
                      <span className="text-[10px] bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black px-1.5 py-0.5 rounded-lg flex-shrink-0">
                        LULUS
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-ink-2 font-semibold">
                    TWK {r.skorTWK} · TIU {r.skorTIU} · TKP {r.skorTKP}
                  </p>
                </div>

                {/* Total skor */}
                <div className="flex-shrink-0 text-right">
                  <span className={`font-display font-black text-lg tabular-nums ${isMe ? 'text-sky-700' : 'text-ink'}`}>
                    {r.skorTotal}
                  </span>
                  <p className="text-xs text-ink-2/75">/{r.totalMaxSkor ?? (r.maxTWK + r.maxTIU + r.maxTKP || MAX_SKOR.TOTAL)}</p>
                </div>
              </motion.div>
            );
          })}

          {ranked.length === 0 && (
            <div className="px-4 py-8 text-center text-ink-2 text-sm font-semibold">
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
            className="bg-surface rounded-2xl border border-line p-4"
          >
            <h3 className="font-display font-black text-sky-700 mb-3 text-sm">📝 Skorku Detail</h3>
            {myResult.mode === 'skb-prakom-irittech' ? (
              <div className={`rounded-xl border p-3 text-center ${myResult.lulusSemua ? 'border-emerald-500/40 bg-emerald-500/15' : 'border-rose-500/40 bg-rose-500/15'}`}>
                <span className="text-xs font-black px-2 py-0.5 rounded bg-amber-400 text-slate-950">SKB · Prakom (Irit Tech ID)</span>
                <p className={`text-2xl font-display font-black tabular-nums mt-1.5 ${myResult.lulusSemua ? 'text-emerald-700' : 'text-rose-700'}`}>{myResult.skorTotal}</p>
                <p className="text-xs text-ink-2 font-semibold">/{myResult.totalMaxSkor ?? (myResult.questions.length * 5)} ({myResult.totalBenar} benar · {myResult.totalSalah} salah · {myResult.totalKosong} kosong)</p>
              </div>
            ) : (
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'TWK', skor: myResult.skorTWK, max: myResult.maxTWK || MAX_SKOR.TWK, pg: PASSING_GRADE.TWK, lulus: myResult.lulusTWK, color: 'bg-sky-500' },
                { label: 'TIU', skor: myResult.skorTIU, max: myResult.maxTIU || MAX_SKOR.TIU, pg: PASSING_GRADE.TIU, lulus: myResult.lulusTIU, color: 'bg-amber-500' },
                { label: 'TKP', skor: myResult.skorTKP, max: myResult.maxTKP || MAX_SKOR.TKP, pg: PASSING_GRADE.TKP, lulus: myResult.lulusTKP, color: 'bg-emerald-500' },
              ].map((p) => (
                <div key={p.label} className={`rounded-xl border p-2.5 text-center ${p.lulus ? 'border-emerald-500/40 bg-emerald-500/15' : 'border-rose-500/40 bg-rose-500/15'}`}>
                  <span className={`text-xs font-black px-1.5 py-0.5 rounded text-ink ${p.color}`}>{p.label}</span>
                  <p className={`text-xl font-display font-black tabular-nums mt-1 ${p.lulus ? 'text-emerald-700' : 'text-rose-700'}`}>{p.skor}</p>
                  <p className="text-xs text-ink-2 font-semibold">/{p.max}</p>
                  <p className={`text-xs font-bold mt-0.5 ${p.lulus ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {p.lulus ? '✅' : `❌ PG:${p.pg}`}
                  </p>
                </div>
              ))}
            </div>
            )}
          </motion.div>
        )}

        {/* Tombol aksi */}
        <div className="flex flex-col gap-2.5">
          {myResult && (
            <motion.button
              type="button"
              onClick={onViewMyReview}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.55 }}
              className="flex items-center justify-center gap-2 w-full min-h-[44px] py-3.5 bg-sky-500 hover:bg-sky-400 text-white font-display font-black text-base rounded-2xl border-b-4 border-sky-700 active:border-b-0 transition-all cursor-pointer"
              whileTap={{ y: 3 }}
            >
              <BookOpen className="w-5 h-5" /> Lihat Pembahasanku
            </motion.button>
          )}
          <motion.button
            type="button"
            onClick={onPlayAgain}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.65 }}
            className="flex items-center justify-center gap-2 w-full min-h-[44px] py-3.5 bg-emerald-500 hover:bg-emerald-400 text-white font-display font-black text-base rounded-2xl border-b-4 border-emerald-700 active:border-b-0 transition-all cursor-pointer"
            whileTap={{ y: 3 }}
          >
            <RotateCcw className="w-5 h-5" /> Tryout Lagi
          </motion.button>
          <motion.button
            type="button"
            onClick={onBackToMenu}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.75 }}
            className="flex items-center justify-center gap-2 w-full min-h-[44px] py-3.5 bg-surface-2 hover:bg-primary-soft text-ink font-display font-black text-base rounded-2xl border border-line transition-all cursor-pointer"
            whileTap={{ y: 2 }}
          >
            <Home className="w-5 h-5" /> Kembali ke Menu
          </motion.button>
        </div>
      </div>
    </div>
  );
}
