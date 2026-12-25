import { describe, expect, it } from 'vitest';
import audit from '@/data/skd-source-audit.json';
import ids from '@/data/skd-curated-ids.json';
import { getPlayableQuestionBank, scoreTryoutAuthoritatively, selectExamQuestionsFromServerAsync } from '@/lib/server/questionBank';
import { browseSkdQuestions, getSkdOverview, practiceSkdQuestions } from '@/lib/server/skdBrowse';
import { isPlayableQuestion } from '@/lib/gameLogic';

describe('Curated SKD source bank', () => {
  const bank = getPlayableQuestionBank();
  it('only serves accepted source records without duplicate IDs', () => {
    const accepted = new Set(audit.items.filter((item) => item.reasons.length === 0).map((item) => item.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(bank.map((q) => q.id))).toEqual(accepted);
    expect(bank).toHaveLength(ids.length);
    expect(bank.every((q) => isPlayableQuestion(q) && Boolean(q.source?.collectionId))).toBe(true);
    expect(audit.items.filter((item) => accepted.has(item.id)).every((item) => item.keyCheck === 'match')).toBe(true);
  });

  it('bounds browse and practice responses and respects source and category filters', () => {
    const overview = getSkdOverview();
    expect(overview.preview.length).toBeLessThanOrEqual(90);
    const first = browseSkdQuestions({ kategori: 'TIU', source: 'sahatu-tiu' });
    const last = browseSkdQuestions({ kategori: 'TIU', source: 'sahatu-tiu', page: 99999 });
    expect(first.questions.length).toBeLessThanOrEqual(15);
    expect(last.page).toBe(first.totalPages);
    expect(last.questions.every((q) => q.kategori === 'TIU' && q.source?.collectionId === 'sahatu-tiu')).toBe(true);
    const sample = practiceSkdQuestions({ kategori: 'TKP', source: 'sahatu-tkp' }, 1000);
    expect(sample).toHaveLength(25);
    expect(sample.every((q) => q.kategori === 'TKP' && q.source?.collectionId === 'sahatu-tkp')).toBe(true);
    expect(practiceSkdQuestions({ material: 'missing' })).toHaveLength(0);
  });

  it('shows held source records separately without including them in practice', () => {
    const held = browseSkdQuestions({ review: true, kategori: 'TIU' });
    const activeIds = new Set(bank.map((q) => q.id));
    expect(held.total).toBeGreaterThan(0);
    expect(held.questions.length).toBeLessThanOrEqual(15);
    expect(held.questions.every((q) => !activeIds.has(q.id) && !!held.reviewReasons?.[q.id]?.length)).toBe(true);
    expect(practiceSkdQuestions({ review: true }).every((q) => activeIds.has(q.id))).toBe(true);
  });

  it('keeps full exam quotas and scores the selected IDs', async () => {
    const result = await selectExamQuestionsFromServerAsync(
      new Set(), 'full', 'all', undefined, undefined, 'all',
      { TWK: 'tegar', TIU: 'tegar', TKP: 'tegar' }
    );
    const selected = result.selected;
    expect(selected).toHaveLength(110);
    expect(new Set(selected.map((q) => q.id)).size).toBe(110);
    expect(['TWK', 'TIU', 'TKP'].map((kat) => selected.filter((q) => q.kategori === kat).length)).toEqual([30, 35, 45]);
    expect(selected.every((q) => q.jawaban === null && !q.pembahasan)).toBe(true);
    expect(scoreTryoutAuthoritatively(selected.map((q) => q.id), [], 'umum', 'full').ok).toBe(true);
  }, 15000);
});

