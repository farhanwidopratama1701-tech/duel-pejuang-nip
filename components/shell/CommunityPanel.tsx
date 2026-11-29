'use client';

// components/shell/CommunityPanel.tsx
// Panel komunitas real-time di kanan (Desktop ≥768px)
// Menampilkan: online presence, mini leaderboard, foto terbaru photobooth

import { useEffect, useState } from 'react';
import { Monitor, Smartphone, Users } from 'lucide-react';
import { UserPresence, getActivePresence, subscribePresence } from '@/lib/presenceSupabase';
import { getTopArenaLeaderboard, type ArenaLeaderboardEntry } from '@/lib/leaderboardSupabase';
import { getGallery, type PhotoboothEntry } from '@/lib/photoboothSupabase';
import Image from 'next/image';

const VIEW_LABEL: Record<string, string> = {
  menu: 'Menu',
  lobby: 'Lobby',
  waiting: 'Nunggu lawan',
  arena: '⚔️ Duel',
  result: 'Result',
  leaderboard: 'Leaderboard',
  'tryout-menu': 'Tryout Menu',
  'tryout-exam': '📝 Tryout',
  'tryout-room-exam': '📝 Tryout Room',
  photobooth: '📸 Photobooth',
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

      const channel = subscribePresence(setPresence);
      if (channel) {
        unsub = () => { channel.unsubscribe(); };
      }
    }

    init();
    // Refresh every 60s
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
    <aside className="hidden md:flex flex-col w-64 min-h-screen bg-white border-l-2 border-slate-900 shadow-[-4px_0px_0px_0px_#0f172a] flex-shrink-0 overflow-y-auto">
      {/* Online Users */}
      <section className="p-3 border-b-2 border-slate-200">
        <h3 className="font-black text-xs text-slate-700 uppercase tracking-wider flex items-center gap-1.5 mb-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
          </span>
          Online ({presence.length})
        </h3>
        {loading ? (
          <p className="text-xs text-slate-400">Memuat…</p>
        ) : presence.length === 0 ? (
          <p className="text-xs text-slate-400 italic">Belum ada yang online</p>
        ) : (
          <ul className="space-y-1.5 max-h-40 overflow-y-auto">
            {presence.map((u) => (
              <li key={u.user_id} className="flex items-center gap-2 text-xs">
                <span className="text-slate-500">
                  {u.device_type === 'mobile' ? (
                    <Smartphone size={12} className="text-rose-500" />
                  ) : (
                    <Monitor size={12} className="text-indigo-500" />
                  )}
                </span>
                <span className="font-bold text-slate-800 truncate max-w-[80px]">{u.nickname}</span>
                <span className="text-slate-400 truncate">{VIEW_LABEL[u.current_view] ?? u.current_view}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Mini Leaderboard */}
      <section className="p-3 border-b-2 border-slate-200">
        <h3 className="font-black text-xs text-slate-700 uppercase tracking-wider flex items-center gap-1.5 mb-2">
          🏆 Top 5 Arena
        </h3>
        {topPlayers.length === 0 ? (
          <p className="text-xs text-slate-400 italic">Belum ada data</p>
        ) : (
          <ol className="space-y-1.5">
            {topPlayers.map((p, i) => (
              <li key={p.user_id} className="flex items-center gap-2 text-xs">
                <span className="font-black text-slate-400 w-4">{i + 1}</span>
                <span className="font-bold text-slate-800 truncate flex-1">{p.nickname}</span>
                <span className="font-black text-indigo-600">{p.rank_points}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Latest Photobooth */}
      {latestPhotos.length > 0 && (
        <section className="p-3">
          <h3 className="font-black text-xs text-slate-700 uppercase tracking-wider flex items-center gap-1.5 mb-2">
            📸 Foto Terbaru
          </h3>
          <div className="grid grid-cols-2 gap-1.5">
            {latestPhotos.map((photo) => (
              <div key={photo.id} className="relative aspect-square rounded-md overflow-hidden border-2 border-slate-900">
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
        <section className="p-3 flex-1 flex flex-col items-center justify-center text-center">
          <Users size={32} className="text-slate-200 mb-2" />
          <p className="text-xs text-slate-400 italic">Belum ada foto di Wall.<br />Jadilah yang pertama!</p>
        </section>
      )}
    </aside>
  );
}
