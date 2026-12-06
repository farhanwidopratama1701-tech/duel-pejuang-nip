import type { Kategori, Question } from './types';
import type { TryoutResult } from './tryoutTypes';
import type { DuelStats } from '@/components/ArenaView';
import { formatSubkategori, getBestTkpOption } from './gameLogic';

export const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E'] as const;
export type OptionKey = (typeof OPTION_KEYS)[number];

export type ReviewStatus = 'perfect' | 'suboptimal' | 'wrong' | 'unanswered';

export interface ReviewEntry {
  uid: string;
  number: number;
  question: Question;
  chosen: string | null;
  isFlagged?: boolean;
  timeSpentSec?: number;
  damage?: number;
  isTimeout?: boolean;
}

export interface EvaluatedReviewEntry {
  bestKey: string | null;
  bestTkpScore: number;
  tkpScore: number | null;
  status: ReviewStatus;
  needsReview: boolean;
  rankedTkpOptions: { key: OptionKey; score: number; text: string }[];
}

export interface TopicBreakdownItem {
  key: string;
  kategori: Kategori;
  label: string;
  total: number;
  perfectCount: number;
  needsReviewCount: number;
  accuracyPct: number;
}

export interface ExplanationSection {
  title: string;
  body: string;
}

export interface SmartDrillPlan {
  title: string;
  subtitle: string;
  weakTopicLabel: string | null;
  questions: Question[];
  mode: 'remediation' | 'weak_topic' | 'balanced';
}

const BOOKMARK_STORAGE_KEY = 'dpn_bookmarked_questions';
const WRONG_HISTORY_STORAGE_KEY = 'dpn_wrong_history';
const TOPIC_MASTERY_STORAGE_KEY = 'dpn_topic_mastery';

function readStringArray(key: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function loadBookmarkedQuestionIds(): string[] {
  return readStringArray(BOOKMARK_STORAGE_KEY);
}

export function toggleBookmarkedQuestionId(questionId: string): string[] {
  const current = loadBookmarkedQuestionIds();
  const exists = current.includes(questionId);
  const next = exists ? current.filter((id) => id !== questionId) : [...current, questionId];
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(BOOKMARK_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}

export function loadWrongHistoryIds(): string[] {
  return readStringArray(WRONG_HISTORY_STORAGE_KEY);
}

export function loadTopicMastery(): TopicBreakdownItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(TOPIC_MASTERY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Record<
      string,
      { kategori: Kategori; label: string; total: number; perfectCount: number }
    >;
    const merged = new Map<string, TopicBreakdownItem>();
    for (const item of Object.values(parsed)) {
      const normalizedLabel = formatSubkategori(item.label) || item.kategori;
      const normalizedKey = `${item.kategori}::${normalizedLabel}`;
      const prev = merged.get(normalizedKey) ?? {
        key: normalizedKey,
        kategori: item.kategori,
        label: normalizedLabel,
        total: 0,
        perfectCount: 0,
        needsReviewCount: 0,
        accuracyPct: 0,
      };
      prev.total += item.total;
      prev.perfectCount += item.perfectCount;
      prev.needsReviewCount = Math.max(0, prev.total - prev.perfectCount);
      prev.accuracyPct = prev.total > 0 ? Math.round((prev.perfectCount / prev.total) * 100) : 0;
      merged.set(normalizedKey, prev);
    }
    return Array.from(merged.values()).sort((a, b) => {
      if (a.accuracyPct !== b.accuracyPct) return a.accuracyPct - b.accuracyPct;
      if (b.needsReviewCount !== a.needsReviewCount) return b.needsReviewCount - a.needsReviewCount;
      return b.total - a.total;
    });
  } catch {
    return [];
  }
}

export function recordStudyOutcomes(
  outcomes: { question: Question; isPerfect: boolean }[]
): void {
  if (typeof window === 'undefined' || outcomes.length === 0) return;

  const wrongSet = new Set(loadWrongHistoryIds());
  let masteryMap: Record<string, { kategori: Kategori; label: string; total: number; perfectCount: number }> = {};
  try {
    const raw = localStorage.getItem(TOPIC_MASTERY_STORAGE_KEY);
    if (raw) masteryMap = JSON.parse(raw);
  } catch {
    masteryMap = {};
  }

  for (const { question, isPerfect } of outcomes) {
    if (isPerfect) {
      wrongSet.delete(question.id);
    } else {
      wrongSet.add(question.id);
    }

    const label = formatSubkategori(question.subkategori) || question.kategori;
    const key = `${question.kategori}::${label}`;
    const prev = masteryMap[key] ?? {
      kategori: question.kategori,
      label,
      total: 0,
      perfectCount: 0,
    };
    prev.total += 1;
    if (isPerfect) prev.perfectCount += 1;
    masteryMap[key] = prev;
  }

  try {
    const wrongArr = Array.from(wrongSet).slice(-200);
    localStorage.setItem(WRONG_HISTORY_STORAGE_KEY, JSON.stringify(wrongArr));
    localStorage.setItem(TOPIC_MASTERY_STORAGE_KEY, JSON.stringify(masteryMap));
  } catch {
    // ignore storage quota errors
  }
}

export function recordReviewEntriesToHistory(entries: ReviewEntry[]): void {
  if (entries.length === 0) return;
  recordStudyOutcomes(
    entries.map((entry) => ({
      question: entry.question,
      isPerfect: evaluateReviewEntry(entry).status === 'perfect',
    }))
  );
}

export function buildDuelReviewEntries(stats?: DuelStats | null): ReviewEntry[] {
  if (!stats) return [];
  if (stats.answerHistory && stats.answerHistory.length > 0) {
    return stats.answerHistory.map((item, idx) => ({
      uid: `${item.question.id}-${item.questionNumber}-${idx}`,
      number: item.questionNumber || idx + 1,
      question: item.question,
      chosen: item.chosen,
      timeSpentSec: item.timeSpentSec,
      damage: item.damage,
      isTimeout: item.isTimeout,
    }));
  }
  return (stats.wrongAnswers ?? []).map((item, idx) => ({
    uid: `${item.question.id}-wrong-${idx}`,
    number: idx + 1,
    question: item.question,
    chosen: item.chosen,
  }));
}

export function buildTryoutReviewEntries(result: TryoutResult): ReviewEntry[] {
  return result.questions.map((q, idx) => {
    const slot = result.answers[idx];
    return {
      uid: `${q.id}-to-${idx}`,
      number: idx + 1,
      question: {
        id: q.id,
        kategori: q.kategori,
        subkategori: q.subkategori,
        pertanyaan: q.pertanyaan,
        pilihan: q.pilihan,
        jawaban: q.jawaban,
        pembahasan: q.pembahasan,
        tkpScores: q.tkpScores,
      },
      chosen: slot?.answer ?? null,
      isFlagged: slot?.status === 'flagged',
    };
  });
}

export function evaluateReviewEntry(entry: ReviewEntry): EvaluatedReviewEntry {
  const { question, chosen } = entry;
  const bestKey = question.kategori === 'TKP' ? getBestTkpOption(question) : question.jawaban;

  const rankedTkpOptions =
    question.kategori === 'TKP' && question.tkpScores
      ? OPTION_KEYS.filter((k) => Boolean(question.pilihan[k]))
          .map((k) => ({
            key: k,
            score: question.tkpScores?.[k] ?? 0,
            text: question.pilihan[k],
          }))
          .sort((a, b) => b.score - a.score)
      : [];

  const bestTkpScore = rankedTkpOptions[0]?.score ?? 5;
  const tkpScore =
    question.kategori === 'TKP' && question.tkpScores && chosen
      ? (question.tkpScores[chosen as OptionKey] ?? 0)
      : null;

  let status: ReviewStatus;
  if (!chosen) {
    status = 'unanswered';
  } else if (question.kategori === 'TKP' && question.tkpScores) {
    status = (tkpScore ?? 0) >= bestTkpScore ? 'perfect' : 'suboptimal';
  } else {
    status = chosen === question.jawaban ? 'perfect' : 'wrong';
  }

  return {
    bestKey,
    bestTkpScore,
    tkpScore,
    status,
    needsReview: status !== 'perfect',
    rankedTkpOptions,
  };
}

export function computeTopicBreakdown(entries: ReviewEntry[]): TopicBreakdownItem[] {
  const map = new Map<string, TopicBreakdownItem>();

  for (const entry of entries) {
    const ev = evaluateReviewEntry(entry);
    const label = formatSubkategori(entry.question.subkategori) || entry.question.kategori;
    const key = `${entry.question.kategori}::${label}`;
    const prev = map.get(key) ?? {
      key,
      kategori: entry.question.kategori,
      label,
      total: 0,
      perfectCount: 0,
      needsReviewCount: 0,
      accuracyPct: 0,
    };

    prev.total += 1;
    if (ev.status === 'perfect') prev.perfectCount += 1;
    else prev.needsReviewCount += 1;
    prev.accuracyPct = prev.total > 0 ? Math.round((prev.perfectCount / prev.total) * 100) : 0;
    map.set(key, prev);
  }

  return Array.from(map.values()).sort((a, b) => {
    if (a.accuracyPct !== b.accuracyPct) return a.accuracyPct - b.accuracyPct;
    if (b.needsReviewCount !== a.needsReviewCount) return b.needsReviewCount - a.needsReviewCount;
    return b.total - a.total;
  });
}

export function parseExplanationSections(raw: string): ExplanationSection[] {
  const text = (raw ?? '').trim();
  if (!text) return [];

  // Mendukung format terstruktur berlabel santai maupun label baku serta paragraf standar.
  const structuredPattern =
    /(?:^|\n)\s*\*{0,2}(Inti\s+(?:Soal|Konsep|Sikap(?:\s+ASN)?)|Konsep(?:\s+Kunci)?|Cara\s+Pahami(?:\s*&\s*Langkah)?|Langkah(?:\s+Cepat)?|Kenapa\s+Paling\s+Tepat|Alasan\s+Jawaban|Trik\s+Cepat|Bedah\s+(?:Pilihan|Opsi(?:\s+Lain)?)|Analisis\s+Opsi|Prinsip\s+ASN|Tips\s+Anti\s+Ketipu|Poin\s+Penting)\*{0,2}\s*:\s*/gi;
  const matches = [...text.matchAll(structuredPattern)];

  if (matches.length >= 2) {
    const sections: ExplanationSection[] = [];
    for (let i = 0; i < matches.length; i++) {
      const m = matches[i];
      const start = (m.index ?? 0) + m[0].length;
      const end = i + 1 < matches.length ? (matches[i + 1].index ?? text.length) : text.length;
      const body = text.slice(start, end).trim();
      if (body) sections.push({ title: m[1].trim(), body });
    }
    if (sections.length > 0) return sections;
  }

  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paragraphs.length > 1) {
    return paragraphs.map((p, idx) => ({
      title: idx === 0 ? 'Penjelasan Inti' : idx === 1 ? 'Analisis Pengecoh / Detail' : `Catatan ${idx + 1}`,
      body: p,
    }));
  }

  return [{ title: 'Penjelasan & Alasan Jawaban', body: text }];
}

/**
 * Menyusun paket latihan adaptif ("Smart Drill") dari PR soal salah + topik terlemah,
 * dengan fallback seimbang TWK/TIU/TKP jika histori pemain masih baru.
 */
export function buildSmartDrillSelection(
  playableQuestions: Question[],
  opts?: {
    wrongIds?: string[];
    mastery?: TopicBreakdownItem[];
    limit?: number;
  }
): SmartDrillPlan {
  const limit = Math.max(1, opts?.limit ?? 10);
  const wrongIds = opts?.wrongIds ?? loadWrongHistoryIds();
  const mastery = opts?.mastery ?? loadTopicMastery();

  const picked: Question[] = [];
  const pickedSet = new Set<string>();
  const byId = new Map<string, Question>();
  for (const q of playableQuestions) byId.set(q.id, q);

  const pushUnique = (q: Question | undefined) => {
    if (!q || pickedSet.has(q.id) || picked.length >= limit) return;
    pickedSet.add(q.id);
    picked.push(q);
  };

  let remediationCount = 0;
  for (let i = wrongIds.length - 1; i >= 0 && picked.length < limit; i--) {
    const q = byId.get(wrongIds[i]);
    if (q) {
      pushUnique(q);
      remediationCount += 1;
    }
  }

  const sortedWeak = [...mastery].sort((a, b) => a.accuracyPct - b.accuracyPct);
  const primaryWeak = sortedWeak[0] ?? null;

  for (const topic of sortedWeak) {
    if (picked.length >= limit) break;
    const candidates = playableQuestions.filter((q) => {
      if (pickedSet.has(q.id) || q.kategori !== topic.kategori) return false;
      const lbl = formatSubkategori(q.subkategori) || q.kategori;
      return lbl.toLowerCase() === topic.label.toLowerCase();
    });
    for (const q of candidates) {
      pushUnique(q);
      if (picked.length >= limit) break;
    }
  }

  if (picked.length < limit) {
    const buckets: Record<Kategori, Question[]> = {
      TWK: playableQuestions.filter((q) => q.kategori === 'TWK' && !pickedSet.has(q.id)),
      TIU: playableQuestions.filter((q) => q.kategori === 'TIU' && !pickedSet.has(q.id)),
      TKP: playableQuestions.filter((q) => q.kategori === 'TKP' && !pickedSet.has(q.id)),
    };
    const order: Kategori[] = ['TWK', 'TIU', 'TKP'];
    let idx = 0;
    while (picked.length < limit) {
      const kat = order[idx % 3];
      const next = buckets[kat].shift();
      if (next) pushUnique(next);
      idx += 1;
      if (!next && buckets.TWK.length === 0 && buckets.TIU.length === 0 && buckets.TKP.length === 0) {
        break;
      }
    }
  }

  if (remediationCount > 0 && primaryWeak) {
    return {
      title: `Smart Drill · ${primaryWeak.label}`,
      subtitle: `${remediationCount} PR soal salah + penguatan ${primaryWeak.label} (${primaryWeak.accuracyPct}%)`,
      weakTopicLabel: primaryWeak.label,
      questions: picked,
      mode: 'remediation',
    };
  }
  if (remediationCount > 0) {
    return {
      title: 'Smart Drill · PR Soal Salah',
      subtitle: `${remediationCount} soal yang sempat keliru siap ditaklukkan ulang`,
      weakTopicLabel: null,
      questions: picked,
      mode: 'remediation',
    };
  }
  if (primaryWeak) {
    return {
      title: `Smart Drill · ${primaryWeak.label}`,
      subtitle: `Fokus naikkan akurasi topik terlemah (${primaryWeak.kategori} · ${primaryWeak.accuracyPct}%)`,
      weakTopicLabel: primaryWeak.label,
      questions: picked,
      mode: 'weak_topic',
    };
  }

  return {
    title: 'Smart Drill · Campuran SKD',
    subtitle: 'Set pemanasan adaptif seimbang TWK, TIU & TKP untuk memetakan kemampuan awalmu',
    weakTopicLabel: null,
    questions: picked,
    mode: 'balanced',
  };
}
