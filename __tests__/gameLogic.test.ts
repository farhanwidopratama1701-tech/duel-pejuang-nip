import { describe, it, expect } from 'vitest';
import {
  calculateDamage,
  calculateRankPointsChange,
  formatSubkategori,
  getArenaRoomReadySummary,
  isPlayableQuestion,
  sanitizeArenaQuestionSeconds,
  shuffleQuestions,
  toggleMemberReady,
} from '@/lib/gameLogic';
import { FORMASI_INFO, type Question, type RoomMember } from '@/lib/types';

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

  it('sanitizes custom arena question duration and scales speed bonus proportionally', () => {
    expect(sanitizeArenaQuestionSeconds(30)).toBe(30);
    expect(sanitizeArenaQuestionSeconds('45')).toBe(45);
    expect(sanitizeArenaQuestionSeconds('bad')).toBe(20);
    expect(sanitizeArenaQuestionSeconds(3)).toBe(10);
    expect(sanitizeArenaQuestionSeconds(180)).toBe(90);

    // On a 45s match, answering after 25s (timeLeft=20) should NOT earn the 25% speed bonus
    const slowOn45 = calculateDamage(sampleTwk, 'A', 'cumlaude', 20, 0, false, 45);
    expect(slowOn45.speedBonus).toBe(0);

    // Answering within first 11s on a 45s match (timeLeft=40) SHOULD earn +8 Cumlaude speed bonus
    const fastOn45 = calculateDamage(sampleTwk, 'A', 'cumlaude', 40, 0, false, 45);
    expect(fastOn45.speedBonus).toBe(8);
  });

  it('tracks Host/Guest Saya Siap & Batalkan Siap state transitions cleanly', () => {
    const initial: RoomMember[] = [
      { userId: 'host-1', nickname: 'Host', formasi: 'cumlaude', team: 'A', maxHp: 100, isReady: false },
      { userId: 'guest-2', nickname: 'Tamu', formasi: 'umum', team: 'B', maxHp: 120, isReady: false },
      { userId: 'bot-enemy-B-1', nickname: 'Bot BKN', formasi: 'umum', team: 'B', maxHp: 120, isBot: true, isReady: true },
    ];

    expect(getArenaRoomReadySummary(initial)).toEqual({
      readyHumanCount: 0,
      totalHumans: 2,
      allHumansReady: false,
    });

    const step1 = toggleMemberReady(initial, 'host-1');
    expect(step1.nextReady).toBe(true);
    expect(getArenaRoomReadySummary(step1.members).allHumansReady).toBe(false);

    const step2 = toggleMemberReady(step1.members, 'guest-2');
    expect(step2.nextReady).toBe(true);
    expect(getArenaRoomReadySummary(step2.members)).toEqual({
      readyHumanCount: 2,
      totalHumans: 2,
      allHumansReady: true,
    });

    // Batalkan siap -> host cannot start again until ready again
    const stepCancel = toggleMemberReady(step2.members, 'guest-2');
    expect(stepCancel.nextReady).toBe(false);
    expect(getArenaRoomReadySummary(stepCancel.members)).toEqual({
      readyHumanCount: 1,
      totalHumans: 2,
      allHumansReady: false,
    });
  });
});
