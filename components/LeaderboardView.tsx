'use client';

import { useEffect, useState, useCallback, useSyncExternalStore } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Swords, Target, Trophy, Flame, CheckCircle2 } from 'lucide-react';
import { PlayerProfile, TIER_RANKS } from '@/lib/types';
import { getTierRank, getOrCreateUserId } from '@/lib/gameLogic';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import {
  fetchArenaLeaderboard,
  fetchTryoutTopScores,
  type TryoutTopRow,
} from '@/lib/leaderboardSupabase';
import { playSound } from '@/lib/soundEffects';
import RankBadge from './RankBadge';
import RankEmblem from './RankEmblem';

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

const RANK_MEDAL_COLOR = ['text-amber-400', 'text-slate-300', 'text-amber-600'];

const emptySubscribe = () => () => {};

export default function LeaderboardView({ currentProfile, onBack }: LeaderboardViewProps) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [tryoutTop, setTryoutTop] = useState<TryoutTopRow[]>([]);
  const [tab, setTab] = useState<'arena' | 'tryout'>('arena');
  const [loadingTryout, setLoadingTryout] = useState(false);
  const [isLive, setIsLive] = useState(false);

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
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      void loadArena();
      void loadTryout();
    });

    if (!isSupabaseConfigured || !supabase) {
      return () => {
        cancelled = true;
      };
    }
    const client = supabase;
    const channelName = `leaderboard-realtime-${Math.random().toString(36).slice(2, 8)}`;
    const channel = client
      .channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'arena_leaderboard' }, () => {
        if (!cancelled) void loadArena();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tryout_sessions' }, () => {
        if (!cancelled) void loadTryout();
      })
      .subscribe((status) => {
        if (!cancelled) setIsLive(status === 'SUBSCRIBED');
      });

    return () => {
      cancelled = true;
      client.removeChannel(channel);
    };
  }, [loadArena, loadTryout]);

  const myUid = mounted ? getOrCreateUserId() : '';
  const myRank = entries.findIndex(
    (e) => (e.userId && e.userId === myUid) || e.nickname === currentProfile.nickname
  ) + 1;

  if (!mounted) return null;

  return (
    <div className="min-h-[calc(100vh-4rem)] md:min-h-0 flex flex-col gap-4 p-4 md:p-5 bg-[#0b1120] md:bg-[#11192c] md:rounded-3xl md:border md:border-slate-800">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              playSound('click');
              onBack();
            }}
            aria-label="Kembali"
            className="w-9 h-9 rounded-xl bg-[#18233d] border border-slate-700 flex items-center justify-center text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-display font-black text-lg text-white leading-none">Leaderboard</h1>
            <p className="text-[11px] font-bold text-slate-400 mt-0.5">Peringkat Pejuang NIP</p>
          </div>
        </div>

        {isLive && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 rounded-full">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Live
          </span>
        )}
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 gap-1.5 bg-[#0b1120] p-1 rounded-xl border border-slate-800">
        <button
          type="button"
          onClick={() => {
            playSound('click');
            setTab('arena');
          }}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg font-display font-extrabold text-xs transition-all cursor-pointer ${
            tab === 'arena' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Swords className="w-3.5 h-3.5" />
          Arena Rank
        </button>
        <button
          type="button"
          onClick={() => {
            playSound('click');
            setTab('tryout');
          }}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg font-display font-extrabold text-xs transition-all cursor-pointer ${
            tab === 'tryout' ? 'bg-sky-500 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Target className="w-3.5 h-3.5" />
          Skor Tryout
        </button>
      </div>

      {/* Tryout Tab */}
      {tab === 'tryout' && (
        <div className="flex flex-col gap-2">
          {loadingTryout ? (
            <p className="text-center text-xs font-bold text-slate-400 py-10">Memuat skor tryout…</p>
          ) : tryoutTop.length === 0 ? (
            <div className="text-center py-12 bg-[#131c31] rounded-2xl border border-slate-800 p-5">
              <Target className="w-8 h-8 text-sky-400 mx-auto mb-2" />
              <p className="font-display font-extrabold text-white text-sm">Belum ada skor tryout global</p>
              <p className="text-xs text-slate-400 mt-1">Selesaikan Tryout SKD untuk mencatat rekormu!</p>
            </div>
          ) : (
            tryoutTop.map((row, idx) => (
              <div
                key={`${row.nickname}-${idx}`}
                className="flex items-center gap-3 p-3 rounded-2xl border border-slate-800 bg-[#131c31]"
              >
                <div className="w-8 text-center flex-shrink-0">
                  {idx < 3 ? (
                    <Trophy className={`w-5 h-5 mx-auto ${RANK_MEDAL_COLOR[idx]}`} />
                  ) : (
                    <span className="font-display font-black text-slate-500 text-sm">#{idx + 1}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-display font-extrabold text-white text-sm truncate flex items-center gap-1.5">
                    <span>{row.nickname}</span>
                    {row.lulus_semua && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />}
                  </p>
                  <p className="text-[11px] text-slate-400 font-semibold mt-0.5">
                    TWK {row.skor_twk} · TIU {row.skor_tiu} · TKP {row.skor_tkp}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="font-display text-lg font-black text-sky-400 tabular-nums leading-none">
                    {row.skor_total}
                  </p>
                  <p className="text-[10px] font-bold text-slate-500">/550</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Arena Tab */}
      {tab === 'arena' && entries.length > 0 && (
        <>
          {myRank > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-sky-500 border-b-4 border-sky-700 rounded-2xl p-4 flex items-center gap-3 text-white"
            >
              <div className="font-display text-3xl font-black w-12 text-center">#{myRank}</div>
              <div className="flex-1 min-w-0">
                <p className="font-display font-black text-sm leading-tight">Posisimu Sekarang</p>
                <div className="mt-1">
                  <RankBadge points={currentProfile.rankPoints} size="sm" showPoints />
                </div>
              </div>
              {currentProfile.winStreak >= 2 && (
                <span className="inline-flex items-center gap-1 text-xs font-black bg-black/20 px-2.5 py-1 rounded-full">
                  <Flame className="w-3.5 h-3.5 text-amber-300" />
                  {currentProfile.winStreak}
                </span>
              )}
            </motion.div>
          )}

          <div className="flex flex-col gap-2">
            {entries.map((entry, idx) => {
              const isMe =
                (entry.userId && entry.userId === myUid) ||
                (!entry.isBot && entry.nickname === currentProfile.nickname);
              const tier = getTierRank(entry.rankPoints);
              const tierInfo = TIER_RANKS[tier];

              return (
                <motion.div
                  key={entry.nickname + idx}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(idx * 0.03, 0.3) }}
                  className={`flex items-center gap-3 p-3 rounded-2xl border ${
                    isMe
                      ? 'border-sky-400 bg-sky-500/10'
                      : 'border-slate-800 bg-[#131c31]'
                  }`}
                >
                  <div className="w-7 text-center flex-shrink-0">
                    {idx < 3 ? (
                      <Trophy className={`w-5 h-5 mx-auto ${RANK_MEDAL_COLOR[idx]}`} />
                    ) : (
                      <span className="font-display font-black text-slate-500 text-xs">#{idx + 1}</span>
                    )}
                  </div>

                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center font-display font-black text-xs flex-shrink-0 ${
                      isMe
                        ? 'bg-sky-500 text-white'
                        : entry.isBot
                        ? 'bg-slate-800 text-slate-400'
                        : 'bg-amber-400 text-slate-950'
                    }`}
                  >
                    {entry.nickname.slice(0, 2).toUpperCase()}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className={`font-display font-extrabold text-sm truncate ${isMe ? 'text-sky-300' : 'text-white'}`}>
                      {entry.nickname}
                      {isMe ? ' (kamu)' : ''}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <RankEmblem tier={tier} size={14} />
                      <span className="text-[11px] font-bold text-slate-400">{tierInfo.label}</span>
                      {entry.winStreak >= 2 && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-amber-400">
                          <Flame className="w-3 h-3" />
                          {entry.winStreak}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right flex-shrink-0">
                    <span className={`font-display font-black text-base tabular-nums ${isMe ? 'text-sky-300' : 'text-amber-400'}`}>
                      {entry.rankPoints}
                    </span>
                    <p className="text-[10px] text-slate-500 font-bold">RP</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
