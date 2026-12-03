import { NextResponse } from 'next/server';
import {
  getServerSupabase,
  isUuid,
  checkMemoryRateLimit,
  getClientRateKey,
  isMissingRpcError,
} from '@/lib/server/supabaseServer';

const ALLOWED_EMOJIS = new Set(['🔥', '💪', '⭐', '🏆', '❤️']);

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const photoId = body.photoId;
  const emoji = typeof body.emoji === 'string' ? body.emoji : '';

  if (!isUuid(photoId)) {
    return NextResponse.json({ ok: false, error: 'photoId tidak valid.' }, { status: 400 });
  }
  if (!ALLOWED_EMOJIS.has(emoji)) {
    return NextResponse.json({ ok: false, error: 'Emoji reaksi tidak valid.' }, { status: 400 });
  }

  if (!checkMemoryRateLimit(getClientRateKey(req, 'photobooth-react'), 40, 60_000)) {
    return NextResponse.json({ ok: false, error: 'Terlalu cepat memberi reaksi.' }, { status: 429 });
  }

  const ctx = getServerSupabase();
  if (!ctx) {
    return NextResponse.json({ ok: false, error: 'Supabase belum dikonfigurasi.' }, { status: 503 });
  }

  const { data: reactions, error: rpcErr } = await ctx.client.rpc('increment_photobooth_reaction', {
    p_photo_id: photoId,
    p_emoji: emoji,
  });

  if (!rpcErr) {
    return NextResponse.json({ ok: true, reactions: reactions ?? {} });
  }

  // Fallback jika migration 006 belum dijalankan
  if (isMissingRpcError(rpcErr)) {
    const { data: existing } = await ctx.client
      .from('photobooth_gallery')
      .select('reactions')
      .eq('id', photoId)
      .maybeSingle();

    const current = (existing?.reactions as Record<string, number> | undefined) ?? {};
    const updated = { ...current, [emoji]: (current[emoji] ?? 0) + 1 };
    const { error: updErr } = await ctx.client
      .from('photobooth_gallery')
      .update({ reactions: updated })
      .eq('id', photoId);

    if (!updErr) {
      return NextResponse.json({ ok: true, reactions: updated });
    }
  }

  return NextResponse.json({ ok: false, error: 'Gagal memperbarui reaksi.' }, { status: 500 });
}
