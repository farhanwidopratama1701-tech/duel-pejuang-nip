import { describe, it, expect } from 'vitest';
import questionsData from '@/data/questions.json';
import { isPlayableQuestion } from '@/lib/gameLogic';
import { buildSmartDrillSelection, type TopicBreakdownItem } from '@/lib/studyReview';
import type { Question } from '@/lib/types';

const playable = (questionsData as Question[]).filter(isPlayableQuestion);

describe('Smart Drill adaptive selector', () => {
  it('returns balanced mix when no history exists', () => {
    const plan = buildSmartDrillSelection(playable, { wrongIds: [], mastery: [], limit: 9 });
    expect(plan.mode).toBe('balanced');
    expect(plan.questions).toHaveLength(9);
    const kats = new Set(plan.questions.map((q) => q.kategori));
    expect(kats.has('TWK')).toBe(true);
    expect(kats.has('TIU')).toBe(true);
    expect(kats.has('TKP')).toBe(true);
  });

  it('prioritizes wrongIds and weakest mastery topic first without duplicates', () => {
    const tiuItem = playable.find((q) => q.kategori === 'TIU')!;
    const weakTopic: TopicBreakdownItem = {
      key: 'TWK::Pilar Negara',
      kategori: 'TWK',
      label: 'Pilar Negara',
      total: 5,
      perfectCount: 1,
      needsReviewCount: 4,
      accuracyPct: 20,
    };

    const plan = buildSmartDrillSelection(playable, {
      wrongIds: [tiuItem.id, tiuItem.id],
      mastery: [weakTopic],
      limit: 6,
    });

    expect(plan.mode).toBe('remediation');
    expect(plan.weakTopicLabel).toBe('Pilar Negara');
    expect(plan.questions[0].id).toBe(tiuItem.id);
    expect(plan.questions).toHaveLength(6);
    expect(new Set(plan.questions.map((q) => q.id)).size).toBe(6);
  });
});
