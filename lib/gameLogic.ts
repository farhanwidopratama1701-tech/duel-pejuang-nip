import {
  PlayerProfile,
  PlayerState,
  Question,
  Formasi,
  Kategori,
  TierRank,
  TIER_RANKS,
  BattleMode,
  ArenaQuestionFocus,
  DEFAULT_ARENA_QUESTION_SECONDS,
  type ArenaMatchHydration,
  type ArenaMatchSnapshot,
  type TeamId,
  type RoomMember,
} from './types';
import { scheduleAccountProgressSync } from './accountProgress';

export function sanitizeArenaQuestionSeconds(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return DEFAULT_ARENA_QUESTION_SECONDS;
  return Math.max(10, Math.min(90, Math.round(n)));
}

export function getArenaRoomReadySummary(members: readonly RoomMember[]): {
  readyHumanCount: number;
  totalHumans: number;
  allHumansReady: boolean;
} {
  const humans = members.filter((m) => !m.isBot);
  const readyHumanCount = humans.filter((m) => Boolean(m.isReady)).length;
  return {
    readyHumanCount,
    totalHumans: humans.length,
    allHumansReady: humans.length > 0 && readyHumanCount === humans.length,
  };
}

export function toggleMemberReady(
  members: readonly RoomMember[],
  userId: string
): { members: RoomMember[]; nextReady: boolean } {
  let nextReady = false;
  const updated = members.map((m) => {
    if (m.userId !== userId) return m;
    nextReady = !Boolean(m.isReady);
    return { ...m, isReady: nextReady };
  });
  return { members: updated, nextReady };
}

export function getTierRank(points: number): TierRank {
  const entries = Object.entries(TIER_RANKS) as [TierRank, (typeof TIER_RANKS)[TierRank]][];
  for (const [key, val] of entries) {
    if (points >= val.min && points <= val.max) return key;
  }
  return 'eselon';
}

export function getInitialHp(formasi: Formasi): number {
  return formasi === 'umum' ? 120 : 100;
}

export function getStunDuration(formasi: Formasi): number {
  return formasi === 'umum' ? 1500 : 3000;
}

export interface DamageResult {
  damage: number;
  isCorrect: boolean;
  tkpScore: number;
  isCritical: boolean;
  speedBonus: number;
  comboMultiplier: number;
  isFinalClash: boolean;
}

export interface BotModeTuning {
  delayMultiplier: number;
  damageMultiplier: number;
  healMultiplier: number;
  maxBotCombo: number;
  sabotageMs: number;
  staggerStepMs: number;
}

/**
 * Skala tempo & damage bot per mode supaya di 2v2 / 3v3 tempo tetap enak dibaca
 * dan jawaban pemain manusia tetap menjadi penentu utama kemenangan tim.
 */
export function getBotModeTuning(mode: BattleMode): BotModeTuning {
  switch (mode) {
    case '3v3':
      return {
        delayMultiplier: 1.75,
        damageMultiplier: 0.62,
        healMultiplier: 0.75,
        maxBotCombo: 2,
        sabotageMs: 5500,
        staggerStepMs: 2200,
      };
    case '2v2':
      return {
        delayMultiplier: 1.38,
        damageMultiplier: 0.78,
        healMultiplier: 0.85,
        maxBotCombo: 2,
        sabotageMs: 5000,
        staggerStepMs: 1850,
      };
    case '1v1':
    default:
      return {
        delayMultiplier: 1.0,
        damageMultiplier: 1.0,
        healMultiplier: 1.0,
        maxBotCombo: 4,
        sabotageMs: 4500,
        staggerStepMs: 1400,
      };
  }
}

export const NORMAL_ROUND_COUNT = 20;

export function calculateDamage(
  question: Question,
  chosenOption: string,
  formasi: Formasi,
  timeLeft: number,
  combo = 0,
  isFinalClash = false,
  totalSeconds = DEFAULT_ARENA_QUESTION_SECONDS
): DamageResult {
  const safeTotal = sanitizeArenaQuestionSeconds(totalSeconds);
  const comboMultiplier = combo >= 4 ? 1.5 : combo >= 2 ? 1.25 : 1;
  const clashMultiplier = isFinalClash ? 1.5 : 1;
  // Bonus kecepatan proporsional (~25% pertama durasi soal, mis. 5 detik dari 20 detik, min 4 detik)
  const fastWindow = Math.max(4, Math.round(safeTotal * 0.25));
  const elapsed = Math.max(0, safeTotal - Math.max(0, timeLeft));
  const isFast = elapsed <= fastWindow;

  if (question.kategori === 'TKP' && question.tkpScores) {
    const score = question.tkpScores[chosenOption as 'A' | 'B' | 'C' | 'D' | 'E'] ?? 1;
    let base = 5;
    if (score === 5) base = 25;
    else if (score >= 3) base = 15;
    const speedBonus = score >= 4 && isFast ? 3 : 0;
    const damage = Math.round((base + speedBonus) * comboMultiplier * clashMultiplier);
    const isCritical = score === 5 || combo >= 2 || isFinalClash;
    return { damage, isCorrect: score >= 4, tkpScore: score, isCritical, speedBonus, comboMultiplier, isFinalClash };
  }

  const isCorrect = chosenOption === question.jawaban;
  if (!isCorrect) {
    return { damage: 0, isCorrect: false, tkpScore: 0, isCritical: false, speedBonus: 0, comboMultiplier: 1, isFinalClash };
  }

  const base = 20;
  const speedBonus = isFast ? (formasi === 'cumlaude' ? 8 : 5) : 0;
  const damage = Math.round((base + speedBonus) * comboMultiplier * clashMultiplier);
  const isCritical = combo >= 2 || (formasi === 'cumlaude' && isFast) || isFinalClash;
  return { damage, isCorrect: true, tkpScore: 0, isCritical, speedBonus, comboMultiplier, isFinalClash };
}

export function calculateRankPointsChange(won: boolean, winStreak: number): number {
  if (won) {
    const base = 25;
    return winStreak >= 3 ? base * 2 : base;
  }
  return -15;
}

export function hasWeightedOptionScores(
  question: Pick<Question, 'kategori' | 'tkpScores' | 'scoreScale'>
): boolean {
  return Boolean(
    question.tkpScores &&
      (question.kategori === 'TKP' ||
        question.scoreScale === '5-4-3-2-1' ||
        question.scoreScale === '1-4')
  );
}

const MODULE_BADGE_MAP: Record<string, string> = {
  'pppk-manajerial': 'PPPK · Manajerial',
  'pppk-sosiokultural': 'PPPK · Sosiokultural',
  'pppk-wawancara': 'PPPK · Wawancara',
  'skb-komputer': 'SKB · Prakom',
  'skb-psikotes': 'Psikotes SKB',
  'stan-tpa': 'Kedinasan · TPA',
  'stan-tbi': 'Kedinasan · B.Inggris',
  'stis-math': 'Kedinasan · Mat STIS',
};

export function getQuestionBadgeLabel(
  question: Pick<Question, 'kategori' | 'moduleSlug'>
): string {
  if (question.moduleSlug && MODULE_BADGE_MAP[question.moduleSlug]) {
    return MODULE_BADGE_MAP[question.moduleSlug];
  }
  return question.kategori;
}

export function isPlayableQuestion(
  question: Pick<Question, 'kategori' | 'jawaban' | 'tkpScores' | 'scoreScale'>
): boolean {
  if (hasWeightedOptionScores(question)) {
    return true;
  }
  if (question.kategori === 'TKP') {
    return Boolean(question.tkpScores || question.jawaban);
  }
  return Boolean(question.jawaban);
}

const SUBKATEGORI_ALIAS_MAP: Record<string, string> = {
  soalcerita: 'Soal Cerita',
  uud1945: 'UUD 1945',
  tata_negara: 'Tata Negara',
  belanegara: 'Bela Negara',
  bhineka: 'Bhinneka Tunggal Ika',
  bhinneka: 'Bhinneka Tunggal Ika',
  sejarah: 'Sejarah Kebangsaan',
  bahasa: 'Bahasa Indonesia',
  nasionalisme: 'Nasionalisme',
  pancasila: 'Pancasila',
  nkri: 'NKRI',
  integritas: 'Integritas',
  sinonim: 'Sinonim',
  verbal_sinonim: 'Sinonim',
  antonim: 'Antonim',
  analogi: 'Analogi',
  verbal_analogi: 'Analogi',
  deret: 'Deret Angka',
  numerik_deret: 'Deret Angka',
  aritmatika: 'Berhitung',
  numerik_aritmatika: 'Berhitung',
  silogisme: 'Silogisme',
  logika_silogisme: 'Silogisme',
  logika: 'Analitis',
  numerik_perbandingan: 'Perbandingan Kuantitatif',
  figural: 'Figural',
  pelayanan_publik: 'Pelayanan Publik',
  jejaring_kerja: 'Jejaring Kerja',
  sosial_budaya: 'Sosial Budaya',
  teknologi_informasi: 'Teknologi Informasi',
  profesionalisme: 'Profesionalisme',
  kepemimpinan: 'Kepemimpinan',
  anti_radikalisme: 'Anti Radikalisme',
};

export function formatSubkategori(sub: string): string {
  if (!sub) return '';
  const cleaned = sub.replace(/\s+/g, ' ').trim();
  const aliasKey = cleaned.toLowerCase().replace(/\s+/g, '_');
  if (SUBKATEGORI_ALIAS_MAP[aliasKey]) {
    return SUBKATEGORI_ALIAS_MAP[aliasKey];
  }
  const snakeAlias = cleaned.toLowerCase();
  if (SUBKATEGORI_ALIAS_MAP[snakeAlias]) {
    return SUBKATEGORI_ALIAS_MAP[snakeAlias];
  }
  return cleaned
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((word) => {
      const upper = word.toUpperCase();
      if (upper === 'UUD' || upper === 'NKRI' || upper === 'TIK' || upper === 'ASN') {
        return upper;
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

export function getBestTkpOption(question: Question): string | null {
  if (!hasWeightedOptionScores(question) || !question.tkpScores) return null;
  const entries = (Object.entries(question.tkpScores) as [string, number][]).filter(([key, val]) => {
    const optText = question.pilihan?.[key as keyof Question['pilihan']];
    return Boolean(optText && optText.trim()) && val > 0;
  });
  if (entries.length === 0) return null;
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0][0];
}

const DUEL_RECENT_STORAGE_KEY = 'dpn_duel_recent_ids';
const MAX_DUEL_RECENT_IDS = 150;
const DUEL_IDEAL_MAX_STEM_LENGTH = 360;

export function loadDuelRecentIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(DUEL_RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function recordDuelRecentIds(ids: readonly string[]): void {
  if (typeof window === 'undefined' || ids.length === 0) return;
  try {
    const prev = loadDuelRecentIds();
    const incomingSet = new Set(ids);
    const merged = [...prev.filter((id) => !incomingSet.has(id)), ...ids];
    localStorage.setItem(DUEL_RECENT_STORAGE_KEY, JSON.stringify(merged.slice(-MAX_DUEL_RECENT_IDS)));
  } catch {
    // ignore storage errors
  }
}

function shuffleIndicesInPlace(arr: number[]): number[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function interleaveBySubtopicIndices(questions: Question[], indices: number[]): number[] {
  const bySub = new Map<string, number[]>();
  for (const idx of shuffleIndicesInPlace([...indices])) {
    const key = formatSubkategori(questions[idx].subkategori) || questions[idx].kategori;
    const arr = bySub.get(key) ?? [];
    arr.push(idx);
    bySub.set(key, arr);
  }
  const buckets = Array.from(bySub.values());
  for (let i = buckets.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [buckets[i], buckets[j]] = [buckets[j], buckets[i]];
  }
  const out: number[] = [];
  let moved = true;
  while (moved) {
    moved = false;
    for (const bucket of buckets) {
      const next = bucket.shift();
      if (next !== undefined) {
        out.push(next);
        moved = true;
      }
    }
  }
  return out;
}

function interleaveBalancedIndices(questions: Question[], indices: number[], focus: ArenaQuestionFocus): number[] {
  if (focus === 'twk' || focus === 'tiu' || focus === 'tkp' || focus === 'figural') {
    return interleaveBySubtopicIndices(questions, indices);
  }
  const perPilar: Record<Kategori, number[]> = { TWK: [], TIU: [], TKP: [] };
  for (const idx of indices) {
    perPilar[questions[idx].kategori].push(idx);
  }
  const streams: number[][] = (['TWK', 'TIU', 'TKP'] as const).map((kat) =>
    interleaveBySubtopicIndices(questions, perPilar[kat])
  );
  const out: number[] = [];
  let moved = true;
  while (moved) {
    moved = false;
    for (const s of streams) {
      const next = s.shift();
      if (next !== undefined) {
        out.push(next);
        moved = true;
      }
    }
  }
  return out;
}

function matchesArenaFocus(q: Question, focus: ArenaQuestionFocus): boolean {
  if (focus === 'twk') return q.kategori === 'TWK';
  if (focus === 'tiu') return q.kategori === 'TIU';
  if (focus === 'tkp') return q.kategori === 'TKP';
  if (focus === 'figural') return q.kategori === 'TIU' && /figural/i.test(q.subkategori || '');
  return true;
}

export function shuffleQuestions(
  questions: Question[],
  priorityIds?: string[],
  opts?: {
    focus?: ArenaQuestionFocus;
    recentIds?: readonly string[];
    maxDuelStemLength?: number;
  }
): number[] {
  const focus = opts?.focus ?? 'all';
  const recentSet = new Set(opts?.recentIds ?? []);
  const maxStem = opts?.maxDuelStemLength ?? DUEL_IDEAL_MAX_STEM_LENGTH;

  const playableIndices = questions
    .map((q, i) => (isPlayableQuestion(q) ? i : -1))
    .filter((i) => i >= 0);

  const focusedIndices = playableIndices.filter((i) => matchesArenaFocus(questions[i], focus));
  const activeIndices = focusedIndices.length > 0 ? focusedIndices : playableIndices;

  const priorityIndexSet = new Set<number>();
  const prioritized: number[] = [];
  if (priorityIds && priorityIds.length > 0) {
    const idToIndex = new Map<string, number>();
    playableIndices.forEach((idx) => idToIndex.set(questions[idx].id, idx));
    for (const id of priorityIds) {
      const match = idToIndex.get(id);
      if (match !== undefined && !priorityIndexSet.has(match)) {
        if (focus === 'review' || focus === 'all' || matchesArenaFocus(questions[match], focus)) {
          priorityIndexSet.add(match);
          prioritized.push(match);
        }
      }
    }
  }

  const remaining = activeIndices.filter((i) => !priorityIndexSet.has(i));
  const freshPaced: number[] = [];
  const freshLong: number[] = [];
  const stale: number[] = [];

  for (const idx of remaining) {
    const q = questions[idx];
    const isRecent = recentSet.has(q.id);
    const isLong = q.pertanyaan.length > maxStem;
    if (!isRecent && !isLong) freshPaced.push(idx);
    else if (!isRecent) freshLong.push(idx);
    else stale.push(idx);
  }

  const ordered = [
    ...prioritized,
    ...interleaveBalancedIndices(questions, freshPaced, focus),
    ...interleaveBalancedIndices(questions, freshLong, focus),
    ...interleaveBalancedIndices(questions, stale, focus),
  ];

  // 20 normal rounds + up to 5 sudden-death tiebreakers
  return ordered.slice(0, Math.min(25, activeIndices.length));
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const suffix = Array.from({ length: 1 }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join('');
  return 'NIP' + suffix;
}

export function createPlayerState(id: string, profile: PlayerProfile): PlayerState {
  const hp = getInitialHp(profile.selectedFormasi);
  return {
    id,
    profile,
    hp,
    maxHp: hp,
    energy: 0,
    isStunned: false,
    stunUntil: 0,
  };
}

export interface RemoteArenaIdentityRow {
  user_id: string;
  nickname: string;
  rank_points: number;
  win_streak: number;
  selected_formasi: string;
}

export function normalizeLoadedProfile(raw: unknown): PlayerProfile {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawFormasi = obj.selectedFormasi;
  const selectedFormasi: Formasi =
    rawFormasi === 'cumlaude' || rawFormasi === 'umum' || rawFormasi === 'daerah'
      ? rawFormasi
      : 'umum';
  return {
    nickname: typeof obj.nickname === 'string' ? normalizeNickname(obj.nickname) : '',
    rankPoints:
      typeof obj.rankPoints === 'number' && Number.isFinite(obj.rankPoints) && obj.rankPoints >= 0
        ? obj.rankPoints
        : 0,
    winStreak:
      typeof obj.winStreak === 'number' && Number.isFinite(obj.winStreak) && obj.winStreak >= 0
        ? obj.winStreak
        : 0,
    selectedFormasi,
  };
}

export function loadProfile(): PlayerProfile {
  if (typeof window === 'undefined') {
    return { nickname: '', rankPoints: 0, winStreak: 0, selectedFormasi: 'umum' };
  }
  try {
    const saved = localStorage.getItem('dpn_profile');
    if (saved) {
      return normalizeLoadedProfile(JSON.parse(saved));
    }
  } catch {
    // ignore
  }
  return { nickname: '', rankPoints: 0, winStreak: 0, selectedFormasi: 'umum' };
}

export function saveProfile(profile: PlayerProfile): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem('dpn_profile', JSON.stringify(profile));
  scheduleAccountProgressSync();
}

/**
 * Konsistensi identitas strict berdasarkan userId sesi aktif.
 * Tidak pernah menggabungkan skor/profil milik user_id lain meskipun namanya mirip.
 */
export function reconcileRemoteProfile(
  localProfile: PlayerProfile,
  localUserId: string,
  serverRow: RemoteArenaIdentityRow | null | undefined
): PlayerProfile | null {
  if (!serverRow || !localUserId || serverRow.user_id !== localUserId) {
    return null;
  }

  const validServerFormasi: Formasi =
    serverRow.selected_formasi === 'cumlaude' ||
    serverRow.selected_formasi === 'umum' ||
    serverRow.selected_formasi === 'daerah'
      ? serverRow.selected_formasi
      : localProfile.selectedFormasi;

  const hasLocalNickname = Boolean(localProfile.nickname.trim());
  const nextNickname = hasLocalNickname
    ? normalizeNickname(localProfile.nickname)
    : normalizeNickname(serverRow.nickname ?? '');
  const nextFormasi = hasLocalNickname ? localProfile.selectedFormasi : validServerFormasi;

  const serverRp =
    typeof serverRow.rank_points === 'number' && Number.isFinite(serverRow.rank_points)
      ? Math.max(0, serverRow.rank_points)
      : 0;
  const serverStreak =
    typeof serverRow.win_streak === 'number' && Number.isFinite(serverRow.win_streak)
      ? Math.max(0, serverRow.win_streak)
      : 0;

  const takeServerRp = serverRp > localProfile.rankPoints;
  const nextRankPoints = takeServerRp ? serverRp : localProfile.rankPoints;
  const nextWinStreak = takeServerRp ? serverStreak : localProfile.winStreak;

  if (
    nextNickname === localProfile.nickname &&
    nextFormasi === localProfile.selectedFormasi &&
    nextRankPoints === localProfile.rankPoints &&
    nextWinStreak === localProfile.winStreak
  ) {
    return null;
  }

  return {
    nickname: nextNickname,
    selectedFormasi: nextFormasi,
    rankPoints: nextRankPoints,
    winStreak: nextWinStreak,
  };
}

export interface SaveProfileSettingsResult {
  ok: boolean;
  error?: string;
  nextProfile?: PlayerProfile;
  syncNotice?: string;
}

export async function saveProfileSettings(params: {
  currentProfile: PlayerProfile;
  draftNickname: string;
  draftFormasi: Formasi;
  userId: string;
  checkAvailability: (
    nickname: string,
    currentUserId: string
  ) => Promise<{ available: boolean; reason?: 'duplicate' | 'error' }>;
  syncProfile: (
    nextProfile: PlayerProfile
  ) => Promise<{ synced: boolean; skipped?: boolean; error?: string }>;
}): Promise<SaveProfileSettingsResult> {
  const validation = validateNickname(params.draftNickname);
  if (!validation.valid) {
    return {
      ok: false,
      error: validation.error ?? 'Nickname tidak valid.',
    };
  }

  const availability = await params.checkAvailability(validation.normalized, params.userId);
  if (!availability.available && availability.reason === 'duplicate') {
    return {
      ok: false,
      error: `Nickname "${validation.normalized}" sudah digunakan pemain lain di Leaderboard. Pilih nama lain.`,
    };
  }

  const nextProfile: PlayerProfile = {
    ...params.currentProfile,
    nickname: validation.normalized,
    selectedFormasi: params.draftFormasi,
  };

  const syncRes = await params.syncProfile(nextProfile);
  const syncNotice = syncRes.synced
    ? `Profil "${validation.normalized}" berhasil disimpan & disinkronkan.`
    : syncRes.skipped
      ? `Profil "${validation.normalized}" berhasil disimpan di sesi ini.`
      : `Profil "${validation.normalized}" disimpan lokal (sinkronisasi server tertunda).`;

  return {
    ok: true,
    nextProfile,
    syncNotice,
  };
}

export const NICKNAME_MIN_LENGTH = 2;
export const NICKNAME_MAX_LENGTH = 20;

const RESERVED_NICKNAMES = new Set([
  'bot bkn',
  'bot magang',
  'bot pns',
  'bot eselon',
  'bot garuda nip',
  'bot bkn pro',
  'bot pejuang skd',
  'bot cpns pemula',
  'pejuang tamu',
  'tamu',
]);

const ALLOWED_NICKNAME_RE = /^[a-zA-Z0-9 _.\-]+$/;

export interface NicknameValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

export function normalizeNickname(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

/** Validasi aturan nickname pemain (panjang, karakter aman, bukan nama bot sistem) */
export function validateNickname(raw: string): NicknameValidationResult {
  const normalized = normalizeNickname(raw);
  if (!normalized) {
    return { valid: false, normalized: '', error: 'Nickname wajib diisi.' };
  }
  if (normalized.length < NICKNAME_MIN_LENGTH) {
    return {
      valid: false,
      normalized,
      error: `Nickname minimal ${NICKNAME_MIN_LENGTH} karakter.`,
    };
  }
  if (normalized.length > NICKNAME_MAX_LENGTH) {
    return {
      valid: false,
      normalized: normalized.slice(0, NICKNAME_MAX_LENGTH),
      error: `Nickname maksimal ${NICKNAME_MAX_LENGTH} karakter.`,
    };
  }
  if (!ALLOWED_NICKNAME_RE.test(normalized) || !/[a-zA-Z0-9]/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Gunakan huruf atau angka (boleh spasi, titik, _, atau -).',
    };
  }
  if (RESERVED_NICKNAMES.has(normalized.toLowerCase())) {
    return {
      valid: false,
      normalized,
      error: 'Nama ini dipakai oleh sistem/bot. Gunakan nickname lain.',
    };
  }
  return { valid: true, normalized };
}

/**
 * Ambil inisial 1-2 karakter yang valid dari nickname untuk avatar.
 * Mengembalikan null bila nickname kosong atau tidak punya huruf/angka (jangan tampilkan "??").
 */
export function getAvatarInitials(nickname?: string | null): string | null {
  if (!nickname) return null;
  const cleaned = normalizeNickname(nickname);
  if (!cleaned) return null;
  const words = cleaned
    .split(' ')
    .map((w) => w.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  const alnum = cleaned.replace(/[^a-zA-Z0-9]/g, '');
  if (!alnum) return null;
  return alnum.slice(0, 2).toUpperCase();
}

/**
 * Ambil atau buat userId unik per device/browser.
 * Ini yang dipakai sebagai identifier di Supabase, bukan nickname.
 * Nickname bisa sama antar user, userId tidak.
 */
export function getOrCreateUserId(): string {
  if (typeof window === 'undefined') return 'ssr-guest';
  try {
    const existing = localStorage.getItem('dpn_user_id');
    if (existing) return existing;
    // Generate UUID v4 sederhana
    const uid = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
    localStorage.setItem('dpn_user_id', uid);
    return uid;
  } catch {
    return `guest-${Date.now()}`;
  }
}

/** Dua opsi terburuk untuk TKP atau 2 opsi acak yang salah untuk TWK/TIU */
export function getOptionsToHide(question: Question, correctAnswer: string): string[] {
  const allOptions: ('A' | 'B' | 'C' | 'D' | 'E')[] = ['A', 'B', 'C', 'D', 'E'];

  if (question.kategori === 'TKP' && question.tkpScores) {
    const sorted = [...allOptions].sort(
      (a, b) => (question.tkpScores![a] ?? 0) - (question.tkpScores![b] ?? 0)
    );
    return sorted.slice(0, 2);
  }

  const wrong = allOptions.filter((o) => o !== correctAnswer);
  for (let i = wrong.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [wrong[i], wrong[j]] = [wrong[j], wrong[i]];
  }
  return wrong.slice(0, 2);
}

/** Pilih jawaban bot berdasarkan tingkat akurasi (TWK/TIU & TKP) */
export function pickBotOption(
  question: Question,
  accuracy: number
): 'A' | 'B' | 'C' | 'D' | 'E' {
  const opts: ('A' | 'B' | 'C' | 'D' | 'E')[] = ['A', 'B', 'C', 'D', 'E'];

  if (question.kategori === 'TKP' && question.tkpScores) {
    const sorted = [...opts].sort(
      (a, b) => (question.tkpScores![b] ?? 0) - (question.tkpScores![a] ?? 0)
    );
    if (Math.random() < accuracy) {
      return Math.random() < 0.7 ? sorted[0] : sorted[1];
    }
    return sorted[2 + Math.floor(Math.random() * 3)];
  }

  const correct = (question.jawaban as 'A' | 'B' | 'C' | 'D' | 'E') || 'A';
  if (Math.random() < accuracy) return correct;
  const wrong = opts.filter((o) => o !== correct);
  return wrong[Math.floor(Math.random() * wrong.length)];
}

export const ACTIVE_MABAR_SESSION_KEY = 'dpn_active_mabar_v1';
export const ACTIVE_MABAR_MAX_AGE_MS = 25 * 60 * 1000;

/**
 * Cari anggota room yang sedang reconnect berdasarkan userId atau fallback nickname manusia.
 */
export function findRejoiningMember(
  members: RoomMember[],
  candidateUid: string,
  candidateNickname?: string | null
): RoomMember | null {
  const byId = members.find((m) => m.userId === candidateUid);
  if (byId) return byId;

  const cleanNick = normalizeNickname(candidateNickname ?? '').toLowerCase();
  if (!cleanNick) return null;

  return (
    members.find(
      (m) => !m.isBot && normalizeNickname(m.nickname).toLowerCase() === cleanNick
    ) ?? null
  );
}

/**
 * Perbarui snapshot match aktif jika peserta yang disconnect masuk kembali (termasuk jika userId berganti).
 */
export function applyGuestRejoinToSnapshot(
  snapshot: ArenaMatchSnapshot,
  candidateUid: string,
  candidateNickname?: string | null,
  deviceType?: 'mobile' | 'desktop'
): { matchedMember: RoomMember | null; updatedSnapshot: ArenaMatchSnapshot } {
  const matched = findRejoiningMember(snapshot.members, candidateUid, candidateNickname);
  if (!matched) {
    return { matchedMember: null, updatedSnapshot: snapshot };
  }

  const prevUid = matched.userId;
  const cleanNick = candidateNickname?.trim() ? candidateNickname.trim() : matched.nickname;
  const nextMembers = snapshot.members.map((m) =>
    m.userId === prevUid
      ? {
          ...m,
          userId: candidateUid,
          nickname: cleanNick,
          deviceType: deviceType ?? m.deviceType,
        }
      : m
  );

  const nextHostUid = snapshot.hostUserId === prevUid ? candidateUid : snapshot.hostUserId;
  const refreshedMember = nextMembers.find((m) => m.userId === candidateUid) ?? matched;

  return {
    matchedMember: refreshedMember,
    updatedSnapshot: {
      ...snapshot,
      hostUserId: nextHostUid,
      members: nextMembers,
      updatedAt: Date.now(),
    },
  };
}

/**
 * Bangun state hidrasi ArenaView dari snapshot match berjalan untuk tim tertentu.
 */
export function buildClientArenaHydration(
  snapshot: ArenaMatchSnapshot,
  myTeam: TeamId
): ArenaMatchHydration {
  const oppTeam: TeamId = myTeam === 'A' ? 'B' : 'A';
  const myMaxHp = Math.max(1, snapshot.teamMaxHp?.[myTeam] ?? 100);
  const oppMaxHp = Math.max(1, snapshot.teamMaxHp?.[oppTeam] ?? 100);
  const safeQCount = Math.max(1, snapshot.questionOrder.length);
  const safeQIndex = Math.max(0, Math.min(safeQCount - 1, Math.floor(snapshot.currentQIndex || 0)));
  const safeQuestionSeconds = sanitizeArenaQuestionSeconds(snapshot.questionSeconds);
  const safeTimeLeft = Math.max(
    1,
    Math.min(safeQuestionSeconds, Math.floor(snapshot.timeLeft || safeQuestionSeconds))
  );

  return {
    myHp: Math.max(0, Math.min(myMaxHp, Math.round(snapshot.teamHp?.[myTeam] ?? myMaxHp))),
    opponentHp: Math.max(0, Math.min(oppMaxHp, Math.round(snapshot.teamHp?.[oppTeam] ?? oppMaxHp))),
    currentQIndex: safeQIndex,
    timeLeft: safeTimeLeft,
    skipIntro: true,
  };
}

export function saveActiveMabarSession(snapshot: ArenaMatchSnapshot | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!snapshot) {
      localStorage.removeItem(ACTIVE_MABAR_SESSION_KEY);
      return;
    }
    localStorage.setItem(ACTIVE_MABAR_SESSION_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota failures
  }
}

export function loadActiveMabarSession(now = Date.now()): ArenaMatchSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(ACTIVE_MABAR_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ArenaMatchSnapshot>;
    if (
      !parsed ||
      typeof parsed.roomCode !== 'string' ||
      !parsed.roomCode.trim() ||
      !Array.isArray(parsed.questionOrder) ||
      parsed.questionOrder.length === 0 ||
      !Array.isArray(parsed.members) ||
      parsed.members.length === 0 ||
      typeof parsed.updatedAt !== 'number' ||
      now - parsed.updatedAt > ACTIVE_MABAR_MAX_AGE_MS
    ) {
      localStorage.removeItem(ACTIVE_MABAR_SESSION_KEY);
      return null;
    }
    return parsed as ArenaMatchSnapshot;
  } catch {
    return null;
  }
}
