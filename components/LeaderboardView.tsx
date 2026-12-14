'use client';

import { useEffect, useState, useCallback, useSyncExternalStore } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Swords,
  Target,
  Trophy,
  Flame,
  CheckCircle2,
  Bot,
  Info,
  Pencil,
  RefreshCw,
  Calendar,
} from 'lucide-react';
import {
  getTryoutAkbarSchedule,
  loadAkbarRecordForEdition,
  type TryoutAkbarRecord,
  type TryoutAkbarScheduleInfo,
} from '@/lib/tryoutAkbar';
import { PlayerProfile, TIER_RANKS, FORMASI_INFO, type Formasi } from '@/lib/types';
import { getTierRank, getOrCreateUserId } from '@/lib/gameLogic';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import {
  RIVAL_BOTS,
  fetchArenaLeaderboard,
  fetchTryoutTopScores,
  type TryoutTopRow,
} from '@/lib/leaderboardSupabase';
import { playSound } from '@/lib/soundEffects';
import RankBadge from './RankBadge';
import RankEmblem from './RankEmblem';
import PlayerAvatar from './PlayerAvatar';

interface LeaderboardViewProps {
  currentProfile: PlayerProfile;
  onOpenProfile?: () => void;
  onChallengeGhost?: (target: {
    userId: string;
    nickname: string;
    rankPoints: number;
    selectedFormasi: Formasi;
  }) => void;
  onBack: () => void;
}

interface LeaderboardEntry {
  userId: string;
  nickname: string;
  rankPoints: number;
  winStreak: number;
  selectedFormasi: string;
  isBot?: boolean;
}

type ArenaFilter = 'all' | 'real' | 'bot';

const RANK_MEDAL_COLOR = ['text-amber-400', 'text-slate-300', 'text-amber-600'];

const emptySubscribe = () => () => {};

export default function LeaderboardView({
  currentProfile,
  onOpenProfile,
  onChallengeGhost,
  onBack,
}: LeaderboardViewProps) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [entries, setEntries] = useState<LeaderboardEntry[]>(() =>
    RIVAL_BOTS.map((b) => ({ ...b })).sort((a, b) => b.rankPoints - a.rankPoints)
  );
  const [tryoutTop, setTryoutTop] = useState<TryoutTopRow[]>([]);
  const [tab, setTab] = useState<'arena' | 'tryout'>('arena');
  const [arenaFilter, setArenaFilter] = useState<ArenaFilter>('all');
  const [loadingArena, setLoadingArena] = useState(true);
  const [loadingTryout, setLoadingTryout] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [akbarInfo, setAkbarInfo] = useState<TryoutAkbarScheduleInfo | null>(null);
  const [akbarRecord, setAkbarRecord] = useState<TryoutAkbarRecord | null>(null);

  const loadArena = useCallback(async () => {
    setLoadingArena(true);
    const myUid = getOrCreateUserId();
    const all: LeaderboardEntry[] = RIVAL_BOTS.map((b) => ({ ...b }));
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

    // Cocokkan entri milik sesi ini HANYA berdasarkan userId unik, bukan kemiripan nickname
    if (currentProfile.nickname?.trim()) {
      const idx = all.findIndex((e) => !e.isBot && e.userId === myUid);
      const localEntry: LeaderboardEntry = {
        userId: myUid,
        nickname: currentProfile.nickname,
        rankPoints: currentProfile.rankPoints,
        winStreak: currentProfile.winStreak,
        selectedFormasi: currentProfile.selectedFormasi,
      };
      if (idx >= 0) {
        all[idx] = {
          ...localEntry,
          rankPoints: Math.max(currentProfile.rankPoints, all[idx].rankPoints),
          winStreak:
            currentProfile.rankPoints >= all[idx].rankPoints
              ? currentProfile.winStreak
              : all[idx].winStreak,
        };
      } else {
        all.push(localEntry);
      }
    }

    setEntries(all.sort((a, b) => b.rankPoints - a.rankPoints));
    setLoadingArena(false);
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
      const schedule = getTryoutAkbarSchedule();
      setAkbarInfo(schedule);
      setAkbarRecord(loadAkbarRecordForEdition(schedule.editionKey));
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
  const shortSessionId = myUid ? myUid.slice(0, 8) : 'lokal';
  const hasNickname = mounted && Boolean(currentProfile.nickname?.trim());

  // Rank strictly computed by userId so another user with the same nickname is never confused as "you"
  const myRank = mounted ? entries.findIndex((e) => !e.isBot && e.userId === myUid) + 1 : 0;
  const filteredEntries = entries.filter((e) => {
    if (arenaFilter === 'real') return !e.isBot;
    if (arenaFilter === 'bot') return Boolean(e.isBot);
    return true;
  });

  return (
    <div className="flex flex-col gap-4 p-4 pb-5 md:p-6 bg-[#0b1120] md:bg-[#11192c] md:rounded-3xl md:border md:border-slate-800">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              onBack();
            }}
            aria-label="Kembali"
            className="w-11 h-11 rounded-xl bg-[#18233d] border border-slate-700 flex items-center justify-center text-slate-200 hover:bg-slate-800 cursor-pointer flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-display font-black text-lg text-white leading-none">Leaderboard</h1>
            <p className="text-[11px] font-bold text-slate-400 mt-0.5">Peringkat Global Pejuang NIP</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              void loadArena();
              void loadTryout();
            }}
            aria-label="Muat ulang leaderboard"
            className="w-11 h-11 rounded-xl bg-[#18233d] border border-slate-700 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingArena || loadingTryout ? 'animate-spin' : ''}`} />
          </button>
          {isLive && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 rounded-full">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Live
            </span>
          )}
        </div>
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
        <div className="flex flex-col gap-2.5">
          {akbarInfo && (
            <div className="rounded-2xl bg-gradient-to-r from-amber-500/12 via-[#131c31] to-sky-950/40 border border-amber-400/35 p-3.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-xs font-display font-black text-amber-300">
                  <Calendar className="w-3.5 h-3.5 text-amber-400" />
                  Tryout Akbar Mingguan · {akbarInfo.editionLabel}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900/80 border border-slate-700 text-sky-300">
                  {akbarInfo.countdownText}
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                {akbarRecord
                  ? `Partisipasi tercatat: Skor ${akbarRecord.skorTotal}/550 (TWK ${akbarRecord.skorTWK} · TIU ${akbarRecord.skorTIU} · TKP ${akbarRecord.skorTKP})`
                  : 'Paket 110 soal serentak dibuka tiap Sabtu 08:00 – Minggu 22:00 WIB. Ikuti lewat menu Tryout SKD!'}
              </p>
            </div>
          )}
          <div className="rounded-xl bg-[#131c31] border border-slate-800 px-3 py-2.5 flex items-start gap-2 text-[11px] text-slate-300">
            <Info className="w-4 h-4 text-sky-400 flex-shrink-0 mt-0.5" />
            <span>
              Menampilkan skor terbaik Tryout CAT SKD (maks 550: TWK 150 · TIU 175 · TKP 225) dari seluruh peserta.
            </span>
          </div>

          {loadingTryout ? (
            <p className="text-center text-xs font-bold text-slate-400 py-10">Memuat skor tryout…</p>
          ) : tryoutTop.length === 0 ? (
            <div className="text-center py-12 bg-[#131c31] rounded-2xl border border-slate-800 p-5">
              <Target className="w-8 h-8 text-sky-400 mx-auto mb-2" />
              <p className="font-display font-extrabold text-white text-sm">Belum ada skor tryout global</p>
              <p className="text-xs text-slate-400 mt-1">Selesaikan Tryout SKD untuk mencatat rekormu!</p>
            </div>
          ) : (
            tryoutTop.map((row, idx) => {
              const isMine = Boolean(row.user_id && row.user_id === myUid);
              return (
                <div
                  key={`${row.user_id ?? row.nickname}-${idx}`}
                  className={`flex items-center gap-3 p-3 rounded-2xl border ${
                    isMine ? 'border-sky-400 bg-sky-500/10' : 'border-slate-800 bg-[#131c31]'
                  }`}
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
                      <span className="truncate">{row.nickname}</span>
                      {isMine && (
                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-300 flex-shrink-0">
                          Kamu
                        </span>
                      )}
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
              );
            })
          )}
        </div>
      )}

      {/* Arena Tab */}
      {tab === 'arena' && (
        <>
          {/* Identitas Sesi Aktif (selalu konsisten dengan Beranda, termasuk mode Tamu / 0 RP) */}
          <motion.div
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            className={`rounded-2xl p-4 border ${
              myRank > 0
                ? 'bg-gradient-to-br from-sky-500/20 via-[#15223d] to-indigo-950/60 border-sky-400/60 text-white'
                : 'bg-[#131c31] border-slate-700 text-slate-100'
            }`}
          >
            <div className="flex items-center gap-3">
              {myRank > 0 ? (
                <div className="font-display text-3xl font-black w-12 text-center flex-shrink-0">#{myRank}</div>
              ) : (
                <PlayerAvatar nickname={currentProfile.nickname} size="md" />
              )}

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="font-display font-black text-sm leading-tight truncate">
                    {hasNickname ? currentProfile.nickname : 'Pejuang Tamu'}
                  </p>
                  {!hasNickname && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300">
                      Belum atur nickname
                    </span>
                  )}
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      myRank > 0 ? 'bg-black/20 text-white/90' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    Sesi {shortSessionId}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                  <RankBadge points={currentProfile.rankPoints} size="sm" showPoints />
                  <span className={`text-[11px] font-bold ${myRank > 0 ? 'text-sky-100' : 'text-slate-400'}`}>
                    {FORMASI_INFO[currentProfile.selectedFormasi]?.label ?? 'Umum'}
                  </span>
                </div>
                {mounted && !hasNickname && (
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    Profil ini terikat ke perangkatmu. Atur nickname untuk masuk ke daftar peringkat global.
                  </p>
                )}
                {mounted && hasNickname && myRank === 0 && !loadingArena && (
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    Mainkan Duel Mabar atau Latihan Bot untuk mencatatkan skor pertamamu di peringkat global.
                  </p>
                )}
              </div>

              <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                {mounted && currentProfile.winStreak >= 2 && (
                  <span className="inline-flex items-center gap-1 text-xs font-black bg-black/20 px-2.5 py-1 rounded-full">
                    <Flame className="w-3.5 h-3.5 text-amber-300" />
                    {currentProfile.winStreak}
                  </span>
                )}
                {onOpenProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click');
                      onOpenProfile();
                    }}
                    className={`inline-flex items-center gap-1 text-[11px] font-display font-extrabold px-2.5 py-1 rounded-lg border cursor-pointer ${
                      myRank > 0
                        ? 'bg-white/15 hover:bg-white/25 border-white/30 text-white'
                        : 'bg-amber-400 hover:bg-amber-300 border-amber-500 text-slate-950'
                    }`}
                  >
                    <Pencil className="w-3 h-3" />
                    {hasNickname ? 'Ubah' : 'Atur Nickname'}
                  </button>
                )}
              </div>
            </div>
          </motion.div>

          {/* Filter & Penjelasan Sumber Data / RP */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                {[
                  { id: 'all' as const, label: `Semua (${entries.length})` },
                  { id: 'real' as const, label: `Pemain (${entries.filter((e) => !e.isBot).length})` },
                  { id: 'bot' as const, label: `Bot/Contoh (${entries.filter((e) => e.isBot).length})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      playSound('click');
                      setArenaFilter(f.id);
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-display font-extrabold cursor-pointer transition-colors ${
                      arenaFilter === f.id
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#131c31] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-[#131c31]/90 border border-slate-800 px-3 py-2 flex items-start gap-2 text-[11px] text-slate-400 leading-snug">
              <Info className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-0.5" />
              <span>
                Entri berlabel <strong className="text-slate-200">Bot/Contoh</strong> adalah rival AI simulasi bawaan.
                Entri lainnya berasal dari pemain di berbagai perangkat. RP diperoleh dari Duel Mabar (+25 / +50 streak),
                Latihan Bot (+10/+18/+30), dan Misi Harian.
              </span>
            </div>
          </div>

          {/* Daftar Entri */}
          {loadingArena && entries.length === 0 ? (
            <p className="text-center text-xs font-bold text-slate-400 py-8">Memuat peringkat arena…</p>
          ) : filteredEntries.length === 0 ? (
            <div className="text-center py-10 bg-[#131c31] rounded-2xl border border-slate-800 p-5">
              <p className="font-display font-extrabold text-white text-sm">Belum ada entri pada filter ini</p>
              <p className="text-xs text-slate-400 mt-1">Atur nickname dan menangkan duel untuk tampil di peringkat pemain.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {filteredEntries.map((entry, idx) => {
                const isMe = !entry.isBot && entry.userId === myUid;
                const tier = getTierRank(entry.rankPoints);
                const tierInfo = TIER_RANKS[tier];
                const formasiLabel = FORMASI_INFO[entry.selectedFormasi as Formasi]?.label;

                return (
                  <motion.div
                    key={`${entry.userId}-${idx}`}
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
                      {idx < 3 && arenaFilter === 'all' ? (
                        <Trophy className={`w-5 h-5 mx-auto ${RANK_MEDAL_COLOR[idx]}`} />
                      ) : (
                        <span className="font-display font-black text-slate-500 text-xs">#{idx + 1}</span>
                      )}
                    </div>

                    <PlayerAvatar
                      nickname={entry.nickname}
                      isBot={entry.isBot}
                      tone={isMe ? 'sky' : entry.isBot ? 'bot' : 'amber'}
                      size="sm"
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className={`font-display font-extrabold text-sm truncate ${isMe ? 'text-sky-300' : 'text-white'}`}>
                          {entry.nickname}
                        </p>
                        {isMe && (
                          <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200 flex-shrink-0">
                            Kamu
                          </span>
                        )}
                        {entry.isBot && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-slate-300 flex-shrink-0">
                            <Bot className="w-2.5 h-2.5" />
                            Bot/Contoh
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        <RankEmblem tier={tier} size={14} />
                        <span className="text-[11px] font-bold text-slate-400">{tierInfo.label}</span>
                        {formasiLabel && (
                          <span className="text-[10px] font-semibold text-slate-500">· {formasiLabel}</span>
                        )}
                        {entry.winStreak >= 2 && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-amber-400">
                            <Flame className="w-3 h-3" />
                            {entry.winStreak}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <div className="text-right">
                        <span className={`font-display font-black text-base tabular-nums ${isMe ? 'text-sky-300' : 'text-amber-400'}`}>
                          {entry.rankPoints}
                        </span>
                        <p className="text-[10px] text-slate-500 font-bold">RP</p>
                      </div>
                      {onChallengeGhost && !isMe && !entry.isBot && (
                        <button
                          type="button"
                          onClick={() => {
                            playSound('click');
                            const validFormasi: Formasi =
                              entry.selectedFormasi === 'cumlaude' ||
                              entry.selectedFormasi === 'umum' ||
                              entry.selectedFormasi === 'daerah'
                                ? entry.selectedFormasi
                                : 'umum';
                            onChallengeGhost({
                              userId: entry.userId,
                              nickname: entry.nickname,
                              rankPoints: entry.rankPoints,
                              selectedFormasi: validFormasi,
                            });
                          }}
                          title={`Tantang Ghost ${entry.nickname}`}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 font-display font-black text-[11px] flex items-center gap-1 cursor-pointer"
                        >
                          <Swords className="w-3.5 h-3.5" />
                          Lawan
                        </button>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
