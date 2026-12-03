import { NextResponse } from 'next/server';
import {
  getServerSupabase,
  isValidUserId,
  sanitizeNickname,
  checkMemoryRateLimit,
  getClientRateKey,
  isMissingRpcError,
} from '@/lib/server/supabaseServer';

const STORAGE_PATH_RE = /^https:\/\/[a-zA-Z0-9.-]+\/storage\/v1\/object\/public\/photobooth\/[^/?#]+$/;

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const userId = body.userId;
  const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
  if (!isValidUserId(userId)) {
    return NextResponse.json({ ok: false, error: 'userId tidak valid.' }, { status: 400 });
  }
  if (!STORAGE_PATH_RE.test(imageUrl)) {
    return NextResponse.json({ ok: false, error: 'URL foto harus berasal dari bucket photobooth resmi.' }, { status: 400 });
  }

  // Jika env NEXT_PUBLIC_SUPABASE_URL terset, pastikan host-nya cocok persis
  const configuredUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (configuredUrl) {
    try {
      const expectedHost = new URL(configuredUrl).host;
      const providedHost = new URL(imageUrl).host;
      if (expectedHost !== providedHost) {
        return NextResponse.json({ ok: false, error: 'Host storage foto tidak diizinkan.' }, { status: 400 });
      }
    } catch {
      return NextResponse.json({ ok: false, error: 'URL foto tidak valid.' }, { status: 400 });
    }
  }

  if (!checkMemoryRateLimit(getClientRateKey(req, 'photobooth-entry', userId), 6, 60_000)) {
    return NextResponse.json({ ok: false, error: 'Terlalu sering mengupload foto. Tunggu sebentar.' }, { status: 429 });
  }

  const nickname = sanitizeNickname(body.nickname, 'Pejuang');
  const ctx = getServerSupabase();
  if (!ctx) {
    return NextResponse.json({ ok: false, error: 'Supabase belum dikonfigurasi.' }, { status: 503 });
  }

  const { data: rpcData, error: rpcErr } = await ctx.client.rpc('create_photobooth_entry', {
    p_user_id: userId,
    p_nickname: nickname,
    p_image_url: imageUrl,
  });

  if (!rpcErr) {
    const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
    return NextResponse.json({ ok: true, entry: row ?? null });
  }

  if (isMissingRpcError(rpcErr)) {
    const { data, error } = await ctx.client
      .from('photobooth_gallery')
      .insert({ user_id: userId, nickname, image_url: imageUrl, reactions: {} })
      .select()
      .single();
    if (!error) {
      return NextResponse.json({ ok: true, entry: data });
    }
  }

  return NextResponse.json(
    { ok: false, error: rpcErr?.message ?? 'Gagal menyimpan foto ke galeri.' },
    { status: 500 }
  );
}
