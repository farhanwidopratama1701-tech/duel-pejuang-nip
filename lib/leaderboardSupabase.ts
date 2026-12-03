import { supabase, isSupabaseConfigured } from './supabase';
import { getOrCreateUserId } from './gameLogic';
import type { BattleMode, BotDifficulty, Formasi, PlayerProfile } from './types';
import type { DailyMissionId } from './dailyMissions';

export interface GlobalLeaderboardRow {
  user_id: string;
  nickname: string;
  rank_points: number;
  win_streak: number;
  selected_formasi: string;
}

// Alias untuk CommunityPanel
export type ArenaLeaderboardEntry = GlobalLeaderboardRow;

export interface ServerMatchResultResponse {
  ok: boolean;
  persisted: boolean;
  applied: boolean;
  pointsChange: number;
  rankPoints?: number;
  winStreak?: number;
}

/** Ambil top N pemain arena untuk CommunityPanel */
export async function getTopArenaLeaderboard(limit = 5): Promise<ArenaLeaderboardEntry[]> {
  return fetchArenaLeaderboard(limit);
}

export interface TryoutTopRow {
  nickname: string;
  skor_total: number;
  skor_twk: number;
  skor_tiu: number;
  skor_tkp: number;
  lulus_semua: boolean;
}

/** Sinkronisasi profil ringan (nickname & formasi) tanpa memodifikasi RP/streak dari client */
export async function upsertArenaLeaderboard(profile: PlayerProfile): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const nick = profile.nickname.trim();
  if (!nick) return;

  const userId = getOrCreateUserId();
  try {
    await supabase.rpc('sync_arena_profile', {
      p_user_id: userId,
      p_nickname: nick,
      p_selected_formasi: profile.selectedFormasi,
    });
  } catch {
    // ignore if table/RPC not migrated yet
  }
}

/** Rekam hasil pertandingan duel/bot secara server-authoritative */
export async function recordArenaMatchServer(params: {
  nickname: string;
  selectedFormasi: Formasi;
  isBot: boolean;
  botDifficulty: BotDifficulty;
  battleMode: BattleMode;
  won: boolean;
  answerProof?: Array<{ questionId: string; chosen: string | null }>;
}): Promise<ServerMatchResultResponse | null> {
  if (!isSupabaseConfigured || !params.nickname.trim()) return null;

  const userId = getOrCreateUserId();
  try {
    const res = await fetch('/api/arena/match-result', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'match',
        userId,
        nickname: params.nickname,
        selectedFormasi: params.selectedFormasi,
        isBot: params.isBot,
        botDifficulty: params.botDifficulty,
        battleMode: params.battleMode,
        won: params.won,
        answerProof: params.answerProof,
      }),
    });
    if (!res.ok) return null;
    return (await res.json()) as ServerMatchResultResponse;
  } catch {
    return null;
  }
}

/** Klaim hadiah misi harian secara server-authoritative (anti-replay harian) */
export async function claimDailyMissionServer(params: {
  nickname: string;
  selectedFormasi: Formasi;
  missionId: DailyMissionId;
}): Promise<ServerMatchResultResponse | null> {
  if (!isSupabaseConfigured || !params.nickname.trim()) return null;

  const userId = getOrCreateUserId();
  try {
    const res = await fetch('/api/arena/match-result', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'claim_mission',
        userId,
        nickname: params.nickname,
        selectedFormasi: params.selectedFormasi,
        missionId: params.missionId,
      }),
    });
    if (!res.ok) return null;
    return (await res.json()) as ServerMatchResultResponse;
  } catch {
    return null;
  }
}

export async function fetchArenaLeaderboard(limit = 30): Promise<GlobalLeaderboardRow[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  try {
    const { data, error } = await supabase
      .from('arena_leaderboard')
      .select('user_id, nickname, rank_points, win_streak, selected_formasi')
      .order('rank_points', { ascending: false })
      .limit(limit);

    if (error || !data) return [];
    return data as GlobalLeaderboardRow[];
  } catch {
    return [];
  }
}

export async function fetchTryoutTopScores(limit = 15): Promise<TryoutTopRow[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  try {
    const { data, error } = await supabase
      .from('tryout_sessions')
      .select('nickname, skor_total, skor_twk, skor_tiu, skor_tkp, lulus_semua')
      .order('skor_total', { ascending: false })
      .limit(limit);

    if (error || !data) return [];
    return data as TryoutTopRow[];
  } catch {
    return [];
  }
}
