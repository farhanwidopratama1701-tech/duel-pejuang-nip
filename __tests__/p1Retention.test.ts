import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import questionsData from '@/data/questions.json';
import { isPlayableQuestion } from '@/lib/gameLogic';
import type { Question } from '@/lib/types';
import {
  computePassingGradeReadiness,
  getDueReviewQueueIds,
  getTopPriorityTopics,
  loadReviewQueue,
  loadTopicMastery,
  recordReviewEntriesToHistory,
  recordStudyOutcomes,
  type TopicBreakdownItem,
} from '@/lib/studyReview';
import { loadDailyMissions, loadStudyStreak, recordDailyPractice } from '@/lib/dailyMissions';

const playable = (questionsData as Question[]).filter(isPlayableQuestion);
const sampleTwk = playable.find((q) => q.kategori === 'TWK')!;
const sampleTiu = playable.find((q) => q.kategori === 'TIU')!;

function installMemoryStorage() {
  const store = new Map<string, string>();
  const localStorageMock = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, String(val));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
  (globalThis as Record<string, unknown>).window = {};
  (globalThis as Record<string, unknown>).localStorage = localStorageMock;
  return () => {
    delete (globalThis as Record<string, unknown>).window;
    delete (globalThis as Record<string, unknown>).localStorage;
  };
}

describe('P1 Retention Engine — Spaced Repetition, Study Streak & Passing Grade Readiness', () => {
  let cleanup: () => void;

  beforeEach(() => {
    cleanup = installMemoryStorage();
  });

  afterEach(() => {
    cleanup();
  });

  it('progresses wrong items through 1 -> 3 -> 7 day intervals and graduates on 4th streak', () => {
    const DAY = 24 * 60 * 60 * 1000;
    const t0 = 1_700_000_000_000;

    // 1) Wrong answer -> enters queue immediately due at t0
    recordStudyOutcomes([{ question: sampleTwk, isPerfect: false }], { now: t0 });
    expect(getDueReviewQueueIds({ now: t0 })).toContain(sampleTwk.id);

    // 2) Correct #1 -> schedules +1 day
    const t1 = t0 + 5_000;
    recordStudyOutcomes([{ question: sampleTwk, isPerfect: true }], { now: t1 });
    expect(getDueReviewQueueIds({ now: t1 + 1000 })).not.toContain(sampleTwk.id);
    expect(loadReviewQueue().find((q) => q.questionId === sampleTwk.id)?.intervalDays).toBe(1);

    // 3) Due after 1 day -> correct #2 schedules +3 days
    const t2 = t1 + DAY + 1000;
    expect(getDueReviewQueueIds({ now: t2 })).toContain(sampleTwk.id);
    recordStudyOutcomes([{ question: sampleTwk, isPerfect: true }], { now: t2 });
    expect(loadReviewQueue().find((q) => q.questionId === sampleTwk.id)?.intervalDays).toBe(3);

    // 4) Due after 3 days -> correct #3 schedules +7 days
    const t3 = t2 + 3 * DAY + 1000;
    expect(getDueReviewQueueIds({ now: t3 })).toContain(sampleTwk.id);
    recordStudyOutcomes([{ question: sampleTwk, isPerfect: true }], { now: t3 });
    expect(loadReviewQueue().find((q) => q.questionId === sampleTwk.id)?.intervalDays).toBe(7);

    // 5) Due after 7 days -> correct #4 graduates item cleanly out of queue
    const t4 = t3 + 7 * DAY + 1000;
    recordStudyOutcomes([{ question: sampleTwk, isPerfect: true }], { now: t4 });
    expect(loadReviewQueue().find((q) => q.questionId === sampleTwk.id)).toBeUndefined();
  });

  it('queues flagged (Ragu-ragu) Tryout answers even when chosen option happens to match key', () => {
    const t0 = 1_700_100_000_000;
    recordReviewEntriesToHistory(
      [
        {
          uid: 'flagged-1',
          number: 1,
          question: sampleTiu,
          chosen: sampleTiu.jawaban,
          isFlagged: true,
        },
      ],
      { now: t0 }
    );

    const queue = loadReviewQueue();
    const item = queue.find((x) => x.questionId === sampleTiu.id);
    expect(item).toBeDefined();
    expect(item?.flagged).toBe(true);
    expect(getDueReviewQueueIds({ now: t0 })).toContain(sampleTiu.id);
  });

  it('tracks consecutive daily study streak and resets gracefully after missed days', () => {
    const day1 = '2026-12-01';
    const day2 = '2026-12-02';
    const day5 = '2026-12-05';

    const s1 = recordDailyPractice({ count: 5, correctCount: 4, todayKey: day1 });
    expect(s1.streakDays).toBe(1);
    expect(s1.todaySolved).toBe(5);

    const s2 = recordDailyPractice({ count: 3, correctCount: 2, todayKey: day2 });
    expect(s2.streakDays).toBe(2);
    expect(s2.bestStreakDays).toBe(2);
    expect(s2.todaySolved).toBe(3);

    // 3-day gap -> active streak resets to 0 on load while preserving bestStreakDays
    const broken = loadStudyStreak(day5);
    expect(broken.streakDays).toBe(0);
    expect(broken.bestStreakDays).toBe(2);

    const recovered = recordDailyPractice({ count: 1, correctCount: 1, todayKey: day5 });
    expect(recovered.streakDays).toBe(1);
    expect(recovered.bestStreakDays).toBe(2);

    // Syncing daily mission uses current OS today key; check default today path
    const todayRec = recordDailyPractice({ count: 2, correctCount: 2 });
    expect(todayRec.todaySolved).toBeGreaterThanOrEqual(2);
    expect(loadDailyMissions().correctAnswers).toBeGreaterThanOrEqual(2);
  });

  it('computes Passing Grade readiness for Umum and Cumlaude + top priority topics', () => {
    const mastery: TopicBreakdownItem[] = [
      { key: 'TWK::Pilar Negara', kategori: 'TWK', label: 'Pilar Negara', total: 10, perfectCount: 8, needsReviewCount: 2, accuracyPct: 80 },
      { key: 'TIU::Silogisme', kategori: 'TIU', label: 'Silogisme', total: 10, perfectCount: 4, needsReviewCount: 6, accuracyPct: 40 },
      { key: 'TKP::Pelayanan Publik', kategori: 'TKP', label: 'Pelayanan Publik', total: 10, perfectCount: 9, needsReviewCount: 1, accuracyPct: 90 },
    ];

    const fullReady = computePassingGradeReadiness({
      mastery,
      formasi: 'umum',
      latestTryout: {
        tanggal: '2026-12-08T10:00:00Z',
        skorTWK: 85,
        skorTIU: 95,
        skorTKP: 185,
        skorTotal: 365,
        lulusSemua: true,
        mode: 'full',
      },
    });
    expect(fullReady.source).toBe('tryout');
    expect(fullReady.overallReady).toBe(true);
    expect(fullReady.pilars.find((p) => p.kategori === 'TIU')?.threshold).toBe(80);

    const estCumlaude = computePassingGradeReadiness({
      mastery,
      formasi: 'cumlaude',
      latestTryout: null,
    });
    expect(estCumlaude.source).toBe('estimasi');
    expect(estCumlaude.pilars.find((p) => p.kategori === 'TIU')?.threshold).toBe(85);
    expect(estCumlaude.totalThreshold).toBe(311);

    const byId = new Map<string, Question>([[sampleTiu.id, sampleTiu]]);
    recordStudyOutcomes([{ question: sampleTiu, isPerfect: false }], { now: 1_700_000_000_000 });
    const priority = getTopPriorityTopics(loadTopicMastery().length > 0 ? mastery : [], loadReviewQueue(), byId, 3);
    expect(priority[0]?.label).toBe('Silogisme');
  });
});
