'use client';

// components/photobooth/PhotoboothWall.tsx
// Galeri foto komunitas — Duolingo × MLBB dark navy style

import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';
import { Camera, RefreshCw, Trash2, ArrowLeft } from 'lucide-react';
import {
  getGallery,
  subscribeGallery,
  addReaction,
  deletePhotoEntry,
  type PhotoboothEntry,
} from '@/lib/photoboothSupabase';
import { getOrCreateUserId } from '@/lib/gameLogic';
import { playSound } from '@/lib/soundEffects';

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
  if (mins < 60) return `${mins}m lalu`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}j lalu`;
  return `${Math.floor(hrs / 24)}h lalu`;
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
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      setMyUserId(getOrCreateUserId());
      const data = await getGallery();
      if (!active) return;
      setPhotos(data);
      setLoading(false);
    });
    const unsub = subscribeGallery(setPhotos);
    return () => {
      active = false;
      unsub?.();
    };
  }, []);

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
    setPhotos((prev) =>
      prev.map((p) =>
        p.id === photo.id
          ? { ...p, reactions: { ...p.reactions, [emoji]: (p.reactions[emoji] ?? 0) + 1 } }
          : p
      )
    );
    const updatedReactions = await addReaction(photo.id, emoji);
    if (updatedReactions) {
      setPhotos((prev) =>
        prev.map((p) => (p.id === photo.id ? { ...p, reactions: updatedReactions } : p))
      );
    }
    setReacting(null);
  };

  return (
    <div className="min-h-[calc(100dvh-6.5rem)] md:min-h-0 flex flex-col gap-4 p-4 pb-6 md:p-5 bg-[#0b1120] md:bg-[#11192c] md:rounded-3xl md:border md:border-slate-800">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => {
              playSound('click');
              onBack();
            }}
            aria-label="Kembali"
            className="w-11 h-11 rounded-xl bg-[#18233d] border border-slate-700 flex items-center justify-center text-slate-200 hover:bg-slate-800 cursor-pointer flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display font-black text-lg text-white leading-none truncate">
              Wall Pejuang
            </h1>
            <p className="text-[11px] font-bold text-slate-400 mt-0.5 truncate">
              Galeri foto {nickname ? `@${nickname}` : 'komunitas CPNS'}
            </p>
          </div>
        </div>

        <div className="flex gap-2 flex-shrink-0">
          <button
            onClick={fetchPhotos}
            className="w-11 h-11 rounded-xl bg-[#18233d] border border-slate-700 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
            aria-label="Refresh"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
          <motion.button
            whileTap={{ y: 2 }}
            onClick={() => {
              playSound('click');
              onGoPhotobooth();
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-violet-500 hover:bg-violet-400 text-white font-display font-black text-xs rounded-xl border-b-4 border-violet-700 active:border-b-0 cursor-pointer"
          >
            <Camera size={14} />
            Foto
          </motion.button>
        </div>
      </div>

      {/* Grid / Feed */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-square rounded-2xl bg-[#18233d] animate-pulse border border-slate-800" />
          ))}
        </div>
      ) : photos.length === 0 ? (
        <div className="py-16 flex flex-col items-center gap-3 text-center bg-[#131c31] rounded-2xl border border-slate-800 p-6">
          <div className="w-14 h-14 rounded-2xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-400">
            <Camera size={28} />
          </div>
          <p className="font-display font-black text-white text-base">Wall masih kosong!</p>
          <p className="text-xs text-slate-400">Jadilah pejuang NIP pertama yang upload foto.</p>
          <motion.button
            whileTap={{ y: 3 }}
            onClick={() => {
              playSound('click');
              onGoPhotobooth();
            }}
            className="mt-1 px-5 py-3 bg-violet-500 hover:bg-violet-400 text-white font-display font-black text-xs rounded-xl border-b-4 border-violet-700 active:border-b-0 cursor-pointer"
          >
            AMBIL FOTO SEKARANG
          </motion.button>
        </div>
      ) : (
        <AnimatePresence>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {photos.map((photo, idx) => (
              <motion.div
                key={photo.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.03, 0.25) }}
                className="flex flex-col rounded-2xl border border-slate-800 overflow-hidden bg-[#131c31]"
              >
                <div className="relative aspect-square">
                  <Image
                    src={photo.image_url}
                    alt={`Foto ${photo.nickname}`}
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 50vw, 33vw"
                  />
                  {myUserId && photo.user_id === myUserId && (
                    <div className="absolute top-2 right-2 z-10">
                      {confirmDeleteId === photo.id ? (
                        <div className="flex items-center gap-1 bg-slate-900/95 border border-slate-700 rounded-lg px-1.5 py-1">
                          <button
                            onClick={() => handleDelete(photo)}
                            disabled={deletingId === photo.id}
                            className="px-1.5 py-0.5 text-[10px] font-black bg-red-500 text-white rounded hover:bg-red-600 cursor-pointer"
                          >
                            Hapus
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-0.5 text-[10px] font-bold bg-slate-700 text-slate-200 rounded hover:bg-slate-600 cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(photo.id)}
                          aria-label="Hapus foto"
                          title="Hapus foto"
                          className="p-1.5 bg-slate-900/80 hover:bg-red-500 text-slate-200 hover:text-white rounded-lg border border-slate-700 transition-colors cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <p className="font-display font-extrabold text-xs text-white truncate">@{photo.nickname}</p>
                    <p className="text-[10px] text-slate-500 flex-shrink-0">{timeAgo(photo.created_at)}</p>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {REACTION_EMOJIS.map((emoji) => {
                      const count = photo.reactions[emoji] ?? 0;
                      return (
                        <motion.button
                          key={emoji}
                          whileTap={{ scale: 0.85 }}
                          onClick={() => handleReaction(photo, emoji)}
                          disabled={reacting === `${photo.id}-${emoji}`}
                          className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[11px] border transition-all cursor-pointer ${
                            count > 0
                              ? 'bg-sky-500/20 border-sky-400/50 text-sky-300 font-bold'
                              : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-white'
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
