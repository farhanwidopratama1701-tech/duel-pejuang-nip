// lib/photoboothSupabase.ts
// Upload foto ke Supabase Storage & kelola galeri photobooth via server API / RPC aman

import { supabase, isSupabaseConfigured } from './supabase';

export interface PhotoboothEntry {
  id: string;
  user_id: string;
  nickname: string;
  image_url: string;
  reactions: Record<string, number>;
  created_at: string;
}

const MAX_UPLOAD_BYTES = 1024 * 1024; // 1 MB hard cap

/** Kompres Blob/File gambar ke maksimal maxKB KB via Canvas */
export async function compressImage(blob: Blob, maxKB = 400): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement('canvas');
      let { width, height } = img;
      // Resize proporsional jika > 1200px
      const MAX_DIM = 1200;
      if (width > MAX_DIM || height > MAX_DIM) {
        const ratio = Math.min(MAX_DIM / width, MAX_DIM / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, width, height);

      let quality = 0.85;
      const tryCompress = () => {
        canvas.toBlob(
          (result) => {
            if (!result) { reject(new Error('Canvas toBlob gagal')); return; }
            if (result.size <= maxKB * 1024 || quality <= 0.3) {
              resolve(result);
            } else {
              quality -= 0.1;
              tryCompress();
            }
          },
          'image/jpeg',
          quality
        );
      };
      tryCompress();
    };
    img.onerror = reject;
    img.src = url;
  });
}

/** Upload foto ke Supabase Storage bucket "photobooth" */
export async function uploadPhoto(blob: Blob, userId: string): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const compressed = await compressImage(blob);
  if (compressed.size > MAX_UPLOAD_BYTES) {
    console.error('Ukuran foto melebihi batas 1 MB setelah kompresi.');
    return null;
  }
  const safeUid = userId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'guest';
  const filename = `${safeUid}_${Date.now()}.jpg`;
  const { error } = await supabase.storage
    .from('photobooth')
    .upload(filename, compressed, { contentType: 'image/jpeg', upsert: false });
  if (error) { console.error('Upload foto gagal:', error); return null; }
  const { data } = supabase.storage.from('photobooth').getPublicUrl(filename);
  return data.publicUrl;
}

/** Simpan entry foto ke tabel photobooth_gallery via Server API tervalidasi */
export async function savePhotoEntry(
  userId: string,
  nickname: string,
  imageUrl: string
): Promise<PhotoboothEntry | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const res = await fetch('/api/photobooth/entry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, nickname, imageUrl }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { ok: boolean; entry?: PhotoboothEntry | null };
    return json.entry ?? null;
  } catch (error) {
    console.error('Simpan entry gagal:', error);
    return null;
  }
}

/** Hapus foto milik sendiri melalui endpoint server tervalidasi */
export async function deletePhotoEntry(photo: PhotoboothEntry, userId: string): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase || photo.user_id !== userId) return false;

  try {
    const res = await fetch('/api/photobooth/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ photoId: photo.id, userId }),
    });
    if (!res.ok) return false;
    const json = (await res.json()) as { ok?: boolean };
    return Boolean(json.ok);
  } catch (error) {
    console.error('Hapus foto gagal:', error);
    return false;
  }
}

/** Tambah reaksi emoji secara atomik via Server API / RPC (bebas race condition) */
export async function addReaction(
  photoId: string,
  emoji: string,
  _currentReactions?: Record<string, number>
): Promise<Record<string, number> | null> {
  void _currentReactions;
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const res = await fetch('/api/photobooth/react', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ photoId, emoji }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { ok?: boolean; reactions?: Record<string, number> };
    return json.reactions ?? null;
  } catch {
    return null;
  }
}

/** Ambil 30 foto terbaru */
export async function getGallery(): Promise<PhotoboothEntry[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data } = await supabase
    .from('photobooth_gallery')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(30);
  return (data as PhotoboothEntry[]) ?? [];
}

/** Subscribe realtime perubahan galeri */
export function subscribeGallery(callback: (rows: PhotoboothEntry[]) => void) {
  if (!isSupabaseConfigured || !supabase) return null;
  const client = supabase;
  const channelName = `photobooth-gallery-${Math.random().toString(36).slice(2, 8)}`;
  const channel = client
    .channel(channelName)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'photobooth_gallery' },
      async () => {
        const rows = await getGallery();
        callback(rows);
      }
    )
    .subscribe();
  return () => {
    client.removeChannel(channel);
  };
}
