import { describe, expect, it } from 'vitest';
import questionsData from '@/data/questions.json';
import { parseExplanationSections } from '@/lib/studyReview';

describe('parseExplanationSections', () => {
  it('formats inline Yudi answer and option explanations without rewriting their wording', () => {
    const raw =
      'Jawaban Tepat: B. Menolak mentah-mentah budaya asing. Penjelasan a. Mengembangkan budaya lokal. b. Menolak budaya asing secara ekstrem. c. Berkolaborasi untuk kemanusiaan. d. Menghargai perbedaan. e. Menggunakan bahasa Indonesia.';

    const sections = parseExplanationSections(raw);

    expect(sections.map(({ title }) => title)).toEqual([
      'Jawaban B',
      'Opsi A',
      'Opsi B',
      'Opsi C',
      'Opsi D',
      'Opsi E',
    ]);
    expect(sections[0].body).toBe('Menolak mentah-mentah budaya asing.');
    expect(sections.slice(1).map(({ body }) => body)).toEqual([
      'Mengembangkan budaya lokal.',
      'Menolak budaya asing secara ekstrem.',
      'Berkolaborasi untuk kemanusiaan.',
      'Menghargai perbedaan.',
      'Menggunakan bahasa Indonesia.',
    ]);
  });

  it('separates inline option analyses when no explanation label is present', () => {
    const sections = parseExplanationSections(
      'Jawaban: C. Laporkan melalui kanal resmi. A bersikap apatis; B memperuncing konflik; D memperluas penyebaran; E tidak proporsional.'
    );

    expect(sections.map(({ title }) => title)).toEqual([
      'Jawaban C',
      'Opsi A',
      'Opsi B',
      'Opsi D',
      'Opsi E',
    ]);
    expect(sections[0].body).toBe('Laporkan melalui kanal resmi.');
    expect(sections.slice(1).map(({ body }) => body)).toEqual([
      'bersikap apatis;',
      'memperuncing konflik;',
      'memperluas penyebaran;',
      'tidak proporsional.',
    ]);
  });

  it('keeps short inline prose intact rather than guessing at option labels', () => {
    const raw = 'Jawaban: A. A adalah pilihan yang tepat. B juga disebut dalam penjelasan.';

    expect(parseExplanationSections(raw)).toEqual([
      { title: 'Jawaban A', body: 'A adalah pilihan yang tepat. B juga disebut dalam penjelasan.' },
    ]);
  });

  it('preserves existing structured non-Yudi sections', () => {
    const sections = parseExplanationSections(
      'Inti Soal: Uji konsep.\n\nCara Pahami: Gunakan aturan.\n\nBedah Pilihan:\n• Opsi A kurang tepat.\n\nTips Anti Ketipu: Periksa kata kunci.'
    );

    expect(sections.map(({ title }) => title)).toEqual([
      'Inti Soal',
      'Cara Pahami',
      'Bedah Pilihan',
      'Tips Anti Ketipu',
    ]);
  });

  it('keeps the source Yudi answer explanations readable in structured sections', () => {
    const yudiQuestions = questionsData.filter(
      (question) =>
        question.source?.collectionId === 'cpns-by-yudi' &&
        question.pembahasan.trim().length > 0
    );

    expect(yudiQuestions.length).toBe(1137);
    for (const question of yudiQuestions) {
      const sections = parseExplanationSections(question.pembahasan);
      expect(sections.length, `Explanation was not parsed for ${question.id}`).toBeGreaterThan(0);
      expect(sections.some((section) => section.body.trim().length > 0)).toBe(true);
    }
  });
});
