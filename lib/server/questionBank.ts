import fs from 'node:fs';
import path from 'node:path';
import questionsData from '@/data/questions.json';
import extraTracksData from '@/data/extraTracks.json';
import { isPlayableQuestion } from '@/lib/gameLogic';
import {
  evaluateTryoutPassingGrade,
  inferTryoutModeFromCounts,
  selectStratifiedPilarQuestions,
} from '@/lib/tryoutLogic';
import { isValidAkbarEditionKey, selectAkbarExamQuestions } from '@/lib/tryoutAkbar';
import {
  TRYOUT_MODE_INFO,
  type TryoutFocusCluster,
  type TryoutMode,
  type TryoutQuestion,
} from '@/lib/tryoutTypes';
import type {
  Question,
  BotDifficulty,
  ExtraTrackSlug,
  Formasi,
  Kategori,
  QuestionBankManifest,
  QuestionPackSlug,
  StudyCatalogManifest,
} from '@/lib/types';

const VALID_OPTIONS = new Set(['A', 'B', 'C', 'D', 'E']);
const VALID_FORMASI = new Set<Formasi>(['cumlaude', 'umum', 'daerah']);
const VALID_BOT_DIFF = new Set<BotDifficulty>(['magang', 'pns', 'eselon']);
const VALID_TRYOUT_MODE = new Set<TryoutMode>(['full', 'mini', 'twk', 'tiu', 'tkp']);

const QUESTION_MAP = new Map<string, Question>();
const PLAYABLE_QUESTIONS: Question[] = [];
const PLAYABLE_BY_PACK: Record<QuestionPackSlug, Question[]> = {
  twk: [],
  tiu: [],
  tkp: [],
};

for (const q of questionsData as Question[]) {
  QUESTION_MAP.set(q.id, q);
  if (isPlayableQuestion(q)) {
    PLAYABLE_QUESTIONS.push(q);
    if (q.kategori === 'TWK') PLAYABLE_BY_PACK.twk.push(q);
    else if (q.kategori === 'TIU') PLAYABLE_BY_PACK.tiu.push(q);
    else if (q.kategori === 'TKP') PLAYABLE_BY_PACK.tkp.push(q);
  }
}

const EXTRA_TRACK_QUESTIONS: Question[] = [];
const EXTRA_BY_MODULE = new Map<string, Question[]>();

for (const raw of extraTracksData as Question[]) {
  if (!isPlayableQuestion(raw)) continue;
  EXTRA_TRACK_QUESTIONS.push(raw);
  if (raw.moduleSlug) {
    const bucket = EXTRA_BY_MODULE.get(raw.moduleSlug) ?? [];
    bucket.push(raw);
    EXTRA_BY_MODULE.set(raw.moduleSlug, bucket);
  }
}

const QUESTION_BANK_VERSION = `skd-${PLAYABLE_QUESTIONS.length}-${PLAYABLE_BY_PACK.twk.length}-${PLAYABLE_BY_PACK.tiu.length}-${PLAYABLE_BY_PACK.tkp.length}-ext-${EXTRA_TRACK_QUESTIONS.length}`;

export function getPlayableQuestionBank(): Question[] {
  return PLAYABLE_QUESTIONS;
}

export function getExtraTrackQuestions(moduleSlug?: ExtraTrackSlug | string): Question[] {
  if (!moduleSlug) return EXTRA_TRACK_QUESTIONS;
  return EXTRA_BY_MODULE.get(moduleSlug) ?? [];
}

export function getExtraTrackCountsByModule(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const [slug, list] of EXTRA_BY_MODULE.entries()) {
    counts[slug] = list.length;
  }
  return counts;
}

export function getPlayableQuestionsByPack(pack: QuestionPackSlug): Question[] {
  return PLAYABLE_BY_PACK[pack] ?? [];
}

let cachedStudyManifest: StudyCatalogManifest | null | undefined;

/**
 * Baca manifest katalog sharded 17 x 5.000 soal dari public/data/catalog-manifest.json (~123 KB)
 * agar halaman SSR menampilkan statistik 85.000 soal tanpa menahan seluruh 17 shard di memori server.
 */
export function getStudyCatalogManifest(): StudyCatalogManifest | null {
  if (cachedStudyManifest !== undefined) {
    return cachedStudyManifest;
  }
  try {
    const manifestPath = path.resolve(process.cwd(), 'public', 'data', 'catalog-manifest.json');
    if (!fs.existsSync(manifestPath)) {
      cachedStudyManifest = null;
      return null;
    }
    const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as StudyCatalogManifest;
    cachedStudyManifest = parsed?.ok ? parsed : null;
  } catch {
    cachedStudyManifest = null;
  }
  return cachedStudyManifest;
}

export function getStudyModuleCount(slug: string): number {
  const man = getStudyCatalogManifest();
  if (man?.modules && typeof man.modules[slug] === 'number') {
    return man.modules[slug];
  }
  if (slug === 'twk' || slug === 'tiu' || slug === 'tkp') {
    return PLAYABLE_BY_PACK[slug].length;
  }
  return EXTRA_BY_MODULE.get(slug)?.length ?? 0;
}

export function getQuestionBankManifest(): QuestionBankManifest {
  return {
    ok: true,
    version: QUESTION_BANK_VERSION,
    total: PLAYABLE_QUESTIONS.length,
    counts: {
      TWK: PLAYABLE_BY_PACK.twk.length,
      TIU: PLAYABLE_BY_PACK.tiu.length,
      TKP: PLAYABLE_BY_PACK.tkp.length,
    },
    packs: ['twk', 'tiu', 'tkp'],
  };
}

export function sanitizeQuestionForExam(q: Question): TryoutQuestion {
  return {
    id: q.id,
    kategori: q.kategori as TryoutQuestion['kategori'],
    subkategori: q.subkategori,
    pertanyaan: q.pertanyaan,
    pilihan: q.pilihan,
    jawaban: null,
    pembahasan: '',
    tkpScores: null,
  };
}

export interface ReviewAnswerKeyPayload {
  jawaban: string | null;
  pembahasan: string;
  tkpScores: Question['tkpScores'];
}

export function isValidTryoutMode(value: unknown): value is TryoutMode {
  return typeof value === 'string' && VALID_TRYOUT_MODE.has(value as TryoutMode);
}

export function selectExamQuestionsFromServer(
  usedIds: Set<string> = new Set(),
  mode: TryoutMode = 'full',
  focusCluster: TryoutFocusCluster = 'all',
  akbarEdition?: string
): {
  selected: TryoutQuestion[];
  resetCategories: Kategori[];
} {
  if (akbarEdition && isValidAkbarEditionKey(akbarEdition)) {
    return {
      selected: selectAkbarExamQuestions(PLAYABLE_QUESTIONS, akbarEdition).map((raw) =>
        sanitizeQuestionForExam(raw as Question)
      ),
      resetCategories: [],
    };
  }

  const resetCategories: Kategori[] = [];
  const composition = (TRYOUT_MODE_INFO[mode] ?? TRYOUT_MODE_INFO.full).composition;

  const pickPilar = (kat: Kategori, count: number): TryoutQuestion[] => {
    if (count <= 0) return [];
    const { picked, usedReset } = selectStratifiedPilarQuestions(PLAYABLE_QUESTIONS, kat, count, {
      usedIds,
      focusCluster,
    });
    if (usedReset) resetCategories.push(kat);
    return picked.map((raw) => sanitizeQuestionForExam(raw as Question));
  };

  const twk = pickPilar('TWK', composition.TWK);
  const tiu = pickPilar('TIU', composition.TIU);
  const tkp = pickPilar('TKP', composition.TKP);

  return {
    selected: [...twk, ...tiu, ...tkp],
    resetCategories,
  };
}

export function getReviewKeysForQuestionIds(
  questionIds: readonly string[]
): Record<string, ReviewAnswerKeyPayload> {
  const keys: Record<string, ReviewAnswerKeyPayload> = {};
  for (const id of questionIds) {
    const q = QUESTION_MAP.get(id);
    if (!q) continue;
    keys[id] = {
      jawaban: q.jawaban,
      pembahasan: q.pembahasan,
      tkpScores: q.tkpScores,
    };
  }
  return keys;
}

export function getServerQuestion(id: string): Question | undefined {
  return QUESTION_MAP.get(id);
}

export function isValidFormasi(value: unknown): value is Formasi {
  return typeof value === 'string' && VALID_FORMASI.has(value as Formasi);
}

export function isValidBotDifficulty(value: unknown): value is BotDifficulty {
  return typeof value === 'string' && VALID_BOT_DIFF.has(value as BotDifficulty);
}

export interface TryoutAnswerInput {
  questionIndex: number;
  answer: string | null;
}

export interface AuthoritativeTryoutScore {
  skorTWK: number;
  skorTIU: number;
  skorTKP: number;
  skorTotal: number;
  maxTWK: number;
  maxTIU: number;
  maxTKP: number;
  totalMaxSkor: number;
  passingGradeTWK: number | null;
  passingGradeTIU: number | null;
  passingGradeTKP: number | null;
  passingGradeTotal: number | null;
  lulusTWK: boolean;
  lulusTIU: boolean;
  lulusTKP: boolean;
  lulusTotal: boolean;
  lulusSemua: boolean;
  mode: TryoutMode;
  formasi: Formasi;
  totalBenar: number;
  totalSalah: number;
  totalKosong: number;
  sanitizedAnswers: TryoutAnswerInput[];
}

export function scoreTryoutAuthoritatively(
  questionIds: unknown,
  rawAnswers: unknown,
  formasi: Formasi = 'umum'
): { ok: true; score: AuthoritativeTryoutScore } | { ok: false; error: string } {
  if (!Array.isArray(questionIds) || questionIds.length === 0 || questionIds.length > 150) {
    return { ok: false, error: 'Daftar ID soal tryout tidak valid.' };
  }

  const seenQids = new Set<string>();
  const resolvedQuestions: Question[] = [];
  for (const rawId of questionIds) {
    if (typeof rawId !== 'string' || seenQids.has(rawId)) {
      return { ok: false, error: 'Terdapat ID soal duplikat atau tidak valid.' };
    }
    const q = QUESTION_MAP.get(rawId);
    if (!q || !isPlayableQuestion(q)) {
      return { ok: false, error: `Soal "${String(rawId)}" tidak ditemukan atau tidak valid.` };
    }
    seenQids.add(rawId);
    resolvedQuestions.push(q);
  }

  const answerByIndex = new Map<number, string | null>();
  if (Array.isArray(rawAnswers)) {
    for (const item of rawAnswers) {
      if (!item || typeof item !== 'object') continue;
      const idx = (item as { questionIndex?: unknown }).questionIndex;
      const ans = (item as { answer?: unknown }).answer;
      if (typeof idx !== 'number' || !Number.isInteger(idx) || idx < 0 || idx >= resolvedQuestions.length) {
        continue;
      }
      if (ans === null || ans === undefined) {
        answerByIndex.set(idx, null);
      } else if (typeof ans === 'string' && VALID_OPTIONS.has(ans)) {
        answerByIndex.set(idx, ans);
      }
    }
  }

  let skorTWK = 0;
  let skorTIU = 0;
  let skorTKP = 0;
  let totalBenar = 0;
  let totalSalah = 0;
  let totalKosong = 0;
  let countTWK = 0;
  let countTIU = 0;
  let countTKP = 0;

  const sanitizedAnswers: TryoutAnswerInput[] = resolvedQuestions.map((q, idx) => {
    const chosen = answerByIndex.get(idx) ?? null;
    if (q.kategori === 'TWK') countTWK += 1;
    else if (q.kategori === 'TIU') countTIU += 1;
    else countTKP += 1;

    if (!chosen) {
      totalKosong += 1;
    } else if (q.kategori === 'TKP' && q.tkpScores) {
      const pts = q.tkpScores[chosen as 'A' | 'B' | 'C' | 'D' | 'E'] ?? 1;
      skorTKP += pts;
      totalBenar += 1;
    } else {
      const correct = chosen === q.jawaban;
      const pts = correct ? 5 : 0;
      if (q.kategori === 'TWK') skorTWK += pts;
      else if (q.kategori === 'TIU') skorTIU += pts;
      else skorTKP += pts;

      if (correct) totalBenar += 1;
      else totalSalah += 1;
    }

    return { questionIndex: idx, answer: chosen };
  });

  const skorTotal = skorTWK + skorTIU + skorTKP;
  const resolvedFormasi: Formasi = isValidFormasi(formasi) ? formasi : 'umum';
  const mode = inferTryoutModeFromCounts(countTWK, countTIU, countTKP);
  const evaluation = evaluateTryoutPassingGrade({
    skorTWK,
    skorTIU,
    skorTKP,
    countTWK,
    countTIU,
    countTKP,
    formasi: resolvedFormasi,
  });

  return {
    ok: true,
    score: {
      skorTWK,
      skorTIU,
      skorTKP,
      skorTotal,
      maxTWK: evaluation.maxTWK,
      maxTIU: evaluation.maxTIU,
      maxTKP: evaluation.maxTKP,
      totalMaxSkor: evaluation.totalMaxSkor,
      passingGradeTWK: evaluation.passingGradeTWK,
      passingGradeTIU: evaluation.passingGradeTIU,
      passingGradeTKP: evaluation.passingGradeTKP,
      passingGradeTotal: evaluation.passingGradeTotal,
      lulusTWK: evaluation.lulusTWK,
      lulusTIU: evaluation.lulusTIU,
      lulusTKP: evaluation.lulusTKP,
      lulusTotal: evaluation.lulusTotal,
      lulusSemua: evaluation.lulusSemua,
      mode,
      formasi: resolvedFormasi,
      totalBenar,
      totalSalah,
      totalKosong,
      sanitizedAnswers,
    },
  };
}

export interface DuelAnswerProofItem {
  questionId: string;
  chosen: string | null;
}

/**
 * Validasi riwayat jawaban duel di server terhadap bank soal asli.
 * Mencegah klaim menang Bot tanpa menjawab satu soal pun yang benar di arena.
 */
export function verifyDuelAnswers(
  rawProof: unknown
): { ok: true; totalRounds: number; verifiedCorrect: number } | { ok: false; error: string } {
  if (rawProof === undefined || rawProof === null) {
    return { ok: true, totalRounds: 0, verifiedCorrect: 0 };
  }
  if (!Array.isArray(rawProof) || rawProof.length > 40) {
    return { ok: false, error: 'Riwayat jawaban duel tidak valid.' };
  }

  let verifiedCorrect = 0;
  for (const row of rawProof) {
    if (!row || typeof row !== 'object') {
      return { ok: false, error: 'Format riwayat duel rusak.' };
    }
    const qid = (row as { questionId?: unknown }).questionId;
    const chosen = (row as { chosen?: unknown }).chosen;
    if (typeof qid !== 'string') {
      return { ok: false, error: 'ID soal pada riwayat duel tidak valid.' };
    }
    const q = QUESTION_MAP.get(qid);
    if (!q || !isPlayableQuestion(q)) {
      return { ok: false, error: 'Soal pada riwayat duel tidak dikenal.' };
    }
    if (chosen !== null && chosen !== undefined) {
      if (typeof chosen !== 'string' || !VALID_OPTIONS.has(chosen)) {
        return { ok: false, error: 'Opsi jawaban duel tidak valid.' };
      }
      if (q.kategori === 'TKP' && q.tkpScores) {
        if ((q.tkpScores[chosen as 'A' | 'B' | 'C' | 'D' | 'E'] ?? 0) >= 4) {
          verifiedCorrect += 1;
        }
      } else if (chosen === q.jawaban) {
        verifiedCorrect += 1;
      }
    }
  }

  return { ok: true, totalRounds: rawProof.length, verifiedCorrect };
}
