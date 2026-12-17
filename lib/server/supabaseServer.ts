import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabasePublicKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  '';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

export interface ServerSupabaseContext {
  client: SupabaseClient;
  isAdmin: boolean;
}

/**
 * Ambil Supabase client di sisi server.
 * Menggunakan SUPABASE_SERVICE_ROLE_KEY jika tersedia; jika belum dikonfigurasi,
 * jatuh ke publishable key (atau anon key lama) dan berkomunikasi lewat RPC SECURITY DEFINER.
 */
export function getServerSupabase(): ServerSupabaseContext | null {
  if (!supabaseUrl) return null;
  if (supabaseServiceRoleKey) {
    return {
      client: createClient(supabaseUrl, supabaseServiceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      }),
      isAdmin: true,
    };
  }
  if (supabasePublicKey) {
    return {
      client: createClient(supabaseUrl, supabasePublicKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      }),
      isAdmin: false,
    };
  }
  return null;
}

export function isValidUserId(userId: unknown): userId is string {
  return (
    typeof userId === 'string' &&
    userId.trim().length >= 6 &&
    userId.length <= 128 &&
    !/\s/.test(userId)
  );
}

export function sanitizeNickname(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 24);
  return cleaned || fallback;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

/** Light per-instance sliding-window rate limiter untuk proteksi endpoint API */
const rateBucket = new Map<string, { count: number; resetAt: number }>();

export function checkMemoryRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  // Periodic pruning agar map tidak tumbuh tanpa batas
  if (rateBucket.size > 2000) {
    for (const [k, v] of rateBucket) {
      if (v.resetAt <= now) rateBucket.delete(k);
    }
  }

  const entry = rateBucket.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBucket.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

export function getClientRateKey(req: Request, scope: string, userId?: string): string {
  const fwd = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = req.headers.get('x-real-ip')?.trim();
  const ip = fwd || realIp || 'local';
  return `${scope}:${ip}:${userId ?? 'anon'}`;
}

export function isMissingRpcError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST202' ||
    error.code === '42883' ||
    Boolean(error.message?.includes('Could not find the function'))
  );
}

/**
 * Rate limiter persisten lintas cold-start / worker Vercel menggunakan PostgreSQL RPC
 * (`check_api_rate_limit` pada migration 007), dengan fallback aman ke memori bila RPC belum terpasang.
 */
export async function checkPersistentRateLimit(
  req: Request,
  scope: string,
  maxRequests: number,
  windowMs: number,
  userId?: string,
  ctxOverride?: ServerSupabaseContext | null
): Promise<boolean> {
  const key = getClientRateKey(req, scope, userId);
  if (!checkMemoryRateLimit(key, maxRequests, windowMs)) {
    return false;
  }

  const ctx = ctxOverride === undefined ? getServerSupabase() : ctxOverride;
  if (!ctx) return true;

  const windowSeconds = Math.max(1, Math.min(3600, Math.ceil(windowMs / 1000)));
  try {
    const { data, error } = await ctx.client.rpc('check_api_rate_limit', {
      p_key: key.slice(0, 180),
      p_max_requests: maxRequests,
      p_window_seconds: windowSeconds,
    });
    if (error) {
      return true;
    }
    if (typeof data === 'boolean') {
      return data;
    }
    return true;
  } catch {
    return true;
  }
}
