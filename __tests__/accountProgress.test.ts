import { describe, expect, it } from 'vitest';
import { mergeAccountProgress, type AccountProgress } from '@/lib/accountProgress';

const emptyProgress: AccountProgress = {
  version: 1,
  profile: null,
  bookmarks: [],
  wrongHistory: [],
  topicMastery: {},
  srsQueue: {},
  studyStreak: {},
  dailyMissions: {},
  tryoutHistory: [],
  questionHistory: [],
};

describe('account progress merge', () => {
  it("preserves both devices' learning data and keeps the higher profile totals", () => {
    const merged = mergeAccountProgress(
      {
        ...emptyProgress,
        profile: {
          nickname: 'Pejuang',
          rankPoints: 140,
          winStreak: 4,
          selectedFormasi: 'cumlaude',
        },
        bookmarks: ['q-1', 'q-2'],
        wrongHistory: ['q-2'],
        topicMastery: { 'TIU::Analogi': { total: 5, perfectCount: 2 } },
        dailyMissions: { date: '2026-06-08', plays: 1, claimed: { play_1: true } },
        tryoutHistory: [{ id: 'tryout-1', tanggal: '2026-06-08' }],
        questionHistory: ['q-1', 'q-2'],
      },
      {
        ...emptyProgress,
        profile: {
          nickname: '',
          rankPoints: 80,
          winStreak: 6,
          selectedFormasi: 'umum',
        },
        bookmarks: ['q-2', 'q-3'],
        wrongHistory: ['q-3'],
        topicMastery: { 'TIU::Analogi': { total: 8, perfectCount: 4 } },
        dailyMissions: { date: '2026-06-08', plays: 2, claimed: { play_1: false } },
        tryoutHistory: [{ id: 'tryout-2', tanggal: '2026-06-08' }],
        questionHistory: ['q-2', 'q-3'],
      }
    );

    expect(merged.profile).toEqual({
      nickname: 'Pejuang',
      rankPoints: 140,
      winStreak: 6,
      selectedFormasi: 'umum',
    });
    expect(merged.bookmarks).toEqual(['q-1', 'q-2', 'q-3']);
    expect(merged.wrongHistory).toEqual(['q-2', 'q-3']);
    expect(merged.topicMastery['TIU::Analogi']).toEqual({ total: 8, perfectCount: 4 });
    expect(merged.dailyMissions).toEqual({
      date: '2026-06-08',
      plays: 2,
      claimed: { play_1: true },
    });
    expect(merged.tryoutHistory.map((item) => item.id)).toEqual(['tryout-1', 'tryout-2']);
    expect(merged.questionHistory).toEqual(['q-1', 'q-2', 'q-3']);
  });

  it('keeps the most recently updated spaced-review item when devices disagree', () => {
    const merged = mergeAccountProgress(
      {
        ...emptyProgress,
        srsQueue: { 'q-1': { dueAt: 10, updatedAt: 20 } },
      },
      {
        ...emptyProgress,
        srsQueue: {
          'q-1': { dueAt: 30, updatedAt: 15 },
          'q-2': { dueAt: 40, updatedAt: 25 },
        },
      }
    );

    expect(merged.srsQueue).toEqual({
      'q-1': { dueAt: 10, updatedAt: 20 },
      'q-2': { dueAt: 40, updatedAt: 25 },
    });
  });
});
