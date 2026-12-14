'use client';

// components/shell/CommunityPanel.tsx
// Panel komunitas real-time di kanan (Desktop ≥768px) — Duolingo × MLBB dark theme

import { useEffect, useState } from 'react';
import { Monitor, Smartphone, Users } from 'lucide-react';
import { UserPresence, getActivePresence, subscribePresence } from '@/lib/presenceSupabase';
import { getTopArenaLeaderboard, type ArenaLeaderboardEntry } from '@/lib/leaderboardSupabase';
import { getGallery, type PhotoboothEntry } from '@/lib/photoboothSupabase';
import { getOrCreateUserId } from '@/lib/gameLogic';
import Image from 'next/image';

const VIEW_LABEL: Record<string, string> = {
  menu: 'Beranda',
  lobby: 'Lobby',
  waiting: 'Matchmaking',
  arena: 'Duel',
  result: 'Hasil',
  leaderboard: 'Rank',
  'tryout-menu': 'Tryout',
  'tryout-exam': 'Ujian CAT',
  'tryout-room-exam': 'Tryout Bareng',
  photobooth: 'Kamera',
  'photobooth-wall': 'Wall Galeri',
  guide: 'Panduan',
};

export default function CommunityPanel() {
  const [presence, setPresence] = useState<UserPresence[]>([]);
  const [topPlayers, setTopPlayers] = useState<ArenaLeaderboardEntry[]>([]);
  const [latestPhotos, setLatestPhotos] = useState<PhotoboothEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsub: (() => void) | null = null;

    async function init() {
      const [p, top, photos] = await Promise.all([
        getActivePresence(),
        getTopArenaLeaderboard(5),
        getGallery(),
      ]);
      setPresence(p);
      setTopPlayers(top);
      setLatestPhotos(photos.slice(0, 4));
      setLoading(false);

      const unsubFn = subscribePresence(setPresence);
      if (unsubFn) {
        unsub = unsubFn;
      }
    }

    init();
    const interval = setInterval(async () => {
      const p = await getActivePresence();
      setPresence(p);
    }, 60_000);

    return () => {
      clearInterval(interval);
      unsub?.();
    };
  }, []);

  return (
    <aside className="hidden xl:flex flex-col w-60 h-screen sticky top-0 bg-[#11192c] border-l border-slate-800 flex-shrink-0 overflow-y-auto">
      {/* Online Users */}
      <section className="p-4 border-b border-slate-800">
        <h3 className="font-display font-extrabold text-xs text-slate-300 uppercase tracking-wider flex items-center gap-2 mb-3">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          Pejuang Online ({presence.length})
        </h3>
        {loading ? (
          <p className="text-xs text-slate-500">Memuat…</p>
        ) : presence.length === 0 ? (
          <p className="text-xs text-slate-500">Belum ada yang online</p>
        ) : (
          <ul className="space-y-2 max-h-40 overflow-y-auto">
            {presence.map((u) => (
              <li key={u.user_id} className="flex items-center gap-2 text-xs">
                <span>
                  {u.device_type === 'mobile' ? (
                    <Smartphone size={12} className="text-amber-400" />
                  ) : (
                    <Monitor size={12} className="text-sky-400" />
                  )}
                </span>
                <span className="font-bold text-slate-200 truncate max-w-[90px]">{u.nickname}</span>
                <span className="text-slate-500 truncate ml-auto text-[11px]">
                  {VIEW_LABEL[u.current_view] ?? u.current_view}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Mini Leaderboard */}
      <section className="p-4 border-b border-slate-800">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display font-extrabold text-xs text-slate-300 uppercase tracking-wider">
            Top 5 Arena Global
          </h3>
          <span className="text-[10px] font-bold text-slate-500">Pemain</span>
        </div>
        {topPlayers.length === 0 ? (
          <p className="text-xs text-slate-500">Belum ada data</p>
        ) : (
          <ol className="space-y-2">
            {topPlayers.map((p, i) => {
              const isMe = typeof window !== 'undefined' && p.user_id === getOrCreateUserId();
              return (
                <li key={p.user_id} className="flex items-center gap-2 text-xs">
                  <span className={`font-black w-4 ${i === 0 ? 'text-amber-400' : 'text-slate-500'}`}>
                    {i + 1}
                  </span>
                  <span className={`font-bold truncate flex-1 ${isMe ? 'text-sky-300' : 'text-slate-200'}`}>
                    {p.nickname}
                    {isMe ? ' (kamu)' : ''}
                  </span>
                  <span className="font-black text-amber-400 tabular-nums">{p.rank_points}</span>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* Latest Photobooth */}
      {latestPhotos.length > 0 && (
        <section className="p-4">
          <h3 className="font-display font-extrabold text-xs text-slate-300 uppercase tracking-wider mb-3">
            Wall Terbaru
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {latestPhotos.map((photo) => (
              <div
                key={photo.id}
                className="relative aspect-square rounded-xl overflow-hidden border border-slate-700"
              >
                <Image
                  src={photo.image_url}
                  alt={`Foto ${photo.nickname}`}
                  fill
                  className="object-cover"
                  sizes="120px"
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {latestPhotos.length === 0 && !loading && (
        <section className="p-4 flex-1 flex flex-col items-center justify-center text-center">
          <Users size={28} className="text-slate-700 mb-2" />
          <p className="text-xs text-slate-500">
            Belum ada foto di Wall.
            <br />
            Jadilah yang pertama!
          </p>
        </section>
      )}
    </aside>
  );
}
