import { describe, it, expect } from 'vitest';
import {
  calculateDamage,
  calculateRankPointsChange,
  formatSubkategori,
  isPlayableQuestion,
  shuffleQuestions,
} from '@/lib/gameLogic';
import { FORMASI_INFO, type Question } from '@/lib/types';

const sampleTwk: Question = {
  id: 'TWK-TEST-1',
  kategori: 'TWK',
  subkategori: 'pilar_negara',
  pertanyaan: 'Contoh soal TWK',
  pilihan: { A: 'Benar', B: 'Salah1', C: 'Salah2', D: 'Salah3', E: 'Salah4' },
  jawaban: 'A',
  pembahasan: 'Pembahasan',
  tkpScores: null,
};

const sampleTkpPlayable: Question = {
  id: 'TKP-TEST-1',
  kategori: 'TKP',
  subkategori: 'pelayanan_publik',
  pertanyaan: 'Contoh soal TKP',
  pilihan: { A: '1', B: '2', C: '3', D: '4', E: '5' },
  jawaban: null,
  pembahasan: 'Pembahasan',
  tkpScores: { A: 1, B: 2, C: 3, D: 4, E: 5 },
};

const sampleTkpBroken: Question = {
  id: 'JAL-P1-TKP-BROKEN',
  kategori: 'TKP',
  subkategori: 'Pelayanan Publik',
  pertanyaan: 'Soal tanpa bobot',
  pilihan: { A: '1', B: '2', C: '3', D: '4', E: '5' },
  jawaban: null,
  pembahasan: 'Pembahasan',
  tkpScores: null,
};

describe('gameLogic', () => {
  it('filters out broken TKP questions without tkpScores or jawaban', () => {
    expect(isPlayableQuestion(sampleTwk)).toBe(true);
    expect(isPlayableQuestion(sampleTkpPlayable)).toBe(true);
    expect(isPlayableQuestion(sampleTkpBroken)).toBe(false);
  });

  it('shuffleQuestions never selects unplayable questions', () => {
    const pool = [sampleTkpBroken, sampleTwk, sampleTkpPlayable, sampleTkpBroken];
    const indices = shuffleQuestions(pool);
    expect(indices).toHaveLength(2);
    expect(indices).not.toContain(0);
    expect(indices).not.toContain(3);
  });

  it('computes TWK/TIU damage with fast bonus, combo, and final clash multipliers', () => {
    const cumlaudeFast = calculateDamage(sampleTwk, 'A', 'cumlaude', 18, 0, false);
    expect(cumlaudeFast.isCorrect).toBe(true);
    expect(cumlaudeFast.damage).toBe(28); // 20 base + 8 fast
    expect(cumlaudeFast.isCritical).toBe(true);

    const umumSlow = calculateDamage(sampleTwk, 'A', 'umum', 10, 0, false);
    expect(umumSlow.damage).toBe(20);
    expect(umumSlow.isCritical).toBe(false);

    const wrong = calculateDamage(sampleTwk, 'B', 'cumlaude', 19, 4, true);
    expect(wrong.isCorrect).toBe(false);
    expect(wrong.damage).toBe(0);
  });

  it('computes TKP damage across score tiers 1..5', () => {
    const score5 = calculateDamage(sampleTkpPlayable, 'E', 'daerah', 17, 0, false);
    expect(score5.tkpScore).toBe(5);
    expect(score5.isCorrect).toBe(true);
    expect(score5.damage).toBe(28); // 25 base + 3 fast

    const score3 = calculateDamage(sampleTkpPlayable, 'C', 'daerah', 10, 0, false);
    expect(score3.tkpScore).toBe(3);
    expect(score3.isCorrect).toBe(false);
    expect(score3.damage).toBe(15);

    const score1 = calculateDamage(sampleTkpPlayable, 'A', 'daerah', 10, 0, false);
    expect(score1.damage).toBe(5);
  });

  it('applies rank points delta and win streak bonus', () => {
    expect(calculateRankPointsChange(true, 0)).toBe(25);
    expect(calculateRankPointsChange(true, 2)).toBe(25);
    expect(calculateRankPointsChange(true, 3)).toBe(50);
    expect(calculateRankPointsChange(false, 5)).toBe(-15);
  });

  it('formats snake_case subcategories consistently with acronyms preserved', () => {
    expect(formatSubkategori('pilar_negara_nkri')).toBe('Pilar Negara NKRI');
    expect(formatSubkategori('jejaring_kerja_asn')).toBe('Jejaring Kerja ASN');
    expect(formatSubkategori('Figural Serial')).toBe('Figural Serial');
  });

  it('keeps Cumlaude copy aligned with +8 speed bonus damage rule', () => {
    const cumlaude = calculateDamage(sampleTwk, 'A', 'cumlaude', 18, 0, false);
    const umum = calculateDamage(sampleTwk, 'A', 'umum', 18, 0, false);
    expect(cumlaude.speedBonus).toBe(8);
    expect(umum.speedBonus).toBe(5);
    expect(FORMASI_INFO.cumlaude.detailDesc).toContain('+8');
    expect(FORMASI_INFO.cumlaude.detailDesc).not.toContain('+5 ekstra');
  });
});
