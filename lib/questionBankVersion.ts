import { createHash } from 'node:crypto';
import type { Question } from './types';

export function createQuestionBankVersion(questions: readonly Question[]): string {
  const hash = createHash('sha256');
  for (const question of questions) {
    hash.update(JSON.stringify(question));
    hash.update('\n');
  }
  return `skd-v2-${hash.digest('hex').slice(0, 20)}`;
}
