import {
  TryoutQuestion,
  TryoutResult,
  TryoutMode,
  TryoutFocusCluster,
  TryoutSourcePool,
  TryoutSourceSelection,
  TryoutSectionScore,
  TRYOUT_FOCUS_BY_MODE,
  AnswerSlot,
  PASSING_GRADE,
  SOAL_COMPOSITION,
  TRYOUT_MODE_INFO,
  FORMASI_PASSING_RULES,
  TryoutSesiRingkas,
  isSkdTryoutMode,
  getPackSlugsForTryoutMode,
} from './tryoutTypes';
import type { Formasi, Kategori } from './types';
import { formatSubkategori, hasWeightedOptionScores, isPlayableQuestion } from './gameLogic';
import { scheduleAccountProgressSync } from './accountProgress';

/** Fisher-Yates unbiased shuffle */
export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getQuestionMaxScore(
  question: Pick<TryoutQuestion, 'kategori' | 'scoreScale' | 'tkpScores'>
): number {
  return question.scoreScale === '1-4' ? 4 : 5;
}

// ── Hitung skor satu soal ──────────────────────────────
export function hitungSkorSoal(
  question: TryoutQuestion,
  jawaban: string | null
): number {
  if (!jawaban) return 0;
  if (hasWeightedOptionScores(question) && question.tkpScores) {
    return question.tkpScores[jawaban as 'A' | 'B' | 'C' | 'D' | 'E'] ?? 0;
  }
  return jawaban === question.jawaban ? 5 : 0;
}

export interface PassingEvaluationInput {
  skorTWK: number;
  skorTIU: number;
  skorTKP: number;
  countTWK: number;
  countTIU: number;
  countTKP: number;
  formasi?: Formasi;
}

export interface PassingEvaluationResult {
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
}

/** Infer TryoutMode when question counts (and optionally moduleSlugs) are known. */
export function inferTryoutModeFromCounts(
  countTWK: number,
  countTIU: number,
  countTKP: number,
  questions?: readonly Pick<TryoutQuestion, 'moduleSlug' | 'kategori'>[]
): TryoutMode {
  if (questions && questions.length > 0) {
    const slugs = new Set(questions.map((q) => q.moduleSlug).filter((s): s is string => Boolean(s)));
    if (slugs.size > 0) {
      if (slugs.has('pppk-teknis-pendidikan')) return 'pppk-pendidikan';
      if (slugs.has('pppk-teknis-kesehatan')) return 'pppk-kesehatan';
      if (slugs.has('pppk-teknis-administrasi')) return 'pppk-administrasi';
      if (slugs.has('pppk-manajerial') && slugs.has('pppk-sosiokultural') && slugs.has('pppk-wawancara')) {
        return 'pppk-mansoswa';
      }
      if (slugs.has('stan-tpa') && slugs.has('stan-tbi')) return 'stan-full';
      const only = Array.from(slugs)[0];
      if (only in TRYOUT_MODE_INFO) {
        return only as TryoutMode;
      }
    }
  }
  if (countTWK === 10 && countTIU === 12 && countTKP === 15) return 'mini';
  if (countTWK > 0 && countTIU === 0 && countTKP === 0) return 'twk';
  if (countTIU > 0 && countTWK === 0 && countTKP === 0) return 'tiu';
  if (countTKP > 0 && countTWK === 0 && countTIU === 0) return 'tkp';
  return 'full';
}

/**
 * Evaluate tryout scores against formasi-specific thresholds scaled proportionally
 * to the actual number of questions per pillar in the session.
 */
export function evaluateTryoutPassingGrade(
  input: PassingEvaluationInput
): PassingEvaluationResult {
  const formasi: Formasi = input.formasi ?? 'umum';
  const rule = FORMASI_PASSING_RULES[formasi] ?? FORMASI_PASSING_RULES.umum;

  const maxTWK = input.countTWK * 5;
  const maxTIU = input.countTIU * 5;
  const maxTKP = input.countTKP * 5;
  const totalMaxSkor = maxTWK + maxTIU + maxTKP;
  const totalCount = input.countTWK + input.countTIU + input.countTKP;
  const skorTotal = input.skorTWK + input.skorTIU + input.skorTKP;

  const passingGradeTWK =
    rule.twkMin !== null && input.countTWK > 0
      ? Math.round((rule.twkMin * input.countTWK) / SOAL_COMPOSITION.TWK)
      : null;
  const passingGradeTIU =
    rule.tiuMin !== null && input.countTIU > 0
      ? Math.round((rule.tiuMin * input.countTIU) / SOAL_COMPOSITION.TIU)
      : null;
  const passingGradeTKP =
    rule.tkpMin !== null && input.countTKP > 0
      ? Math.round((rule.tkpMin * input.countTKP) / SOAL_COMPOSITION.TKP)
      : null;
  const passingGradeTotal =
    rule.totalMin !== null && totalCount > 0
      ? Math.round((rule.totalMin * totalCount) / SOAL_COMPOSITION.TOTAL)
      : null;

  const lulusTWK = passingGradeTWK === null || input.skorTWK >= passingGradeTWK;
  const lulusTIU = passingGradeTIU === null || input.skorTIU >= passingGradeTIU;
  const lulusTKP = passingGradeTKP === null || input.skorTKP >= passingGradeTKP;
  const lulusTotal = passingGradeTotal === null || skorTotal >= passingGradeTotal;
  const lulusSemua = lulusTWK && lulusTIU && lulusTKP && lulusTotal;

  return {
    maxTWK,
    maxTIU,
    maxTKP,
    totalMaxSkor,
    passingGradeTWK,
    passingGradeTIU,
    passingGradeTKP,
    passingGradeTotal,
    lulusTWK,
    lulusTIU,
    lulusTKP,
    lulusTotal,
    lulusSemua,
  };
}

export interface EvaluatedTryoutSummary {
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
}

/**
 * Evaluasi skor & kelulusan otoritatif bersama (dipakai identik oleh client maupun server).
 * Mendukung mode SKD BKN (3 pilar + formasi) serta mode Multi-Track (PPPK 1–4/Teknis, Kedinasan, SKB).
 */
export function evaluateTryoutSessionScores(
  questions: readonly TryoutQuestion[],
  answerByIndex: ReadonlyMap<number, string | null>,
  options?: { mode?: TryoutMode; formasi?: Formasi }
): EvaluatedTryoutSummary {
  let skorTWK = 0;
  let skorTIU = 0;
  let skorTKP = 0;
  let maxTWK = 0;
  let maxTIU = 0;
  let maxTKP = 0;
  let totalBenar = 0;
  let totalSalah = 0;
  let totalKosong = 0;
  let countTWK = 0;
  let countTIU = 0;
  let countTKP = 0;

  const perModuleBucket = new Map<
    string,
    { skor: number; maxSkor: number; count: number }
  >();

  questions.forEach((q, idx) => {
    const qMax = getQuestionMaxScore(q);
    if (q.kategori === 'TWK') {
      countTWK += 1;
      maxTWK += qMax;
    } else if (q.kategori === 'TIU') {
      countTIU += 1;
      maxTIU += qMax;
    } else {
      countTKP += 1;
      maxTKP += qMax;
    }

    const chosen = answerByIndex.get(idx) ?? null;
    let skor = 0;
    if (!chosen) {
      totalKosong += 1;
    } else {
      skor = hitungSkorSoal(q, chosen);
      if (q.kategori === 'TWK') skorTWK += skor;
      else if (q.kategori === 'TIU') skorTIU += skor;
      else skorTKP += skor;

      if (hasWeightedOptionScores(q)) {
        totalBenar += 1;
      } else if (skor > 0) {
        totalBenar += 1;
      } else {
        totalSalah += 1;
      }
    }

    if (q.moduleSlug) {
      const prev = perModuleBucket.get(q.moduleSlug) ?? { skor: 0, maxSkor: 0, count: 0 };
      prev.skor += skor;
      prev.maxSkor += qMax;
      prev.count += 1;
      perModuleBucket.set(q.moduleSlug, prev);
    }
  });

  const skorTotal = skorTWK + skorTIU + skorTKP;
  const formasi: Formasi = options?.formasi ?? 'umum';
  const inferredMode = inferTryoutModeFromCounts(countTWK, countTIU, countTKP, questions);
  const hasNonSkdModule = questions.some(
    (q) =>
      Boolean(q.moduleSlug) &&
      q.moduleSlug !== 'twk' &&
      q.moduleSlug !== 'tiu' &&
      q.moduleSlug !== 'tkp'
  );
  const resolvedMode: TryoutMode = hasNonSkdModule
    ? inferredMode
    : (options?.mode ?? inferredMode);
  const modeCfg = TRYOUT_MODE_INFO[resolvedMode];

  if (isSkdTryoutMode(resolvedMode)) {
    const evaluation = evaluateTryoutPassingGrade({
      skorTWK,
      skorTIU,
      skorTKP,
      countTWK,
      countTIU,
      countTKP,
      formasi,
    });
    return {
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
      mode: resolvedMode,
      formasi,
      totalBenar,
      totalSalah,
      totalKosong,
    };
  }

  const sectionBreakdown: TryoutSectionScore[] = [];
  for (const quota of modeCfg?.moduleQuotas ?? []) {
    const bucket = perModuleBucket.get(quota.packSlug);
    if (!bucket || bucket.count === 0) continue;
    const passingGrade =
      quota.minPct !== null ? Math.round(bucket.maxSkor * quota.minPct) : null;
    const lulus = passingGrade === null || bucket.skor >= passingGrade;
    sectionBreakdown.push({
      key: quota.sectionKey,
      label: quota.label,
      skor: bucket.skor,
      maxSkor: bucket.maxSkor,
      passingGrade,
      lulus,
      questionCount: bucket.count,
      color: quota.color,
    });
  }

  const totalMaxSkor = maxTWK + maxTIU + maxTKP;
  const lulusSemua =
    sectionBreakdown.length > 0
      ? sectionBreakdown.every((sec) => sec.lulus)
      : totalMaxSkor > 0 && skorTotal >= Math.round(totalMaxSkor * 0.6);

  return {
    skorTWK,
    skorTIU,
    skorTKP,
    skorTotal,
    maxTWK,
    maxTIU,
    maxTKP,
    totalMaxSkor,
    passingGradeTWK: null,
    passingGradeTIU: null,
    passingGradeTKP: null,
    passingGradeTotal: null,
    lulusTWK: true,
    lulusTIU: true,
    lulusTKP: true,
    lulusTotal: lulusSemua,
    lulusSemua,
    mode: resolvedMode,
    formasi,
    totalBenar,
    totalSalah,
    totalKosong,
    sectionBreakdown,
    passingRuleLabel: modeCfg?.passingSummary,
  };
}

// ── Hitung hasil lengkap sesi ──────────────────────────
export function hitungHasilSesi(
  questions: TryoutQuestion[],
  answers: AnswerSlot[],
  nickname: string,
  durasiDetik: number,
  sessionId: string,
  options?: { mode?: TryoutMode; formasi?: Formasi }
): TryoutResult {
  const answerByIndex = new Map<number, string | null>();
  for (const slot of answers) {
    answerByIndex.set(slot.questionIndex, slot.answer ?? null);
  }

  const evaluated = evaluateTryoutSessionScores(questions, answerByIndex, options);

  return {
    sessionId,
    nickname,
    tanggal: new Date().toISOString(),
    skorTWK: evaluated.skorTWK,
    skorTIU: evaluated.skorTIU,
    skorTKP: evaluated.skorTKP,
    skorTotal: evaluated.skorTotal,
    maxTWK: evaluated.maxTWK,
    maxTIU: evaluated.maxTIU,
    maxTKP: evaluated.maxTKP,
    lulusTWK: evaluated.lulusTWK,
    lulusTIU: evaluated.lulusTIU,
    lulusTKP: evaluated.lulusTKP,
    lulusSemua: evaluated.lulusSemua,
    mode: evaluated.mode,
    formasi: evaluated.formasi,
    passingGradeTWK: evaluated.passingGradeTWK,
    passingGradeTIU: evaluated.passingGradeTIU,
    passingGradeTKP: evaluated.passingGradeTKP,
    passingGradeTotal: evaluated.passingGradeTotal,
    totalMaxSkor: evaluated.totalMaxSkor,
    lulusTotal: evaluated.lulusTotal,
    sectionBreakdown: evaluated.sectionBreakdown,
    passingRuleLabel: evaluated.passingRuleLabel,
    totalBenar: evaluated.totalBenar,
    totalSalah: evaluated.totalSalah,
    totalKosong: evaluated.totalKosong,
    durasiDetik,
    answers,
    questions,
  };
}

export { PASSING_GRADE };

const VALID_FOCUS_SET = new Set<TryoutFocusCluster>([
  'all',
  'twk_pilar',
  'twk_nasional',
  'twk_integritas_bhs',
  'tiu_numerik',
  'tiu_verbal',
  'tiu_figural',
  'tkp_pelayanan',
  'tkp_profesional',
  'tkp_sosbud',
]);

export function isValidTryoutFocusCluster(value: unknown): value is TryoutFocusCluster {
  return typeof value === 'string' && VALID_FOCUS_SET.has(value as TryoutFocusCluster);
}

/** Memetakan subkategori kanonik ke kluster kisi-kisi resmi BKN per pilar. */
export function classifySubtopicToBlueprint(
  kategori: Kategori,
  subkategori: string
): string {
  const norm = formatSubkategori(subkategori).toLowerCase();
  if (kategori === 'TWK') {
    if (/(bahasa indonesia)/.test(norm)) return 'twk_bahasa';
    if (/(integritas)/.test(norm)) return 'twk_integritas';
    if (/(bela negara)/.test(norm)) return 'twk_bela';
    if (/(nasionalisme|sejarah)/.test(norm)) return 'twk_nasionalisme';
    return 'twk_pilar';
  }
  if (kategori === 'TIU') {
    if (/(figural)/.test(norm)) return 'tiu_figural';
    if (/(analogi|silogisme|analitis|sinonim|antonim)/.test(norm)) return 'tiu_verbal';
    return 'tiu_numerik';
  }
  if (/(pelayanan|jejaring|kepemimpinan)/.test(norm)) return 'tkp_pelayanan';
  if (/(profesional|teknologi|integritas)/.test(norm)) return 'tkp_profesional';
  return 'tkp_sosbud';
}

const BLUEPRINT_WEIGHTS: Record<Kategori, { cluster: string; weight: number }[]> = {
  TWK: [
    { cluster: 'twk_pilar', weight: 0.27 },
    { cluster: 'twk_nasionalisme', weight: 0.20 },
    { cluster: 'twk_bela', weight: 0.16 },
    { cluster: 'twk_integritas', weight: 0.17 },
    { cluster: 'twk_bahasa', weight: 0.20 },
  ],
  TIU: [
    { cluster: 'tiu_numerik', weight: 0.43 },
    { cluster: 'tiu_verbal', weight: 0.34 },
    { cluster: 'tiu_figural', weight: 0.23 },
  ],
  TKP: [
    { cluster: 'tkp_pelayanan', weight: 0.35 },
    { cluster: 'tkp_profesional', weight: 0.34 },
    { cluster: 'tkp_sosbud', weight: 0.31 },
  ],
};

function matchesFocusCluster(
  kategori: Kategori,
  subkategori: string,
  focusCluster: TryoutFocusCluster
): boolean {
  if (focusCluster === 'all') return true;
  const blueprint = classifySubtopicToBlueprint(kategori, subkategori);
  if (focusCluster === 'twk_nasional') {
    return blueprint === 'twk_nasionalisme' || blueprint === 'twk_bela';
  }
  if (focusCluster === 'twk_integritas_bhs') {
    return blueprint === 'twk_integritas' || blueprint === 'twk_bahasa';
  }
  return blueprint === focusCluster;
}

/** Acak seragam sambil merotasikan subkategori agar soal bertipe sama tidak menumpuk berurutan. */
function pickRoundRobinBySubtopic<T extends { subkategori: string }>(
  items: readonly T[],
  limit: number,
  rng: () => number = Math.random
): T[] {
  if (limit <= 0 || items.length === 0) return [];
  const buckets = new Map<string, T[]>();
  for (const item of shuffleArray(items, rng)) {
    const key = formatSubkategori(item.subkategori) || '_';
    const arr = buckets.get(key) ?? [];
    arr.push(item);
    buckets.set(key, arr);
  }
  const bucketList = shuffleArray(Array.from(buckets.values()), rng);
  const out: T[] = [];
  let exhausted = false;
  while (out.length < limit && !exhausted) {
    exhausted = true;
    for (const bucket of bucketList) {
      const next = bucket.shift();
      if (next) {
        out.push(next);
        exhausted = false;
        if (out.length >= limit) break;
      }
    }
  }
  return out;
}

/**
 * Selektor terstratifikasi sesuai kisi-kisi proporsional SKD BKN (dan opsional fokus kluster).
 * Menghindari soal berulang terhadap `usedIds`, tetap menjaga distribusi subtopik seimbang.
 */
export function selectStratifiedPilarQuestions<
  T extends Pick<TryoutQuestion, 'id' | 'kategori' | 'subkategori'>,
>(
  pool: readonly T[],
  kategori: Kategori,
  count: number,
  opts?: {
    usedIds?: ReadonlySet<string>;
    focusCluster?: TryoutFocusCluster;
    rng?: () => number;
  }
): { picked: T[]; usedReset: boolean } {
  if (count <= 0 || pool.length === 0) return { picked: [], usedReset: false };

  const rng = opts?.rng ?? Math.random;
  const usedIds = opts?.usedIds ?? new Set<string>();
  const focus = opts?.focusCluster ?? 'all';
  const pilarItems = pool.filter((q) => q.kategori === kategori);
  if (pilarItems.length === 0) return { picked: [], usedReset: false };

  // Cek apakah fokus kluster relevan dengan pilar ini
  const validForMode =
    focus !== 'all' &&
    (TRYOUT_FOCUS_BY_MODE[kategori.toLowerCase() as TryoutMode]?.some((f) => f.id === focus) ?? false);

  const focusedPool = validForMode
    ? pilarItems.filter((q) => matchesFocusCluster(kategori, q.subkategori, focus))
    : pilarItems;
  const activePool = focusedPool.length > 0 ? focusedPool : pilarItems;

  const freshItems = activePool.filter((q) => !usedIds.has(q.id));
  const usedReset = freshItems.length < count;
  const candidatePool = usedReset ? activePool : freshItems;

  if (validForMode && focusedPool.length >= count) {
    return {
      picked: pickRoundRobinBySubtopic(candidatePool, count, rng),
      usedReset,
    };
  }

  // Hitung kuota tiap kluster kisi-kisi memakai largest-remainder rounding
  const weights = BLUEPRINT_WEIGHTS[kategori];
  const quotas = new Map<string, number>();
  const remainders: { cluster: string; frac: number }[] = [];
  let assigned = 0;

  for (const w of weights) {
    const exact = count * w.weight;
    const base = Math.floor(exact);
    quotas.set(w.cluster, base);
    assigned += base;
    remainders.push({ cluster: w.cluster, frac: exact - base });
  }
  remainders.sort((a, b) => b.frac - a.frac);
  for (let i = 0; assigned < count && i < remainders.length; i++) {
    const cl = remainders[i].cluster;
    quotas.set(cl, (quotas.get(cl) ?? 0) + 1);
    assigned += 1;
  }

  const chosen: T[] = [];
  const chosenIds = new Set<string>();

  for (const w of weights) {
    const quota = quotas.get(w.cluster) ?? 0;
    if (quota <= 0) continue;
    const clusterItems = candidatePool.filter(
      (q) =>
        !chosenIds.has(q.id) &&
        classifySubtopicToBlueprint(kategori, q.subkategori) === w.cluster
    );
    const take = pickRoundRobinBySubtopic(clusterItems, quota, rng);
    for (const item of take) {
      chosen.push(item);
      chosenIds.add(item.id);
    }
  }

  // Lengkapi kekurangan jika satu kluster tidak penuh atau focus pool kecil
  if (chosen.length < count) {
    const leftover = candidatePool.filter((q) => !chosenIds.has(q.id));
    for (const item of pickRoundRobinBySubtopic(leftover, count - chosen.length, rng)) {
      chosen.push(item);
      chosenIds.add(item.id);
    }
  }

  if (chosen.length < count && activePool.length > chosen.length) {
    const fallbackAll = activePool.filter((q) => !chosenIds.has(q.id));
    for (const item of pickRoundRobinBySubtopic(fallbackAll, count - chosen.length, rng)) {
      chosen.push(item);
      chosenIds.add(item.id);
    }
  }

  if (chosen.length < count && pilarItems.length > chosen.length) {
    const fallbackPilar = pilarItems.filter((q) => !chosenIds.has(q.id));
    for (const item of pickRoundRobinBySubtopic(fallbackPilar, count - chosen.length, rng)) {
      chosen.push(item);
      chosenIds.add(item.id);
    }
  }

  return {
    picked: shuffleArray(chosen, rng),
    usedReset,
  };
}

/**
 * Seleksi soal multi-track dari pool/shard sesuai moduleQuotas (PPPK, Kedinasan, SKB, Psikotes).
 * Menghindari pengulangan ID dalam `usedIds` sambil merotasikan subtopik agar sebaran soal merata.
 */
export function selectMultiTrackQuestions<
  T extends Pick<TryoutQuestion, 'id' | 'kategori' | 'subkategori' | 'moduleSlug'>,
>(
  pool: readonly T[],
  mode: TryoutMode,
  opts?: {
    usedIds?: ReadonlySet<string>;
    rng?: () => number;
  }
): { picked: T[]; resetPackSlugs: string[] } {
  const cfg = TRYOUT_MODE_INFO[mode];
  if (!cfg?.moduleQuotas?.length) {
    return { picked: [], resetPackSlugs: [] };
  }

  const rng = opts?.rng ?? Math.random;
  const usedIds = opts?.usedIds ?? new Set<string>();
  const selected: T[] = [];
  const resetPackSlugs: string[] = [];

  for (const quota of cfg.moduleQuotas) {
    const modItems = pool.filter((q) => q.moduleSlug === quota.packSlug);
    if (modItems.length === 0) continue;

    const freshItems = modItems.filter((q) => !usedIds.has(q.id));
    const needsReset = freshItems.length < quota.count;
    if (needsReset) resetPackSlugs.push(quota.packSlug);

    const candidatePool = needsReset ? modItems : freshItems;
    selected.push(...pickRoundRobinBySubtopic(candidatePool, quota.count, rng));
  }

  return { picked: selected, resetPackSlugs };
}

const ID_PREFIX_PACK_RULES: readonly [RegExp, string][] = [
  [/^pppk-man/i, 'pppk-manajerial'],
  [/^pppk-sos/i, 'pppk-sosiokultural'],
  [/^pppk-waw/i, 'pppk-wawancara'],
  [/^pppk-(?:tpend|pend)/i, 'pppk-teknis-pendidikan'],
  [/^pppk-(?:tkes|kes)/i, 'pppk-teknis-kesehatan'],
  [/^pppk-(?:tadm|adm)/i, 'pppk-teknis-administrasi'],
  [/^(?:skb-matstat|matstat-gen)/i, 'skb-matstat'],
  [/^(?:skb-komp|skb-komp)/i, 'skb-komputer'],
  [/^skb-hayat/i, 'skb-hayat'],
  [/^skb-sosbud/i, 'skb-sosbud'],
  [/^(?:psi-|psi-gen)/i, 'skb-psikotes'],
  [/^stan-tpa/i, 'stan-tpa'],
  [/^stan-tbi/i, 'stan-tbi'],
  [/^(?:stis-math|stis-gen)/i, 'stis-math'],
];

/** Menyimpulkan slug shard publik yang dibutuhkan untuk memuat ulang daftar ID soal Tryout. */
export function inferPackSlugsFromQuestionIds(
  questionIds: readonly string[],
  modeHint?: TryoutMode
): string[] {
  const slugs = new Set<string>(modeHint ? getPackSlugsForTryoutMode(modeHint) : []);
  let needsSkd = false;

  for (const id of questionIds) {
    let matched = false;
    for (const [pattern, slug] of ID_PREFIX_PACK_RULES) {
      if (pattern.test(id)) {
        slugs.add(slug);
        matched = true;
        break;
      }
    }
    if (!matched && !id.startsWith('ORIG-EXTRA-')) {
      needsSkd = true;
    }
  }

  if (needsSkd) {
    slugs.add('twk');
    slugs.add('tiu');
    slugs.add('tkp');
  }

  if (slugs.size === 0) {
    return ['twk', 'tiu', 'tkp'];
  }
  return Array.from(slugs);
}

export function isYudiTryoutQuestion(
  q: Pick<TryoutQuestion, 'id' | 'sourceCollection'>
): boolean {
  return q.id.toUpperCase().includes('YUDI') || q.sourceCollection === 'cpns-by-yudi';
}

export function isIritTechTryoutQuestion(
  q: Pick<TryoutQuestion, 'id' | 'sourceCollection'>
): boolean {
  return (
    q.id.toUpperCase().includes('IRITTECH') ||
    q.sourceCollection === 'irit-tech-id-skb-prakom'
  );
}

/** Return questions that were wrong (0 score on TWK/TIU) or unanswered in a completed tryout. */
export function getWrongOrUnansweredQuestions(result: TryoutResult): TryoutQuestion[] {
  const answerByIndex = new Map<number, string | null>();
  for (const slot of result.answers) {
    answerByIndex.set(slot.questionIndex, slot.answer ?? null);
  }
  return result.questions.filter((q, idx) => {
    const chosen = answerByIndex.get(idx) ?? null;
    if (!chosen) return true;
    if (hasWeightedOptionScores(q)) return false;
    return hitungSkorSoal(q, chosen) === 0;
  });
}

// ── Seleksi soal sesuai mode dari pool ──────────────────
// Fase 1: Gunakan soal lokal, tracking via localStorage
export function selectQuestionsLocal(
  allQuestions: TryoutQuestion[],
  userId: string,  // userId unik per device, bukan nickname
  mode: TryoutMode = 'full',
  focusCluster: TryoutFocusCluster = 'all',
  sourcePool: TryoutSourcePool = 'all',
  sourceSelection?: TryoutSourceSelection
): TryoutQuestion[] {
  const historyKey = `dpn_q_history_${userId}`;
  let history: string[] = [];

  try {
    const saved = localStorage.getItem(historyKey);
    if (saved) history = JSON.parse(saved) as string[];
  } catch { history = []; }

  let historySet = new Set(history);
  const playable = allQuestions.filter(isPlayableQuestion);

  let selected: TryoutQuestion[] = [];
  if (!isSkdTryoutMode(mode)) {
    const filteredPlayable =
      sourcePool === 'irittech' && mode === 'skb-komputer'
        ? (() => {
            const irit = playable.filter(isIritTechTryoutQuestion);
            return irit.length > 0 ? irit : playable;
          })()
        : playable;
    const multi = selectMultiTrackQuestions(filteredPlayable, mode, { usedIds: historySet });
    selected = multi.picked;
    if (multi.resetPackSlugs.length > 0) {
      const resetIds = new Set(
        filteredPlayable
          .filter((q) => q.moduleSlug && multi.resetPackSlugs.includes(q.moduleSlug))
          .map((q) => q.id)
      );
      historySet = new Set([...historySet].filter((id) => !resetIds.has(id)));
    }
  } else {
    const composition = (TRYOUT_MODE_INFO[mode] ?? TRYOUT_MODE_INFO.full).composition;
    const skdPool = playable.filter(
      (q) => !q.moduleSlug || q.moduleSlug === 'twk' || q.moduleSlug === 'tiu' || q.moduleSlug === 'tkp'
    );
    const yudiPool = skdPool.filter(isYudiTryoutQuestion);
    const legacyPool = skdPool.filter(
      (q) => !isYudiTryoutQuestion(q) && q.sourceCollection !== 'sahatu-tiu' && q.sourceCollection !== 'sahatu-twk'
    );
    const sahatuTiuPool = skdPool.filter((q) => q.sourceCollection === 'sahatu-tiu');
    const sahatuTwkPool = skdPool.filter((q) => q.sourceCollection === 'sahatu-twk');
    const sahatuTkpPool = skdPool.filter((q) => q.sourceCollection === 'sahatu-tkp');

    const pickFromPool = (pool: TryoutQuestion[], kat: Kategori, count: number): TryoutQuestion[] => {
      if (count <= 0 || pool.length === 0) return [];
      const res = selectStratifiedPilarQuestions(pool, kat, count, {
        usedIds: historySet,
        focusCluster,
      });
      if (res.usedReset) {
        const pilarIds = new Set(pool.filter((q) => q.kategori === kat).map((q) => q.id));
        historySet = new Set([...historySet].filter((id) => !pilarIds.has(id)));
      }
      return res.picked;
    };

    const pickPilar = (kat: Kategori, count: number): TryoutQuestion[] => {
      if (count <= 0) return [];
      const selectedSource = sourceSelection?.[kat] ?? sourcePool;
      if (selectedSource === 'yudi' && yudiPool.length > 0) {
        const picked = pickFromPool(yudiPool, kat, count);
        if (picked.length < count) {
          const pickedIds = new Set(picked.map((q) => q.id));
          const extra = pickFromPool(
            legacyPool.filter((q) => !pickedIds.has(q.id)),
            kat,
            count - picked.length
          );
          return [...picked, ...extra];
        }
        return picked;
      }
      if (selectedSource === 'mixed' && yudiPool.length > 0 && legacyPool.length > 0) {
        const yudiTarget = Math.ceil(count / 2);
        const legacyTarget = count - yudiTarget;
        const pickedYudi = pickFromPool(yudiPool, kat, yudiTarget);
        const pickedLegacy = pickFromPool(legacyPool, kat, legacyTarget);
        const combined = shuffleArray([...pickedYudi, ...pickedLegacy]);
        if (combined.length < count) {
          const pickedIds = new Set(combined.map((q) => q.id));
          const extra = pickFromPool(
            legacyPool.filter((q) => !pickedIds.has(q.id)),
            kat,
            count - combined.length
          );
          return [...combined, ...extra];
        }
        return combined;
      }
      if (selectedSource === 'tegar' || selectedSource === 'sahatu-tiu' || selectedSource === 'sahatu-twk') {
        const sourceQuestions = kat === 'TIU' ? sahatuTiuPool : kat === 'TWK' ? sahatuTwkPool : sahatuTkpPool;
        const pool = sourceQuestions.length > 0 ? sourceQuestions : legacyPool;
        const picked = pickFromPool(pool, kat, count);
        if (picked.length < count) {
          const pickedIds = new Set(picked.map((q) => q.id));
          return [...picked, ...pickFromPool(
            legacyPool.filter((q) => !pickedIds.has(q.id)),
            kat,
            count - picked.length
          )];
        }
        return picked;
      }
      return pickFromPool(legacyPool, kat, count);
    };

    const selectedTWK = pickPilar('TWK', composition.TWK);
    const selectedTIU = pickPilar('TIU', composition.TIU);
    const selectedTKP = pickPilar('TKP', composition.TKP);
    // Urutan simulasi BKN: TWK dulu, TIU, lalu TKP
    selected = [...selectedTWK, ...selectedTIU, ...selectedTKP];
  }

  const newHistory = [...new Set([...historySet, ...selected.map((q) => q.id)])];
  try {
    localStorage.setItem(historyKey, JSON.stringify(newHistory));
    scheduleAccountProgressSync();
  } catch { /* ignore */ }

  return selected;
}

// ── Generate session ID ────────────────────────────────
export function generateSessionId(): string {
  return `ses-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

// ── Format waktu countdown ─────────────────────────────
export function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

// ── Simpan & load riwayat sesi (localStorage fallback) ─
export function saveSesiToLocal(result: TryoutResult): void {
  try {
    // Simpan per userId agar tidak tabrakan antar nickname sama
    const userId = typeof window !== 'undefined'
      ? (localStorage.getItem('dpn_user_id') ?? result.nickname)
      : result.nickname;
    const key = `dpn_tryout_history_${userId}`;
    const existing: TryoutSesiRingkas[] = JSON.parse(
      localStorage.getItem(key) ?? '[]'
    );
    const totalMaxSkor =
      result.totalMaxSkor ?? result.maxTWK + result.maxTIU + result.maxTKP;
    const ringkas: TryoutSesiRingkas = {
      id: result.sessionId,
      tanggal: result.tanggal,
      skorTotal: result.skorTotal,
      skorTWK: result.skorTWK,
      skorTIU: result.skorTIU,
      skorTKP: result.skorTKP,
      lulusSemua: result.lulusSemua,
      mode: result.mode,
      sourcePool: result.sourcePool,
      formasi: result.formasi,
      durasiDetik: result.durasiDetik,
      totalMaxSkor,
      questionIds: result.questions.map((q) => q.id),
      answers: result.answers.map((a) => ({
        questionIndex: a.questionIndex,
        answer: a.answer,
        status: a.status,
        timeAnswered: a.timeAnswered,
      })),
    };
    const filtered = existing.filter(
      (item) => (item.id && item.id !== ringkas.id) || (!item.id && item.tanggal !== ringkas.tanggal)
    );
    const updated = [ringkas, ...filtered].slice(0, 15);
    localStorage.setItem(key, JSON.stringify(updated));
    scheduleAccountProgressSync();
  } catch { /* ignore */ }
}

/** Reconstruct a complete TryoutResult from a saved summary record + full question bank. */
export function reconstructTryoutResultFromSesi(
  sesi: TryoutSesiRingkas,
  bank: TryoutQuestion[],
  nickname: string,
  fallbackFormasi: Formasi = 'umum'
): TryoutResult | null {
  if (!Array.isArray(sesi.questionIds) || sesi.questionIds.length === 0) {
    return null;
  }
  const byId = new Map<string, TryoutQuestion>();
  for (const q of bank) byId.set(q.id, q);

  const questions: TryoutQuestion[] = [];
  const rawAnswers = Array.isArray(sesi.answers) ? sesi.answers : [];
  const resolvedAnswers: AnswerSlot[] = [];

  sesi.questionIds.forEach((qid, origIdx) => {
    const q = byId.get(qid);
    if (!q) return;
    const matchedSlot = rawAnswers.find((a) => a.questionIndex === origIdx) ?? rawAnswers[origIdx];
    const ans = matchedSlot?.answer ?? null;
    resolvedAnswers.push({
      questionIndex: questions.length,
      answer: ans,
      status: matchedSlot?.status ?? (ans ? 'answered' : 'unanswered'),
      timeAnswered: matchedSlot?.timeAnswered,
    });
    questions.push(q);
  });

  if (questions.length === 0) return null;

  const rebuilt = hitungHasilSesi(
    questions,
    resolvedAnswers,
    nickname,
    sesi.durasiDetik ?? 0,
    sesi.id ?? `ses-${sesi.tanggal}`,
    {
      mode: sesi.mode,
      formasi: sesi.formasi ?? fallbackFormasi,
    }
  );

  return {
    ...rebuilt,
    tanggal: sesi.tanggal,
    sourcePool: sesi.sourcePool,
  };
}

export function loadSesiFromLocal(nickname: string): TryoutSesiRingkas[] {
  try {
    // Coba pakai userId dulu, fallback ke nickname (kompatibilitas lama)
    const userId = typeof window !== 'undefined'
      ? (localStorage.getItem('dpn_user_id') ?? nickname)
      : nickname;
    const keyById = `dpn_tryout_history_${userId}`;
    const keyByName = `dpn_tryout_history_${nickname}`;
    const byId = localStorage.getItem(keyById);
    if (byId) return JSON.parse(byId) as TryoutSesiRingkas[];
    // Fallback: data lama yang disimpan pakai nickname
    const byName = localStorage.getItem(keyByName);
    return byName ? JSON.parse(byName) as TryoutSesiRingkas[] : [];
  } catch { return []; }
}

// ── Generate room code ─────────────────────────────────
export function generateTryoutRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const suffix = Array.from({ length: 3 }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join('');
  return `TRY-${suffix}`;
}

// ── Persentase skor ────────────────────────────────────
export function hitungPersentase(skor: number, max: number): number {
  if (max <= 0) return 0;
  return Math.round((skor / max) * 100);
}

// ── Auto-save progres tryout ───────────────────────────
const AUTOSAVE_KEY = 'dpn_tryout_autosave';

export interface TryoutAutosave {
  sessionId?: string;
  questions: TryoutQuestion[];
  answers: AnswerSlot[];
  currentIndex: number;
  timeLeftSeconds: number;
  savedAt: string;
  mode?: TryoutMode;
  sourcePool?: TryoutSourcePool;
  formasi?: Formasi;
  durationSeconds?: number;
}

export function saveTryoutAutosave(data: TryoutAutosave): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function loadTryoutAutosave(): TryoutAutosave | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TryoutAutosave;
    if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) return null;
    if (parsed.timeLeftSeconds <= 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearTryoutAutosave(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(AUTOSAVE_KEY);
  } catch {
    // ignore
  }
}
