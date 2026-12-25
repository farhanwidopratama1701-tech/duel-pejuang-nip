'use client';

import { useState } from 'react';
import { Bell, Search, X, Zap } from 'lucide-react';

export default function HomeHeader({
  onPlay, onStudy, onTryout, onGuide, onLeaderboard, onProfile, onPhotobooth,
}: {
  onPlay: () => void;
  onStudy?: () => void;
  onTryout: () => void;
  onGuide: () => void;
  onLeaderboard: () => void;
  onProfile: () => void;
  onPhotobooth?: () => void;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const destinations = [
    { label: 'Arena', action: onPlay },
    { label: 'Tryout CAT', action: onTryout },
    { label: 'Belajar', action: onStudy },
    { label: 'Profil', action: onProfile },
    { label: 'Peringkat', action: onLeaderboard },
    { label: 'Panduan', action: onGuide },
    { label: 'Photobooth', action: onPhotobooth },
  ].filter((item) => item.action && item.label.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <header className="relative border-b border-[#8890a8] pb-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="hidden font-label text-xs font-bold uppercase tracking-wide text-ink-2 lg:block">Pratinjau status</h2>
        <button type="button" onClick={onProfile} className="flex items-center gap-2 font-display font-bold text-ink lg:hidden">
          <span className="rounded-sm border-2 border-[#172033] bg-primary p-1.5 text-white"><Zap size={17} /></span>
          Duel Pejuang NIP
        </button>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onProfile} className="rounded-sm border-2 border-[#172033] bg-primary px-3 py-2 text-sm font-bold text-white lg:hidden" aria-label="Atur profil">Profil</button>
          <button type="button" aria-label="Notifikasi" aria-expanded={notificationsOpen}
            onClick={() => { setNotificationsOpen(!notificationsOpen); setSearchOpen(false); }}
            className="flex h-11 w-11 items-center justify-center rounded-md border border-[#172033] bg-surface text-ink hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-primary">
            <Bell size={20} aria-hidden="true" />
          </button>
          <button type="button" aria-label={searchOpen ? 'Tutup pencarian' : 'Cari menu'} aria-expanded={searchOpen}
            onClick={() => { setSearchOpen(!searchOpen); setNotificationsOpen(false); }}
            className="flex h-11 w-11 items-center justify-center rounded-md border border-[#172033] bg-surface text-ink hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-primary">
            {searchOpen ? <X size={20} aria-hidden="true" /> : <Search size={20} aria-hidden="true" />}
          </button>
        </div>
      </div>
      {searchOpen && (
        <div className="mt-3 rounded-2xl border border-line bg-surface-2 p-3">
          <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari menu..." aria-label="Cari menu"
            className="min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-primary" />
          <div className="mt-2 flex flex-wrap gap-2">
            {destinations.map(({ label, action }) => (
              <button key={label} type="button" onClick={() => { setSearchOpen(false); setQuery(''); action?.(); }}
                className="rounded-full bg-surface px-3 py-2 text-sm font-semibold text-primary hover:bg-primary-soft">{label}</button>
            ))}
            {!destinations.length && <p className="text-sm text-ink-2">Menu tidak ditemukan.</p>}
          </div>
        </div>
      )}
      {notificationsOpen && (
        <div className="mt-3 rounded-2xl border border-line bg-surface-2 p-4 text-sm text-ink">
          <p className="font-semibold">Misi harian</p>
          <p className="mt-1 text-ink-2">Lihat progres dan klaim hadiah misi hari ini.</p>
          <button type="button" className="mt-2 font-semibold text-primary hover:underline" onClick={() => {
            setNotificationsOpen(false);
            document.getElementById('daily-missions-heading')?.scrollIntoView({ behavior: 'smooth' });
          }}>Lihat misi</button>
        </div>
      )}
    </header>
  );
}
