import { NextResponse } from 'next/server';
import {
  getServerSupabase,
  isUuid,
  isValidUserId,
  checkMemoryRateLimit,
  getClientRateKey,
  isMissingRpcError,
} from '@/lib/server/supabaseServer';

function extractPhotoboothFilename(imageUrl: string): string | null {
  const marker = '/photobooth/';
  const idx = imageUrl.indexOf(marker);
  if (idx === -1) return null;
  const raw = decodeURIComponent(imageUrl.slice(idx + marker.length).split('?')[0]);
  if (!raw || raw.includes('/') || raw.includes('..')) return null;
  return raw;
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const photoId = body.photoId;
  const userId = body.userId;

  if (!isUuid(photoId)) {
    return NextResponse.json({ ok: false, error: 'photoId tidak valid.' }, { status: 400 });
  }
  if (!isValidUserId(userId)) {
    return NextResponse.json({ ok: false, error: 'userId tidak valid.' }, { status: 400 });
  }

  if (!checkMemoryRateLimit(getClientRateKey(req, 'photobooth-delete', userId), 15, 60_000)) {
    return NextResponse.json({ ok: false, error: 'Terlalu banyak permintaan hapus.' }, { status: 429 });
  }

  const ctx = getServerSupabase();
  if (!ctx) {
    return NextResponse.json({ ok: false, error: 'Supabase belum dikonfigurasi.' }, { status: 503 });
  }

  let deletedImageUrl: string | null = null;
  const { data: rpcUrl, error: rpcErr } = await ctx.client.rpc('delete_photobooth_entry', {
    p_photo_id: photoId,
    p_user_id: userId,
  });

  if (!rpcErr) {
    if (!rpcUrl) {
      return NextResponse.json({ ok: false, error: 'Foto tidak ditemukan atau bukan milikmu.' }, { status: 403 });
    }
    deletedImageUrl = String(rpcUrl);
  } else if (isMissingRpcError(rpcErr)) {
    // Fallback pre-migration 006: cek owner sebelum delete
    const { data: existing } = await ctx.client
      .from('photobooth_gallery')
      .select('id, user_id, image_url')
      .eq('id', photoId)
      .maybeSingle();

    if (!existing || existing.user_id !== userId) {
      return NextResponse.json({ ok: false, error: 'Foto tidak ditemukan atau bukan milikmu.' }, { status: 403 });
    }

    const { error: delErr } = await ctx.client
      .from('photobooth_gallery')
      .delete()
      .eq('id', photoId)
      .eq('user_id', userId);

    if (delErr) {
      return NextResponse.json({ ok: false, error: 'Gagal menghapus foto.' }, { status: 500 });
    }
    deletedImageUrl = String(existing.image_url ?? '');
  } else {
    return NextResponse.json({ ok: false, error: 'Gagal menghapus foto.' }, { status: 500 });
  }

  // Hapus file di Storage (efektif saat SUPABASE_SERVICE_ROLE_KEY terpasang; aman bila tidak)
  if (deletedImageUrl) {
    const filename = extractPhotoboothFilename(deletedImageUrl);
    if (filename) {
      await ctx.client.storage.from('photobooth').remove([filename]).catch(() => {});
    }
  }

  return NextResponse.json({ ok: true });
}
