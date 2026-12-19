import type { Formasi, Kategori, Question } from './types';
import {
  FORMASI_PASSING_RULES,
  MAX_SKOR,
  TRYOUT_MODE_INFO,
  isSkdTryoutMode,
  type TryoutResult,
  type TryoutSesiRingkas,
} from './tryoutTypes';
import type { DuelStats } from '@/components/ArenaView';
import { formatSubkategori, getBestTkpOption, hasWeightedOptionScores } from './gameLogic';
import { scheduleAccountProgressSync } from './accountProgress';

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

export type SrsIntervalDays = 0 | 1 | 3 | 7;

export interface ReviewQueueItem {
  questionId: string;
  wrongCount: number;
  streak: number;
  intervalDays: SrsIntervalDays;
  flagged: boolean;
  dueAt: number;
  updatedAt: number;
}

export interface PriorityTopicItem extends TopicBreakdownItem {
  dueCount: number;
}

export interface PilarReadinessItem {
  kategori: Kategori;
  score: number;
  maxSkor: number;
  threshold: number | null;
  pct: number;
  met: boolean;
  hasData: boolean;
}

export interface PassingGradeReadiness {
  formasi: Formasi;
  formasiLabel: string;
  ruleSummary: string;
  source: 'tryout' | 'estimasi' | 'kosong';
  pilars: PilarReadinessItem[];
  totalScore: number;
  totalMax: number;
  totalThreshold: number | null;
  overallReady: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const BOOKMARK_STORAGE_KEY = 'dpn_bookmarked_questions';
const WRONG_HISTORY_STORAGE_KEY = 'dpn_wrong_history';
const TOPIC_MASTERY_STORAGE_KEY = 'dpn_topic_mastery';
const SRS_QUEUE_STORAGE_KEY = 'dpn_srs_queue_v1';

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
      scheduleAccountProgressSync();
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}

export function loadWrongHistoryIds(): string[] {
  return readStringArray(WRONG_HISTORY_STORAGE_KEY);
}

function readSrsMap(): Record<string, ReviewQueueItem> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(SRS_QUEUE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<ReviewQueueItem>>;
    const out: Record<string, ReviewQueueItem> = {};
    for (const [id, item] of Object.entries(parsed)) {
      if (!item || typeof id !== 'string') continue;
      const interval = item.intervalDays === 1 || item.intervalDays === 3 || item.intervalDays === 7 ? item.intervalDays : 0;
      out[id] = {
        questionId: id,
        wrongCount: Math.max(0, Number(item.wrongCount ?? 0)),
        streak: Math.max(0, Number(item.streak ?? 0)),
        intervalDays: interval,
        flagged: Boolean(item.flagged),
        dueAt: Number(item.dueAt ?? 0),
        updatedAt: Number(item.updatedAt ?? 0),
      };
    }
    return out;
  } catch {
    return {};
  }
}

export function loadReviewQueue(): ReviewQueueItem[] {
  const srsMap = readSrsMap();
  const seeded = new Map<string, ReviewQueueItem>(Object.entries(srsMap));
  for (const id of loadWrongHistoryIds()) {
    if (!seeded.has(id)) {
      seeded.set(id, {
        questionId: id,
        wrongCount: 1,
        streak: 0,
        intervalDays: 0,
        flagged: false,
        dueAt: 0,
        updatedAt: 0,
      });
    }
  }
  return Array.from(seeded.values()).sort((a, b) => {
    if (a.dueAt !== b.dueAt) return a.dueAt - b.dueAt;
    if (a.flagged !== b.flagged) return a.flagged ? -1 : 1;
    return b.wrongCount - a.wrongCount;
  });
}

export function getDueReviewQueueIds(opts?: {
  now?: number;
  includeBookmarked?: boolean;
}): string[] {
  const now = opts?.now ?? Date.now();
  const queue = loadReviewQueue();
  const due = queue
    .filter((item) => item.dueAt <= now)
    .map((item) => item.questionId);
  if (!opts?.includeBookmarked) return due;

  const merged = [...due];
  const seen = new Set(merged);
  for (const id of loadBookmarkedQuestionIds()) {
    if (!seen.has(id)) {
      seen.add(id);
      merged.push(id);
    }
  }
  return merged;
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
  outcomes: { question: Question; isPerfect: boolean; isFlagged?: boolean }[],
  opts?: { now?: number }
): void {
  if (typeof window === 'undefined' || outcomes.length === 0) return;

  const now = opts?.now ?? Date.now();
  const wrongSet = new Set(loadWrongHistoryIds());
  const srsMap = readSrsMap();
  let masteryMap: Record<string, { kategori: Kategori; label: string; total: number; perfectCount: number }> = {};
  try {
    const raw = localStorage.getItem(TOPIC_MASTERY_STORAGE_KEY);
    if (raw) masteryMap = JSON.parse(raw);
  } catch {
    masteryMap = {};
  }

  for (const { question, isPerfect, isFlagged } of outcomes) {
    const prevSrs = srsMap[question.id];
    const flagged = Boolean(isFlagged);

    if (!isPerfect || flagged) {
      if (!isPerfect) {
        wrongSet.add(question.id);
      }
      srsMap[question.id] = {
        questionId: question.id,
        wrongCount: (prevSrs?.wrongCount ?? 0) + (isPerfect ? 0 : 1),
        streak: 0,
        intervalDays: 0,
        flagged: flagged || Boolean(prevSrs?.flagged && !isPerfect),
        dueAt: now,
        updatedAt: now,
      };
    } else {
      wrongSet.delete(question.id);
      if (prevSrs) {
        const nextStreak = prevSrs.streak + 1;
        // Siklus spaced repetition bertahap 1 hari -> 3 hari -> 7 hari lalu lulus dari antrean
        if (prevSrs.intervalDays === 0) {
          srsMap[question.id] = {
            ...prevSrs,
            streak: nextStreak,
            intervalDays: 1,
            flagged: false,
            dueAt: now + DAY_MS,
            updatedAt: now,
          };
        } else if (prevSrs.intervalDays === 1) {
          srsMap[question.id] = {
            ...prevSrs,
            streak: nextStreak,
            intervalDays: 3,
            flagged: false,
            dueAt: now + 3 * DAY_MS,
            updatedAt: now,
          };
        } else if (prevSrs.intervalDays === 3) {
          srsMap[question.id] = {
            ...prevSrs,
            streak: nextStreak,
            intervalDays: 7,
            flagged: false,
            dueAt: now + 7 * DAY_MS,
            updatedAt: now,
          };
        } else {
          delete srsMap[question.id];
        }
      }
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
    const wrongArr = Array.from(wrongSet).slice(-250);
    const trimmedSrsEntries = Object.entries(srsMap)
      .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
      .slice(0, 300);
    localStorage.setItem(WRONG_HISTORY_STORAGE_KEY, JSON.stringify(wrongArr));
    localStorage.setItem(SRS_QUEUE_STORAGE_KEY, JSON.stringify(Object.fromEntries(trimmedSrsEntries)));
    localStorage.setItem(TOPIC_MASTERY_STORAGE_KEY, JSON.stringify(masteryMap));
    scheduleAccountProgressSync();
  } catch {
    // ignore storage quota errors
  }
}

export function recordReviewEntriesToHistory(
  entries: ReviewEntry[],
  opts?: { now?: number }
): void {
  if (entries.length === 0) return;
  recordStudyOutcomes(
    entries.map((entry) => ({
      question: entry.question,
      isPerfect: evaluateReviewEntry(entry).status === 'perfect',
      isFlagged: Boolean(entry.isFlagged),
    })),
    opts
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
        examTrack: q.examTrack,
        moduleSlug: q.moduleSlug,
        scoreScale: q.scoreScale,
      },
      chosen: slot?.answer ?? null,
      isFlagged: slot?.status === 'flagged',
    };
  });
}

export function evaluateReviewEntry(entry: ReviewEntry): EvaluatedReviewEntry {
  const { question, chosen } = entry;
  const isWeighted = hasWeightedOptionScores(question);
  const bestKey = isWeighted ? getBestTkpOption(question) : question.jawaban;

  const rankedTkpOptions =
    isWeighted && question.tkpScores
      ? OPTION_KEYS.filter((k) => Boolean(question.pilihan[k]?.trim()))
          .map((k) => ({
            key: k,
            score: question.tkpScores?.[k] ?? 0,
            text: question.pilihan[k],
          }))
          .sort((a, b) => b.score - a.score)
      : [];

  const defaultMaxScore = question.scoreScale === '1-4' ? 4 : 5;
  const bestTkpScore = rankedTkpOptions[0]?.score ?? defaultMaxScore;
  const tkpScore =
    isWeighted && question.tkpScores && chosen
      ? (question.tkpScores[chosen as OptionKey] ?? 0)
      : null;

  let status: ReviewStatus;
  if (!chosen) {
    status = 'unanswered';
  } else if (isWeighted && question.tkpScores) {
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

  const legacyAnswerSections = parseInlineAnswerExplanation(text);
  if (legacyAnswerSections && legacyAnswerSections.length > 1) return legacyAnswerSections;

  // Bank soal memakai label yang sama dengan atau tanpa baris baru/colon.
  // Kenali juga format Tegar: "Konsep kunci ... Cek opsi ... Unsur terkait ...".
  const structuredPattern =
    /(^|[\n.!?;…]\s+|[✓✗✔✘☑☒]\s+|Mudah\s+)\s*\*{0,2}(Inti\s+(?:Soal|Konsep|Sikap(?:\s+ASN)?)|Konsep(?:\s+Kunci)?|Maksud\s+Soal|Pola\s+Data|Kunci\s+Jawaban|Jawaban|Pembahasan(?:\s+(?:Per\s+Opsi|Singkat))?|Cara\s+Pahami(?:\s*&\s*Langkah)?|Langkah(?:\s+Cepat)?|Penyelesaian(?:\s+Kesimpulan)?|Kenapa\s+(?:Paling\s+Tepat|(?:Pilihan|Opsi)\s+Lain\s+(?:Salah|Tepat))|Alasan\s+Jawaban|Trik\s+Cepat|Bedah\s+(?:Pilihan|Opsi(?:\s+Lain)?)|Analisis\s+Opsi|Cek\s+Opsi|Unsur\s+Terkait|Jebakan(?:\s+(?:TWK|TIU|TKP))?|Prinsip\s+ASN|Gampangnya|Kesimpulan|Metode\s+Perhitungan|Penjelasan|Tips\s+Anti\s+Ketipu|Poin\s+Penting|Pengecoh\s+Terkuat|Perlu\s+Diingat|Jalan\s+Pintas)\??\*{0,2}\s*:?\s*/gim;
  const matches = [...text.matchAll(structuredPattern)];

  if (matches.length >= 2) {
    const sections: ExplanationSection[] = [];
    const first = matches[0];
    const firstStart = (first.index ?? 0) + first[1].length;
    const intro = text.slice(0, firstStart).trim().replace(/^Nomor\s+\d+\s*[·-].*?\b(?:Mudah|Sedang|Sulit)\s*[·-]?\s*$/i, '').trim();
    if (intro) {
      const introOptions = parseInlineOptionAnalyses(intro);
      if (introOptions) {
        if (introOptions.preamble) sections.push({ title: 'Konteks Soal', body: introOptions.preamble });
        sections.push(...introOptions.sections);
      } else {
        sections.push({ title: 'Konteks Soal', body: intro });
      }
    }

    for (let i = 0; i < matches.length; i++) {
      const m = matches[i];
      const start = (m.index ?? 0) + m[0].length;
      const next = matches[i + 1];
      const end = next ? (next.index ?? text.length) + next[1].length : text.length;
      const body = text.slice(start, end).trim();
      if (!body) continue;
      const title = m[2].trim();
      const optionNotes = parseInlineOptionAnalyses(body);
      if (optionNotes) {
        const notesIntro = optionNotes.preamble.trim();
        if (notesIntro) sections.push({ title: `${title} · Inti`, body: notesIntro });
        sections.push(...optionNotes.sections);
      } else {
        sections.push({ title, body });
      }
    }
    if (sections.length > 0) return sections;
  }

  if (legacyAnswerSections) return legacyAnswerSections;

  // Some source explanations omit a "Jawaban:" prefix and flatten all option
  // notes after "Penjelasan:" or "Cek opsi" into a single paragraph.
  // Source packs may put all five option notes after a single inline
  // "Pembahasan:" label (including Yudi's lower/uppercase A–E format).
  const inlineNotesLabelPattern =
    /\b(?:Penjelasan|Pembahasan(?:\s+(?:per\s+opsi|singkat))?|Cek\s+opsi|Analisis\s+opsi|Bedah\s+(?:pilihan|opsi))\s*:?\s*/i;
  const inlineNotesLabel = inlineNotesLabelPattern.exec(text);
  if (inlineNotesLabel) {
    const notesStart = inlineNotesLabel.index + inlineNotesLabel[0].length;
    const parsedNotes = parseInlineOptionAnalyses(text.slice(notesStart));
    if (parsedNotes) {
      const intro = [text.slice(0, inlineNotesLabel.index), parsedNotes.preamble]
        .map((part) => part.trim().replace(/[\s:;,.]+$/, ''))
        .filter(Boolean)
        .join('\n\n');
      return [
        ...(intro ? [{ title: 'Inti Pembahasan', body: intro }] : []),
        ...parsedNotes.sections,
      ];
    }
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

function parseInlineAnswerExplanation(text: string): ExplanationSection[] | null {
  const answerMatch = text.match(
    /^(?:Jawaban(?:\s+Tepat)?|Kunci\s+Jawaban)\s*:\s*([A-E])(?:[.)]\s*|\s+)/i
  );
  if (!answerMatch) return null;

  const remaining = text.slice(answerMatch[0].length);
  const detailMatch = /\bPenjelasan\s*:?\s*(?=[✓✗✔✘☑☒]?\s*[A-E](?:[.)]|\s))/i.exec(remaining);
  const answerText = (detailMatch ? remaining.slice(0, detailMatch.index) : remaining).trim();
  const detailText = detailMatch ? remaining.slice(detailMatch.index + detailMatch[0].length).trim() : '';
  const sections: ExplanationSection[] = [];

  if (answerText) {
    sections.push({
      title: `Jawaban ${answerMatch[1].toUpperCase()}`,
      body: answerText,
    });
  }

  const analysisText = detailMatch ? detailText : answerText;
  const optionSections = parseInlineOptionAnalyses(analysisText);
  if (optionSections) {
    if (!detailMatch && optionSections.preamble) {
      sections[0].body = optionSections.preamble;
    } else if (!detailMatch && !optionSections.preamble) {
      sections.shift();
    }
    sections.push(...optionSections.sections);
  } else if (detailText) {
    sections.push({ title: 'Penjelasan', body: detailText });
  }

  return sections.length > 0 ? sections : null;
}

function parseInlineOptionAnalyses(
  text: string
): { preamble: string; sections: ExplanationSection[] } | null {
  // Explanation banks commonly flatten option notes into one paragraph, e.g.
  // "Penjelasan: a. ... b. ... c. ...". Split those markers into readable
  // sections as well as the uppercase A-E format used by other providers.
  const markerPattern = /(^|[.!?;…:]\s+)(?:[•✓✗✔✘☑☒]\s*)?(?:opsi\s+)?([A-E])(?:[.):]\s+|\s+(?=[A-Za-z]))/gim;
  const markers = [...text.matchAll(markerPattern)].map((match) => ({
    start: (match.index ?? 0) + match[1].length,
    bodyStart: (match.index ?? 0) + match[0].length,
    option: match[2].toUpperCase(),
  }));
  const uniqueOptions = new Set(markers.map((marker) => marker.option));
  if (uniqueOptions.size < 3) return null;

  const preamble = text.slice(0, markers[0].start).trim();
  const sections = markers.map((marker, index) => ({
    title: `Opsi ${marker.option}`,
    body: text.slice(marker.bodyStart, markers[index + 1]?.start ?? text.length).trim(),
  })).filter((section) => section.body.length > 0);

  return sections.length >= 3 ? { preamble, sections } : null;
}

/**
 * Menyusun paket latihan adaptif ("Smart Drill") dari PR soal salah + topik terlemah,
 * dengan fallback seimbang TWK/TIU/TKP jika histori pemain masih baru.
 */
export function buildSmartDrillSelection(
  playableQuestions: Question[],
  opts?: {
    wrongIds?: string[];
    dueIds?: string[];
    mastery?: TopicBreakdownItem[];
    limit?: number;
  }
): SmartDrillPlan {
  const limit = Math.max(1, opts?.limit ?? 10);
  const wrongIds = opts?.wrongIds ?? loadWrongHistoryIds();
  const dueIds = opts?.dueIds ?? (opts?.wrongIds ? [] : getDueReviewQueueIds({ includeBookmarked: false }));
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
  for (const id of dueIds) {
    if (picked.length >= limit) break;
    const q = byId.get(id);
    if (q) {
      pushUnique(q);
      remediationCount += 1;
    }
  }

  for (let i = wrongIds.length - 1; i >= 0 && picked.length < limit; i--) {
    const q = byId.get(wrongIds[i]);
    if (q && !pickedSet.has(q.id)) {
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

/**
 * Mengambil maksimal N topik prioritas terlemah yang diperkaya hitungan soal jatuh tempo SRS.
 */
export function getTopPriorityTopics(
  mastery: TopicBreakdownItem[],
  queue: ReviewQueueItem[],
  questionsById: Map<string, Question>,
  limit = 3
): PriorityTopicItem[] {
  const dueByTopic = new Map<string, number>();
  const now = Date.now();
  for (const item of queue) {
    if (item.dueAt > now) continue;
    const q = questionsById.get(item.questionId);
    if (!q) continue;
    const lbl = formatSubkategori(q.subkategori) || q.kategori;
    const key = `${q.kategori}::${lbl}`;
    dueByTopic.set(key, (dueByTopic.get(key) ?? 0) + 1);
  }

  return [...mastery]
    .map((m) => ({
      ...m,
      dueCount: dueByTopic.get(m.key) ?? 0,
    }))
    .sort((a, b) => {
      if (a.accuracyPct !== b.accuracyPct) return a.accuracyPct - b.accuracyPct;
      if (b.dueCount !== a.dueCount) return b.dueCount - a.dueCount;
      if (b.needsReviewCount !== a.needsReviewCount) return b.needsReviewCount - a.needsReviewCount;
      return b.total - a.total;
    })
    .slice(0, Math.max(1, limit));
}

/**
 * Menghitung meteran kesiapan Passing Grade SKD BKN per pilar berdasarkan sesi Tryout terbaru
 * atau estimasi proporsional dari akurasi Ruang Belajar.
 */
export function computePassingGradeReadiness(params: {
  mastery: TopicBreakdownItem[];
  latestTryout?: TryoutSesiRingkas | null;
  formasi?: Formasi;
}): PassingGradeReadiness {
  const formasi: Formasi = params.formasi ?? params.latestTryout?.formasi ?? 'umum';
  const rule = FORMASI_PASSING_RULES[formasi];
  const rawLatest = params.latestTryout ?? null;
  const latest =
    rawLatest && (!rawLatest.mode || isSkdTryoutMode(rawLatest.mode)) ? rawLatest : null;
  const comp = latest ? TRYOUT_MODE_INFO[latest.mode ?? 'full'].composition : null;

  let usedTryout = false;
  let usedEstimasi = false;

  const thresholdMap: Record<Kategori, number | null> = {
    TWK: rule.twkMin,
    TIU: rule.tiuMin,
    TKP: rule.tkpMin,
  };

  const pilars: PilarReadinessItem[] = (['TWK', 'TIU', 'TKP'] as const).map((kat) => {
    const maxSkor = MAX_SKOR[kat];
    const threshold = thresholdMap[kat];

    const rawTryoutSkor =
      latest && comp && comp[kat] > 0
        ? kat === 'TWK'
          ? latest.skorTWK
          : kat === 'TIU'
            ? latest.skorTIU
            : latest.skorTKP
        : null;

    if (rawTryoutSkor !== null && comp) {
      usedTryout = true;
      const modeMax = comp[kat] * 5;
      const scaledScore = modeMax > 0 ? Math.min(maxSkor, Math.round((rawTryoutSkor / modeMax) * maxSkor)) : 0;
      const met = threshold === null || scaledScore >= threshold;
      return {
        kategori: kat,
        score: scaledScore,
        maxSkor,
        threshold,
        pct: Math.round((scaledScore / maxSkor) * 100),
        met,
        hasData: true,
      };
    }

    const masteryItems = params.mastery.filter((m) => m.kategori === kat);
    const total = masteryItems.reduce((s, m) => s + m.total, 0);
    const perfect = masteryItems.reduce((s, m) => s + m.perfectCount, 0);
    if (total > 0) {
      usedEstimasi = true;
      const ratio = perfect / total;
      const estScore = Math.round(ratio * maxSkor);
      const met = threshold === null || estScore >= threshold;
      return {
        kategori: kat,
        score: estScore,
        maxSkor,
        threshold,
        pct: Math.round((estScore / maxSkor) * 100),
        met,
        hasData: true,
      };
    }

    return {
      kategori: kat,
      score: 0,
      maxSkor,
      threshold,
      pct: 0,
      met: false,
      hasData: false,
    };
  });

  const totalScore = pilars.reduce((s, p) => s + p.score, 0);
  const allHaveData = pilars.every((p) => p.hasData);
  const totalThreshold = rule.totalMin;
  const overallReady =
    allHaveData &&
    pilars.every((p) => p.threshold === null || p.met) &&
    (totalThreshold === null || totalScore >= totalThreshold);

  return {
    formasi,
    formasiLabel: rule.label,
    ruleSummary: rule.summary,
    source: usedTryout ? 'tryout' : usedEstimasi ? 'estimasi' : 'kosong',
    pilars,
    totalScore,
    totalMax: MAX_SKOR.TOTAL,
    totalThreshold,
    overallReady,
  };
}
