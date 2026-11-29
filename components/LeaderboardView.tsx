'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Crown, Trophy } from 'lucide-react';
import { PlayerProfile } from '@/lib/types';
import { getTierRank } from '@/lib/gameLogic';
import { TIER_RANKS } from '@/lib/types';
import RankBadge from './RankBadge';

interface LeaderboardViewProps {
  currentProfile: PlayerProfile;
  onBack: () => void;
}

interface LeaderboardEntry {
  nickname: string;
  rankPoints: number;
  winStreak: number;
  selectedFormasi: string;
}

const FORMASI_ICONS: Record<string, string> = {
  cumlaude: '⚡',
  umum: '🛡️',
  daerah: '💚',
};

const RANK_MEDALS = ['🥇', '🥈', '🥉'];

export default function LeaderboardView({ currentProfile, onBack }: LeaderboardViewProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Hanya tampilkan user yang pernah main (dari localStorage)
    const all: LeaderboardEntry[] = [];

    // Tambahkan current player jika punya nickname dan poin
    if (currentProfile.nickname?.trim()) {
      all.push({
        nickname: currentProfile.nickname,
        rankPoints: currentProfile.rankPoints,
        winStreak: currentProfile.winStreak,
        selectedFormasi: currentProfile.selectedFormasi,
      });
    }

    // Cek apakah ada profile lain tersimpan di localStorage (multi-device/guest)
    try {
      const saved = localStorage.getItem('dpn_profile');
      if (saved) {
        const p = JSON.parse(saved) as PlayerProfile;
        if (p.nickname?.trim() && !all.find(e => e.nickname === p.nickname)) {
          all.push({
            nickname: p.nickname,
            rankPoints: p.rankPoints,
            winStreak: p.winStreak,
            selectedFormasi: p.selectedFormasi,
          });
        }
      }
    } catch { /* ignore */ }

    const sorted = all.sort((a, b) => b.rankPoints - a.rankPoints);
    setEntries(sorted);
  }, [currentProfile]);

  const myRank = entries.findIndex(
    (e) => e.nickname === currentProfile.nickname
  ) + 1;

  if (!mounted) return null;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white border-b-2 border-slate-900 shadow-[0_3px_0px_0px_#0f172a]">
        <div className="flex items-center gap-3 px-4 py-3 max-w-sm mx-auto">
          <motion.button
            onClick={onBack}
            aria-label="Kembali"
            className="w-9 h-9 rounded-xl border-2 border-slate-900 bg-slate-100 flex items-center justify-center shadow-[2px_2px_0px_0px_#0f172a] active:translate-y-0.5 active:shadow-none transition-all"
            whileTap={{ scale: 0.9 }}
          >
            <ArrowLeft className="w-5 h-5 text-slate-900" />
          </motion.button>
          <h1 className="font-black text-slate-900 text-xl flex items-center gap-2" style={{ fontFamily: 'var(--font-syne)' }}>
            🏆 Leaderboard
          </h1>
        </div>
      </div>

      <div className="max-w-sm mx-auto px-4 py-6 flex flex-col items-center gap-4">

        {/* Kosong state */}
        {entries.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-16"
          >
            <div className="text-6xl mb-4">🏆</div>
            <h2 className="font-black text-slate-900 text-xl mb-2" style={{ fontFamily: 'var(--font-syne)' }}>
              Leaderboard Kosong
            </h2>
            <p className="text-slate-600 font-semibold text-sm max-w-xs">
              Belum ada pemain yang tercatat. Main Duel dulu untuk masuk leaderboard!
            </p>
          </motion.div>
        )}

        {/* Hanya 1 pemain */}
        {entries.length === 1 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full bg-indigo-600 rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] p-5 text-center"
          >
            <div className="text-4xl mb-2">👑</div>
            <p className="text-white/80 text-sm font-bold mb-1">Pemain Pertama!</p>
            <p className="text-white font-black text-xl">{entries[0].nickname}</p>
            <div className="mt-3 flex justify-center">
              <RankBadge points={entries[0].rankPoints} size="md" showPoints />
            </div>
            <p className="text-white/60 text-xs mt-3 font-semibold">
              Ajak teman bermain untuk melihat persaingan di sini
            </p>
          </motion.div>
        )}

        {/* Leaderboard penuh */}
        {entries.length > 1 && (
          <>
            {/* My rank banner */}
            {myRank > 0 && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="w-full bg-indigo-600 rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] p-4 flex items-center gap-3"
              >
                <div className="text-3xl font-black text-white w-10 text-center">#{myRank}</div>
                <div className="flex-1">
                  <p className="text-white font-black">Posisimu Sekarang</p>
                  <RankBadge points={currentProfile.rankPoints} size="sm" showPoints />
                </div>
                {currentProfile.winStreak >= 2 && (
                  <span className="text-sm font-black text-orange-300">🔥{currentProfile.winStreak}</span>
                )}
              </motion.div>
            )}

            {/* Full list */}
            <div className="flex flex-col gap-2 w-full">
              {entries.map((entry, idx) => {
                const isMe = entry.nickname === currentProfile.nickname;
                const tier = getTierRank(entry.rankPoints);
                const tierInfo = TIER_RANKS[tier];

                return (
                  <motion.div
                    key={entry.nickname + idx}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.05 * idx }}
                    className={`flex items-center gap-3 p-3 rounded-2xl border-2 ${
                      isMe
                        ? 'border-indigo-500 bg-indigo-50 shadow-[3px_3px_0px_0px_#6366f1]'
                        : 'border-slate-200 bg-white shadow-[2px_2px_0px_0px_#cbd5e1]'
                    }`}
                  >
                    {/* Rank */}
                    <div className="w-8 text-center flex-shrink-0">
                      {idx < 3 ? (
                        <span className="text-xl">{RANK_MEDALS[idx]}</span>
                      ) : (
                        <span className="font-black text-slate-600 text-sm">#{idx + 1}</span>
                      )}
                    </div>

                    {/* Avatar */}
                    <div className={`w-9 h-9 rounded-xl border-2 border-slate-900 flex items-center justify-center font-black text-white text-sm flex-shrink-0 ${isMe ? 'bg-indigo-500' : 'bg-slate-500'}`}>
                      {entry.nickname.slice(0, 2).toUpperCase()}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={`font-black text-sm truncate ${isMe ? 'text-indigo-700' : 'text-slate-900'}`}>
                          {entry.nickname}{isMe ? ' (kamu)' : ''}
                        </span>
                        <span className="text-sm flex-shrink-0">{FORMASI_ICONS[entry.selectedFormasi]}</span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className={`text-xs font-bold px-1.5 py-0.5 rounded-lg ${tierInfo.bgColor} ${tierInfo.color}`}>
                          {tierInfo.emoji} {tierInfo.label}
                        </span>
                        {entry.winStreak >= 2 && (
                          <span className="text-xs font-bold text-orange-500">🔥{entry.winStreak}</span>
                        )}
                      </div>
                    </div>

                    {/* Points */}
                    <div className="flex-shrink-0 text-right">
                      <span className={`font-black text-lg ${isMe ? 'text-indigo-600' : 'text-slate-900'}`}>
                        {entry.rankPoints}
                      </span>
                      <p className="text-xs text-slate-600 font-semibold">poin</p>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            <p className="text-center text-xs text-slate-600 pb-4 font-semibold">
              Leaderboard menampilkan pemain yang pernah bermain di perangkat ini.<br/>
              Koneksi ke Supabase akan menyatukan semua pemain.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
