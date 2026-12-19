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

  const keyId = process.env.TURN_KEY_ID;
  const keySecret = process.env.TURN_KEY_API_TOKEN;
  if (!keyId || !keySecret) {
    return json({ configured: false, error: 'TURN belum dikonfigurasi.' }, 503);
  }

  try {
    const response = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${keySecret}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ttl: 3600 }),
        cache: 'no-store',
        signal: AbortSignal.timeout(8_000),
      },
    );

    if (!response.ok) return json({ error: 'Layanan relay audio sedang gagal membuat kredensial.' }, 502);
    const payload = (await response.json()) as { iceServers?: RTCIceServer[] };
    if (!Array.isArray(payload.iceServers) || payload.iceServers.length === 0) {
      return json({ error: 'Layanan relay audio memberi konfigurasi yang tidak valid.' }, 502);
    }

    return json({ configured: true, iceServers: payload.iceServers });
  } catch {
    return json({ error: 'Layanan relay audio tidak dapat dijangkau.' }, 502);
  }
}
