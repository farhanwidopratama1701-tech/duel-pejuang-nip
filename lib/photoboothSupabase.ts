// lib/photoboothSupabase.ts
// Upload foto ke Supabase Storage & kelola reaksi galeri photobooth

import { supabase, isSupabaseConfigured } from './supabase';

export interface PhotoboothEntry {
  id: string;
  user_id: string;
  nickname: string;
  image_url: string;
  reactions: Record<string, number>;
  created_at: string;
}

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
  const filename = `${userId}_${Date.now()}.jpg`;
  const { error } = await supabase.storage
    .from('photobooth')
    .upload(filename, compressed, { contentType: 'image/jpeg', upsert: false });
  if (error) { console.error('Upload foto gagal:', error); return null; }
  const { data } = supabase.storage.from('photobooth').getPublicUrl(filename);
  return data.publicUrl;
}

/** Simpan entry foto ke tabel photobooth_gallery */
export async function savePhotoEntry(
  userId: string,
  nickname: string,
  imageUrl: string
): Promise<PhotoboothEntry | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase
    .from('photobooth_gallery')
    .insert({ user_id: userId, nickname, image_url: imageUrl, reactions: {} })
    .select()
    .single();
  if (error) { console.error('Simpan entry gagal:', error); return null; }
  return data as PhotoboothEntry;
}

/** Hapus foto dari tabel photobooth_gallery dan Storage bucket */
export async function deletePhotoEntry(photo: PhotoboothEntry, userId: string): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase || photo.user_id !== userId) return false;

  // Hapus file di Storage jika URL berasal dari bucket photobooth
  const marker = '/photobooth/';
  const idx = photo.image_url.indexOf(marker);
  if (idx !== -1) {
    const filename = decodeURIComponent(photo.image_url.slice(idx + marker.length).split('?')[0]);
    if (filename) {
      await supabase.storage.from('photobooth').remove([filename]);
    }
  }

  const { error } = await supabase
    .from('photobooth_gallery')
    .delete()
    .eq('id', photo.id)
    .eq('user_id', userId);

  if (error) {
    console.error('Hapus foto gagal:', error);
    return false;
  }
  return true;
}

/** Tambah/toggle reaksi emoji pada foto */
export async function addReaction(
  photoId: string,
  emoji: string,
  currentReactions: Record<string, number>
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const updated = { ...currentReactions };
  updated[emoji] = (updated[emoji] ?? 0) + 1;
  await supabase
    .from('photobooth_gallery')
    .update({ reactions: updated })
    .eq('id', photoId);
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
