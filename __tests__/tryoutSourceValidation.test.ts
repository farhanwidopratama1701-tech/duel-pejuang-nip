import { describe, expect, it } from 'vitest';
import {
  getPlayableQuestionBank,
  getIritTechQuestions,
  getSkdSourceStockMatrix,
  getReviewKeysForQuestionIdsAsync,
  scoreTryoutAuthoritativelyAsync,
  selectExamQuestionsFromServerAsync,
} from '@/lib/server/questionBank';
import { getQuestionBadgeLabel } from '@/lib/gameLogic';
import {
  isIritTechTryoutQuestion,
  selectSkdQuestionsBySource,
  validateSkdSourceSelection,
  formatSourceShortageMessage,
} from '@/lib/tryoutLogic';
import { POST as startTryoutPost } from '@/app/api/tryout/start/route';
import { POST as questionsPost } from '@/app/api/questions/[pack]/route';
import { toTryoutQuestions } from '@/lib/questionBankClient';
import type { Question } from '@/lib/types';

function summarizeByPillarAndSource(questions: readonly { kategori: string; sourceCollection?: string }[]) {
  const counts: Record<string, Record<string, number>> = { TWK: {}, TIU: {}, TKP: {} };
  for (const q of questions) {
    const src = q.sourceCollection ?? 'UNKNOWN';
    counts[q.kategori] = counts[q.kategori] ?? {};
    counts[q.kategori][src] = (counts[q.kategori][src] ?? 0) + 1;
  }
  return counts;
}

describe('Tryout per-subtest source enforcement & Irit Tech SKB Prakom', () => {
  it('exposes accurate source x subtest stock matrix isolated from Irit Tech', () => {
    const stock = getSkdSourceStockMatrix();
    expect(stock['model-lama']).toEqual({ TWK: 1177, TIU: 1960, TKP: 400 });
    expect(stock.yudi).toEqual({ TWK: 191, TIU: 552, TKP: 20 });
    expect(stock.tegar).toEqual({ TWK: 986, TIU: 1408, TKP: 380 });
    expect(stock.mixed).toEqual({ TWK: 1177, TIU: 1960, TKP: 400 });
    expect(stock.iritTechCount).toBe(90);

    const bank = getPlayableQuestionBank();
    expect(bank.some((q) => q.source?.collectionId === 'irit-tech-id-skb-prakom')).toBe(false);
    expect(getIritTechQuestions()).toHaveLength(90);
  });

  it('Case 1: enforces TWK=yudi, TIU=tegar, TKP=mixed with exact order & traceable sources', async () => {
    const { selected, shortages } = await selectExamQuestionsFromServerAsync(
      new Set(),
      'full',
      'all',
      undefined,
      undefined,
      'all',
      { TWK: 'yudi', TIU: 'tegar', TKP: 'mixed' }
    );
    expect(shortages).toEqual([]);
    expect(selected).toHaveLength(110);
    expect(new Set(selected.map((q) => q.id)).size).toBe(110);

    expect(selected.slice(0, 30).every((q) => q.kategori === 'TWK' && q.sourceCollection === 'cpns-by-yudi')).toBe(true);
    expect(selected.slice(30, 65).every((q) => q.kategori === 'TIU' && q.sourceCollection === 'sahatu-tiu')).toBe(true);
    expect(
      selected.slice(65, 110).every(
        (q) =>
          q.kategori === 'TKP' &&
          (q.sourceCollection === 'cpns-by-yudi' || q.sourceCollection === 'sahatu-tkp')
      )
    ).toBe(true);
    const tkpCounts = summarizeByPillarAndSource(selected).TKP;
    expect(tkpCounts['cpns-by-yudi']).toBe(20);
    expect(tkpCounts['sahatu-tkp']).toBe(25);
    expect(selected.some((q) => isIritTechTryoutQuestion(q))).toBe(false);
  });

  it('Case 1b: blocks silent fallback & returns HTTP 409 when TKP=yudi lacks stock (20 < 45)', async () => {
    const stock = getSkdSourceStockMatrix();
    const validation = validateSkdSourceSelection(stock, 'full', 'all', {
      TWK: 'yudi',
      TIU: 'tegar',
      TKP: 'yudi',
    });
    expect(validation.ok).toBe(false);
    expect(validation.shortages).toEqual([
      expect.objectContaining({
        kategori: 'TKP',
        source: 'yudi',
        needed: 45,
        available: 20,
        missing: 25,
      }),
    ]);
    expect(formatSourceShortageMessage(validation.shortages)).toContain('TKP');

    const direct = selectSkdQuestionsBySource(
      getPlayableQuestionBank().map((q) => ({ ...q, sourceCollection: q.source?.collectionId })),
      'full',
      'all',
      'all',
      { TWK: 'yudi', TIU: 'tegar', TKP: 'yudi' },
      new Set()
    );
    expect(direct.picked.filter((q) => q.kategori === 'TKP')).toHaveLength(20);
    expect(direct.picked.filter((q) => q.kategori === 'TKP').every((q) => q.sourceCollection === 'cpns-by-yudi')).toBe(true);
    expect(direct.shortages).toHaveLength(1);

    const res = await startTryoutPost(
      new Request('http://localhost/api/tryout/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: 'test-shortage-user',
          mode: 'full',
          sourceSelection: { TWK: 'yudi', TIU: 'tegar', TKP: 'yudi' },
        }),
      })
    );
    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.code).toBe('INSUFFICIENT_SOURCE_STOCK');
    expect(json.shortages[0].missing).toBe(25);
  });

  it('Case 2: enforces all-Tegar/Sahatu 100% across all 110 slots', async () => {
    const { selected, shortages } = await selectExamQuestionsFromServerAsync(
      new Set(),
      'full',
      'all',
      undefined,
      undefined,
      'all',
      { TWK: 'tegar', TIU: 'tegar', TKP: 'tegar' }
    );
    expect(shortages).toEqual([]);
    expect(selected).toHaveLength(110);
    expect(selected.slice(0, 30).every((q) => q.kategori === 'TWK' && q.sourceCollection === 'sahatu-twk')).toBe(true);
    expect(selected.slice(30, 65).every((q) => q.kategori === 'TIU' && q.sourceCollection === 'sahatu-tiu')).toBe(true);
    expect(selected.slice(65, 110).every((q) => q.kategori === 'TKP' && q.sourceCollection === 'sahatu-tkp')).toBe(true);
  });

  it('Case 3: Semua sumber SKD and Campuran stay strictly within curated SKD without Irit Tech', async () => {
    for (const src of ['model-lama', 'mixed'] as const) {
      const { selected, shortages } = await selectExamQuestionsFromServerAsync(
        new Set(),
        'full',
        'all',
        undefined,
        undefined,
        'all',
        { TWK: src, TIU: src, TKP: src }
      );
      expect(shortages).toEqual([]);
      expect(selected).toHaveLength(110);
      expect(new Set(selected.map((q) => q.id)).size).toBe(110);
      expect(selected.slice(0, 30).every((q) => q.kategori === 'TWK')).toBe(true);
      expect(selected.slice(30, 65).every((q) => q.kategori === 'TIU')).toBe(true);
      expect(selected.slice(65, 110).every((q) => q.kategori === 'TKP')).toBe(true);
      expect(selected.some((q) => isIritTechTryoutQuestion(q))).toBe(false);
      if (src === 'mixed') {
        const s = summarizeByPillarAndSource(selected);
        expect(s.TWK['cpns-by-yudi']).toBe(15);
        expect(s.TWK['sahatu-twk']).toBe(15);
        expect(s.TIU['cpns-by-yudi']).toBe(18);
        expect(s.TIU['sahatu-tiu']).toBe(17);
        expect(s.TKP['cpns-by-yudi']).toBe(20);
        expect(s.TKP['sahatu-tkp']).toBe(25);
      }
    }
  });

  it('Case 4: Drill TWK/TIU/TKP & Mini Tryout honor strict per-pillar source selection', async () => {
    const drillTwk = await selectExamQuestionsFromServerAsync(
      new Set(), 'twk', 'all', undefined, undefined, 'all', { TWK: 'yudi', TIU: 'model-lama', TKP: 'model-lama' }
    );
    expect(drillTwk.selected).toHaveLength(30);
    expect(drillTwk.selected.every((q) => q.kategori === 'TWK' && q.sourceCollection === 'cpns-by-yudi')).toBe(true);

    const drillTiu = await selectExamQuestionsFromServerAsync(
      new Set(), 'tiu', 'all', undefined, undefined, 'all', { TWK: 'model-lama', TIU: 'tegar', TKP: 'model-lama' }
    );
    expect(drillTiu.selected).toHaveLength(35);
    expect(drillTiu.selected.every((q) => q.kategori === 'TIU' && q.sourceCollection === 'sahatu-tiu')).toBe(true);

    const drillTkp = await selectExamQuestionsFromServerAsync(
      new Set(), 'tkp', 'all', undefined, undefined, 'all', { TWK: 'model-lama', TIU: 'model-lama', TKP: 'tegar' }
    );
    expect(drillTkp.selected).toHaveLength(45);
    expect(drillTkp.selected.every((q) => q.kategori === 'TKP' && q.sourceCollection === 'sahatu-tkp')).toBe(true);

    const mini = await selectExamQuestionsFromServerAsync(
      new Set(), 'mini', 'all', undefined, undefined, 'all', { TWK: 'yudi', TIU: 'tegar', TKP: 'yudi' }
    );
    expect(mini.shortages).toEqual([]);
    expect(mini.selected).toHaveLength(37);
    expect(mini.selected.slice(0, 10).every((q) => q.kategori === 'TWK' && q.sourceCollection === 'cpns-by-yudi')).toBe(true);
    expect(mini.selected.slice(10, 22).every((q) => q.kategori === 'TIU' && q.sourceCollection === 'sahatu-tiu')).toBe(true);
    expect(mini.selected.slice(22, 37).every((q) => q.kategori === 'TKP' && q.sourceCollection === 'cpns-by-yudi')).toBe(true);
  });

  it('Case 5: Irit Tech ID SKB Prakom (90 & 50 drill) works end-to-end with SKB Prakom badge & server scoring', async () => {
    const full = await selectExamQuestionsFromServerAsync(new Set(), 'skb-prakom-irittech', 'all', undefined, undefined, 'irittech');
    expect(full.selected).toHaveLength(90);
    expect(new Set(full.selected.map((q) => q.id)).size).toBe(90);
    expect(full.selected.every((q) => q.sourceCollection === 'irit-tech-id-skb-prakom')).toBe(true);
    expect(full.selected.every((q) => getQuestionBadgeLabel(q) === 'SKB · Prakom')).toBe(true);

    const drill50 = await selectExamQuestionsFromServerAsync(new Set(), 'skb-komputer', 'all', undefined, undefined, 'irittech');
    expect(drill50.selected).toHaveLength(50);
    expect(drill50.selected.every((q) => q.sourceCollection === 'irit-tech-id-skb-prakom')).toBe(true);

    const genericSkb = await selectExamQuestionsFromServerAsync(new Set(), 'skb-komputer', 'all', undefined, undefined, 'all');
    expect(genericSkb.selected).toHaveLength(50);
    expect(genericSkb.selected.some((q) => isIritTechTryoutQuestion(q))).toBe(false);

    const ids = full.selected.map((q) => q.id);
    const keys = await getReviewKeysForQuestionIdsAsync(ids, 'skb-prakom-irittech');
    expect(Object.keys(keys)).toHaveLength(90);
    const scored = await scoreTryoutAuthoritativelyAsync(
      ids,
      ids.map((id, idx) => ({ questionIndex: idx, answer: keys[id]?.jawaban ?? 'A' })),
      'umum',
      'skb-prakom-irittech'
    );
    expect(scored.ok).toBe(true);
    if (!scored.ok) return;
    expect(scored.score.mode).toBe('skb-prakom-irittech');
    expect(scored.score.totalMaxSkor).toBe(450);
    expect(scored.score.skorTotal).toBe(450);
    expect(scored.score.lulusSemua).toBe(true);
  });

  it('Case 6: Tryout Bareng host and participant receive identical ordered question manifests', async () => {
    const startRes = await startTryoutPost(
      new Request('http://localhost/api/tryout/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: 'test-room-host',
          mode: 'full',
          sourceSelection: { TWK: 'yudi', TIU: 'tegar', TKP: 'mixed' },
        }),
      })
    );
    expect(startRes.status).toBe(200);
    const startJson = await startRes.json();
    expect(startJson.questions).toHaveLength(110);
    const qIds: string[] = startJson.questions.map((q: { id: string }) => q.id);

    const lookupFor = async () => {
      const res = await questionsPost(
        new Request('http://localhost/api/questions/lookup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: qIds }),
        }),
        { params: Promise.resolve({ pack: 'lookup' }) }
      );
      const data = (await res.json()) as { ok: boolean; questions: Question[] };
      const byId = new Map(toTryoutQuestions(data.questions).map((q) => [q.id, q]));
      return qIds.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
    };

    const [hostQuestions, guestQuestions] = await Promise.all([lookupFor(), lookupFor()]);
    expect(hostQuestions).toHaveLength(110);
    expect(guestQuestions).toHaveLength(110);
    expect(hostQuestions.map((q) => `${q.id}|${q.kategori}|${q.sourceCollection}`)).toEqual(
      guestQuestions.map((q) => `${q.id}|${q.kategori}|${q.sourceCollection}`)
    );
  });
});
