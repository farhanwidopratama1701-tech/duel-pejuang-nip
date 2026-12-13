import { supabase, isSupabaseConfigured } from './supabase';
import { getOrCreateUserId, normalizeNickname } from './gameLogic';
import type { BattleMode, BotDifficulty, Formasi, PlayerProfile } from './types';
import type { DailyMissionId } from './dailyMissions';

export interface GlobalLeaderboardRow {
  user_id: string;
  nickname: string;
  rank_points: number;
  win_streak: number;
  selected_formasi: string;
}

export interface SeededBotEntry {
  userId: string;
  nickname: string;
  rankPoints: number;
  winStreak: number;
  selectedFormasi: Formasi;
  isBot: true;
}

export const RIVAL_BOTS: SeededBotEntry[] = [
  { userId: 'bot-garuda-nip', nickname: 'Bot Garuda NIP', rankPoints: 850, winStreak: 5, selectedFormasi: 'cumlaude', isBot: true },
  { userId: 'bot-bkn-pro', nickname: 'Bot BKN Pro', rankPoints: 520, winStreak: 3, selectedFormasi: 'umum', isBot: true },
  { userId: 'bot-pejuang-skd', nickname: 'Bot Pejuang SKD', rankPoints: 300, winStreak: 1, selectedFormasi: 'umum', isBot: true },
  { userId: 'bot-cpns-pemula', nickname: 'Bot CPNS Pemula', rankPoints: 120, winStreak: 0, selectedFormasi: 'daerah', isBot: true },
];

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
  user_id?: string;
  nickname: string;
  skor_total: number;
  skor_twk: number;
  skor_tiu: number;
  skor_tkp: number;
  lulus_semua: boolean;
  question_ids?: string[] | null;
}

/** Ambil entri leaderboard khusus untuk userId sesi aktif ini (tanpa mencocokkan nama orang lain) */
export async function fetchArenaProfileByUserId(userId: string): Promise<GlobalLeaderboardRow | null> {
  if (!isSupabaseConfigured || !supabase || !userId) return null;
  try {
    const { data, error } = await supabase
      .from('arena_leaderboard')
      .select('user_id, nickname, rank_points, win_streak, selected_formasi')
      .eq('user_id', userId)
      .maybeSingle();

    if (error || !data) return null;
    return data as GlobalLeaderboardRow;
  } catch {
    return null;
  }
}

/** Periksa apakah nickname sudah dipakai user_id lain di leaderboard (case-insensitive) */
export async function checkNicknameAvailability(
  nickname: string,
  currentUserId: string
): Promise<{ available: boolean; reason?: 'duplicate' | 'error' }> {
  const normalized = normalizeNickname(nickname);
  if (!normalized) return { available: false, reason: 'error' };
  if (RIVAL_BOTS.some((b) => b.nickname.toLowerCase() === normalized.toLowerCase())) {
    return { available: false, reason: 'duplicate' };
  }
  if (!isSupabaseConfigured || !supabase) {
    return { available: true };
  }

  try {
    const { data, error } = await supabase
      .from('arena_leaderboard')
      .select('user_id, nickname')
      .ilike('nickname', normalized)
      .neq('user_id', currentUserId)
      .limit(1);

    if (error) {
      return { available: true, reason: 'error' };
    }
    if (Array.isArray(data) && data.length > 0) {
      return { available: false, reason: 'duplicate' };
    }
    return { available: true };
  } catch {
    return { available: true, reason: 'error' };
  }
}

/** Sinkronisasi profil ringan (nickname & formasi) tanpa memodifikasi RP/streak dari client */
export async function upsertArenaLeaderboard(
  profile: PlayerProfile
): Promise<{ synced: boolean; skipped?: boolean; error?: string }> {
  const nick = normalizeNickname(profile.nickname);
  if (!nick) return { synced: false, skipped: true };
  if (!isSupabaseConfigured || !supabase) return { synced: false, skipped: true };

  const userId = getOrCreateUserId();
  try {
    const { error } = await supabase.rpc('sync_arena_profile', {
      p_user_id: userId,
      p_nickname: nick,
      p_selected_formasi: profile.selectedFormasi,
    });
    if (error) {
      return { synced: false, error: error.message || 'Gagal sinkronisasi ke server.' };
    }
    return { synced: true };
  } catch {
    return { synced: false, error: 'Koneksi ke server gagal.' };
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
      .select('user_id, nickname, skor_total, skor_twk, skor_tiu, skor_tkp, lulus_semua, question_ids')
      .lte('skor_total', 550)
      .order('skor_total', { ascending: false })
      .limit(limit * 3);

    if (error || !data) return [];
    const skdOnly = (data as TryoutTopRow[]).filter((row) => {
      if (!Array.isArray(row.question_ids) || row.question_ids.length === 0) return true;
      return !row.question_ids.some((id) =>
        /^(?:pppk|stan|stis|skb|psi|matstat)-/i.test(String(id))
      );
    });
    return skdOnly.slice(0, limit);
  } catch {
    return [];
  }
}
