import { NextResponse } from 'next/server';
import {
  getServerSupabase,
  isValidUserId,
  checkPersistentRateLimit,
  isMissingRpcError,
} from '@/lib/server/supabaseServer';
import {
  isValidTryoutMode,
  loadServerPackQuestions,
  selectExamQuestionsFromServerAsync,
} from '@/lib/server/questionBank';
import { getPackSlugsForTryoutMode, isSkdTryoutMode, TRYOUT_MODE_INFO, type TryoutSourcePool, type TryoutSourceSelection } from '@/lib/tryoutTypes';
import { formatSourceShortageMessage, isValidTryoutFocusCluster } from '@/lib/tryoutLogic';
import { isValidAkbarEditionKey } from '@/lib/tryoutAkbar';

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  const userId = body.userId;
  if (!isValidUserId(userId)) {
    return NextResponse.json({ ok: false, error: 'userId tidak valid.' }, { status: 400 });
  }

  const ctx = getServerSupabase();
  if (!(await checkPersistentRateLimit(req, 'tryout-start', 20, 60_000, userId, ctx))) {
    return NextResponse.json(
      { ok: false, error: 'Terlalu banyak permintaan memulai tryout. Coba sebentar lagi.' },
      { status: 429 }
    );
  }

  const mode = isValidTryoutMode(body.mode) ? body.mode : 'full';
  const focusCluster = isValidTryoutFocusCluster(body.focusCluster) ? body.focusCluster : 'all';
  const akbarEdition = isValidAkbarEditionKey(body.akbarEdition) ? body.akbarEdition : undefined;
  const effectiveMode = akbarEdition ? 'full' : mode;
  const sourcePools: TryoutSourcePool[] = ['all', 'yudi', 'mixed', 'sahatu-tiu', 'sahatu-twk', 'irittech'];
  const sourcePool = sourcePools.includes(body.sourcePool as TryoutSourcePool)
    ? body.sourcePool as TryoutSourcePool : 'all';
  const sourceValues = new Set(['model-lama', 'yudi', 'mixed', 'tegar']);
  const rawSelection = body.sourceSelection as Record<string, unknown> | undefined;
  const sourceSelection = rawSelection && ['TWK', 'TIU', 'TKP'].every(
    (kat) => sourceValues.has(String(rawSelection[kat]))
  ) ? rawSelection as TryoutSourceSelection : undefined;
  const packSlugs = getPackSlugsForTryoutMode(effectiveMode);

  const usedSet = new Set<string>();
  let rpcHistoryMissing = false;

  const fetchHistoryTask = async () => {
    if (!ctx) return;
    try {
      const { data: rpcIds, error: rpcErr } = await ctx.client.rpc('get_user_question_history', {
        p_user_id: userId,
      });
      if (!rpcErr && Array.isArray(rpcIds)) {
        for (const id of rpcIds) {
          if (typeof id === 'string') usedSet.add(id);
        }
      } else if (isMissingRpcError(rpcErr)) {
        rpcHistoryMissing = true;
        const { data: rows } = await ctx.client
          .from('user_question_history')
          .select('question_id')
          .eq('user_id', userId);
        for (const row of rows ?? []) {
          const qid = (row as { question_id?: unknown }).question_id;
          if (typeof qid === 'string') usedSet.add(qid);
        }
      }
    } catch {
      // Tetap lanjut menyusun paket ujian dari bank soal server kanonik
    }
  };

  await Promise.all([
    fetchHistoryTask(),
    isSkdTryoutMode(effectiveMode)
      ? Promise.resolve()
      : Promise.all(packSlugs.map((slug) => loadServerPackQuestions(slug, req))),
  ]);

  const { selected, resetCategories, shortages } = await selectExamQuestionsFromServerAsync(
    usedSet,
    effectiveMode,
    focusCluster,
    akbarEdition,
    req,
    sourcePool,
    sourceSelection
  );
  if (shortages.length > 0) {
    return NextResponse.json(
      {
        ok: false,
        code: 'INSUFFICIENT_SOURCE_STOCK',
        shortages,
        error: formatSourceShortageMessage(shortages),
      },
      { status: 409, headers: { 'Cache-Control': 'no-store' } }
    );
  }
  const expected = isSkdTryoutMode(effectiveMode)
    ? TRYOUT_MODE_INFO[effectiveMode].composition.TOTAL
    : effectiveMode === 'skb-prakom-irittech'
      ? TRYOUT_MODE_INFO[effectiveMode].composition.TOTAL
      : undefined;
  if (expected && selected.length !== expected) {
    return NextResponse.json(
      {
        ok: false,
        code: 'INSUFFICIENT_SOURCE_STOCK',
        error: `Soal sumber belum mencukupi paket ini (${selected.length}/${expected} soal tersedia).`,
      },
      { status: 409, headers: { 'Cache-Control': 'no-store' } }
    );
  }
  const selectedIds = selected.map((q) => q.id);
  const manifest = selected.map((q, idx) => ({
    no: idx + 1,
    id: q.id,
    kategori: q.kategori,
    subkategori: q.subkategori,
    sourceCollection: q.sourceCollection ?? null,
    moduleSlug: q.moduleSlug ?? null,
  }));

  if (ctx && selectedIds.length > 0) {
    try {
      if (!rpcHistoryMissing) {
        for (const kat of resetCategories) {
          await ctx.client.rpc('reset_user_question_history', {
            p_user_id: userId,
            p_kategori: kat,
          });
        }
        const { error: recErr } = await ctx.client.rpc('record_user_question_history', {
          p_user_id: userId,
          p_question_ids: selectedIds,
        });
        if (isMissingRpcError(recErr)) {
          rpcHistoryMissing = true;
        }
      }

      if (rpcHistoryMissing) {
        await ctx.client.from('user_question_history').upsert(
          selectedIds.map((qid) => ({ user_id: userId, question_id: qid })),
          { onConflict: 'user_id,question_id', ignoreDuplicates: true }
        );
      }
    } catch {
      // Abaikan kegagalan histori non-kritis agar paket soal tetap segera dikirim
    }
  }

  return NextResponse.json(
    { ok: true, mode: akbarEdition ? 'full' : mode, focusCluster, akbarEdition, sourcePool, sourceSelection, manifest, questions: selected },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
