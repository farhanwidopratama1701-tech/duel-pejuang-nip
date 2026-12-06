import type { PlayerProfile } from './types';
import { getOrCreateUserId, loadProfile, normalizeLoadedProfile, reconcileRemoteProfile, saveProfile } from './gameLogic';
import {
  loadBookmarkedQuestionIds,
  loadTopicMastery,
  loadWrongHistoryIds,
  type TopicBreakdownItem,
} from './studyReview';
import { fetchArenaProfileByUserId, type GlobalLeaderboardRow } from './leaderboardSupabase';

export interface ProfileBackupPayload {
  v: 1;
  userId: string;
  profile: PlayerProfile;
  bookmarks?: string[];
  wrongHistory?: string[];
  topicMastery?: TopicBreakdownItem[];
  exportedAt: string;
}

const CODE_PREFIX = 'DPN1-';
const BOOKMARK_STORAGE_KEY = 'dpn_bookmarked_questions';
const WRONG_HISTORY_STORAGE_KEY = 'dpn_wrong_history';
const TOPIC_MASTERY_STORAGE_KEY = 'dpn_topic_mastery';

function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUtf8(b64url: string): string {
  const base64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(padded, 'base64').toString('utf8');
}

/** Deterministic FNV-1a 32-bit checksum encoded in base36 for tamper detection. */
export function computeBackupChecksum(data: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < data.length; i++) {
    hash ^= data.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36).padStart(6, '0');
}

export function exportProfileBackupCode(input?: {
  userId?: string;
  profile?: PlayerProfile;
  bookmarks?: string[];
  wrongHistory?: string[];
  topicMastery?: TopicBreakdownItem[];
}): string {
  const userId = input?.userId ?? getOrCreateUserId();
  const profile = normalizeLoadedProfile(input?.profile ?? loadProfile());
  const bookmarks = input?.bookmarks ?? loadBookmarkedQuestionIds();
  const wrongHistory = input?.wrongHistory ?? loadWrongHistoryIds();
  const topicMastery = input?.topicMastery ?? loadTopicMastery();

  const payload: ProfileBackupPayload = {
    v: 1,
    userId,
    profile,
    bookmarks: bookmarks.slice(0, 200),
    wrongHistory: wrongHistory.slice(0, 200),
    topicMastery: topicMastery.slice(0, 60),
    exportedAt: new Date().toISOString(),
  };

  const encoded = utf8ToBase64Url(JSON.stringify(payload));
  const checksum = computeBackupChecksum(encoded);
  return `${CODE_PREFIX}${encoded}.${checksum}`;
}

export function parseProfileBackupCode(
  rawCode: string
): { ok: true; payload: ProfileBackupPayload } | { ok: false; error: string } {
  const trimmed = rawCode.trim();
  if (!trimmed.startsWith(CODE_PREFIX)) {
    return {
      ok: false,
      error: 'Format kode backup tidak dikenali. Kode harus diawali dengan "DPN1-".',
    };
  }

  const body = trimmed.slice(CODE_PREFIX.length);
  const dotIdx = body.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === body.length - 1) {
    return { ok: false, error: 'Kode backup tidak lengkap atau terpotong.' };
  }

  const encoded = body.slice(0, dotIdx);
  const checksum = body.slice(dotIdx + 1);
  if (computeBackupChecksum(encoded) !== checksum) {
    return {
      ok: false,
      error: 'Kode backup tidak valid atau telah berubah (checksum tidak cocok).',
    };
  }

  try {
    const jsonText = base64UrlToUtf8(encoded);
    const parsed = JSON.parse(jsonText) as Partial<ProfileBackupPayload>;
    if (!parsed || parsed.v !== 1 || typeof parsed.userId !== 'string') {
      return { ok: false, error: 'Versi atau struktur data kode backup tidak didukung.' };
    }
    if (!/^[a-zA-Z0-9_-]{4,100}$/.test(parsed.userId)) {
      return { ok: false, error: 'ID sesi di dalam kode backup tidak valid.' };
    }
    const profile = normalizeLoadedProfile(parsed.profile);
    return {
      ok: true,
      payload: {
        v: 1,
        userId: parsed.userId,
        profile,
        bookmarks: Array.isArray(parsed.bookmarks)
          ? parsed.bookmarks.filter((id): id is string => typeof id === 'string')
          : [],
        wrongHistory: Array.isArray(parsed.wrongHistory)
          ? parsed.wrongHistory.filter((id): id is string => typeof id === 'string')
          : [],
        topicMastery: Array.isArray(parsed.topicMastery)
          ? parsed.topicMastery
          : [],
        exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      },
    };
  } catch {
    return { ok: false, error: 'Gagal membaca isi kode backup.' };
  }
}

export async function importProfileBackupCode(
  rawCode: string,
  options?: {
    fetchRemote?: (userId: string) => Promise<GlobalLeaderboardRow | null>;
  }
): Promise<
  | { ok: true; profile: PlayerProfile; userId: string; restoredRemote: boolean; notice: string }
  | { ok: false; error: string }
> {
  const parsed = parseProfileBackupCode(rawCode);
  if (!parsed.ok) return parsed;

  const { payload } = parsed;
  let finalProfile = payload.profile;
  let restoredRemote = false;

  const remoteFetcher = options?.fetchRemote ?? fetchArenaProfileByUserId;
  try {
    const remoteRow = await remoteFetcher(payload.userId);
    if (remoteRow) {
      const merged = reconcileRemoteProfile(finalProfile, payload.userId, remoteRow);
      if (merged) {
        finalProfile = merged;
        restoredRemote = true;
      }
    }
  } catch {
    // Tetap pulihkan data lokal meski jaringan offline
  }

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('dpn_user_id', payload.userId);
      saveProfile(finalProfile);
      if (Array.isArray(payload.bookmarks)) {
        localStorage.setItem(BOOKMARK_STORAGE_KEY, JSON.stringify(payload.bookmarks));
      }
      if (Array.isArray(payload.wrongHistory)) {
        localStorage.setItem(WRONG_HISTORY_STORAGE_KEY, JSON.stringify(payload.wrongHistory));
      }
      if (Array.isArray(payload.topicMastery)) {
        localStorage.setItem(TOPIC_MASTERY_STORAGE_KEY, JSON.stringify(payload.topicMastery));
      }
    } catch {
      return { ok: false, error: 'Gagal menyimpan data ke penyimpanan browser.' };
    }
  }

  const label = finalProfile.nickname || 'Pejuang';
  return {
    ok: true,
    profile: finalProfile,
    userId: payload.userId,
    restoredRemote,
    notice: restoredRemote
      ? `Profil "${label}" (${finalProfile.rankPoints} RP) dipulihkan & disinkronkan dengan server.`
      : `Profil "${label}" (${finalProfile.rankPoints} RP) berhasil dipulihkan dari kode backup.`,
  };
}
