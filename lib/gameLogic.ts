import {
  PlayerProfile,
  PlayerState,
  Question,
  Formasi,
  TierRank,
  TIER_RANKS,
  BattleMode,
} from './types';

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
  isFinalClash = false
): DamageResult {
  const comboMultiplier = combo >= 4 ? 1.5 : combo >= 2 ? 1.25 : 1;
  const clashMultiplier = isFinalClash ? 1.5 : 1;
  const isFast = timeLeft >= 15; // jawab < 5 detik dari 20s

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

export function isPlayableQuestion(
  question: Pick<Question, 'kategori' | 'jawaban' | 'tkpScores'>
): boolean {
  if (question.kategori === 'TKP') {
    return Boolean(question.tkpScores || question.jawaban);
  }
  return Boolean(question.jawaban);
}

export function formatSubkategori(sub: string): string {
  if (!sub) return '';
  return sub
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
  if (question.kategori !== 'TKP' || !question.tkpScores) return null;
  const entries = Object.entries(question.tkpScores) as [string, number][];
  if (entries.length === 0) return null;
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0][0];
}

export function shuffleQuestions(questions: Question[], priorityIds?: string[]): number[] {
  const playableIndices = questions
    .map((q, i) => (isPlayableQuestion(q) ? i : -1))
    .filter((i) => i >= 0);

  const priorityIndexSet = new Set<number>();
  const prioritized: number[] = [];
  if (priorityIds && priorityIds.length > 0) {
    const idToIndex = new Map<string, number>();
    playableIndices.forEach((idx) => idToIndex.set(questions[idx].id, idx));
    for (const id of priorityIds) {
      const match = idToIndex.get(id);
      if (match !== undefined && !priorityIndexSet.has(match)) {
        priorityIndexSet.add(match);
        prioritized.push(match);
      }
    }
  }

  const remaining = prioritized.length > 0
    ? playableIndices.filter((i) => !priorityIndexSet.has(i))
    : playableIndices;

  for (let i = remaining.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
  }
  // 20 normal rounds + up to 5 sudden-death tiebreakers
  return [...prioritized, ...remaining].slice(0, Math.min(25, playableIndices.length));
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

export function loadProfile(): PlayerProfile {
  if (typeof window === 'undefined') {
    return { nickname: '', rankPoints: 0, winStreak: 0, selectedFormasi: 'umum' };
  }
  try {
    const saved = localStorage.getItem('dpn_profile');
    if (saved) {
      const parsed = JSON.parse(saved) as PlayerProfile;
      return parsed;
    }
  } catch {
    // ignore
  }
  return { nickname: '', rankPoints: 0, winStreak: 0, selectedFormasi: 'umum' };
}

export function saveProfile(profile: PlayerProfile): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem('dpn_profile', JSON.stringify(profile));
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
