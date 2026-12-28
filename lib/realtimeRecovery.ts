import { supabase } from './supabase';
import { getReconnectDelayMs, type StudyConnectionStatus } from './studyRoomSync';

export type RecoveryErrorKind = 'none' | 'network' | 'auth' | 'timeout' | 'server';

export type RecoveryLogEntry = {
  atMs: number;
  status: StudyConnectionStatus;
  attempt: number;
  reason: string;
  errorKind: RecoveryErrorKind;
};

export type RecoveryDiagnostics = {
  kind: 'study' | 'tryout-room';
  roomCode: string;
  status: StudyConnectionStatus;
  attempt: number;
  nextRetryAtMs: number | null;
  lastError: string;
  lastErrorKind: RecoveryErrorKind;
  lastConnectedAtMs: number | null;
  authRefreshedAtMs: number | null;
  log: RecoveryLogEntry[];
};

const DIAG_PREFIX = 'dpn_realtime_diag_v1_';
const MAX_LOG_ENTRIES = 25;
const AUTH_REFRESH_BUFFER_SEC = 300; // Refresh JWT when < 5 min remain (prevents 60m expiry mid-exam)

export function classifyRecoveryError(err: unknown): { kind: RecoveryErrorKind; message: string } {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const lower = raw.toLowerCase();
  if (!raw && typeof navigator !== 'undefined' && !navigator.onLine) {
    return { kind: 'network', message: 'Jaringan perangkat sedang offline.' };
  }
  if (/jwt|expired|token|unauthoriz|401|403|invalid refresh|auth/.test(lower)) {
    return { kind: 'auth', message: 'Token sesi kedaluwarsa, memperbarui akses…' };
  }
  if (/abort|timeout|timed_out|timed out/.test(lower)) {
    return { kind: 'timeout', message: 'Server lambat merespons (timeout).' };
  }
  if (/channel_error|failed to fetch|networkerror|offline|err_internet|load failed/.test(lower)) {
    return { kind: 'network', message: 'Koneksi ke server terputus.' };
  }
  if (/5\d\d|reject|denied|forbidden|error/.test(lower)) {
    return { kind: 'server', message: raw || 'Server menolak koneksi ulang.' };
  }
  return { kind: 'network', message: raw || 'Koneksi terputus sementara.' };
}

export function createInitialDiagnostics(
  kind: 'study' | 'tryout-room',
  roomCode: string
): RecoveryDiagnostics {
  return {
    kind,
    roomCode,
    status: 'connecting',
    attempt: 0,
    nextRetryAtMs: null,
    lastError: '',
    lastErrorKind: 'none',
    lastConnectedAtMs: null,
    authRefreshedAtMs: null,
    log: [],
  };
}

export function recordDiagnosticTransition(
  prev: RecoveryDiagnostics,
  update: {
    status: StudyConnectionStatus;
    attempt?: number;
    nextRetryAtMs?: number | null;
    reason?: string;
    errorKind?: RecoveryErrorKind;
    lastError?: string;
    authRefreshedAtMs?: number | null;
    nowMs?: number;
  }
): RecoveryDiagnostics {
  const now = update.nowMs ?? Date.now();
  const attempt = update.attempt ?? prev.attempt;
  const errorKind = update.errorKind ?? (update.status === 'connected' ? 'none' : prev.lastErrorKind);
  const entry: RecoveryLogEntry = {
    atMs: now,
    status: update.status,
    attempt,
    reason: update.reason ?? update.lastError ?? update.status,
    errorKind,
  };
  const next: RecoveryDiagnostics = {
    ...prev,
    status: update.status,
    attempt,
    nextRetryAtMs: update.nextRetryAtMs !== undefined ? update.nextRetryAtMs : update.status === 'connected' ? null : prev.nextRetryAtMs,
    lastError: update.lastError !== undefined ? update.lastError : update.status === 'connected' ? '' : prev.lastError,
    lastErrorKind: errorKind,
    lastConnectedAtMs: update.status === 'connected' ? now : prev.lastConnectedAtMs,
    authRefreshedAtMs: update.authRefreshedAtMs !== undefined ? update.authRefreshedAtMs : prev.authRefreshedAtMs,
    log: [...prev.log.slice(-(MAX_LOG_ENTRIES - 1)), entry],
  };
  saveRecoveryDiagnostics(next);
  return next;
}

export function saveRecoveryDiagnostics(diag: RecoveryDiagnostics): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${DIAG_PREFIX}${diag.kind}`, JSON.stringify(diag));
  } catch {
    // Ignore storage quota/availability errors.
  }
}

export function readRecoveryDiagnostics(kind: 'study' | 'tryout-room'): RecoveryDiagnostics | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${DIAG_PREFIX}${kind}`);
    if (!raw) return null;
    return JSON.parse(raw) as RecoveryDiagnostics;
  } catch {
    return null;
  }
}

export function formatDiagnosticHint(
  diag: RecoveryDiagnostics | null,
  nowMs = Date.now()
): string {
  if (!diag || diag.status === 'connected') return '';
  const parts: string[] = [];
  if (diag.attempt > 0) parts.push(`percobaan ke-${diag.attempt}`);
  if (diag.nextRetryAtMs && diag.nextRetryAtMs > nowMs) {
    const sec = Math.max(1, Math.ceil((diag.nextRetryAtMs - nowMs) / 1000));
    parts.push(`coba lagi ~${sec} dtk`);
  }
  if (diag.lastError) parts.push(diag.lastError);
  return parts.join(' · ');
}

export function computeNextRetry(attempt: number, nowMs = Date.now(), jitter?: number) {
  const delayMs = getReconnectDelayMs(attempt, jitter);
  return { delayMs, nextRetryAtMs: nowMs + delayMs };
}

export type RealtimeAuthClient = {
  auth: {
    getSession: () => Promise<{
      data: { session: { access_token: string; expires_at?: number } | null };
      error: { message: string } | null;
    }>;
    refreshSession: () => Promise<{
      data: { session: { access_token: string; expires_at?: number } | null };
      error: { message: string } | null;
    }>;
  };
  realtime: {
    setAuth: (token: string) => void;
  };
};

/**
 * Ensures the Supabase Realtime WebSocket uses a fresh JWT before rejoining a room
 * during long (60–100+ minute) sessions. Safe no-op for anonymous guest sessions.
 */
export async function refreshRealtimeAuthForReconnect(
  client: RealtimeAuthClient | null = supabase as RealtimeAuthClient | null,
  nowSec = Math.floor(Date.now() / 1000)
): Promise<{ ok: boolean; refreshed: boolean; errorKind: RecoveryErrorKind; errorMessage: string }> {
  if (!client) {
    return { ok: true, refreshed: false, errorKind: 'none', errorMessage: '' };
  }
  try {
    const { data, error } = await client.auth.getSession();
    if (error) {
      const classified = classifyRecoveryError(error.message);
      return { ok: false, refreshed: false, errorKind: classified.kind, errorMessage: classified.message };
    }
    const session = data.session;
    if (!session) {
      // Guest user without Auth session: Realtime works with anon key.
      return { ok: true, refreshed: false, errorKind: 'none', errorMessage: '' };
    }
    const expiresAt = session.expires_at ?? 0;
    const needsRefresh = expiresAt > 0 && expiresAt - nowSec <= AUTH_REFRESH_BUFFER_SEC;
    if (!needsRefresh) {
      client.realtime.setAuth(session.access_token);
      return { ok: true, refreshed: false, errorKind: 'none', errorMessage: '' };
    }
    const refreshed = await client.auth.refreshSession();
    if (refreshed.error || !refreshed.data.session?.access_token) {
      const classified = classifyRecoveryError(refreshed.error?.message || 'Token sesi gagal diperbarui.');
      return { ok: false, refreshed: false, errorKind: classified.kind, errorMessage: classified.message };
    }
    client.realtime.setAuth(refreshed.data.session.access_token);
    return { ok: true, refreshed: true, errorKind: 'none', errorMessage: '' };
  } catch (err) {
    const classified = classifyRecoveryError(err);
    return { ok: false, refreshed: false, errorKind: classified.kind, errorMessage: classified.message };
  }
}
