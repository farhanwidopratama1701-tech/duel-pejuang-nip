import { describe, it, expect } from 'vitest';
import questionsData from '@/data/questions.json';
import { isPlayableQuestion } from '@/lib/gameLogic';
import { scoreTryoutAuthoritatively, verifyDuelAnswers } from '@/lib/server/questionBank';
import { isUuid, isValidUserId, sanitizeNickname } from '@/lib/server/supabaseServer';
import type { Question } from '@/lib/types';

const playable = (questionsData as Question[]).filter(isPlayableQuestion);
const twkSample = playable.find((q) => q.kategori === 'TWK')!;
const tiuSample = playable.find((q) => q.kategori === 'TIU')!;
const tkpSample = playable.find((q) => q.kategori === 'TKP' && q.tkpScores)!;

describe('server validation & authoritative scoring', () => {
  it('recomputes tryout scores strictly from canonical bank soal', () => {
    const qids = [twkSample.id, tiuSample.id, tkpSample.id];
    const wrongKey = twkSample.jawaban === 'A' ? 'B' : 'A';
    const bestTkpKey = Object.entries(tkpSample.tkpScores!).sort((a, b) => b[1] - a[1])[0][0];

    const res = scoreTryoutAuthoritatively(qids, [
      { questionIndex: 0, answer: twkSample.jawaban },
      { questionIndex: 1, answer: wrongKey },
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
});
