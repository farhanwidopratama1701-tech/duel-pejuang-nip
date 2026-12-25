import { describe, it, expect } from 'vitest';
import questionsData from '@/data/questions.json';
import curatedIds from '@/data/skd-curated-ids.json';
import { isPlayableQuestion } from '@/lib/gameLogic';
import {
  getPlayableQuestionBank,
  getReviewKeysForQuestionIds,
  sanitizeQuestionForExam,
  scoreTryoutAuthoritatively,
  selectExamQuestionsFromServer,
  verifyDuelAnswers,
} from '@/lib/server/questionBank';
import {
  checkMemoryRateLimit,
  checkPersistentRateLimit,
  isUuid,
  isValidUserId,
  sanitizeNickname,
  type ServerSupabaseContext,
} from '@/lib/server/supabaseServer';
import { hydrateTryoutResultWithKeys } from '@/lib/tryoutSupabase';
import { SOAL_COMPOSITION } from '@/lib/tryoutTypes';
import type { Question } from '@/lib/types';

const playable = (questionsData as Question[]).filter(isPlayableQuestion);
const twkSample = playable.find((q) => q.kategori === 'TWK')!;
const tiuSample = playable.find((q) => q.kategori === 'TIU')!;
const tkpSample = playable.find((q) => q.kategori === 'TKP' && q.tkpScores)!;

describe('server validation & authoritative scoring', () => {
  it('recomputes tryout scores strictly from canonical bank soal', () => {
    const qids = [twkSample.id, tiuSample.id, tkpSample.id];
    const wrongTiuKey = tiuSample.jawaban === 'A' ? 'B' : 'A';
    const bestTkpKey = Object.entries(tkpSample.tkpScores!).sort((a, b) => b[1] - a[1])[0][0];

    const res = scoreTryoutAuthoritatively(qids, [
      { questionIndex: 0, answer: twkSample.jawaban },
      { questionIndex: 1, answer: wrongTiuKey },
      { questionIndex: 2, answer: bestTkpKey },
    ]);

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.score.skorTWK).toBe(5);
    expect(res.score.skorTIU).toBe(0);
    expect(res.score.skorTKP).toBe(5);
    expect(res.score.skorTotal).toBe(10);
    expect(res.score.totalBenar).toBe(2);
    expect(res.score.totalSalah).toBe(1);
    expect(res.score.totalKosong).toBe(0);
  });

  it('rejects duplicate questionIds to prevent score multiplication', () => {
    const res = scoreTryoutAuthoritatively(
      [twkSample.id, twkSample.id],
      [
        { questionIndex: 0, answer: twkSample.jawaban },
        { questionIndex: 1, answer: twkSample.jawaban },
      ]
    );
    expect(res.ok).toBe(false);
  });

  it('rejects fabricated question IDs', () => {
    const res = scoreTryoutAuthoritatively(['FAKE-ID-999'], [{ questionIndex: 0, answer: 'A' }]);
    expect(res.ok).toBe(false);
  });

  it('validates duel answer proofs against known bank soal', () => {
    const proof = verifyDuelAnswers([
      { questionId: twkSample.id, chosen: twkSample.jawaban },
      { questionId: tiuSample.id, chosen: null },
    ]);
    expect(proof.ok).toBe(true);
    if (proof.ok) {
      expect(proof.totalRounds).toBe(2);
      expect(proof.verifiedCorrect).toBe(1);
    }

    const badProof = verifyDuelAnswers([{ questionId: twkSample.id, chosen: 'Z' }]);
    expect(badProof.ok).toBe(false);
  });

  it('sanitizes nicknames, UUIDs, and userIds', () => {
    expect(sanitizeNickname('   Budi   Santoso   ')).toBe('Budi Santoso');
    expect(sanitizeNickname('', 'Pejuang')).toBe('Pejuang');
    expect(isValidUserId('12345678-1234-4123-8123-123456789abc')).toBe(true);
    expect(isValidUserId('bad id')).toBe(false);
    expect(isValidUserId('abc')).toBe(false);
    expect(isUuid('12345678-1234-4123-8123-123456789abc')).toBe(true);
    expect(isUuid('not-a-uuid')).toBe(false);
  });

  it('selects 110 tryout questions without exposing answer keys and hydrates them after submit', () => {
    expect(getPlayableQuestionBank().map((q) => q.id).sort()).toEqual([...curatedIds].sort());

    const { selected } = selectExamQuestionsFromServer(new Set([twkSample.id]));
    expect(selected.length).toBe(SOAL_COMPOSITION.TOTAL);
    expect(selected.some((q) => q.id === twkSample.id)).toBe(false);

    for (const q of selected) {
      expect(q.jawaban).toBeNull();
      expect(q.pembahasan).toBe('');
      expect(q.tkpScores).toBeNull();
    }

    const samplePacket = [sanitizeQuestionForExam(twkSample), sanitizeQuestionForExam(tkpSample)];
    const bestTkpKey = Object.entries(tkpSample.tkpScores!).sort((a, b) => b[1] - a[1])[0][0];
    const reviewKeys = getReviewKeysForQuestionIds(samplePacket.map((q) => q.id));

    expect(reviewKeys[twkSample.id]?.jawaban).toBe(twkSample.jawaban);
    expect(reviewKeys[tkpSample.id]?.tkpScores).toEqual(tkpSample.tkpScores);

    const hydrated = hydrateTryoutResultWithKeys(
      {
        sessionId: 'ses-test',
        nickname: 'Pejuang',
        tanggal: new Date().toISOString(),
        skorTWK: 0,
        skorTIU: 0,
        skorTKP: 0,
        skorTotal: 0,
        maxTWK: 5,
        maxTIU: 0,
        maxTKP: 5,
        lulusTWK: false,
        lulusTIU: false,
        lulusTKP: false,
        lulusSemua: false,
        totalBenar: 0,
        totalSalah: 0,
        totalKosong: 0,
        durasiDetik: 120,
        answers: [
          { questionIndex: 0, answer: twkSample.jawaban, status: 'answered' },
          { questionIndex: 1, answer: bestTkpKey, status: 'answered' },
        ],
        questions: samplePacket,
      },
      reviewKeys
    );

    expect(hydrated.skorTotal).toBe(10);
    expect(hydrated.questions[0]?.jawaban).toBe(twkSample.jawaban);
    expect(hydrated.questions[1]?.tkpScores).toEqual(tkpSample.tkpScores);
  });

  it('enforces memory + persistent PostgreSQL rate limiting with missing-RPC fallback', async () => {
    const scopeKey = `test-scope-${Date.now()}`;
    expect(checkMemoryRateLimit(scopeKey, 2, 60_000)).toBe(true);
    expect(checkMemoryRateLimit(scopeKey, 2, 60_000)).toBe(true);
    expect(checkMemoryRateLimit(scopeKey, 2, 60_000)).toBe(false);

    const makeReq = (ip: string) =>
      new Request('http://localhost/api/test', {
        headers: { 'x-forwarded-for': ip },
      });

    const denyRpcCtx = {
      isAdmin: true,
      client: {
        rpc: async () => ({ data: false, error: null }),
      },
    } as unknown as ServerSupabaseContext;

    expect(
      await checkPersistentRateLimit(makeReq('203.0.113.10'), `rpc-deny-${Date.now()}`, 5, 60_000, 'u-1', denyRpcCtx)
    ).toBe(false);

    const missingRpcCtx = {
      isAdmin: false,
      client: {
        rpc: async () => ({
          data: null,
          error: { code: 'PGRST202', message: 'Could not find the function public.check_api_rate_limit' },
        }),
      },
    } as unknown as ServerSupabaseContext;

    expect(
      await checkPersistentRateLimit(makeReq('203.0.113.11'), `rpc-missing-${Date.now()}`, 5, 60_000, 'u-2', missingRpcCtx)
    ).toBe(true);
  });
});
