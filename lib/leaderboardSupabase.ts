import { supabase, isSupabaseConfigured } from './supabase';
import { getOrCreateUserId } from './gameLogic';
import type { PlayerProfile } from './types';

export interface GlobalLeaderboardRow {
  user_id: string;
  nickname: string;
  rank_points: number;
  win_streak: number;
  selected_formasi: string;
}

// Alias untuk CommunityPanel
export type ArenaLeaderboardEntry = GlobalLeaderboardRow;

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

export async function upsertArenaLeaderboard(profile: PlayerProfile): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const nick = profile.nickname.trim();
  if (!nick) return;

  const userId = getOrCreateUserId();
  try {
    await supabase.from('arena_leaderboard').upsert(
      {
        user_id: userId,
        nickname: nick,
        rank_points: profile.rankPoints,
        win_streak: profile.winStreak,
        selected_formasi: profile.selectedFormasi,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
  } catch {
    // ignore if table not migrated yet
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
