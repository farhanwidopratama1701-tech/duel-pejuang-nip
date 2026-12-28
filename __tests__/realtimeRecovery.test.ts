import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  classifyRecoveryError,
  computeNextRetry,
  createInitialDiagnostics,
  formatDiagnosticHint,
  readRecoveryDiagnostics,
  recordDiagnosticTransition,
  refreshRealtimeAuthForReconnect,
  type RealtimeAuthClient,
} from '@/lib/realtimeRecovery';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('realtimeRecovery — unified auth refresh & diagnostics', () => {
  it('refreshes expiring JWT (>55m into a 100m exam) and pushes new token to realtime.setAuth before rejoin', async () => {
    const setAuth = vi.fn();
    const refreshSession = vi.fn().mockResolvedValue({
      data: { session: { access_token: 'fresh-jwt-100m', expires_at: 10000 } },
      error: null,
    });
    const fakeClient: RealtimeAuthClient = {
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: { session: { access_token: 'expiring-jwt', expires_at: 1200 } }, // only 200s left
          error: null,
        }),
        refreshSession,
      },
      realtime: { setAuth },
    };
    const result = await refreshRealtimeAuthForReconnect(fakeClient, 1000);
    expect(result).toEqual({ ok: true, refreshed: true, errorKind: 'none', errorMessage: '' });
    expect(refreshSession).toHaveBeenCalledTimes(1);
    expect(setAuth).toHaveBeenCalledWith('fresh-jwt-100m');
  });

  it('reuses valid token without unnecessary refresh and safely skips guests', async () => {
    const setAuth = vi.fn();
    const refreshSession = vi.fn();
    const validClient: RealtimeAuthClient = {
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: { session: { access_token: 'valid-jwt', expires_at: 5000 } }, // 4000s left
          error: null,
        }),
        refreshSession,
      },
      realtime: { setAuth },
    };
    const res1 = await refreshRealtimeAuthForReconnect(validClient, 1000);
    expect(res1.ok).toBe(true);
    expect(res1.refreshed).toBe(false);
    expect(refreshSession).not.toHaveBeenCalled();
    expect(setAuth).toHaveBeenCalledWith('valid-jwt');

    const guestClient: RealtimeAuthClient = {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
        refreshSession,
      },
      realtime: { setAuth },
    };
    const res2 = await refreshRealtimeAuthForReconnect(guestClient, 1000);
    expect(res2).toEqual({ ok: true, refreshed: false, errorKind: 'none', errorMessage: '' });
  });

  it('classifies network, auth, timeout, and server errors distinctly for diagnostics', () => {
    expect(classifyRecoveryError('JWT expired').kind).toBe('auth');
    expect(classifyRecoveryError('TIMED_OUT').kind).toBe('timeout');
    expect(classifyRecoveryError('Failed to fetch').kind).toBe('network');
    expect(classifyRecoveryError('HTTP 503 rejected').kind).toBe('server');
  });

  it('records and persists transition log with attempt, nextRetryAt, and reason', () => {
    let diag = createInitialDiagnostics('tryout-room', 'TO-DIAG');
    const retry = computeNextRetry(1, 1000, 0);
    diag = recordDiagnosticTransition(diag, {
      status: 'disconnected',
      attempt: 1,
      nextRetryAtMs: retry.nextRetryAtMs,
      errorKind: 'timeout',
      lastError: 'Server lambat merespons (timeout).',
      nowMs: 1000,
    });
    expect(formatDiagnosticHint(diag, 1000)).toBe('percobaan ke-1 · coba lagi ~2 dtk · Server lambat merespons (timeout).');
    diag = recordDiagnosticTransition(diag, { status: 'reconnecting', attempt: 2, nowMs: 3000 });
    diag = recordDiagnosticTransition(diag, { status: 'syncing', attempt: 2, nowMs: 3500 });
    diag = recordDiagnosticTransition(diag, { status: 'connected', attempt: 0, nowMs: 4000 });

    const persisted = readRecoveryDiagnostics('tryout-room');
    expect(persisted?.status).toBe('connected');
    expect(persisted?.log.map((e) => e.status)).toEqual(['disconnected', 'reconnecting', 'syncing', 'connected']);
    expect(persisted?.lastError).toBe('');
    expect(formatDiagnosticHint(persisted, 4000)).toBe('');
  });
});
