import { NextResponse } from 'next/server';
import {
  getServerSupabase,
  isValidUserId,
  sanitizeNickname,
  checkMemoryRateLimit,
  getClientRateKey,
  isMissingRpcError,
} from '@/lib/server/supabaseServer';
import { scoreTryoutAuthoritatively } from '@/lib/server/questionBank';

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

  if (!checkMemoryRateLimit(getClientRateKey(req, 'tryout-submit', userId), 10, 60_000)) {
    return NextResponse.json({ ok: false, error: 'Terlalu banyak permintaan. Coba sebentar lagi.' }, { status: 429 });
  }

  const nickname = sanitizeNickname(body.nickname, 'Pejuang');
  const rawDurasi = Number(body.durasiDetik ?? 0);
  const durasiDetik = Number.isFinite(rawDurasi)
    ? Math.max(0, Math.min(7200, Math.round(rawDurasi)))
    : 0;

  const scored = scoreTryoutAuthoritatively(body.questionIds, body.answers);
  if (!scored.ok) {
    return NextResponse.json({ ok: false, error: scored.error }, { status: 400 });
  }

  const { score } = scored;
  const questionIds = body.questionIds as string[];
  const ctx = getServerSupabase();

  if (!ctx) {
    return NextResponse.json({ ok: true, persisted: false, score });
  }

  if (ctx.isAdmin) {
    const { data, error } = await ctx.client
      .from('tryout_sessions')
      .insert({
        user_id: userId,
        nickname,
        skor_twk: score.skorTWK,
        skor_tiu: score.skorTIU,
        skor_tkp: score.skorTKP,
        skor_total: score.skorTotal,
        lulus_semua: score.lulusSemua,
        durasi_detik: durasiDetik,
        question_ids: questionIds,
        answers: score.sanitizedAnswers,
      })
      .select('id')
      .single();

    if (error) {
      return NextResponse.json({ ok: true, persisted: false, score });
    }
    return NextResponse.json({ ok: true, persisted: true, sessionRowId: data?.id ?? null, score });
  }

  // Jalur anon server -> RPC SECURITY DEFINER
  const { data: rpcId, error: rpcErr } = await ctx.client.rpc('submit_tryout_session', {
    p_user_id: userId,
    p_nickname: nickname,
    p_skor_twk: score.skorTWK,
    p_skor_tiu: score.skorTIU,
    p_skor_tkp: score.skorTKP,
    p_skor_total: score.skorTotal,
    p_lulus_semua: score.lulusSemua,
    p_durasi_detik: durasiDetik,
    p_question_ids: questionIds,
    p_answers: score.sanitizedAnswers,
  });

  if (!rpcErr) {
    return NextResponse.json({ ok: true, persisted: true, sessionRowId: rpcId ?? null, score });
  }

  // Graceful fallback bila migration 006 belum dijalankan di Supabase SQL Editor
  if (isMissingRpcError(rpcErr)) {
    const { data, error } = await ctx.client
      .from('tryout_sessions')
      .insert({
        user_id: userId,
        nickname,
        skor_twk: score.skorTWK,
        skor_tiu: score.skorTIU,
        skor_tkp: score.skorTKP,
        skor_total: score.skorTotal,
        lulus_semua: score.lulusSemua,
        durasi_detik: durasiDetik,
        question_ids: questionIds,
        answers: score.sanitizedAnswers,
      })
      .select('id')
      .single();

    if (!error) {
      return NextResponse.json({ ok: true, persisted: true, sessionRowId: data?.id ?? null, score });
    }
  }

  return NextResponse.json({ ok: true, persisted: false, score });
}
