import { describe, expect, it } from 'vitest';
import type { Kategori, Question } from '@/lib/types';
import { scoreStudyDiscussion } from '@/lib/studyDiscussionScore';

function question(id: string, kategori: Kategori): Question {
  return {
    id, kategori, subkategori: 'Topik', pertanyaan: 'Soal',
    pilihan: { A: 'A', B: 'B', C: 'C', D: 'D', E: 'E' },
    jawaban: 'A', pembahasan: 'Pembahasan', tkpScores: null,
  };
}

describe('study discussion score', () => {
  it('scores each participant and counts unanswered questions', () => {
    const questions = [question('1', 'TIU'), question('2', 'TWK'), question('3', 'TIU')];
    expect(scoreStudyDiscussion(questions, { '1': 'A', '2': 'B' })).toMatchObject({
      score: 5, max: 15, correct: 1, incorrect: 1, unanswered: 1,
      groups: { TIU: { score: 5, max: 10 }, TWK: { score: 0, max: 5 } },
    });
  });

  it('uses the actual TKP option weights and maximum', () => {
    const tkp = { ...question('4', 'TKP'), scoreScale: '1-4' as const, tkpScores: { A: 4, B: 3, C: 2, D: 1, E: 1 } };
    expect(scoreStudyDiscussion([tkp], { '4': 'B' })).toMatchObject({
      score: 3, max: 4, correct: 0, incorrect: 1, unanswered: 0,
    });
    expect(scoreStudyDiscussion([tkp], { '4': 'A' }).correct).toBe(1);
  });
});
