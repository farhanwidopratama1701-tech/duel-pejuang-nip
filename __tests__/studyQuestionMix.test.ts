import { describe, expect, it } from 'vitest';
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
});
