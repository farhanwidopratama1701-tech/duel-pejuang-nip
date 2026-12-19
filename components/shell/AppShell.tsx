'use client';

// components/shell/AppShell.tsx
// Wrapper responsif Zest Hybrid: Mobile = BottomNav (5 tab inti), Desktop = SideNav (256px) + Main Workspace

import { ReactNode, useEffect, useRef } from 'react';
import { PlayerProfile } from '@/lib/types';
import BottomNav from './BottomNav';
import SideNav from './SideNav';
import OfflineStatusBar from './OfflineStatusBar';
import PartyBar from './PartyBar';
import AmbientArenaBackdrop from '../AmbientArenaBackdrop';

type View =
  | 'menu' | 'study' | 'lobby' | 'waiting' | 'arena' | 'result' | 'guide' | 'leaderboard'
  | 'tryout-menu' | 'tryout-exam' | 'tryout-result' | 'tryout-review'
  | 'tryout-room' | 'tryout-room-exam' | 'tryout-room-result'
  | 'study-room'
  | 'photobooth' | 'photobooth-wall' | 'arcade';

// View full-screen (tanpa sidebar & bottom nav)
const FULLSCREEN_VIEWS: View[] = ['arena', 'tryout-exam', 'tryout-room-exam', 'waiting', 'arcade'];

// View game yang tetap mempertahankan atmosfer dark navy battle
const DARK_ARENA_VIEWS: View[] = ['arena', 'waiting', 'arcade'];

interface AppShellProps {
  currentView: View;
  profile: PlayerProfile;
  onNavigate: (view: View) => void;
  onOpenProfile?: () => void;
  children: ReactNode;
}

export default function AppShell({ currentView, profile, onNavigate, onOpenProfile, children }: AppShellProps) {
  const mainRef = useRef<HTMLElement>(null);
  const isFullscreen = FULLSCREEN_VIEWS.includes(currentView);
  const isDarkArena = DARK_ARENA_VIEWS.includes(currentView);

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [currentView]);

  const containerWidthClass =
    currentView === 'arena' || currentView === 'tryout-exam' || currentView === 'tryout-room-exam' || currentView === 'arcade'
      ? 'w-full max-w-6xl'
      : 'w-full max-w-[1280px]';

  return (
    <div
      className={`relative min-h-[100dvh] flex flex-col lg:flex-row transition-colors duration-200 ${
        isDarkArena ? 'bg-[#0b1120] text-slate-100' : 'bg-background text-ink'
      }`}
    >
      {isDarkArena && <AmbientArenaBackdrop mood={currentView === 'arena' ? 'arena' : 'lobby'} />}
      <div className="relative z-10 flex w-full min-w-0 flex-col lg:flex-row">
        {!isFullscreen && (
          <SideNav currentView={currentView} profile={profile} onNavigate={onNavigate} onOpenProfile={onOpenProfile} />
        )}
        <main
          ref={mainRef}
          className={`min-h-[100dvh] min-w-0 flex-1 overflow-y-auto ${
            isFullscreen
              ? 'pb-[env(safe-area-inset-bottom)] md:pb-0'
              : 'pb-[calc(5.25rem+env(safe-area-inset-bottom))] scroll-pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-8 lg:scroll-pb-8'
          }`}
        >
          <div className={`mx-auto px-3 py-3 sm:px-5 md:py-6 md:px-8 ${containerWidthClass}`}>
            <OfflineStatusBar />
            <PartyBar currentView={currentView} onNavigate={onNavigate} />
            {children}
          </div>
        </main>
        <BottomNav currentView={currentView} onNavigate={onNavigate} />
      </div>
    </div>
  );
}
