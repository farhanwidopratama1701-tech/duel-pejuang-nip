/**
 * Fungsi integrasi Tryout dengan Backend & Supabase:
 * - selectQuestionsFromDB : ambil soal, hindari yang sudah pernah keluar per userId (via RPC + filter aman)
 * - saveSesiToDB          : kirim jawaban ke /api/tryout/submit agar skor dihitung & divalidasi di server
 * - loadSesiFromDB        : ambil riwayat sesi dari Supabase (read-only)
 */

import { supabase } from './supabase';
import type { TryoutQuestion, TryoutResult, TryoutSesiRingkas } from './tryoutTypes';
import { SOAL_COMPOSITION } from './tryoutTypes';
import { saveSesiToLocal, loadSesiFromLocal, shuffleArray } from './tryoutLogic';
import { getOrCreateUserId, isPlayableQuestion } from './gameLogic';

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
  fallbackQuestions?: TryoutQuestion[]
): Promise<TryoutQuestion[] | null> {
  if (!supabase) return null;

  const uid = getOrCreateUserId();

  try {
    let usedSet = await fetchUsedQuestionIds(uid);

    async function pickPilar(kat: 'TWK' | 'TIU' | 'TKP', count: number, excludeIds: Set<string>): Promise<TryoutQuestion[]> {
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

    let twk = await pickPilar('TWK', SOAL_COMPOSITION.TWK, usedSet);
    let tiu = await pickPilar('TIU', SOAL_COMPOSITION.TIU, usedSet);
    let tkp = await pickPilar('TKP', SOAL_COMPOSITION.TKP, usedSet);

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

    if (twk.length < SOAL_COMPOSITION.TWK) {
      await resetPilar('TWK');
      usedSet = await fetchUsedQuestionIds(uid);
      twk = await pickPilar('TWK', SOAL_COMPOSITION.TWK, usedSet);
    }
    if (tiu.length < SOAL_COMPOSITION.TIU) {
      await resetPilar('TIU');
      usedSet = await fetchUsedQuestionIds(uid);
      tiu = await pickPilar('TIU', SOAL_COMPOSITION.TIU, usedSet);
    }
    if (tkp.length < SOAL_COMPOSITION.TKP) {
      await resetPilar('TKP');
      usedSet = await fetchUsedQuestionIds(uid);
      tkp = await pickPilar('TKP', SOAL_COMPOSITION.TKP, usedSet);
    }

    // Top up dari pool lokal bila ada pilar DB yang kurang dari kuota resmi (mis. TKP < 45)
    const topUpFromFallback = (
      current: TryoutQuestion[],
      kat: 'TWK' | 'TIU' | 'TKP',
      targetCount: number
    ): TryoutQuestion[] => {
      if (current.length >= targetCount || !fallbackQuestions?.length) return current;
      const pickedIds = new Set(current.map((q) => q.id));
      const candidates = shuffleArray(
        fallbackQuestions.filter(
          (q) => q.kategori === kat && isPlayableQuestion(q) && !pickedIds.has(q.id)
        )
      );
      return [...current, ...candidates.slice(0, targetCount - current.length)];
    };

    twk = topUpFromFallback(twk, 'TWK', SOAL_COMPOSITION.TWK);
    tiu = topUpFromFallback(tiu, 'TIU', SOAL_COMPOSITION.TIU);
    tkp = topUpFromFallback(tkp, 'TKP', SOAL_COMPOSITION.TKP);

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

// ── Simpan hasil sesi via Server API (skor dihitung ulang di server) ─────
export async function saveSesiToDB(result: TryoutResult): Promise<void> {
  saveSesiToLocal(result); // selalu backup ke localStorage

  if (!supabase) return;

  const uid = getOrCreateUserId();

  try {
    await fetch('/api/tryout/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: uid,
        nickname: result.nickname,
        durasiDetik: result.durasiDetik,
        questionIds: result.questions.map((q) => q.id),
        answers: result.answers.map((a) => ({
          questionIndex: a.questionIndex,
          answer: a.answer,
        })),
      }),
    });
  } catch {
    // ignore network error; localStorage sudah disimpan
  }
}

// ── Load riwayat sesi dari Supabase ───────────────────────────────────
export async function loadSesiFromDB(nickname: string): Promise<TryoutSesiRingkas[]> {
  if (!supabase) return loadSesiFromLocal(nickname);

  const uid = getOrCreateUserId();

  try {
    const { data, error } = await supabase
      .from('tryout_sessions')
      .select('tanggal, skor_total, skor_twk, skor_tiu, skor_tkp, lulus_semua')
      .eq('user_id', uid)
      .order('tanggal', { ascending: false })
      .limit(10);

    if (error || !data) return loadSesiFromLocal(nickname);

    return (data as Record<string, unknown>[]).map((r) => ({
      tanggal:    r.tanggal as string,
      skorTotal:  r.skor_total as number,
      skorTWK:    r.skor_twk as number,
      skorTIU:    r.skor_tiu as number,
      skorTKP:    r.skor_tkp as number,
      lulusSemua: r.lulus_semua as boolean,
    }));
  } catch {
    return loadSesiFromLocal(nickname);
  }
}
