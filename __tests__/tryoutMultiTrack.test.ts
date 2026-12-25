import { describe, expect, it } from 'vitest';
import questionsData from '@/data/questions.json';
import { isPlayableQuestion } from '@/lib/gameLogic';
import {
  evaluateTryoutSessionScores,
  inferPackSlugsFromQuestionIds,
  reconstructTryoutResultFromSesi,
} from '@/lib/tryoutLogic';
import { computePassingGradeReadiness } from '@/lib/studyReview';
import {
  getPlayableQuestionBank,
  getReviewKeysForQuestionIdsAsync,
  loadServerPackQuestions,
  scoreTryoutAuthoritativelyAsync,
  selectExamQuestionsFromServerAsync,
} from '@/lib/server/questionBank';
import {
  TRYOUT_MODE_INFO,
  TRYOUT_TRACK_GROUPS,
  isSkdTryoutMode,
  type TryoutQuestion,
} from '@/lib/tryoutTypes';
import type { Question } from '@/lib/types';

describe('Multi-Track Tryout & 15k SKD Pool', () => {
  it('keeps the SKD quota and avoids used curated IDs when fresh items exist', async () => {
    const coreIds = new Set(getPlayableQuestionBank().slice(0, 100).map((q) => q.id));
    const { selected, resetCategories } = await selectExamQuestionsFromServerAsync(coreIds, 'full');
    expect(selected).toHaveLength(110);
    expect(resetCategories).toHaveLength(0);
    expect(selected.filter((q) => q.kategori === 'TWK')).toHaveLength(30);
    expect(selected.filter((q) => q.kategori === 'TIU')).toHaveLength(35);
    expect(selected.filter((q) => q.kategori === 'TKP')).toHaveLength(45);
    expect(new Set(selected.map((q) => q.id)).size).toBe(110);
    for (const q of selected) {
      expect(coreIds.has(q.id)).toBe(false);
      expect(q.jawaban).toBeNull();
      expect(q.pembahasan).toBe('');
      expect(q.tkpScores).toBeNull();
    }
    const exhausted = await selectExamQuestionsFromServerAsync(
      new Set(getPlayableQuestionBank().map((q) => q.id)), 'full'
    );
    expect(exhausted.selected).toHaveLength(110);
    expect(exhausted.resetCategories).toEqual(['TWK', 'TIU', 'TKP']);
  }, 10_000);

  it('starts & authoritatively scores PPPK Pendidikan (145 Q, max 670, mixed 5-0 + 1-4 scale)', async () => {
    const { selected } = await selectExamQuestionsFromServerAsync(new Set(), 'pppk-pendidikan');
    expect(selected).toHaveLength(145);
    expect(TRYOUT_MODE_INFO['pppk-pendidikan'].durationSeconds).toBe(130 * 60);

    const mansoswaQs = selected.filter((q) => q.scoreScale === '1-4');
    expect(mansoswaQs).toHaveLength(55);
    for (const mq of mansoswaQs) {
      expect(mq.pilihan.E).toBe('');
      expect(mq.tkpScores).toBeNull();
    }

    const keys = await getReviewKeysForQuestionIdsAsync(
      selected.map((q) => q.id),
      'pppk-pendidikan'
    );

    const perfectAnswers = selected.map((q, idx) => {
      const k = keys[q.id];
      if (k?.tkpScores) {
        const bestKey = Object.entries(k.tkpScores).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'A';
        return { questionIndex: idx, answer: bestKey };
      }
      return { questionIndex: idx, answer: k?.jawaban ?? 'A' };
    });

    const scoredRes = await scoreTryoutAuthoritativelyAsync(
      selected.map((q) => q.id),
      perfectAnswers,
      'umum',
      'pppk-pendidikan'
    );

    expect(scoredRes.ok).toBe(true);
    if (!scoredRes.ok) return;
    const scored = scoredRes.score;

    expect(scored.mode).toBe('pppk-pendidikan');
    expect(scored.totalMaxSkor).toBe(670);
    expect(scored.skorTotal).toBe(670);
    expect(scored.lulusSemua).toBe(true);
    expect(scored.sectionBreakdown).toHaveLength(4);
    expect(scored.sectionBreakdown?.map((s) => s.maxSkor)).toEqual([450, 100, 80, 40]);
  }, 10_000);

  it('handles 1-4 weighted scoring accurately & rejects client modeHint tampering on PPPK Manajerial', async () => {
    const { selected } = await selectExamQuestionsFromServerAsync(new Set(), 'pppk-manajerial');
    expect(selected).toHaveLength(25);
    expect(selected.every((q) => q.scoreScale === '1-4' && q.pilihan.E === '')).toBe(true);

    const invalidAnswers = selected.map((_, idx) => ({ questionIndex: idx, answer: 'E' }));
    const zeroRes = await scoreTryoutAuthoritativelyAsync(
      selected.map((q) => q.id),
      invalidAnswers,
      'umum',
      'twk'
    );

    expect(zeroRes.ok).toBe(true);
    if (!zeroRes.ok) return;
    expect(zeroRes.score.mode).toBe('pppk-manajerial');
    expect(zeroRes.score.totalMaxSkor).toBe(100);
    expect(zeroRes.score.skorTotal).toBe(0);
    expect(zeroRes.score.lulusSemua).toBe(false);
  });

  it('supports Kedinasan STAN/STIS and SKB/Psikotes selection & scoring across tracks', async () => {
    const [stanFull, stisMath, skbKomp, skbPsi] = await Promise.all([
      selectExamQuestionsFromServerAsync(new Set(), 'stan-full'),
      selectExamQuestionsFromServerAsync(new Set(), 'stis-math'),
      selectExamQuestionsFromServerAsync(new Set(), 'skb-komputer'),
      selectExamQuestionsFromServerAsync(new Set(), 'skb-psikotes'),
    ]);

    expect(stanFull.selected).toHaveLength(65);
    expect(stisMath.selected).toHaveLength(60);
    expect(skbKomp.selected).toHaveLength(50);
    expect(skbPsi.selected).toHaveLength(60);

    const stanRes = await scoreTryoutAuthoritativelyAsync(
      stanFull.selected.map((q) => q.id),
      [],
      'umum',
      'stan-full'
    );
    expect(stanRes.ok).toBe(true);
    if (!stanRes.ok) return;
    expect(stanRes.score.mode).toBe('stan-full');
    expect(stanRes.score.totalMaxSkor).toBe(325);
    expect(stanRes.score.sectionBreakdown).toHaveLength(2);
    expect(stanRes.score.sectionBreakdown?.map((s) => s.label)).toEqual([
      'TPA PKN STAN',
      'TBI PKN STAN',
    ]);
  });

  it('infers required shards from questionIds across all tracks & reconstructs non-SKD sessions', async () => {
    const [manPack, pendPack, stanTpa] = await Promise.all([
      loadServerPackQuestions('pppk-manajerial'),
      loadServerPackQuestions('pppk-teknis-pendidikan'),
      loadServerPackQuestions('stan-tpa'),
    ]);

    const inferredPppk = inferPackSlugsFromQuestionIds([
      pendPack[0].id,
      manPack[0].id,
      'UNKNOWN-SKD-1',
    ]);
    expect(inferredPppk).toContain('pppk-teknis-pendidikan');
    expect(inferredPppk).toContain('pppk-manajerial');
    expect(inferredPppk).toContain('twk');

    expect(inferPackSlugsFromQuestionIds([stanTpa[0].id])).toEqual(['stan-tpa']);

    const subset = manPack.slice(0, 25) as unknown as TryoutQuestion[];
    const answerMap = new Map<number, string | null>(subset.map((_, i) => [i, 'A']));
    const evalSummary = evaluateTryoutSessionScores(subset, answerMap, {
      mode: 'pppk-manajerial',
      formasi: 'umum',
    });
    expect(evalSummary.mode).toBe('pppk-manajerial');
    expect(evalSummary.totalMaxSkor).toBe(100);

    const rebuilt = reconstructTryoutResultFromSesi(
      {
        id: 'ses-pppk-1',
        tanggal: '2026-12-13T12:00:00.000Z',
        skorTotal: evalSummary.skorTotal,
        skorTWK: 0,
        skorTIU: 0,
        skorTKP: evalSummary.skorTKP,
        lulusSemua: evalSummary.lulusSemua,
        mode: 'pppk-manajerial',
        totalMaxSkor: 100,
        durasiDetik: 600,
        questionIds: subset.map((q) => q.id),
        answers: subset.map((_, i) => ({
          questionIndex: i,
          answer: 'A',
          status: 'answered' as const,
        })),
      },
      subset,
      'PejuangPPPK'
    );
    expect(rebuilt).not.toBeNull();
    expect(rebuilt?.mode).toBe('pppk-manajerial');
    expect(rebuilt?.totalMaxSkor).toBe(100);
    expect(rebuilt?.sectionBreakdown).toHaveLength(1);
  });

  it('keeps SKD Passing Grade Readiness isolated from PPPK/Kedinasan tryout sessions', () => {
    expect(TRYOUT_TRACK_GROUPS).toHaveLength(4);
    expect(isSkdTryoutMode('pppk-manajerial')).toBe(false);
    expect(isSkdTryoutMode('full')).toBe(true);

    const readiness = computePassingGradeReadiness({
      mastery: [],
      formasi: 'umum',
      latestTryout: {
        tanggal: '2026-12-13T10:00:00.000Z',
        skorTotal: 92,
        skorTWK: 0,
        skorTIU: 0,
        skorTKP: 92,
        lulusSemua: true,
        mode: 'pppk-manajerial',
        totalMaxSkor: 100,
      },
    });
    expect(readiness.source).toBe('kosong');
    expect(readiness.totalScore).toBe(0);
  });
});
