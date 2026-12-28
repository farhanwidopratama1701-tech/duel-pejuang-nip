import fs from 'node:fs';
import path from 'node:path';
import questionsData from '@/data/questions.json';
import curatedSkdIds from '@/data/skd-curated-ids.json';
import extraTracksData from '@/data/extraTracks.json';
import { isPlayableQuestion } from '@/lib/gameLogic';
import { createQuestionBankVersion } from '@/lib/questionBankVersion';
import {
  computeSkdSourceStockMatrix,
  evaluateTryoutSessionScores,
  inferPackSlugsFromQuestionIds,
  selectMultiTrackQuestions,
  selectSkdQuestionsBySource,
} from '@/lib/tryoutLogic';
import { isValidAkbarEditionKey, selectAkbarExamQuestions } from '@/lib/tryoutAkbar';
import {
  getPackSlugsForTryoutMode,
  isSkdTryoutMode,
  isValidTryoutMode,
  type TryoutFocusCluster,
  type TryoutMode,
  type TryoutQuestion,
  type TryoutSectionScore,
  type TryoutSourcePool,
  type TryoutSourceSelection,
  type TryoutSourceShortage,
  type TryoutSourceStockMatrix,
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

const QUESTION_MAP = new Map<string, Question>();
const CURATED_SKD_IDS = new Set<string>(curatedSkdIds);
const PLAYABLE_QUESTIONS: Question[] = [];
const PLAYABLE_BY_PACK: Record<QuestionPackSlug, Question[]> = {
  twk: [],
  tiu: [],
  tkp: [],
};

for (const q of questionsData as Question[]) {
  QUESTION_MAP.set(q.id, q);
  if (CURATED_SKD_IDS.has(q.id) && isPlayableQuestion(q)) {
    PLAYABLE_QUESTIONS.push(q);
    if (q.kategori === 'TWK') PLAYABLE_BY_PACK.twk.push(q);
    else if (q.kategori === 'TIU') PLAYABLE_BY_PACK.tiu.push(q);
    else if (q.kategori === 'TKP') PLAYABLE_BY_PACK.tkp.push(q);
  }
}

const EXTRA_TRACK_QUESTIONS: Question[] = [];
const EXTRA_BY_MODULE = new Map<string, Question[]>();
const IRIT_TECH_QUESTIONS: Question[] = [];

for (const raw of extraTracksData as Question[]) {
  if (!isPlayableQuestion(raw)) continue;
  EXTRA_TRACK_QUESTIONS.push(raw);
  if (!QUESTION_MAP.has(raw.id)) {
    QUESTION_MAP.set(raw.id, raw);
  }
  if (raw.moduleSlug) {
    const bucket = EXTRA_BY_MODULE.get(raw.moduleSlug) ?? [];
    bucket.push(raw);
    EXTRA_BY_MODULE.set(raw.moduleSlug, bucket);
  }
}

// Muat bank sumber SKB Prakom Irit Tech ID secara terpisah agar TIDAK pernah
// masuk ke pool SKD atau pool default SKB Kekomputeran, namun tetap bisa
// dipilih secara eksplisit, dinilai otoritatif, dan dibahas via server API.
try {
  const iritPath = path.resolve(process.cwd(), 'public', 'data', 'source-packs', 'irit-tech-id-skb-prakom.json');
  if (fs.existsSync(iritPath)) {
    const rawIrit = JSON.parse(fs.readFileSync(iritPath, 'utf8')) as Question[];
    if (Array.isArray(rawIrit)) {
      for (const q of rawIrit) {
        if (!isPlayableQuestion(q)) continue;
        IRIT_TECH_QUESTIONS.push(q);
        if (!QUESTION_MAP.has(q.id)) {
          QUESTION_MAP.set(q.id, q);
        }
      }
    }
  }
} catch {
  // Biarkan IRIT_TECH_QUESTIONS kosong bila file sumber tidak ada.
}

const VALID_PACK_SLUGS = new Set([
  'twk',
  'tiu',
  'tkp',
  'pppk-manajerial',
  'pppk-sosiokultural',
  'pppk-wawancara',
  'pppk-teknis-pendidikan',
  'pppk-teknis-kesehatan',
  'pppk-teknis-administrasi',
  'skb-psikotes',
  'skb-matstat',
  'skb-komputer',
  'skb-hayat',
  'skb-sosbud',
  'stan-tpa',
  'stan-tbi',
  'stis-math',
  'irit-tech-id-skb-prakom',
]);

const MAX_CACHED_SERVER_PACKS = 8;
const SERVER_PACK_CACHE = new Map<string, Question[]>();
const SERVER_PACK_BY_ID = new Map<string, Map<string, Question>>();

function storeServerPackCache(slug: string, list: Question[]): Question[] {
  if (SERVER_PACK_CACHE.has(slug)) {
    SERVER_PACK_CACHE.delete(slug);
    SERVER_PACK_BY_ID.delete(slug);
  } else if (SERVER_PACK_CACHE.size >= MAX_CACHED_SERVER_PACKS) {
    const oldestKey = SERVER_PACK_CACHE.keys().next().value;
    if (oldestKey) {
      SERVER_PACK_CACHE.delete(oldestKey);
      SERVER_PACK_BY_ID.delete(oldestKey);
    }
  }
  const byId = new Map<string, Question>();
  for (const q of list) byId.set(q.id, q);
  SERVER_PACK_CACHE.set(slug, list);
  SERVER_PACK_BY_ID.set(slug, byId);
  return list;
}

function getFallbackPackQuestions(slug: string): Question[] {
  if (slug === 'irit-tech-id-skb-prakom') {
    return IRIT_TECH_QUESTIONS;
  }
  if (slug === 'twk' || slug === 'tiu' || slug === 'tkp') {
    return PLAYABLE_BY_PACK[slug];
  }
  return EXTRA_BY_MODULE.get(slug) ?? [];
}

function readPackFromDiskSync(slug: string): Question[] | null {
  if (slug === 'irit-tech-id-skb-prakom') {
    return IRIT_TECH_QUESTIONS.length > 0 ? IRIT_TECH_QUESTIONS : null;
  }
  if (!VALID_PACK_SLUGS.has(slug)) return null;
  const cached = SERVER_PACK_CACHE.get(slug);
  if (cached) return cached;
  try {
    const filePath = path.resolve(process.cwd(), 'public', 'data', 'packs', `${slug}.json`);
    if (!fs.existsSync(filePath)) return null;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Question[];
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const playable = parsed.filter(isPlayableQuestion);
    if (playable.length === 0) return null;
    return storeServerPackCache(slug, playable);
  } catch {
    return null;
  }
}

async function fetchPackFromRequestOrigin(slug: string, req?: Request): Promise<Question[] | null> {
  if (!VALID_PACK_SLUGS.has(slug) || !req) return null;
  try {
    const targetUrl = new URL(`/data/packs/${encodeURIComponent(slug)}.json`, req.url).toString();
    const headers: Record<string, string> = {};
    const cookie = req.headers.get('cookie');
    const bypass = req.headers.get('x-vercel-protection-bypass');
    if (cookie) headers.cookie = cookie;
    if (bypass) headers['x-vercel-protection-bypass'] = bypass;

    const res = await fetch(targetUrl, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return null;
    const parsed = (await res.json()) as Question[];
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const playable = parsed.filter(isPlayableQuestion);
    if (playable.length === 0) return null;
    return storeServerPackCache(slug, playable);
  } catch {
    return null;
  }
}

export async function loadServerPackQuestions(slug: string, req?: Request): Promise<Question[]> {
  const fromDisk = readPackFromDiskSync(slug);
  if (fromDisk) return fromDisk;
  const fromCdn = await fetchPackFromRequestOrigin(slug, req);
  if (fromCdn) return fromCdn;
  return getFallbackPackQuestions(slug);
}

function getServerQuestionFromLoadedPacks(id: string): Question | undefined {
  for (const byId of SERVER_PACK_BY_ID.values()) {
    const hit = byId.get(id);
    if (hit) return hit;
  }
  return QUESTION_MAP.get(id);
}

const QUESTION_BANK_VERSION = createQuestionBankVersion([
  ...PLAYABLE_QUESTIONS,
  ...EXTRA_TRACK_QUESTIONS,
]);

export function getPlayableQuestionBank(): Question[] {
  return PLAYABLE_QUESTIONS;
}

export function getIritTechQuestions(): Question[] {
  return IRIT_TECH_QUESTIONS;
}

export function getSkdSourceStockMatrix(): TryoutSourceStockMatrix {
  return computeSkdSourceStockMatrix(
    PLAYABLE_QUESTIONS.map((q) => ({
      id: q.id,
      kategori: q.kategori,
      sourceCollection: q.source?.collectionId,
    })),
    IRIT_TECH_QUESTIONS.length
  );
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
    ...(q.imageSrc ? { imageSrc: q.imageSrc } : {}),
    ...(q.imageAlt ? { imageAlt: q.imageAlt } : {}),
    ...(q.examTrack ? { examTrack: q.examTrack } : {}),
    ...(q.moduleSlug ? { moduleSlug: q.moduleSlug } : {}),
    ...(q.scoreScale ? { scoreScale: q.scoreScale } : {}),
    ...(q.source?.collectionId ? { sourceCollection: q.source.collectionId } : {}),
    ...(q.source?.collectionName ? { sourceCollectionName: q.source.collectionName } : {}),
  };
}

export interface ReviewAnswerKeyPayload {
  jawaban: string | null;
  pembahasan: string;
  tkpScores: Question['tkpScores'];
}

export { isValidTryoutMode };

function selectExamFromLoadedPool(
  pool: readonly Question[],
  usedIds: Set<string>,
  mode: TryoutMode,
  focusCluster: TryoutFocusCluster,
  akbarEdition?: string,
  sourcePool: TryoutSourcePool = 'all',
  sourceSelection?: TryoutSourceSelection
): {
  selected: TryoutQuestion[];
  resetCategories: Kategori[];
  shortages: TryoutSourceShortage[];
} {
  if (akbarEdition && isValidAkbarEditionKey(akbarEdition)) {
    const skdPool = pool.filter((q) => CURATED_SKD_IDS.has(q.id));
    return {
      selected: selectAkbarExamQuestions(skdPool, akbarEdition).map((raw) =>
        sanitizeQuestionForExam(raw as Question)
      ),
      resetCategories: [],
      shortages: [],
    };
  }

  if (!isSkdTryoutMode(mode)) {
    const useIritOnly =
      mode === 'skb-prakom-irittech' || (mode === 'skb-komputer' && sourcePool === 'irittech');
    const filteredPool = useIritOnly
      ? IRIT_TECH_QUESTIONS
      : pool.filter((q) => q.source?.collectionId !== 'irit-tech-id-skb-prakom');
    const mappedPool = filteredPool.map((q) => ({
      ...q,
      sourceCollection: q.source?.collectionId,
    }));
    const multi = selectMultiTrackQuestions(mappedPool, mode, { usedIds });
    return {
      selected: multi.picked.map((raw) => sanitizeQuestionForExam(raw as Question)),
      resetCategories: [],
      shortages: [],
    };
  }

  const skdPool = pool.filter(
    (q) => !q.moduleSlug || q.moduleSlug === 'twk' || q.moduleSlug === 'tiu' || q.moduleSlug === 'tkp'
  );
  const { picked, resetCategories, shortages } = selectSkdQuestionsBySource(
    skdPool.filter((q) => CURATED_SKD_IDS.has(q.id)).map((q) => ({
      ...q,
      sourceCollection: q.source?.collectionId,
    })),
    mode, focusCluster, sourcePool, sourceSelection, usedIds
  );
  return {
    selected: picked.map(sanitizeQuestionForExam),
    resetCategories,
    shortages,
  };
}

export function selectExamQuestionsFromServer(
  usedIds: Set<string> = new Set(),
  mode: TryoutMode = 'full',
  focusCluster: TryoutFocusCluster = 'all',
  akbarEdition?: string
): {
  selected: TryoutQuestion[];
  resetCategories: Kategori[];
  shortages: TryoutSourceShortage[];
} {
  const effectiveMode: TryoutMode = akbarEdition ? 'full' : mode;
  const pool = getPackSlugsForTryoutMode(effectiveMode).flatMap(
    (slug) => readPackFromDiskSync(slug) ?? getFallbackPackQuestions(slug)
  );
  return selectExamFromLoadedPool(pool, usedIds, effectiveMode, focusCluster, akbarEdition);
}

export async function selectExamQuestionsFromServerAsync(
  usedIds: Set<string> = new Set(),
  mode: TryoutMode = 'full',
  focusCluster: TryoutFocusCluster = 'all',
  akbarEdition?: string,
  req?: Request,
  sourcePool: TryoutSourcePool = 'all',
  sourceSelection?: TryoutSourceSelection
): Promise<{
  selected: TryoutQuestion[];
  resetCategories: Kategori[];
  shortages: TryoutSourceShortage[];
}> {
  const effectiveMode: TryoutMode = akbarEdition ? 'full' : mode;
  if (isSkdTryoutMode(effectiveMode)) {
    return selectExamFromLoadedPool(
      PLAYABLE_QUESTIONS, usedIds, effectiveMode, focusCluster, akbarEdition, sourcePool, sourceSelection
    );
  }
  if (effectiveMode === 'skb-prakom-irittech' || (effectiveMode === 'skb-komputer' && sourcePool === 'irittech')) {
    return selectExamFromLoadedPool(
      IRIT_TECH_QUESTIONS, usedIds, effectiveMode, focusCluster, akbarEdition, sourcePool, sourceSelection
    );
  }
  const slugs = getPackSlugsForTryoutMode(effectiveMode);
  const packLists = await Promise.all(slugs.map((slug) => loadServerPackQuestions(slug, req)));
  return selectExamFromLoadedPool(
    packLists.flat(),
    usedIds,
    effectiveMode,
    focusCluster,
    akbarEdition,
    sourcePool,
    sourceSelection
  );
}

function ensureSyncPacksLoadedForIds(questionIds: readonly string[], modeHint?: TryoutMode): void {
  const hasMissing = questionIds.some((id) => !getServerQuestionFromLoadedPacks(id));
  if (!hasMissing) return;
  for (const slug of inferPackSlugsFromQuestionIds(questionIds, modeHint)) {
    readPackFromDiskSync(slug);
  }
}

export function getReviewKeysForQuestionIds(
  questionIds: readonly string[],
  modeHint?: TryoutMode
): Record<string, ReviewAnswerKeyPayload> {
  ensureSyncPacksLoadedForIds(questionIds, modeHint);
  const keys: Record<string, ReviewAnswerKeyPayload> = {};
  for (const id of questionIds) {
    const q = getServerQuestionFromLoadedPacks(id);
    if (!q) continue;
    keys[id] = {
      jawaban: q.jawaban,
      pembahasan: q.pembahasan,
      tkpScores: q.tkpScores,
    };
  }
  return keys;
}

export async function getReviewKeysForQuestionIdsAsync(
  questionIds: readonly string[],
  modeHint?: TryoutMode,
  req?: Request
): Promise<Record<string, ReviewAnswerKeyPayload>> {
  const hasMissing = questionIds.some((id) => !getServerQuestionFromLoadedPacks(id));
  if (hasMissing) {
    const slugs = inferPackSlugsFromQuestionIds(questionIds, modeHint);
    await Promise.all(slugs.map((slug) => loadServerPackQuestions(slug, req)));
  }
  return getReviewKeysForQuestionIds(questionIds, modeHint);
}

export function getServerQuestion(id: string): Question | undefined {
  return getServerQuestionFromLoadedPacks(id);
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
  sectionBreakdown?: TryoutSectionScore[];
  passingRuleLabel?: string;
  sanitizedAnswers: TryoutAnswerInput[];
}

export function scoreTryoutAuthoritatively(
  questionIds: unknown,
  rawAnswers: unknown,
  formasi: Formasi = 'umum',
  modeHint?: TryoutMode
): { ok: true; score: AuthoritativeTryoutScore } | { ok: false; error: string } {
  if (!Array.isArray(questionIds) || questionIds.length === 0 || questionIds.length > 160) {
    return { ok: false, error: 'Daftar ID soal tryout tidak valid.' };
  }

  const validStringIds: string[] = [];
  const seenQids = new Set<string>();
  for (const rawId of questionIds) {
    if (typeof rawId !== 'string' || seenQids.has(rawId)) {
      return { ok: false, error: 'Terdapat ID soal duplikat atau tidak valid.' };
    }
    seenQids.add(rawId);
    validStringIds.push(rawId);
  }

  ensureSyncPacksLoadedForIds(validStringIds, modeHint);

  const resolvedQuestions: TryoutQuestion[] = [];
  for (const id of validStringIds) {
    const q = getServerQuestionFromLoadedPacks(id);
    if (!q || !isPlayableQuestion(q)) {
      return { ok: false, error: `Soal "${id}" tidak ditemukan atau tidak valid.` };
    }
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

  const sanitizedAnswers: TryoutAnswerInput[] = resolvedQuestions.map((_, idx) => ({
    questionIndex: idx,
    answer: answerByIndex.get(idx) ?? null,
  }));

  const resolvedFormasi: Formasi = isValidFormasi(formasi) ? formasi : 'umum';
  const evaluated = evaluateTryoutSessionScores(resolvedQuestions, answerByIndex, {
    mode: modeHint,
    formasi: resolvedFormasi,
  });

  return {
    ok: true,
    score: {
      ...evaluated,
      sanitizedAnswers,
    },
  };
}

export async function scoreTryoutAuthoritativelyAsync(
  questionIds: unknown,
  rawAnswers: unknown,
  formasi: Formasi = 'umum',
  modeHint?: TryoutMode,
  req?: Request
): Promise<{ ok: true; score: AuthoritativeTryoutScore } | { ok: false; error: string }> {
  if (Array.isArray(questionIds) && questionIds.every((id) => typeof id === 'string')) {
    const hasMissing = questionIds.some((id) => !getServerQuestionFromLoadedPacks(id));
    if (hasMissing) {
      const slugs = inferPackSlugsFromQuestionIds(questionIds, modeHint);
      await Promise.all(slugs.map((slug) => loadServerPackQuestions(slug, req)));
    }
  }
  return scoreTryoutAuthoritatively(questionIds, rawAnswers, formasi, modeHint);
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
