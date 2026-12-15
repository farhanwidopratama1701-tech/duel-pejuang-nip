import { describe, it, expect } from 'vitest';
import {
  exportProfileBackupCode,
  parseProfileBackupCode,
} from '@/lib/profileTransfer';
import { calibrateBotDifficultyByRp } from '@/lib/openRoomsSupabase';
import {
  scoreTryoutAuthoritatively,
  selectExamQuestionsFromServer,
} from '@/lib/server/questionBank';
import questionsData from '@/data/questions.json';
import { isPlayableQuestion } from '@/lib/gameLogic';
import type { Question } from '@/lib/types';

const playable = (questionsData as Question[]).filter(isPlayableQuestion);
const twkSample = playable.find((q) => q.kategori === 'TWK')!;
const tiuSample = playable.find((q) => q.kategori === 'TIU')!;
const tkpSample = playable.find((q) => q.kategori === 'TKP' && q.tkpScores)!;

describe('Bagian 3 — Backup Code, Mode Server, Formasi Grading & Quick Match', () => {
  it('exports and validates backup codes cleanly including Unicode & bookmarks', () => {
    const code = exportProfileBackupCode({
      userId: 'user-farhan-2026',
      profile: {
        nickname: 'Farhan ★ CPNS',
        rankPoints: 185,
        winStreak: 4,
        selectedFormasi: 'cumlaude',
      },
      bookmarks: ['twk-1', 'tiu-2'],
      wrongHistory: ['tkp-5'],
      topicMastery: [
        {
          key: 'TIU::Silogisme',
          kategori: 'TIU',
          label: 'Silogisme',
          total: 10,
          perfectCount: 8,
          needsReviewCount: 2,
          accuracyPct: 80,
        },
      ],
    });

    expect(code.startsWith('DPN1-')).toBe(true);
    const parsed = parseProfileBackupCode(code);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.payload.userId).toBe('user-farhan-2026');
    expect(parsed.payload.profile.nickname).toBe('Farhan ★ CPNS');
    expect(parsed.payload.profile.rankPoints).toBe(185);
    expect(parsed.payload.profile.selectedFormasi).toBe('cumlaude');
    expect(parsed.payload.bookmarks).toEqual(['twk-1', 'tiu-2']);
    expect(parsed.payload.wrongHistory).toEqual(['tkp-5']);
    expect(parsed.payload.topicMastery?.[0]?.label).toBe('Silogisme');
  });

  it('rejects tampered backup codes or wrong prefixes', () => {
    const code = exportProfileBackupCode({
      userId: 'user-safe-01',
      profile: {
        nickname: 'Pejuang',
        rankPoints: 50,
        winStreak: 1,
        selectedFormasi: 'umum',
      },
    });
    const lastChar = code[code.length - 1];
    const tampered = code.slice(0, -1) + (lastChar === '0' ? '1' : '0');
    expect(parseProfileBackupCode(tampered).ok).toBe(false);
    expect(parseProfileBackupCode('INVALID-abc.123456').ok).toBe(false);
    expect(parseProfileBackupCode('DPN1-missingdot').ok).toBe(false);
  });

  it('selectExamQuestionsFromServer respects mini and single-pilar drill modes', () => {
    const mini = selectExamQuestionsFromServer(new Set(), 'mini');
    expect(mini.selected).toHaveLength(37);
    expect(mini.selected.every((q) => q.jawaban === null)).toBe(true);

    const tiuOnly = selectExamQuestionsFromServer(new Set(), 'tiu');
    expect(tiuOnly.selected).toHaveLength(35);
    expect(tiuOnly.selected.every((q) => q.kategori === 'TIU')).toBe(true);
  }, 10_000);

  it('scoreTryoutAuthoritatively evaluates dynamic formasi thresholds', () => {
    const bestTkpKey = Object.entries(tkpSample.tkpScores!).sort((a, b) => b[1] - a[1])[0][0];
    const qids = [twkSample.id, tiuSample.id, tkpSample.id];
    const ans = [
      { questionIndex: 0, answer: twkSample.jawaban },
      { questionIndex: 1, answer: tiuSample.jawaban },
      { questionIndex: 2, answer: bestTkpKey },
    ];

    const umumRes = scoreTryoutAuthoritatively(qids, ans, 'umum');
    expect(umumRes.ok).toBe(true);
    if (umumRes.ok) {
      expect(umumRes.score.passingGradeTotal).toBeNull();
      expect(umumRes.score.passingGradeTWK).toBe(2);
      expect(umumRes.score.lulusSemua).toBe(true);
    }

    const cumlaudeRes = scoreTryoutAuthoritatively(qids, ans, 'cumlaude');
    expect(cumlaudeRes.ok).toBe(true);
    if (cumlaudeRes.ok) {
      expect(cumlaudeRes.score.passingGradeTWK).toBeNull();
      expect(cumlaudeRes.score.passingGradeTotal).toBe(Math.round((311 * 3) / 110));
      expect(cumlaudeRes.score.lulusSemua).toBe(true);
    }
  });

  it('calibrates Quick Match fallback bot difficulty by RP tier', () => {
    expect(calibrateBotDifficultyByRp(0)).toBe('magang');
    expect(calibrateBotDifficultyByRp(73)).toBe('magang');
    expect(calibrateBotDifficultyByRp(100)).toBe('pns');
    expect(calibrateBotDifficultyByRp(249)).toBe('pns');
    expect(calibrateBotDifficultyByRp(250)).toBe('eselon');
  });
});
