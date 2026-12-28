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

export type ClampedMixSelection = {
  selection: MixSelection;
  requested: number;
  actual: number;
};

export type StudyQuestionMixResult = {
  questions: Question[];
  shortage?: { selection: MixSelection; available: number };
  actualCounts: Record<string, number>;
  clamped: ClampedMixSelection[];
};

export function buildStudyQuestionMix(
  questions: Question[],
  selections: MixSelection[],
  options: { clampToAvailable?: boolean } = {}
): StudyQuestionMixResult {
  const { clampToAvailable = false } = options;
  const selected: Question[] = [];
  const usedIds = new Set<string>();
  const actualCounts: Record<string, number> = {};
  const clamped: ClampedMixSelection[] = [];
  for (const selection of selections) {
    const pool = questions.filter((q) => matchesSelection(q, selection) && !usedIds.has(q.id));
    if (!Number.isInteger(selection.count) || selection.count < 5) {
      return { questions: [], shortage: { selection, available: pool.length }, actualCounts: {}, clamped: [] };
    }
    if (!clampToAvailable && selection.count > pool.length) {
      return { questions: [], shortage: { selection, available: pool.length }, actualCounts: {}, clamped: [] };
    }
    if (clampToAvailable && pool.length === 0) {
      return { questions: [], shortage: { selection, available: 0 }, actualCounts: {}, clamped: [] };
    }
    pool.sort((a, b) => stableQuestionScore(a.id, selection.id) - stableQuestionScore(b.id, selection.id) || a.id.localeCompare(b.id));
    const take = clampToAvailable ? Math.min(selection.count, pool.length) : selection.count;
    const picked = pool.slice(0, take);
    actualCounts[selection.id] = picked.length;
    if (picked.length < selection.count) {
      clamped.push({ selection, requested: selection.count, actual: picked.length });
    }
    for (const q of picked) {
      selected.push(q);
      usedIds.add(q.id);
    }
  }
  const seed = selections.map((selection) => selection.id).join(':');
  selected.sort((a, b) => stableQuestionScore(a.id, seed) - stableQuestionScore(b.id, seed) || a.id.localeCompare(b.id));
  return { questions: selected, actualCounts, clamped };
}
