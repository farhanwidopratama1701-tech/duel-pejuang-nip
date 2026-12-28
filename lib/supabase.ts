import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  '';

export const supabase =
  supabaseUrl && supabaseKey
    ? createClient(supabaseUrl, supabaseKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
        },
      })
    : null;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

let inactivityRefreshPromise: Promise<void> | null = null;

/** Refresh a persisted session when a returning user has been away from the app. */
export function refreshAuthSessionAfterInactivity(): Promise<void> {
  if (!supabase) return Promise.resolve();
  if (inactivityRefreshPromise) return inactivityRefreshPromise;

  inactivityRefreshPromise = (async () => {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) return;

    const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
    if (!refreshError && refreshed.session?.access_token) {
      supabase.realtime.setAuth(refreshed.session.access_token);
    }
    if (refreshError && /expired|invalid.*refresh|refresh.*token|session/i.test(refreshError.message)) {
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
    }
  })().finally(() => {
    inactivityRefreshPromise = null;
  });

  return inactivityRefreshPromise;
}

/**
 * Verifies the active Supabase auth user, automatically refreshing an expired JWT
 * once before failing. Clears stale local sessions if refresh is no longer possible.
 */
export async function getVerifiedAuthUser(): Promise<{
  user: { id: string; email?: string | null } | null;
  error: Error | null;
}> {
  if (!supabase) return { user: null, error: null };

  // Guests with no stored session should not see an "expired session" error.
  const sessionCheck = await supabase.auth.getSession();
  if (!sessionCheck.data.session) {
    return { user: null, error: null };
  }

  const first = await supabase.auth.getUser();
  if (!first.error) {
    return { user: first.data.user ?? null, error: null };
  }

  const msg = first.error.message || '';
  const looksExpired = /expired|invalid jwt|jwt|signature|session/i.test(msg);
  if (looksExpired) {
    const refreshed = await supabase.auth.refreshSession();
    if (!refreshed.error && refreshed.data.user) {
      return { user: refreshed.data.user, error: null };
    }
    await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
    return {
      user: null,
      error: new Error('Sesi akun telah berakhir. Silakan masuk kembali dengan ID & PIN.'),
    };
  }

  return { user: null, error: new Error(`Sesi akun tidak dapat diverifikasi: ${msg}`) };
}

export type InternalAccountAuthStatus = 'ready' | 'confirmation-required' | 'unavailable';

/** Internal ID/PIN accounts use an app-owned alias instead of a deliverable mailbox. */
export async function getInternalAccountAuthStatus(): Promise<InternalAccountAuthStatus> {
  if (!supabase || !supabaseUrl || !supabaseKey) return 'unavailable';

  try {
    const response = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/auth/v1/settings`, {
      headers: { apikey: supabaseKey },
      cache: 'no-store',
    });
    if (!response.ok) return 'unavailable';

    const settings = (await response.json()) as {
      external?: { email?: boolean };
      mailer_autoconfirm?: boolean;
    };
    if (settings.external?.email === false) return 'unavailable';
    return settings.mailer_autoconfirm === true ? 'ready' : 'confirmation-required';
  } catch {
    return 'unavailable';
  }
}
