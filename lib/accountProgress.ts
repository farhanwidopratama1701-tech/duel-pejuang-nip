import type { PlayerProfile } from './types';
import { supabase } from './supabase';

const PROFILE_STORAGE_KEY = 'dpn_profile';
const BOOKMARK_STORAGE_KEY = 'dpn_bookmarked_questions';
const WRONG_HISTORY_STORAGE_KEY = 'dpn_wrong_history';
const TOPIC_MASTERY_STORAGE_KEY = 'dpn_topic_mastery';
const SRS_QUEUE_STORAGE_KEY = 'dpn_srs_queue_v1';
const STUDY_STREAK_STORAGE_KEY = 'dpn_study_streak_v1';
const DAILY_MISSIONS_PREFIX = 'dpn_daily_missions_';
const SYNC_ERROR_EVENT = 'dpn:account-progress-sync-error';

type JsonRecord = Record<string, unknown>;

export interface AccountProgress {
  version: 1;
  profile: PlayerProfile | null;
  bookmarks: string[];
  wrongHistory: string[];
  topicMastery: JsonRecord;
  srsQueue: JsonRecord;
  studyStreak: JsonRecord;
  dailyMissions: JsonRecord;
  tryoutHistory: JsonRecord[];
  questionHistory: string[];
}

let linkedProgressReady = false;

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function parseJson(value: string | null): unknown {
  if (!value) return null;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

function readStringArray(key: string): string[] {
  const parsed = parseJson(localStorage.getItem(key));
  return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
}

function normalizeFormasi(value: unknown): PlayerProfile['selectedFormasi'] {
  return value === 'cumlaude' || value === 'daerah' ? value : 'umum';
}

function readProfile(): PlayerProfile | null {
  const parsed = parseJson(localStorage.getItem(PROFILE_STORAGE_KEY));
  if (!isRecord(parsed)) return null;
  return {
    nickname: typeof parsed.nickname === 'string' ? parsed.nickname : '',
    rankPoints:
      typeof parsed.rankPoints === 'number' && Number.isFinite(parsed.rankPoints)
        ? Math.max(0, parsed.rankPoints)
        : 0,
    winStreak:
      typeof parsed.winStreak === 'number' && Number.isFinite(parsed.winStreak)
        ? Math.max(0, parsed.winStreak)
        : 0,
    selectedFormasi: normalizeFormasi(parsed.selectedFormasi),
  };
}

function readRecord(key: string): JsonRecord {
  const parsed = parseJson(localStorage.getItem(key));
  return isRecord(parsed) ? parsed : {};
}

function todayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function readTryoutHistory(guestUserId: string): JsonRecord[] {
  const parsed = parseJson(localStorage.getItem(`dpn_tryout_history_${guestUserId}`));
  return Array.isArray(parsed) ? parsed.filter(isRecord) : [];
}

function readQuestionHistory(guestUserId: string): string[] {
  const parsed = parseJson(localStorage.getItem(`dpn_q_history_${guestUserId}`));
  return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
}

function readLocalProgress(additionalGuestIds: string[] = []): AccountProgress {
  const currentGuestId = localStorage.getItem('dpn_user_id');
  const guestIds = Array.from(new Set([currentGuestId, ...additionalGuestIds].filter(
    (id): id is string => Boolean(id)
  )));
  const tryoutHistory = new Map<string, JsonRecord>();
  const questionHistory = new Set<string>();
  for (const guestId of guestIds) {
    for (const item of readTryoutHistory(guestId)) {
      const id = typeof item.id === 'string' ? item.id : JSON.stringify(item);
      tryoutHistory.set(id, item);
    }
    for (const questionId of readQuestionHistory(guestId)) questionHistory.add(questionId);
  }

  const dailyMissions = readRecord(`${DAILY_MISSIONS_PREFIX}${todayKey()}`);
  return {
    version: 1,
    profile: readProfile(),
    bookmarks: readStringArray(BOOKMARK_STORAGE_KEY),
    wrongHistory: readStringArray(WRONG_HISTORY_STORAGE_KEY),
    topicMastery: readRecord(TOPIC_MASTERY_STORAGE_KEY),
    srsQueue: readRecord(SRS_QUEUE_STORAGE_KEY),
    studyStreak: readRecord(STUDY_STREAK_STORAGE_KEY),
    dailyMissions,
    tryoutHistory: Array.from(tryoutHistory.values()),
    questionHistory: Array.from(questionHistory),
  };
}

function mergeRecords(remote: JsonRecord, local: JsonRecord): JsonRecord {
  const merged: JsonRecord = { ...remote };
  for (const [key, localValue] of Object.entries(local)) {
    const remoteValue = remote[key];
    if (isRecord(localValue) && isRecord(remoteValue)) {
      const mergedValue: JsonRecord = { ...remoteValue, ...localValue };
      for (const countKey of [
        'total',
        'perfectCount',
        'wrongCount',
        'streak',
        'plays',
        'correctAnswers',
        'wins',
        'todaySolved',
        'todayCorrect',
        'streakDays',
        'bestStreakDays',
      ]) {
        const remoteCount = remoteValue[countKey];
        const localCount = localValue[countKey];
        if (typeof remoteCount === 'number' && typeof localCount === 'number') {
          mergedValue[countKey] = Math.max(remoteCount, localCount);
        }
      }
      if (key === 'claimed') {
        for (const [claimId, localClaim] of Object.entries(localValue)) {
          if (typeof localClaim === 'boolean' && typeof remoteValue[claimId] === 'boolean') {
            mergedValue[claimId] = localClaim || remoteValue[claimId];
          }
        }
      }
      merged[key] = mergedValue;
    } else {
      merged[key] = localValue;
    }
  }
  return merged;
}

function mergeTryoutHistory(remote: JsonRecord[], local: JsonRecord[]): JsonRecord[] {
  const byId = new Map<string, JsonRecord>();
  for (const item of [...remote, ...local]) {
    const id = typeof item.id === 'string' ? item.id : JSON.stringify(item);
    byId.set(id, item);
  }
  return Array.from(byId.values())
    .sort((a, b) => String(b.tanggal ?? '').localeCompare(String(a.tanggal ?? '')))
    .slice(0, 15);
}

function mergeDailyMissions(remote: JsonRecord, local: JsonRecord): JsonRecord {
  const remoteDate = typeof remote.date === 'string' ? remote.date : '';
  const localDate = typeof local.date === 'string' ? local.date : '';
  if (remoteDate && localDate && remoteDate !== localDate) {
    return localDate > remoteDate ? local : remote;
  }
  return mergeRecords(remote, local);
}

function mergeSrsQueue(remote: JsonRecord, local: JsonRecord): JsonRecord {
  const merged: JsonRecord = { ...remote };
  for (const [questionId, localEntry] of Object.entries(local)) {
    const remoteEntry = remote[questionId];
    if (!isRecord(remoteEntry) || !isRecord(localEntry)) {
      merged[questionId] = localEntry;
      continue;
    }
    const remoteUpdatedAt =
      typeof remoteEntry.updatedAt === 'number' ? remoteEntry.updatedAt : 0;
    const localUpdatedAt = typeof localEntry.updatedAt === 'number' ? localEntry.updatedAt : 0;
    merged[questionId] = localUpdatedAt >= remoteUpdatedAt ? localEntry : remoteEntry;
  }
  return merged;
}

export function mergeAccountProgress(remote: AccountProgress, local: AccountProgress): AccountProgress {
  const remoteProfile = remote.profile;
  const localProfile = local.profile;
  const profile =
    remoteProfile && localProfile
      ? {
          ...remoteProfile,
          ...localProfile,
          nickname: localProfile.nickname.trim() || remoteProfile.nickname,
          rankPoints: Math.max(remoteProfile.rankPoints, localProfile.rankPoints),
          winStreak: Math.max(remoteProfile.winStreak, localProfile.winStreak),
        }
      : localProfile ?? remoteProfile;

  return {
    version: 1,
    profile,
    bookmarks: Array.from(new Set([...remote.bookmarks, ...local.bookmarks])),
    wrongHistory: Array.from(new Set([...remote.wrongHistory, ...local.wrongHistory])),
    topicMastery: mergeRecords(remote.topicMastery, local.topicMastery),
    srsQueue: mergeSrsQueue(remote.srsQueue, local.srsQueue),
    studyStreak: mergeRecords(remote.studyStreak, local.studyStreak),
    dailyMissions: mergeDailyMissions(remote.dailyMissions, local.dailyMissions),
    tryoutHistory: mergeTryoutHistory(remote.tryoutHistory, local.tryoutHistory),
    questionHistory: Array.from(new Set([...remote.questionHistory, ...local.questionHistory])),
  };
}

function normalizeProgress(value: unknown): AccountProgress {
  if (!isRecord(value)) {
    return {
      version: 1,
      profile: null,
      bookmarks: [],
      wrongHistory: [],
      topicMastery: {},
      srsQueue: {},
      studyStreak: {},
      dailyMissions: {},
      tryoutHistory: [],
      questionHistory: [],
    };
  }

  const profileValue = value.profile;
  const profile = isRecord(profileValue)
    ? {
        nickname: typeof profileValue.nickname === 'string' ? profileValue.nickname : '',
        rankPoints:
          typeof profileValue.rankPoints === 'number' && Number.isFinite(profileValue.rankPoints)
            ? Math.max(0, profileValue.rankPoints)
            : 0,
        winStreak:
          typeof profileValue.winStreak === 'number' && Number.isFinite(profileValue.winStreak)
            ? Math.max(0, profileValue.winStreak)
            : 0,
        selectedFormasi: normalizeFormasi(profileValue.selectedFormasi),
      }
    : null;

  return {
    version: 1,
    profile,
    bookmarks: Array.isArray(value.bookmarks)
      ? value.bookmarks.filter((item): item is string => typeof item === 'string')
      : [],
    wrongHistory: Array.isArray(value.wrongHistory)
      ? value.wrongHistory.filter((item): item is string => typeof item === 'string')
      : [],
    topicMastery: isRecord(value.topicMastery) ? value.topicMastery : {},
    srsQueue: isRecord(value.srsQueue) ? value.srsQueue : {},
    studyStreak: isRecord(value.studyStreak) ? value.studyStreak : {},
    dailyMissions: isRecord(value.dailyMissions) ? value.dailyMissions : {},
    tryoutHistory: Array.isArray(value.tryoutHistory)
      ? value.tryoutHistory.filter(isRecord)
      : [],
    questionHistory: Array.isArray(value.questionHistory)
      ? value.questionHistory.filter((item): item is string => typeof item === 'string')
      : [],
  };
}

function writeLocalProgress(progress: AccountProgress, guestUserId: string): void {
  localStorage.setItem(BOOKMARK_STORAGE_KEY, JSON.stringify(progress.bookmarks));
  localStorage.setItem(WRONG_HISTORY_STORAGE_KEY, JSON.stringify(progress.wrongHistory));
  localStorage.setItem(TOPIC_MASTERY_STORAGE_KEY, JSON.stringify(progress.topicMastery));
  localStorage.setItem(SRS_QUEUE_STORAGE_KEY, JSON.stringify(progress.srsQueue));
  localStorage.setItem(STUDY_STREAK_STORAGE_KEY, JSON.stringify(progress.studyStreak));
  if (typeof progress.dailyMissions.date === 'string') {
    localStorage.setItem(
      `${DAILY_MISSIONS_PREFIX}${progress.dailyMissions.date}`,
      JSON.stringify(progress.dailyMissions)
    );
  }
  localStorage.setItem(`dpn_tryout_history_${guestUserId}`, JSON.stringify(progress.tryoutHistory));
  localStorage.setItem(`dpn_q_history_${guestUserId}`, JSON.stringify(progress.questionHistory));
  if (progress.profile) {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(progress.profile));
  }
}

export async function linkGuestIdentity(guestUserId: string): Promise<string> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi untuk autentikasi akun.');
  linkedProgressReady = false;
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw new Error(`Sesi akun tidak dapat diverifikasi: ${userError.message}`);
  if (!userData.user) throw new Error('Silakan masuk terlebih dahulu untuk menautkan progres.');

  const { data, error } = await supabase.rpc('link_guest_account', {
    p_guest_user_id: guestUserId,
  });
  if (error) {
    throw new Error(
      error.code === '23505'
        ? 'Progres sesi ini sudah tertaut ke akun lain. Data tidak digabungkan.'
        : `Gagal menautkan progres: ${error.message}`
    );
  }
  if (typeof data !== 'string' || !data.trim()) {
    throw new Error('Server tidak mengembalikan identitas progres yang valid.');
  }
  return data;
}

export async function syncLinkedAccountProgress(
  mergeRemote = false,
  additionalGuestIds: string[] = []
): Promise<void> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi untuk sinkronisasi progres.');
  if (mergeRemote) linkedProgressReady = false;
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw new Error(`Sesi akun tidak dapat diverifikasi: ${userError.message}`);
  if (!userData.user) {
    linkedProgressReady = false;
    return;
  }
  if (!mergeRemote && !linkedProgressReady) {
    throw new Error('Pulihkan progres akun terlebih dahulu sebelum menyinkronkan perubahan.');
  }

  const { data: row, error: readError } = await supabase
    .from('user_account_links')
    .select('guest_user_id, progress')
    .eq('auth_user_id', userData.user.id)
    .maybeSingle();
  if (readError) throw new Error(`Gagal membaca progres akun: ${readError.message}`);
  if (!row) throw new Error('Identitas akun belum tertaut ke progres sesi.');

  const localProgress = readLocalProgress(additionalGuestIds);
  const progress = mergeRemote
    ? mergeAccountProgress(normalizeProgress(row.progress), localProgress)
    : localProgress;

  writeLocalProgress(progress, row.guest_user_id);
  const { error: saveError } = await supabase.rpc('save_linked_account_progress', {
    p_progress: progress,
  });
  if (saveError) throw new Error(`Gagal menyimpan progres akun: ${saveError.message}`);
  linkedProgressReady = true;
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;

export function scheduleAccountProgressSync(): void {
  if (typeof window === 'undefined' || !supabase) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncTimer = null;
    void syncLinkedAccountProgress().catch((error: unknown) => {
      const message = error instanceof Error ? error.message : 'Gagal menyinkronkan progres akun.';
      window.dispatchEvent(new CustomEvent(SYNC_ERROR_EVENT, { detail: { message } }));
    });
  }, 800);
}

export const accountProgressSyncErrorEvent = SYNC_ERROR_EVENT;
