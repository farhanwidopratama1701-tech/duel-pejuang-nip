import type { Question } from '@/lib/types';
import { hasWeightedOptionScores } from '@/lib/gameLogic';

export type StudyAnswers = Record<string, string>;

export function scoreStudyDiscussion(questions: Pick<Question, 'id' | 'kategori' | 'jawaban' | 'tkpScores' | 'scoreScale'>[], answers: StudyAnswers) {
  const groups = {
    TWK: { score: 0, max: 0 },
    TIU: { score: 0, max: 0 },
    TKP: { score: 0, max: 0 },
  };
  let answered = 0;
  let correct = 0;
  let incorrect = 0;
  for (const question of questions) {
    const answer = answers[question.id];
    const group = groups[question.kategori];
    const weighted = hasWeightedOptionScores(question);
    const max = weighted && question.tkpScores ? Math.max(...Object.values(question.tkpScores)) : 5;
    group.max += max;
    if (!answer) continue;
    answered++;
    if (weighted && question.tkpScores) {
      const score = question.tkpScores[answer as keyof typeof question.tkpScores] ?? 0;
      group.score += score;
      if (score === max) correct++;
      else incorrect++;
    } else if (answer === question.jawaban) {
      group.score += 5;
      correct++;
    } else {
      incorrect++;
    }
  }
  return {
    groups, answered, correct, incorrect,
    unanswered: questions.length - answered,
    score: Object.values(groups).reduce((sum, group) => sum + group.score, 0),
    max: Object.values(groups).reduce((sum, group) => sum + group.max, 0),
  };
}
