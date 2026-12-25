'use client';

// components/shell/BottomNav.tsx
// Navigasi bawah Mobile (<1024px) — Zest (5 menu inti agar lega dan rapi)

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Swords, BookOpen, Trophy, Home, GraduationCap, MoreHorizontal, Gamepad2, Users, Camera, HelpCircle, Calendar } from 'lucide-react';
import { playSound } from '@/lib/soundEffects';

type View =
  | 'menu' | 'study' | 'lobby' | 'waiting' | 'arena' | 'result' | 'guide' | 'leaderboard'
  | 'tryout-menu' | 'tryout-exam' | 'tryout-result' | 'tryout-review'
  | 'tryout-room' | 'tryout-room-exam' | 'tryout-room-result'
  | 'study-room'
  | 'photobooth' | 'photobooth-wall' | 'arcade' | 'jadwal';

interface BottomNavProps {
  currentView: View;
  onNavigate: (view: View) => void;
}

const NAV_ITEMS = [
  { view: 'menu' as View, icon: Home, label: 'Beranda' },
  { view: 'study' as View, icon: GraduationCap, label: 'Belajar' },
  { view: 'tryout-menu' as View, icon: BookOpen, label: 'Tryout' },
  { view: 'lobby' as View, icon: Swords, label: 'Arena' },
];

const MORE_ITEMS = [
  { view: 'leaderboard' as View, icon: Trophy, label: 'Peringkat' },
  { view: 'jadwal' as View, icon: Calendar, label: 'Jadwal CPNS' },
  { view: 'study-room' as View, icon: Users, label: 'Teman & Ruang' },
  { view: 'arcade' as View, icon: Gamepad2, label: 'Game Center' },
  { view: 'photobooth-wall' as View, icon: Camera, label: 'Photobooth' },
  { view: 'guide' as View, icon: HelpCircle, label: 'Panduan' },
];

// View yang menyembunyikan BottomNav (layar penuh game / ujian)
const HIDDEN_VIEWS: View[] = ['arena', 'tryout-exam', 'tryout-room-exam', 'waiting', 'arcade'];

export default function BottomNav({ currentView, onNavigate }: BottomNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!moreOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [moreOpen]);

  if (HIDDEN_VIEWS.includes(currentView)) return null;

  return (
    <>
      {moreOpen && (
        <button
          type="button"
          aria-label="Tutup menu lainnya"
          className="fixed inset-0 z-30 bg-slate-950/20 lg:hidden"
          onClick={() => setMoreOpen(false)}
        />
      )}
      {moreOpen && (
        <div
          id="mobile-more-menu"
          role="menu"
          aria-label="Menu lainnya"
          className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-3 z-50 w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-line bg-surface p-2 shadow-xl lg:hidden"
        >
          <Link href="/pusat-belajar" role="menuitem" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink hover:bg-surface-2">
            <BookOpen size={18} /> Pusat Belajar
          </Link>
          {MORE_ITEMS.map(({ view, icon: Icon, label }) => {
            const active = currentView === view || (view === 'photobooth-wall' && currentView === 'photobooth');
            return (
              <button
                key={view}
                type="button"
                role="menuitem"
                onClick={() => {
                  setMoreOpen(false);
                  playSound('click');
                  onNavigate(view);
                }}
                className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${active ? 'bg-primary text-white' : 'text-ink hover:bg-surface-2'}`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
      )}
      <nav
        aria-label="Navigasi utama"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto flex h-16 max-w-xl items-stretch px-2 sm:px-4 md:max-w-3xl">
          {NAV_ITEMS.map(({ view, icon: Icon, label }) => {
            const isActive =
              currentView === view ||
              (view === 'tryout-menu' && currentView.startsWith('tryout')) ||
              (view === 'lobby' && ['lobby', 'waiting', 'arena', 'result'].includes(currentView));

            return (
              <button
                key={view}
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  playSound('click');
                  onNavigate(view);
                }}
                className="relative flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
                aria-label={label}
                aria-current={isActive ? 'page' : undefined}
              >
                <motion.div
                  whileTap={{ scale: 0.92 }}
                  className={`flex min-w-0 flex-col items-center gap-0.5 rounded-md px-3.5 py-1.5 transition-colors duration-150 ${
                    isActive ? 'bg-primary text-white' : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  <Icon size={20} strokeWidth={isActive ? 2.4 : 1.9} />
                  <span className="max-w-full truncate text-[11px] leading-none font-semibold">{label}</span>
                </motion.div>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setMoreOpen((open) => !open);
            }}
            className="relative flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
            aria-label="Lainnya"
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            aria-controls={moreOpen ? 'mobile-more-menu' : undefined}
            aria-current={MORE_ITEMS.some(({ view }) => view === currentView || (view === 'photobooth-wall' && currentView === 'photobooth')) ? 'page' : undefined}
          >
            <motion.div
              whileTap={{ scale: 0.92 }}
              className={`flex min-w-0 flex-col items-center gap-0.5 rounded-md px-3.5 py-1.5 transition-colors duration-150 ${
                moreOpen || MORE_ITEMS.some(({ view }) => view === currentView || (view === 'photobooth-wall' && currentView === 'photobooth'))
                  ? 'bg-primary text-white'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              <MoreHorizontal size={20} aria-hidden="true" />
              <span className="max-w-full truncate text-[11px] leading-none font-semibold">Lainnya</span>
            </motion.div>
          </button>
        </div>
      </nav>
    </>
  );
}
