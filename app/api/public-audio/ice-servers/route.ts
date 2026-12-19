import { NextResponse } from 'next/server';

const REQUEST_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 20;
const requestsByIp = new Map<string, { count: number; resetAt: number }>();

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store, max-age=0' },
  });
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const origin = request.headers.get('origin');
  if (origin) {
    try {
      if (new URL(origin).host !== requestUrl.host) return json({ error: 'Origin tidak diizinkan.' }, 403);
    } catch {
      return json({ error: 'Origin tidak valid.' }, 403);
    }
  }

  const now = Date.now();
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const limit = requestsByIp.get(ip);
  if (limit && limit.resetAt > now && limit.count >= MAX_REQUESTS_PER_WINDOW) {
    return json({ error: 'Terlalu banyak permintaan kredensial audio.' }, 429);
  }
  if (!limit || limit.resetAt <= now) requestsByIp.set(ip, { count: 1, resetAt: now + REQUEST_WINDOW_MS });
  else limit.count += 1;

  const configuredAppName = process.env.METERED_APP_NAME?.trim();
  const apiKey = process.env.METERED_API_KEY?.trim();
  if (!configuredAppName || !apiKey) {
    return json({ configured: false, error: 'Relay audio gratis belum dikonfigurasi.' }, 503);
  }
  const unwrappedAppName = configuredAppName.trim().replace(/^['"`]|['"`]$/g, '');
  const withoutProtocol = unwrappedAppName.replace(/^https?:\/\//i, '');
  const appName = withoutProtocol
    .split(/[/?#]/, 1)[0]
    .replace(/\.metered\.live$/i, '');
  if (!/^[a-z0-9_-]+$/i.test(appName)) {
    return json({ error: 'Nama app Metered tidak valid. Periksa METERED_APP_NAME di Vercel.' }, 500);
  }

  try {
    const response = await fetch(
      `https://${encodeURIComponent(appName)}.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(apiKey)}`,
      {
        method: 'GET',
        cache: 'no-store',
        signal: AbortSignal.timeout(8_000),
      },
    );

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        return json({ error: 'API key Metered tidak valid atau tidak memiliki akses TURN.' }, 502);
      }
      if (response.status === 404) {
        return json({ error: 'Nama app Metered tidak ditemukan. Periksa METERED_APP_NAME di Vercel.' }, 502);
      }
      if (response.status === 429) {
        return json({ error: 'Batas pemakaian atau permintaan Metered tercapai.' }, 502);
      }
      return json({ error: `Metered gagal membuat kredensial (HTTP ${response.status}).` }, 502);
    }
    const iceServers = (await response.json()) as RTCIceServer[];
    if (!Array.isArray(iceServers) || iceServers.length === 0) {
      return json({ error: 'Layanan relay audio memberi konfigurasi yang tidak valid.' }, 502);
    }

    return json({ configured: true, iceServers });
  } catch (err) {
    const cause = err instanceof Error && 'cause' in err ? err.cause : null;
    const code = cause && typeof cause === 'object' && 'code' in cause && typeof cause.code === 'string'
      ? cause.code
      : err instanceof Error && err.name === 'TimeoutError'
        ? 'TIMEOUT'
        : 'NETWORK_ERROR';
    return json({ error: `Server tidak dapat menghubungi Metered (${code}).` }, 502);
  }
}
