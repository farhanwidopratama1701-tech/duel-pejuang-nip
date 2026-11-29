'use client';

// components/photobooth/PhotoboothWall.tsx
// Galeri foto komunitas: grid di desktop, feed vertikal di mobile
// Dengan reaksi emoji dan realtime via Supabase

import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';
import { Camera, RefreshCw, Trash2 } from 'lucide-react';
import {
  getGallery,
  subscribeGallery,
  addReaction,
  deletePhotoEntry,
  type PhotoboothEntry,
} from '@/lib/photoboothSupabase';
import { getOrCreateUserId } from '@/lib/gameLogic';

const REACTION_EMOJIS = ['🔥', '💪', '⭐', '🏆', '❤️'];

interface PhotoboothWallProps {
  nickname: string;
  onGoPhotobooth: () => void;
  onBack: () => void;
}

function timeAgo(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'baru saja';
  if (mins < 60) return `${mins} mnt lalu`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} jam lalu`;
  return `${Math.floor(hrs / 24)} hari lalu`;
}

export default function PhotoboothWall({ nickname, onGoPhotobooth, onBack }: PhotoboothWallProps) {
  const [photos, setPhotos] = useState<PhotoboothEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [reacting, setReacting] = useState<string | null>(null);
  const [myUserId, setMyUserId] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchPhotos = useCallback(async () => {
    setLoading(true);
    const data = await getGallery();
    setPhotos(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    setMyUserId(getOrCreateUserId());
    fetchPhotos();
    const unsub = subscribeGallery(setPhotos);
    return () => { unsub?.(); };
  }, [fetchPhotos]);

  const handleDelete = async (photo: PhotoboothEntry) => {
    if (!myUserId || deletingId) return;
    setDeletingId(photo.id);
    setConfirmDeleteId(null);
    const prev = photos;
    setPhotos((list) => list.filter((p) => p.id !== photo.id));
    const ok = await deletePhotoEntry(photo, myUserId);
    if (!ok) {
      setPhotos(prev);
    }
    setDeletingId(null);
  };

  const handleReaction = async (photo: PhotoboothEntry, emoji: string) => {
    if (reacting) return;
    setReacting(`${photo.id}-${emoji}`);
    // Optimistic update
    setPhotos((prev) =>
      prev.map((p) =>
        p.id === photo.id
          ? { ...p, reactions: { ...p.reactions, [emoji]: (p.reactions[emoji] ?? 0) + 1 } }
          : p
      )
    );
    await addReaction(photo.id, emoji, photo.reactions);
    setReacting(null);
  };

  return (
    <div className="rounded-3xl bg-white p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-black text-xl text-slate-900 font-syne">📸 WALL PEJUANG NIP</h1>
          <p className="text-xs text-slate-500">Galeri foto komunitas CPNS</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={fetchPhotos}
            className="p-2 border-2 border-slate-300 rounded-lg bg-white hover:border-slate-900 transition-colors"
            aria-label="Refresh"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            onClick={onGoPhotobooth}
            className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 text-white font-bold text-xs rounded-lg border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] active:shadow-none"
          >
            <Camera size={14} />
            Foto
          </button>
        </div>
      </div>

      {/* Grid / Feed */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-square rounded-xl bg-slate-200 animate-pulse border-2 border-slate-300" />
          ))}
        </div>
      ) : photos.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="py-20 flex flex-col items-center gap-4 text-center"
        >
          <span className="text-6xl">📷</span>
          <p className="font-black text-slate-700 font-syne">Wall masih kosong!</p>
          <p className="text-sm text-slate-500">Jadilah yang pertama berbagi foto</p>
          <button
            onClick={onGoPhotobooth}
            className="px-6 py-3 bg-indigo-600 text-white font-black rounded-xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] active:shadow-none font-syne"
          >
            📸 AMBIL FOTO SEKARANG
          </button>
        </motion.div>
      ) : (
        <AnimatePresence>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {photos.map((photo, idx) => (
              <motion.div
                key={photo.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className="flex flex-col rounded-xl border-2 border-slate-900 overflow-hidden bg-white shadow-[3px_3px_0px_0px_#0f172a]"
              >
                {/* Foto */}
                <div className="relative aspect-square">
                  <Image
                    src={photo.image_url}
                    alt={`Foto ${photo.nickname}`}
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 50vw, 33vw"
                  />
                  {/* Tombol hapus khusus pemilik foto */}
                  {myUserId && photo.user_id === myUserId && (
                    <div className="absolute top-2 right-2 z-10">
                      {confirmDeleteId === photo.id ? (
                        <div className="flex items-center gap-1 bg-white/95 border-2 border-slate-900 rounded-lg px-1.5 py-1 shadow-[2px_2px_0px_0px_#0f172a]">
                          <button
                            onClick={() => handleDelete(photo)}
                            disabled={deletingId === photo.id}
                            className="px-1.5 py-0.5 text-[10px] font-black bg-red-500 text-white rounded hover:bg-red-600"
                          >
                            Hapus
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-0.5 text-[10px] font-bold bg-slate-200 text-slate-700 rounded hover:bg-slate-300"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(photo.id)}
                          aria-label="Hapus foto"
                          title="Hapus foto"
                          className="p-1.5 bg-white/90 hover:bg-red-500 hover:text-white text-slate-700 rounded-lg border-2 border-slate-900 shadow-[2px_2px_0px_0px_#0f172a] transition-colors"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="p-2 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <p className="font-black text-xs text-slate-900 truncate">@{photo.nickname}</p>
                    <p className="text-[10px] text-slate-400">{timeAgo(photo.created_at)}</p>
                  </div>

                  {/* Reaksi */}
                  <div className="flex flex-wrap gap-1">
                    {REACTION_EMOJIS.map((emoji) => {
                      const count = photo.reactions[emoji] ?? 0;
                      return (
                        <motion.button
                          key={emoji}
                          whileTap={{ scale: 0.85 }}
                          onClick={() => handleReaction(photo, emoji)}
                          disabled={reacting === `${photo.id}-${emoji}`}
                          className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[11px] border transition-all ${
                            count > 0
                              ? 'bg-indigo-50 border-indigo-300 text-indigo-700 font-bold'
                              : 'bg-slate-50 border-slate-200 text-slate-500'
                          }`}
                        >
                          <span>{emoji}</span>
                          {count > 0 && <span>{count}</span>}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </AnimatePresence>
      )}
    </div>
  );
}
