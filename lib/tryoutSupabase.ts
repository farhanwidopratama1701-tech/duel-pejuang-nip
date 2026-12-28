/**
 * Fungsi integrasi Tryout dengan Backend & Supabase:
 * - selectQuestionsFromDB : ambil soal, hindari yang sudah pernah keluar per userId (via RPC + filter aman)
 * - saveSesiToDB          : kirim jawaban ke /api/tryout/submit agar skor dihitung & divalidasi di server
 * - loadSesiFromDB        : ambil riwayat sesi dari Supabase (read-only)
 */

import { supabase } from './supabase';
import type { AnswerSlot, TryoutFocusCluster, TryoutMode, TryoutQuestion, TryoutResult, TryoutSectionScore, TryoutSesiRingkas, TryoutSourcePool, TryoutSourceSelection, TryoutSourceShortage } from './tryoutTypes';
import { TRYOUT_MODE_INFO } from './tryoutTypes';
import type { Formasi } from './types';
import { saveSesiToLocal, loadSesiFromLocal, shuffleArray, hitungHasilSesi } from './tryoutLogic';
import { getOrCreateUserId, isPlayableQuestion } from './gameLogic';
import { loadQuestionsForIds } from './questionBankClient';

// ── Konversi row DB → TryoutQuestion ──────────────────────
function rowToQuestion(row: Record<string, unknown>): TryoutQuestion {
  return {
    id: row.id as string,
    kategori: row.kategori as 'TWK' | 'TIU' | 'TKP',
    subkategori: (row.subkategori as string) ?? '',
    pertanyaan: row.pertanyaan as string,
    pilihan: {
      A: row.pilihan_a as string,
      B: row.pilihan_b as string,
      C: row.pilihan_c as string,
      D: row.pilihan_d as string,
      E: row.pilihan_e as string,
    },
    jawaban: (row.jawaban as string | null) ?? null,
    pembahasan: (row.pembahasan as string) ?? '',
    tkpScores:
      row.tkp_a != null
        ? {
            A: row.tkp_a as number,
            B: row.tkp_b as number,
            C: row.tkp_c as number,
            D: row.tkp_d as number,
            E: row.tkp_e as number,
          }
        : null,
  };
}

async function fetchUsedQuestionIds(uid: string): Promise<Set<string>> {
  if (!supabase) return new Set();
  const { data: rpcIds, error: rpcErr } = await supabase.rpc('get_user_question_history', {
    p_user_id: uid,
  });
  if (!rpcErr && Array.isArray(rpcIds)) {
    return new Set(rpcIds as string[]);
  }

  // Fallback jika migration 006 belum diterapkan
  const { data: history } = await supabase
    .from('user_question_history')
    .select('question_id')
    .eq('user_id', uid);
  return new Set((history ?? []).map((h: { question_id: string }) => h.question_id));
}

// ── Ambil soal dari Supabase, hindari histori user ─────────────────────
export async function selectQuestionsFromDB(
  fallbackQuestions?: TryoutQuestion[],
  mode: TryoutMode = 'full'
): Promise<TryoutQuestion[] | null> {
  if (!supabase) return null;

  const uid = getOrCreateUserId();
  const composition = (TRYOUT_MODE_INFO[mode] ?? TRYOUT_MODE_INFO.full).composition;

  try {
    let usedSet = await fetchUsedQuestionIds(uid);

    async function pickPilar(kat: 'TWK' | 'TIU' | 'TKP', count: number, excludeIds: Set<string>): Promise<TryoutQuestion[]> {
      if (count <= 0) return [];
      let query = supabase!.from('questions').select('*').eq('kategori', kat);
      if (kat === 'TKP') {
        query = query.or('tkp_a.not.is.null,jawaban.not.is.null');
      } else {
        query = query.not('jawaban', 'is', null);
      }
      // Ambil pool & filter excludeIds di memori (mencegah PostgREST URI Too Long pada array history besar)
      query = query.limit(500);
      const { data, error } = await query;
      if (error || !data) return [];
      const list = (data as Record<string, unknown>[])
        .map(rowToQuestion)
        .filter((q) => isPlayableQuestion(q) && !excludeIds.has(q.id));
      return shuffleArray(list).slice(0, count);
    }

    let twk = await pickPilar('TWK', composition.TWK, usedSet);
    let tiu = await pickPilar('TIU', composition.TIU, usedSet);
    let tkp = await pickPilar('TKP', composition.TKP, usedSet);

    // Reset histori per pilar jika pool habis
    async function resetPilar(kat: 'TWK' | 'TIU' | 'TKP') {
      const { error: rpcErr } = await supabase!.rpc('reset_user_question_history', {
        p_user_id: uid,
        p_kategori: kat,
      });
      if (rpcErr) {
        const ids =
          (await supabase!.from('questions').select('id').eq('kategori', kat)).data?.map(
            (r: { id: string }) => r.id
          ) ?? [];
        if (ids.length > 0) {
          await supabase!.from('user_question_history').delete().eq('user_id', uid).in('question_id', ids);
        }
      }
    }

    if (composition.TWK > 0 && twk.length < composition.TWK) {
      await resetPilar('TWK');
      usedSet = await fetchUsedQuestionIds(uid);
      twk = await pickPilar('TWK', composition.TWK, usedSet);
    }
    if (composition.TIU > 0 && tiu.length < composition.TIU) {
      await resetPilar('TIU');
      usedSet = await fetchUsedQuestionIds(uid);
      tiu = await pickPilar('TIU', composition.TIU, usedSet);
    }
    if (composition.TKP > 0 && tkp.length < composition.TKP) {
      await resetPilar('TKP');
      usedSet = await fetchUsedQuestionIds(uid);
      tkp = await pickPilar('TKP', composition.TKP, usedSet);
    }

    // Top up dari pool lokal bila ada pilar DB yang kurang dari kuota
    const topUpFromFallback = (
      current: TryoutQuestion[],
      kat: 'TWK' | 'TIU' | 'TKP',
      targetCount: number
    ): TryoutQuestion[] => {
      if (targetCount <= 0 || current.length >= targetCount || !fallbackQuestions?.length) return current;
      const pickedIds = new Set(current.map((q) => q.id));
      const candidates = shuffleArray(
        fallbackQuestions.filter(
          (q) => q.kategori === kat && isPlayableQuestion(q) && !pickedIds.has(q.id)
        )
      );
      return [...current, ...candidates.slice(0, targetCount - current.length)];
    };

    twk = topUpFromFallback(twk, 'TWK', composition.TWK);
    tiu = topUpFromFallback(tiu, 'TIU', composition.TIU);
    tkp = topUpFromFallback(tkp, 'TKP', composition.TKP);

    const selected = [...twk, ...tiu, ...tkp];
    if (selected.length === 0) return null;

    // Simpan ke histori user via RPC
    const selectedIds = selected.map((q) => q.id);
    const { error: recErr } = await supabase.rpc('record_user_question_history', {
      p_user_id: uid,
      p_question_ids: selectedIds,
    });
    if (recErr) {
      await supabase
        .from('user_question_history')
        .upsert(
          selectedIds.map((qid) => ({ user_id: uid, question_id: qid })),
          { onConflict: 'user_id,question_id', ignoreDuplicates: true }
        );
    }

    return selected;
  } catch {
    return null;
  }
}

export interface TryoutServerReviewKey {
  jawaban: string | null;
  pembahasan: string;
  tkpScores: TryoutQuestion['tkpScores'];
}

export interface TryoutServerScoreSummary {
  skorTWK: number;
  skorTIU: number;
  skorTKP: number;
  skorTotal: number;
  maxTWK: number;
  maxTIU: number;
  maxTKP: number;
  totalMaxSkor?: number;
  passingGradeTWK?: number | null;
  passingGradeTIU?: number | null;
  passingGradeTKP?: number | null;
  passingGradeTotal?: number | null;
  lulusTWK: boolean;
  lulusTIU: boolean;
  lulusTKP: boolean;
  lulusTotal?: boolean;
  lulusSemua: boolean;
  mode?: TryoutMode;
  formasi?: Formasi;
  totalBenar: number;
  totalSalah: number;
  totalKosong: number;
  sectionBreakdown?: TryoutSectionScore[];
  passingRuleLabel?: string;
}

export function hydrateTryoutResultWithKeys(
  result: TryoutResult,
  reviewKeys?: Record<string, TryoutServerReviewKey>,
  serverScore?: TryoutServerScoreSummary,
  formasi: Formasi = 'umum'
): TryoutResult {
  const hydratedQuestions = reviewKeys
    ? result.questions.map((q) => {
        const key = reviewKeys[q.id];
        if (!key) return q;
        return {
          ...q,
          jawaban: key.jawaban,
          pembahasan: key.pembahasan,
          tkpScores: key.tkpScores,
        };
      })
    : result.questions;

  if (serverScore) {
    return {
      ...result,
      ...serverScore,
      questions: hydratedQuestions,
    };
  }

  return hitungHasilSesi(
    hydratedQuestions,
    result.answers,
    result.nickname,
    result.durasiDetik,
    result.sessionId,
    { mode: result.mode, formasi: result.formasi ?? formasi }
  );
}

export interface StartTryoutServerResponse {
  questions: TryoutQuestion[] | null;
  error?: string;
  code?: string;
  shortages?: TryoutSourceShortage[];
}

/**
 * Ambil paket soal Tryout sesuai mode dari endpoint server (beserta detail kekurangan stok bila ada).
 */
export async function startTryoutExamWithMetaFromServer(
  userId: string,
  mode: TryoutMode = 'full',
  focusCluster: TryoutFocusCluster = 'all',
  akbarEdition?: string,
  sourcePool: TryoutSourcePool = 'all',
  sourceSelection?: TryoutSourceSelection
): Promise<StartTryoutServerResponse> {
  if (!userId) return { questions: null, error: 'Identitas pengguna tidak valid.' };
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch('/api/tryout/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, mode, focusCluster, akbarEdition, sourcePool, sourceSelection }),
      signal: controller.signal,
    });
    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      questions?: TryoutQuestion[];
      error?: string;
      code?: string;
      shortages?: TryoutSourceShortage[];
    } | null;
    if (!res.ok || !json?.ok || !Array.isArray(json.questions) || json.questions.length === 0) {
      return {
        questions: null,
        error: json?.error,
        code: json?.code,
        shortages: json?.shortages,
      };
    }
    return { questions: json.questions };
  } catch {
    return { questions: null, error: 'Gagal menghubungi server paket tryout.' };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Ambil paket soal Tryout Solo sesuai mode dari endpoint server (tanpa membocorkan kunci saat ujian).
 */
export async function startTryoutExamFromServer(
  userId: string,
  mode: TryoutMode = 'full',
  focusCluster: TryoutFocusCluster = 'all',
  akbarEdition?: string,
  sourcePool: TryoutSourcePool = 'all',
  sourceSelection?: TryoutSourceSelection
): Promise<TryoutQuestion[] | null> {
  const res = await startTryoutExamWithMetaFromServer(
    userId, mode, focusCluster, akbarEdition, sourcePool, sourceSelection
  );
  return res.questions;
}

// ── Simpan hasil sesi via Server API (skor & pembahasan dihidrasi otoritatif di server) ─
export async function saveSesiToDB(
  result: TryoutResult,
  formasi: Formasi = 'umum'
): Promise<TryoutResult> {
  const uid = getOrCreateUserId();
  const effectiveFormasi = result.formasi ?? formasi;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);

  try {
    const res = await fetch('/api/tryout/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: uid,
        nickname: result.nickname,
        formasi: effectiveFormasi,
        mode: result.mode,
        durasiDetik: result.durasiDetik,
        questionIds: result.questions.map((q) => q.id),
        answers: result.answers.map((a) => ({
          questionIndex: a.questionIndex,
          answer: a.answer,
        })),
      }),
      signal: controller.signal,
    });

    if (res.ok) {
      const json = (await res.json()) as {
        ok?: boolean;
        score?: TryoutServerScoreSummary;
        reviewKeys?: Record<string, TryoutServerReviewKey>;
      };
      if (json?.ok && (json.score || json.reviewKeys)) {
        const hydrated: TryoutResult = {
          ...hydrateTryoutResultWithKeys(result, json.reviewKeys, json.score, effectiveFormasi),
          ...(result.sourcePool ? { sourcePool: result.sourcePool } : {}),
        };
        saveSesiToLocal(hydrated);
        return hydrated;
      }
    }
  } catch {
    // Fallback offline / timeout di bawah
  } finally {
    clearTimeout(timeoutId);
  }

  // Jika soal sebelumnya di-strip kuncinya saat mulai & kini offline saat submit, coba hidrasi dari cache lokal
  const hasPlayableKeys = result.questions.some(isPlayableQuestion);
  if (!hasPlayableKeys) {
    try {
      const bank = await loadQuestionsForIds(
        result.questions.map((q) => q.id),
        result.mode
      );
      const map: Record<string, TryoutServerReviewKey> = {};
      for (const q of bank) {
        map[q.id] = {
          jawaban: q.jawaban,
          pembahasan: q.pembahasan,
          tkpScores: q.tkpScores,
        };
      }
      const hydrated: TryoutResult = {
        ...hydrateTryoutResultWithKeys(result, map, undefined, effectiveFormasi),
        ...(result.sourcePool ? { sourcePool: result.sourcePool } : {}),
      };
      saveSesiToLocal(hydrated);
      return hydrated;
    } catch {
      // ignore offline cache miss
    }
  }

  saveSesiToLocal(result);
  return result;
}

function normalizeDbAnswers(raw: unknown): AnswerSlot[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter((item): item is { questionIndex: number; answer?: string | null } =>
      Boolean(item && typeof item === 'object' && typeof (item as { questionIndex?: unknown }).questionIndex === 'number')
    )
    .map((item) => {
      const ans = typeof item.answer === 'string' ? item.answer : null;
      return {
        questionIndex: item.questionIndex,
        answer: ans,
        status: ans ? ('answered' as const) : ('unanswered' as const),
      };
    });
}

// ── Load riwayat sesi dari Supabase + merge detail replay lokal ─────────
export async function loadSesiFromDB(nickname: string): Promise<TryoutSesiRingkas[]> {
  const localSessions = loadSesiFromLocal(nickname);
  if (!supabase) return localSessions;

  const uid = getOrCreateUserId();

  try {
    const { data, error } = await supabase
      .from('tryout_sessions')
      .select('id, tanggal, skor_total, skor_twk, skor_tiu, skor_tkp, lulus_semua, durasi_detik, question_ids, answers')
      .eq('user_id', uid)
      .order('tanggal', { ascending: false })
      .limit(15);

    if (error || !data) return localSessions;

    const matchedLocalIndices = new Set<number>();
    const dbRows: TryoutSesiRingkas[] = (data as Record<string, unknown>[]).map((r) => {
      const dbId = typeof r.id === 'string' ? r.id : undefined;
      const tanggal = r.tanggal as string;
      const skorTotal = r.skor_total as number;
      const skorTWK = r.skor_twk as number;
      const skorTIU = r.skor_tiu as number;
      const skorTKP = r.skor_tkp as number;
      const questionIds = Array.isArray(r.question_ids)
        ? (r.question_ids as unknown[]).filter((q): q is string => typeof q === 'string')
        : undefined;
      const answers = normalizeDbAnswers(r.answers);
      const durasiDetik = typeof r.durasi_detik === 'number' ? r.durasi_detik : undefined;

      const dbTime = Date.parse(tanggal);
      const localIdx = localSessions.findIndex((loc, idx) => {
        if (matchedLocalIndices.has(idx)) return false;
        if (dbId && loc.id === dbId) return true;
        if (questionIds?.length && loc.questionIds?.length === questionIds.length && loc.questionIds[0] === questionIds[0]) {
          return true;
        }
        const locTime = Date.parse(loc.tanggal);
        return (
          Number.isFinite(dbTime) &&
          Number.isFinite(locTime) &&
          Math.abs(dbTime - locTime) < 60_000 &&
          loc.skorTotal === skorTotal &&
          loc.skorTWK === skorTWK
        );
      });

      const localMatch = localIdx >= 0 ? localSessions[localIdx] : undefined;
      if (localIdx >= 0) matchedLocalIndices.add(localIdx);

      const resolvedQuestionIds = questionIds?.length ? questionIds : localMatch?.questionIds;
      const estimatedTotalMax = resolvedQuestionIds?.length
        ? resolvedQuestionIds.reduce(
            (sum, qid) => sum + (/^pppk-(?:man|sos|waw)/i.test(qid) ? 4 : 5),
            0
          )
        : undefined;
      const resolvedTotalMax = localMatch?.totalMaxSkor ?? estimatedTotalMax;

      return {
        id: dbId ?? localMatch?.id,
        tanggal,
        skorTotal,
        skorTWK,
        skorTIU,
        skorTKP,
        lulusSemua: Boolean(r.lulus_semua),
        mode: localMatch?.mode,
        formasi: localMatch?.formasi,
        durasiDetik: durasiDetik ?? localMatch?.durasiDetik,
        totalMaxSkor: resolvedTotalMax,
        questionIds: resolvedQuestionIds,
        answers: answers?.length ? answers : localMatch?.answers,
      };
    });

    const localOnly = localSessions.filter((_, idx) => !matchedLocalIndices.has(idx));
    return [...dbRows, ...localOnly]
      .sort((a, b) => Date.parse(b.tanggal) - Date.parse(a.tanggal))
      .slice(0, 15);
  } catch {
    return localSessions;
  }
}
