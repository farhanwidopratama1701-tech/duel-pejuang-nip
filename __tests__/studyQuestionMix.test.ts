import { describe, expect, it } from 'vitest';
import { POST as roomSelectionPost } from '@/app/api/questions/[pack]/route';
import { getServerQuestion } from '@/lib/server/questionBank';
import type { Kategori, Question } from '@/lib/types';
import { buildStudyQuestionMix, type MixSelection } from '@/lib/studyQuestionMix';

function makeQuestions(kategori: Kategori, source: string, count: number): Question[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${kategori}-${source}-${index}`,
    kategori,
    subkategori: 'Topik',
    pertanyaan: 'Soal',
    pilihan: { A: 'A', B: 'B', C: 'C', D: 'D', E: 'E' },
    jawaban: 'A',
    pembahasan: 'Pembahasan',
    tkpScores: null,
    source: { collectionId: source, pdf: '', questionPages: [], explanationPages: [] },
  }));
}

function selection(id: string, kategori: Kategori | 'ALL', count: number, sources: string[] = []): MixSelection {
  return { id, kategori, count, sourceId: '*', sourceIds: sources, subtopic: '' };
}

describe('study question mix', () => {
  it('mixes requested counts across categories consistently', () => {
    const questions = [...makeQuestions('TIU', 'tegar', 10), ...makeQuestions('TWK', 'other', 10), ...makeQuestions('TKP', 'other', 10)];
    const selections = [selection('a', 'TIU', 5, ['tegar']), selection('b', 'TWK', 6), selection('c', 'TKP', 8)];
    const result = buildStudyQuestionMix(questions, selections);
    expect(result.shortage).toBeUndefined();
    expect(result.questions).toHaveLength(19);
    expect(result.questions.filter((q) => q.kategori === 'TIU')).toHaveLength(5);
    expect(result.questions.filter((q) => q.kategori === 'TWK')).toHaveLength(6);
    expect(result.questions.filter((q) => q.kategori === 'TKP')).toHaveLength(8);
    expect(buildStudyQuestionMix([...questions].reverse(), selections).questions).toEqual(result.questions);
  });

  it('supports multiple sources and specific subtopics', () => {
    const questions = [...makeQuestions('TIU', 'one', 5), ...makeQuestions('TIU', 'two', 5), ...makeQuestions('TIU', 'three', 5)];
    const result = buildStudyQuestionMix(questions, [{ ...selection('a', 'TIU', 10, ['one', 'two']), subtopic: 'TIU::Topik' }]);
    expect(result.questions).toHaveLength(10);
    expect(result.questions.every((q) => q.source?.collectionId !== 'three')).toBe(true);
  });

  it('reports overlapping selections that cannot be filled without duplicates', () => {
    const questions = makeQuestions('TIU', 'one', 7);
    const result = buildStudyQuestionMix(questions, [selection('a', 'TIU', 5), selection('b', 'ALL', 5)]);
    expect(result.shortage?.available).toBe(2);
    expect(result.questions).toHaveLength(0);
  });

  it('returns exact requested count for a single subtopic', () => {
    const analogi = makeQuestions('TIU', 'sahatu', 20).map((q) => ({ ...q, subkategori: 'Analogi' }));
    const figural = makeQuestions('TIU', 'sahatu', 20).map((q) => ({ ...q, id: `FIG-${q.id}`, subkategori: 'Figural' }));
    const result = buildStudyQuestionMix(
      [...analogi, ...figural],
      [{ id: 'mix-1', sourceId: '*', sourceIds: [], kategori: 'TIU', subtopic: 'TIU::Analogi', count: 5 }],
      { clampToAvailable: true }
    );
    expect(result.shortage).toBeUndefined();
    expect(result.questions).toHaveLength(5);
    expect(result.actualCounts['mix-1']).toBe(5);
    expect(result.questions.every((q) => q.subkategori === 'Analogi')).toBe(true);
  });

  it('clamps to available questions in the subtopic without spilling over', () => {
    const analogi = makeQuestions('TIU', 'sahatu', 8).map((q) => ({ ...q, subkategori: 'Analogi' }));
    const figural = makeQuestions('TIU', 'sahatu', 20).map((q) => ({ ...q, id: `FIG-${q.id}`, subkategori: 'Figural' }));
    const result = buildStudyQuestionMix(
      [...analogi, ...figural],
      [{ id: 'mix-1', sourceId: '*', sourceIds: [], kategori: 'TIU', subtopic: 'TIU::Analogi', count: 25 }],
      { clampToAvailable: true }
    );
    expect(result.shortage).toBeUndefined();
    expect(result.questions).toHaveLength(8);
    expect(result.actualCounts['mix-1']).toBe(8);
    expect(result.clamped).toHaveLength(1);
    expect(result.clamped[0]).toMatchObject({ requested: 25, actual: 8 });
    expect(result.questions.every((q) => q.subkategori === 'Analogi')).toBe(true);
  });

  it('sums two distinct subtopics and clamps overlapping selections without duplicates', () => {
    const analogi = makeQuestions('TIU', 'one', 10).map((q) => ({ ...q, id: `AN-${q.id}`, subkategori: 'Analogi' }));
    const figural = makeQuestions('TIU', 'one', 10).map((q) => ({ ...q, id: `FG-${q.id}`, subkategori: 'Figural' }));
    const twoSubtopics = buildStudyQuestionMix(
      [...analogi, ...figural],
      [
        { id: 's1', sourceId: '*', sourceIds: [], kategori: 'TIU', subtopic: 'TIU::Analogi', count: 5 },
        { id: 's2', sourceId: '*', sourceIds: [], kategori: 'TIU', subtopic: 'TIU::Figural', count: 5 },
      ],
      { clampToAvailable: true }
    );
    expect(twoSubtopics.questions).toHaveLength(10);
    expect(twoSubtopics.actualCounts).toEqual({ s1: 5, s2: 5 });

    const overlap = buildStudyQuestionMix(
      makeQuestions('TIU', 'one', 7),
      [selection('a', 'TIU', 5), selection('b', 'ALL', 5)],
      { clampToAvailable: true }
    );
    expect(overlap.shortage).toBeUndefined();
    expect(overlap.questions).toHaveLength(7);
    expect(new Set(overlap.questions.map((q) => q.id)).size).toBe(7);
    expect(overlap.actualCounts).toEqual({ a: 5, b: 2 });
  });

  it('respects limit when category is ALL without subtopic', () => {
    const questions = [...makeQuestions('TWK', 'one', 30), ...makeQuestions('TIU', 'one', 30), ...makeQuestions('TKP', 'one', 30)];
    const result = buildStudyQuestionMix(
      questions,
      [selection('all-5', 'ALL', 5)],
      { clampToAvailable: true }
    );
    expect(result.shortage).toBeUndefined();
    expect(result.questions).toHaveLength(5);
    expect(result.actualCounts['all-5']).toBe(5);
  });

  it('reports shortage when a selection has zero available questions', () => {
    const result = buildStudyQuestionMix(
      makeQuestions('TWK', 'one', 10),
      [{ id: 'empty', sourceId: '*', sourceIds: [], kategori: 'TIU', subtopic: 'TIU::Analogi', count: 5 }],
      { clampToAvailable: true }
    );
    expect(result.shortage?.available).toBe(0);
    expect(result.questions).toHaveLength(0);
  });

  it('replaces previous mix cleanly across 15 -> 10 -> 5 cycles without carrying over old counts', () => {
    const bank = [
      ...makeQuestions('TIU', 'one', 15).map((q) => ({ ...q, id: `ASC-${q.id}`, subkategori: 'Analitis dan Soal Cerita' })),
      ...makeQuestions('TIU', 'one', 12).map((q) => ({ ...q, id: `FPM-${q.id}`, subkategori: 'Figural Penalaran Matriks' })),
      ...makeQuestions('TIU', 'one', 15).map((q) => ({ ...q, id: `ANA-${q.id}`, subkategori: 'Analogi' })),
    ];

    const run15 = buildStudyQuestionMix(bank, [
      { id: 'r1-a', sourceId: '*', sourceIds: [], kategori: 'TIU', subtopic: 'TIU::Analitis dan Soal Cerita', count: 5 },
      { id: 'r1-b', sourceId: '*', sourceIds: [], kategori: 'TIU', subtopic: 'TIU::Figural Penalaran Matriks', count: 5 },
      { id: 'r1-c', sourceId: '*', sourceIds: [], kategori: 'TIU', subtopic: 'TIU::Analogi', count: 5 },
    ], { clampToAvailable: true });
    expect(run15.questions).toHaveLength(15);

    const run10 = buildStudyQuestionMix(bank, [
      { id: 'r2-a', sourceId: '*', sourceIds: [], kategori: 'TIU', subtopic: 'TIU::Analitis dan Soal Cerita', count: 5 },
      { id: 'r2-b', sourceId: '*', sourceIds: [], kategori: 'TIU', subtopic: 'TIU::Figural Penalaran Matriks', count: 5 },
    ], { clampToAvailable: true });
    expect(run10.questions).toHaveLength(10);
    expect(run10.questions.every((q) => q.subkategori !== 'Analogi')).toBe(true);
    expect(run10.actualCounts).toEqual({ 'r2-a': 5, 'r2-b': 5 });

    const run5 = buildStudyQuestionMix(bank, [
      { id: 'r3-a', sourceId: '*', sourceIds: [], kategori: 'TIU', subtopic: 'TIU::Analogi', count: 5 },
    ], { clampToAvailable: true });
    expect(run5.questions).toHaveLength(5);
    expect(run5.questions.every((q) => q.subkategori === 'Analogi')).toBe(true);
  });

  it('POST /api/questions/room-selection returns exact 10 questions for Pola Bilangan Matriks (5) + Pola Bilangan Suku ke-n (5) even when topic is SOURCE:sahatu-twk (986)', async () => {
    const payload = {
      topic: 'SOURCE:sahatu-twk',
      subtopic: null,
      selections: [
        { id: 'mix-matriks', sourceId: '*', sourceIds: [], kategori: 'TIU', subtopic: 'TIU::Pola Bilangan Matriks', count: 5 },
        { id: 'mix-suku-n', sourceId: '*', sourceIds: [], kategori: 'TIU', subtopic: 'TIU::Pola Bilangan Suku ke-n', count: 5 },
      ],
    };
    const req = new Request('http://localhost/api/questions/room-selection', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const res = await roomSelectionPost(req, { params: Promise.resolve({ pack: 'room-selection' }) });
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const data = await res.json() as {
      ok: boolean;
      ids: string[];
      groups: Record<Kategori, number>;
      actualCounts: Record<string, number>;
      clamped: unknown[];
      shortage?: unknown;
    };
    expect(data.ok).toBe(true);
    expect(data.shortage).toBeUndefined();
    expect(data.ids).toHaveLength(10);
    expect(new Set(data.ids).size).toBe(10);
    expect(data.actualCounts).toEqual({ 'mix-matriks': 5, 'mix-suku-n': 5 });
    expect(data.clamped).toHaveLength(0);
    expect(data.groups).toEqual({ TWK: 0, TIU: 50, TKP: 0 });
    const picked = data.ids.map((id) => getServerQuestion(id)!);
    expect(picked.filter((q) => q.kategori === 'TIU' && q.subkategori === 'Pola Bilangan Matriks')).toHaveLength(5);
    expect(picked.filter((q) => q.kategori === 'TIU' && q.subkategori === 'Pola Bilangan Suku ke-n')).toHaveLength(5);
  });
});
