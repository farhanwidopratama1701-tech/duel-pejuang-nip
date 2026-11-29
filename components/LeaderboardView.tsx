'use client';

import { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Crown, Trophy } from 'lucide-react';
import { PlayerProfile } from '@/lib/types';
import { getTierRank, getOrCreateUserId } from '@/lib/gameLogic';
import { TIER_RANKS } from '@/lib/types';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import {
  fetchArenaLeaderboard,
  fetchTryoutTopScores,
  type TryoutTopRow,
} from '@/lib/leaderboardSupabase';
import RankBadge from './RankBadge';

interface LeaderboardViewProps {
  currentProfile: PlayerProfile;
  onBack: () => void;
}

interface LeaderboardEntry {
  userId?: string;
  nickname: string;
  rankPoints: number;
  winStreak: number;
  selectedFormasi: string;
  isBot?: boolean;
}

const RIVAL_BOTS: LeaderboardEntry[] = [
  { nickname: 'Bot Garuda NIP', rankPoints: 850, winStreak: 5, selectedFormasi: 'cumlaude', isBot: true },
  { nickname: 'Bot BKN Pro', rankPoints: 520, winStreak: 3, selectedFormasi: 'umum', isBot: true },
  { nickname: 'Bot Pejuang SKD', rankPoints: 300, winStreak: 1, selectedFormasi: 'umum', isBot: true },
  { nickname: 'Bot CPNS Pemula', rankPoints: 120, winStreak: 0, selectedFormasi: 'daerah', isBot: true },
];

const FORMASI_ICONS: Record<string, string> = {
  cumlaude: '⚡',
  umum: '🛡️',
  daerah: '💚',
};

const RANK_MEDALS = ['🥇', '🥈', '🥉'];

export default function LeaderboardView({ currentProfile, onBack }: LeaderboardViewProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [tryoutTop, setTryoutTop] = useState<TryoutTopRow[]>([]);
  const [tab, setTab] = useState<'arena' | 'tryout'>('arena');
  const [loadingTryout, setLoadingTryout] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [mounted, setMounted] = useState(false);

  const loadArena = useCallback(async () => {
    const myUid = getOrCreateUserId();
    const all: LeaderboardEntry[] = [...RIVAL_BOTS];
    const remoteRows = await fetchArenaLeaderboard(30);

    for (const r of remoteRows) {
      all.push({
        userId: r.user_id,
        nickname: r.nickname,
        rankPoints: r.rank_points,
        winStreak: r.win_streak,
        selectedFormasi: r.selected_formasi,
      });
    }

    // Pastikan current player selalu tampil (merge/override jika belum tersync)
    if (currentProfile.nickname?.trim()) {
      const idx = all.findIndex((e) => e.userId === myUid);
      const localEntry: LeaderboardEntry = {
        userId: myUid,
        nickname: currentProfile.nickname,
        rankPoints: currentProfile.rankPoints,
        winStreak: currentProfile.winStreak,
        selectedFormasi: currentProfile.selectedFormasi,
      };
      if (idx >= 0) {
        if (currentProfile.rankPoints >= all[idx].rankPoints) {
          all[idx] = localEntry;
        }
      } else {
        all.push(localEntry);
      }
    }

    setEntries(all.sort((a, b) => b.rankPoints - a.rankPoints));
  }, [currentProfile]);

  const loadTryout = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    setLoadingTryout(true);
    const rows = await fetchTryoutTopScores(15);
    setTryoutTop(rows);
    setLoadingTryout(false);
  }, []);

  useEffect(() => {
    setMounted(true);
    loadArena();
    loadTryout();

    if (!isSupabaseConfigured || !supabase) return;
    const client = supabase;
    const channelName = `leaderboard-realtime-${Math.random().toString(36).slice(2, 8)}`;
    const channel = client
      .channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'arena_leaderboard' }, () => {
        loadArena();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tryout_sessions' }, () => {
        loadTryout();
      })
      .subscribe((status) => {
        setIsLive(status === 'SUBSCRIBED');
      });

    return () => {
      client.removeChannel(channel);
    };
  }, [loadArena, loadTryout]);

  const myUid = mounted ? getOrCreateUserId() : '';
  const myRank = entries.findIndex(
    (e) => (e.userId && e.userId === myUid) || e.nickname === currentProfile.nickname
  ) + 1;

  if (!mounted) return null;

  return (
    <div className="rounded-3xl bg-slate-50 overflow-hidden">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white border-b-2 border-slate-900 shadow-[0_3px_0px_0px_#0f172a]">
        <div className="flex items-center gap-3 px-4 py-3 max-w-xl mx-auto">
          <motion.button
            onClick={onBack}
            aria-label="Kembali"
            className="w-9 h-9 rounded-xl border-2 border-slate-900 bg-slate-100 flex items-center justify-center shadow-[2px_2px_0px_0px_#0f172a] active:translate-y-0.5 active:shadow-none transition-all"
            whileTap={{ scale: 0.9 }}
          >
            <ArrowLeft className="w-5 h-5 text-slate-900" />
          </motion.button>
          <h1 className="font-black text-slate-900 text-lg flex items-center gap-1.5 flex-1 whitespace-nowrap" style={{ fontFamily: 'var(--font-syne)' }}>
            <span>🏆</span>
            <span>Leaderboard</span>
          </h1>
          {isLive && (
            <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-700 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Live
            </span>
          )}
        </div>
      </div>

      <div className="max-w-xl mx-auto px-4 py-5 flex flex-col items-center gap-4">

        {/* Tabs */}
        <div className="w-full grid grid-cols-2 gap-2 bg-slate-200/80 p-1 rounded-2xl border-2 border-slate-900">
          <button
            type="button"
            onClick={() => setTab('arena')}
            className={`py-2 rounded-xl font-black text-xs transition-all ${
              tab === 'arena'
                ? 'bg-indigo-600 text-white shadow-[2px_2px_0px_0px_#0f172a]'
                : 'text-slate-700 hover:bg-white/60'
            }`}
          >
            ⚔️ Arena Rank
          </button>
          <button
            type="button"
            onClick={() => setTab('tryout')}
            className={`py-2 rounded-xl font-black text-xs transition-all ${
              tab === 'tryout'
                ? 'bg-rose-500 text-white shadow-[2px_2px_0px_0px_#0f172a]'
                : 'text-slate-700 hover:bg-white/60'
            }`}
          >
            🎯 Top Skor Tryout
          </button>
        </div>

        {tab === 'tryout' && (
          <div className="w-full flex flex-col gap-2">
            {loadingTryout ? (
              <p className="text-center text-sm font-bold text-slate-500 py-8">Memuat top skor...</p>
            ) : tryoutTop.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-2xl border-2 border-slate-200 p-5">
                <div className="text-4xl mb-2">🎯</div>
                <p className="font-black text-slate-800 text-sm">Belum ada skor tryout global</p>
                <p className="text-xs text-slate-500 mt-1">Selesaikan Tryout SKD untuk mencatat rekormu!</p>
              </div>
            ) : (
              tryoutTop.map((row, idx) => (
                <div
                  key={`${row.nickname}-${idx}`}
                  className="flex items-center gap-3 p-3 rounded-2xl border-2 border-slate-200 bg-white shadow-[2px_2px_0px_0px_#cbd5e1]"
                >
                  <div className="w-8 text-center flex-shrink-0">
                    {idx < 3 ? <span className="text-xl">{RANK_MEDALS[idx]}</span> : <span className="font-black text-slate-600 text-sm">#{idx + 1}</span>}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-black text-slate-900 text-sm truncate">
                      {row.nickname} {row.lulus_semua && <span className="text-xs text-emerald-600">✅</span>}
                    </p>
                    <p className="text-[11px] text-slate-500 font-semibold">
                      TWK {row.skor_twk} · TIU {row.skor_tiu} · TKP {row.skor_tkp}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-lg font-black text-indigo-600">{row.skor_total}</p>
                    <p className="text-[10px] font-bold text-slate-400">/550</p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Arena Tab */}
        {tab === 'arena' && entries.length === 0 && (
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
        {tab === 'arena' && entries.length > 1 && (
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
              {isLive
                ? 'Terhubung ke server global secara realtime — mainkan Duel atau Tryout untuk naik peringkat!'
                : 'Leaderboard menampilkan pemain yang pernah bermain di perangkat ini.'}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
