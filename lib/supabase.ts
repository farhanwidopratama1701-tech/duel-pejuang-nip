import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  '';

export const supabase =
  supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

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
