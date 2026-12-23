import type { Kategori, Question } from '@/lib/types';

export type MixSelection = {
  id: string;
  sourceId: string;
  sourceIds?: string[];
  kategori: Kategori | 'ALL';
  subtopic: string;
  count: number;
};

export function getQuestionSourceId(q: Question): string {
  const legacySource = (q as { sourceCollection?: string }).sourceCollection?.trim();
  return q.source?.collectionId?.trim() || legacySource || (q.id.toUpperCase().includes('YUDI') ? 'cpns-by-yudi' : '');
}

function stableQuestionScore(questionId: string, seed: string): number {
  let hash = 2166136261;
  for (const char of `${seed}:${questionId}`) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

function matchesSelection(q: Question, selection: MixSelection): boolean {
  const sources = selection.sourceIds ?? (selection.sourceId === '*' ? [] : [selection.sourceId]);
  return (sources.length === 0 || sources.includes(getQuestionSourceId(q))) &&
    (selection.kategori === 'ALL' || q.kategori === selection.kategori) &&
    (!selection.subtopic || `${q.kategori}::${(q.subkategori || q.kategori).trim()}` === selection.subtopic);
}

export function buildStudyQuestionMix(questions: Question[], selections: MixSelection[]): {
  questions: Question[];
  shortage?: { selection: MixSelection; available: number };
} {
  const selected: Question[] = [];
  const usedIds = new Set<string>();
  for (const selection of selections) {
    const pool = questions.filter((q) => matchesSelection(q, selection) && !usedIds.has(q.id));
    if (!Number.isInteger(selection.count) || selection.count < 5 || selection.count > pool.length) {
      return { questions: [], shortage: { selection, available: pool.length } };
    }
    pool.sort((a, b) => stableQuestionScore(a.id, selection.id) - stableQuestionScore(b.id, selection.id) || a.id.localeCompare(b.id));
    for (const q of pool.slice(0, selection.count)) {
      selected.push(q);
      usedIds.add(q.id);
    }
  }
  const seed = selections.map((selection) => selection.id).join(':');
  selected.sort((a, b) => stableQuestionScore(a.id, seed) - stableQuestionScore(b.id, seed) || a.id.localeCompare(b.id));
  return { questions: selected };
}
