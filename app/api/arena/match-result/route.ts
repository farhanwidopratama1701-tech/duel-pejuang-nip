import { NextResponse } from 'next/server';
import { BOT_DIFFICULTY_INFO, type BattleMode, type BotDifficulty, type Formasi } from '@/lib/types';
import { calculateRankPointsChange } from '@/lib/gameLogic';
import { DAILY_MISSIONS } from '@/lib/dailyMissions';
import {
  getServerSupabase,
  isValidUserId,
  sanitizeNickname,
  checkMemoryRateLimit,
  getClientRateKey,
  isMissingRpcError,
} from '@/lib/server/supabaseServer';
import {
  isValidBotDifficulty,
  isValidFormasi,
  verifyDuelAnswers,
} from '@/lib/server/questionBank';

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const userId = body.userId;
  if (!isValidUserId(userId)) {
    return NextResponse.json({ ok: false, error: 'userId tidak valid.' }, { status: 400 });
  }

  if (!checkMemoryRateLimit(getClientRateKey(req, 'arena-result', userId), 20, 60_000)) {
    return NextResponse.json({ ok: false, error: 'Terlalu banyak permintaan.' }, { status: 429 });
  }

  const nickname = sanitizeNickname(body.nickname, '');
  if (!nickname) {
    return NextResponse.json({ ok: false, error: 'Nickname wajib diisi.' }, { status: 400 });
  }

  const selectedFormasi: Formasi = isValidFormasi(body.selectedFormasi)
    ? body.selectedFormasi
    : 'umum';

  const action = body.action === 'claim_mission' ? 'claim_mission' : 'match';
  const ctx = getServerSupabase();

  let pointsDelta = 0;
  let streakMode: 'increment' | 'reset' | 'keep' = 'keep';
  let isClaim = false;
  let claimKey: string | null = null;

  if (action === 'claim_mission') {
    const missionId = typeof body.missionId === 'string' ? body.missionId : '';
    const mission = DAILY_MISSIONS.find((m) => m.id === missionId);
    if (!mission) {
      return NextResponse.json({ ok: false, error: 'ID misi harian tidak valid.' }, { status: 400 });
    }
    pointsDelta = mission.rewardRp;
    streakMode = 'keep';
    isClaim = true;
    claimKey = mission.id;
  } else {
    const isBot = Boolean(body.isBot);
    const won = Boolean(body.won);
    const botDifficulty: BotDifficulty = isValidBotDifficulty(body.botDifficulty)
      ? body.botDifficulty
      : 'pns';
    const battleMode = (typeof body.battleMode === 'string' ? body.battleMode : '1v1') as BattleMode;

    const proof = verifyDuelAnswers(body.answerProof);
    if (!proof.ok) {
      return NextResponse.json({ ok: false, error: proof.error }, { status: 400 });
    }
    // Pada mode 1v1 vs Bot, kemenangan tidak mungkin diraih tanpa minimal 1 jawaban benar yang terverifikasi
    if (isBot && won && battleMode === '1v1' && body.answerProof !== undefined && proof.verifiedCorrect < 1) {
      return NextResponse.json({ ok: false, error: 'Bukti kemenangan duel 1v1 tidak valid.' }, { status: 400 });
    }

    if (isBot) {
      pointsDelta = won ? BOT_DIFFICULTY_INFO[botDifficulty].rewardRp : 0;
      streakMode = 'keep';
    } else {
      // Baca streak terbaru di DB supaya bonus streak (x2) tidak bisa dimanipulasi dari client
      let serverStreak = 0;
      if (ctx) {
        const { data: row } = await ctx.client
          .from('arena_leaderboard')
          .select('win_streak')
          .eq('user_id', userId)
          .maybeSingle();
        if (row && typeof row.win_streak === 'number') {
          serverStreak = row.win_streak;
        }
      }
      pointsDelta = calculateRankPointsChange(won, serverStreak);
      streakMode = won ? 'increment' : 'reset';
    }
  }

  if (!ctx) {
    return NextResponse.json({
      ok: true,
      persisted: false,
      applied: true,
      pointsChange: pointsDelta,
    });
  }

  // Gunakan RPC record_arena_match yang sudah atomik + rate-limited + replay-safe
  const { data: rpcRows, error: rpcErr } = await ctx.client.rpc('record_arena_match', {
    p_user_id: userId,
    p_nickname: nickname,
    p_selected_formasi: selectedFormasi,
    p_points_delta: pointsDelta,
    p_streak_mode: streakMode,
    p_is_claim: isClaim,
    p_claim_key: claimKey,
  });

  if (!rpcErr && Array.isArray(rpcRows) && rpcRows.length > 0) {
    const first = rpcRows[0] as { rank_points: number; win_streak: number; applied: boolean };
    return NextResponse.json({
      ok: true,
      persisted: true,
      applied: Boolean(first.applied),
      pointsChange: first.applied ? pointsDelta : 0,
      rankPoints: first.rank_points,
      winStreak: first.win_streak,
    });
  }

  // Fallback untuk pre-migration 006 (tetap hitung RP di server!)
  if (isMissingRpcError(rpcErr)) {
    const { data: curr } = await ctx.client
      .from('arena_leaderboard')
      .select('rank_points, win_streak')
      .eq('user_id', userId)
      .maybeSingle();

    const currRp = typeof curr?.rank_points === 'number' ? curr.rank_points : 0;
    const currStreak = typeof curr?.win_streak === 'number' ? curr.win_streak : 0;
    const nextRp = Math.max(0, currRp + pointsDelta);
    const nextStreak =
      streakMode === 'increment' ? currStreak + 1 : streakMode === 'reset' ? 0 : currStreak;

    const { error: upsertErr } = await ctx.client.from('arena_leaderboard').upsert(
      {
        user_id: userId,
        nickname,
        rank_points: nextRp,
        win_streak: nextStreak,
        selected_formasi: selectedFormasi,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );

    if (!upsertErr) {
      return NextResponse.json({
        ok: true,
        persisted: true,
        applied: true,
        pointsChange: pointsDelta,
        rankPoints: nextRp,
        winStreak: nextStreak,
      });
    }
  }

  return NextResponse.json({
    ok: true,
    persisted: false,
    applied: false,
    pointsChange: 0,
  });
}
