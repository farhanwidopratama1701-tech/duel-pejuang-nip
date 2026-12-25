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

const RANK_MEDAL_COLOR = ['text-amber-500', 'text-slate-400', 'text-amber-700'];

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
    <div className="stitch-screen flex flex-col gap-5 sm:gap-6">
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              onBack();
            }}
            aria-label="Kembali"
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface border border-line flex items-center justify-center text-ink hover:bg-surface-2 transition-colors cursor-pointer flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display font-bold text-2xl sm:text-[32px] text-ink leading-tight truncate">
              Peringkat
            </h1>
            <p className="text-xs sm:text-sm text-ink-2 truncate mt-0.5">Klasemen Global Pejuang NIP</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              void loadArena();
              void loadTryout();
            }}
            aria-label="Muat ulang leaderboard"
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface border border-line flex items-center justify-center text-ink-2 hover:bg-surface-2 hover:text-ink transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loadingArena || loadingTryout ? 'animate-spin' : ''}`} />
          </button>
          {isLive && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-success-soft bg-success-soft px-3 py-1.5 rounded-full">
              <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
              Live
            </span>
          )}
        </div>
      </header>

      {/* Tabs */}
      <div className="inline-grid grid-cols-2 gap-1.5 bg-surface-2 p-1.5 rounded-full border border-line w-full sm:max-w-md">
        <button
          type="button"
          onClick={() => {
            playSound('click');
            setTab('arena');
          }}
          className={`flex items-center justify-center gap-2 py-2.5 rounded-full font-semibold text-sm transition-colors cursor-pointer ${
            tab === 'arena' ? 'bg-primary text-on-primary' : 'text-ink-2 hover:text-ink'
          }`}
        >
          <Swords className="w-4 h-4" />
          Arena Rank
        </button>
        <button
          type="button"
          onClick={() => {
            playSound('click');
            setTab('tryout');
          }}
          className={`flex items-center justify-center gap-2 py-2.5 rounded-full font-semibold text-sm transition-colors cursor-pointer ${
            tab === 'tryout' ? 'bg-primary text-on-primary' : 'text-ink-2 hover:text-ink'
          }`}
        >
          <Target className="w-4 h-4" />
          Skor Tryout
        </button>
      </div>

      {/* Tryout Tab */}
      {tab === 'tryout' && (
        <div className="flex flex-col gap-3">
          {akbarInfo && (
            <div className="rounded-[20px] bg-surface border border-line p-4 sm:p-5 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="inline-flex items-center gap-2 text-sm font-display font-bold text-ink">
                  <Calendar className="w-4 h-4 text-primary" />
                  Tryout Akbar Mingguan · {akbarInfo.editionLabel}
                </span>
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-primary-soft text-on-primary-soft">
                  {akbarInfo.countdownText}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-ink-2">
                {akbarRecord
                  ? `Partisipasi tercatat: Skor ${akbarRecord.skorTotal}/550 (TWK ${akbarRecord.skorTWK} · TIU ${akbarRecord.skorTIU} · TKP ${akbarRecord.skorTKP})`
                  : 'Paket 110 soal serentak dibuka tiap Sabtu 08:00 – Minggu 22:00 WIB. Ikuti lewat menu Tryout CAT!'}
              </p>
            </div>
          )}
          <div className="rounded-[16px] bg-surface-2/70 border border-line px-4 py-3 flex items-start gap-2.5 text-xs text-ink-2">
            <Info className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
            <span>
              Menampilkan skor terbaik Tryout CAT SKD (maks 550: TWK 150 · TIU 175 · TKP 225) dari seluruh peserta.
            </span>
          </div>

          {loadingTryout ? (
            <p className="text-center text-sm font-medium text-ink-2 py-12">Memuat skor tryout…</p>
          ) : tryoutTop.length === 0 ? (
            <div className="text-center py-12 bg-surface rounded-[24px] border border-line p-6">
              <Target className="w-8 h-8 text-primary mx-auto mb-2.5" />
              <p className="font-display font-bold text-ink text-base">Belum ada skor tryout global</p>
              <p className="text-sm text-ink-2 mt-1">Selesaikan Tryout CAT untuk mencatat rekormu!</p>
            </div>
          ) : (
            <div className="bg-surface border border-line rounded-[24px] overflow-hidden divide-y divide-line">
              {tryoutTop.map((row, idx) => {
                const isMine = Boolean(row.user_id && row.user_id === myUid);
                return (
                  <div
                    key={`${row.user_id ?? row.nickname}-${idx}`}
                    className={`flex items-center gap-3.5 px-4 py-3.5 transition-colors ${
                      isMine ? 'bg-primary-soft/50' : 'hover:bg-surface-2/40'
                    }`}
                  >
                    <div className="w-8 text-center flex-shrink-0">
                      {idx < 3 ? (
                        <Trophy className={`w-5 h-5 mx-auto ${RANK_MEDAL_COLOR[idx]}`} />
                      ) : (
                        <span className="font-mono-tabular font-semibold text-ink-2 text-sm">#{idx + 1}</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-ink text-sm truncate flex items-center gap-2">
                        <span className="truncate">{row.nickname}</span>
                        {isMine && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary text-on-primary flex-shrink-0">
                            Kamu
                          </span>
                        )}
                        {row.lulus_semua && <CheckCircle2 className="w-4 h-4 text-success flex-shrink-0" />}
                      </p>
                      <p className="text-xs text-ink-2 mt-0.5 tabular-nums">
                        TWK {row.skor_twk} · TIU {row.skor_tiu} · TKP {row.skor_tkp}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="font-display text-lg font-bold text-primary tabular-nums leading-none">
                        {row.skor_total}
                      </p>
                      <p className="text-[11px] font-medium text-ink-2 mt-0.5">/550</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Arena Tab */}
      {tab === 'arena' && (
        <>
          {/* Identitas Sesi Aktif — Zest Inverse Banner */}
          <motion.div
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-[24px] p-5 bg-inverse text-on-inverse"
          >
            <div className="flex items-center gap-3.5">
              {myRank > 0 ? (
                <div className="font-display text-3xl sm:text-4xl font-bold w-14 text-center flex-shrink-0 tabular-nums">
                  #{myRank}
                </div>
              ) : (
                <PlayerAvatar nickname={currentProfile.nickname} size="md" />
              )}

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-display font-bold text-base leading-tight truncate">
                    {hasNickname ? currentProfile.nickname : 'Pejuang Tamu'}
                  </p>
                  {!hasNickname && (
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/15 text-white">
                      Belum atur nickname
                    </span>
                  )}
                  <span className="text-[11px] font-mono-tabular px-2 py-0.5 rounded-full bg-white/10 text-white/80">
                    Sesi {shortSessionId}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2 flex-wrap">
                  <RankBadge points={currentProfile.rankPoints} size="sm" showPoints />
                  <span className="text-xs font-medium text-white/80">
                    {FORMASI_INFO[currentProfile.selectedFormasi]?.label ?? 'Umum'}
                  </span>
                </div>
                {mounted && !hasNickname && (
                  <p className="text-xs text-white/75 mt-2">
                    Atur nickname untuk masuk ke daftar peringkat global.
                  </p>
                )}
                {mounted && hasNickname && myRank === 0 && !loadingArena && (
                  <p className="text-xs text-white/75 mt-2">
                    Mainkan Duel Arena atau Latihan Bot untuk mencatatkan skor pertamamu.
                  </p>
                )}
              </div>

              <div className="flex flex-col items-end gap-2 flex-shrink-0">
                {mounted && currentProfile.winStreak >= 2 && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold bg-secondary text-on-secondary px-2.5 py-1 rounded-full">
                    <Flame className="w-3.5 h-3.5" />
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
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-full bg-white text-inverse hover:bg-primary-soft transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    {hasNickname ? 'Ubah' : 'Atur Profil'}
                  </button>
                )}
              </div>
            </div>
          </motion.div>

          {/* Filter & Penjelasan Sumber Data */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 flex-wrap">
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
                  className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold cursor-pointer transition-colors ${
                    arenaFilter === f.id
                      ? 'bg-primary-soft border-primary/40 text-on-primary-soft'
                      : 'bg-surface border-line text-ink-2 hover:bg-surface-2 hover:text-ink'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="rounded-[16px] bg-surface-2/70 border border-line px-4 py-2.5 flex items-start gap-2.5 text-xs text-ink-2 leading-relaxed">
              <Info className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
              <span>
                Entri berlabel <strong className="text-ink">Bot/Contoh</strong> adalah rival AI simulasi bawaan.
                RP diperoleh dari Duel Mabar (+25 / +50 streak), Latihan Bot (+10/+18/+30), dan Misi Harian.
              </span>
            </div>
          </div>

          {/* Daftar Entri */}
          {loadingArena && entries.length === 0 ? (
            <p className="text-center text-sm font-medium text-ink-2 py-10">Memuat peringkat arena…</p>
          ) : filteredEntries.length === 0 ? (
            <div className="text-center py-12 bg-surface rounded-[24px] border border-line p-6">
              <p className="font-display font-bold text-ink text-base">Belum ada entri pada filter ini</p>
              <p className="text-sm text-ink-2 mt-1">Atur nickname dan menangkan duel untuk tampil di peringkat pemain.</p>
            </div>
          ) : (
            <div className="bg-surface border border-line rounded-[24px] overflow-hidden divide-y divide-line">
              {filteredEntries.map((entry, idx) => {
                const isMe = !entry.isBot && entry.userId === myUid;
                const tier = getTierRank(entry.rankPoints);
                const tierInfo = TIER_RANKS[tier];
                const formasiLabel = FORMASI_INFO[entry.selectedFormasi as Formasi]?.label;

                return (
                  <motion.div
                    key={`${entry.userId}-${idx}`}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(idx * 0.02, 0.25) }}
                    className={`flex items-center gap-3 px-4 py-3 transition-colors ${
                      isMe ? 'bg-primary-soft/50' : 'hover:bg-surface-2/40'
                    }`}
                  >
                    <div className="w-8 text-center flex-shrink-0">
                      {idx < 3 && arenaFilter === 'all' ? (
                        <Trophy className={`w-5 h-5 mx-auto ${RANK_MEDAL_COLOR[idx]}`} />
                      ) : (
                        <span className="font-mono-tabular font-semibold text-ink-2 text-xs">#{idx + 1}</span>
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
                        <p className={`font-semibold text-sm truncate ${isMe ? 'text-primary' : 'text-ink'}`}>
                          {entry.nickname}
                        </p>
                        {isMe && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary text-on-primary flex-shrink-0">
                            Kamu
                          </span>
                        )}
                        {entry.isBot && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-surface-2 text-ink-2 flex-shrink-0">
                            <Bot className="w-3 h-3" />
                            Bot
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        <RankEmblem tier={tier} size={14} />
                        <span className="text-xs font-medium text-ink-2">{tierInfo.label}</span>
                        {formasiLabel && (
                          <span className="text-xs text-ink-2/75">· {formasiLabel}</span>
                        )}
                        {entry.winStreak >= 2 && (
                          <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-ink">
                            <Flame className="w-3.5 h-3.5 text-secondary" />
                            {entry.winStreak}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 flex-shrink-0">
                      <div className="text-right">
                        <span className="font-display font-bold text-base tabular-nums text-ink">
                          {entry.rankPoints.toLocaleString('id-ID')}
                        </span>
                        <p className="text-[11px] text-ink-2 font-medium">RP</p>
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
                          className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-secondary/25 hover:bg-secondary/40 text-ink font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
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
