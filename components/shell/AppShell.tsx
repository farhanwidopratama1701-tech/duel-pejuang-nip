'use client';

// components/shell/AppShell.tsx
// Wrapper responsif: Mobile = BottomNav, Desktop = SideNav + main + CommunityPanel

import { ReactNode, useEffect, useRef } from 'react';
import { PlayerProfile } from '@/lib/types';
import BottomNav from './BottomNav';
import SideNav from './SideNav';
import CommunityPanel from './CommunityPanel';
import OfflineStatusBar from './OfflineStatusBar';
import AmbientArenaBackdrop, { type BackdropMood } from '../AmbientArenaBackdrop';

type View =
  | 'menu' | 'study' | 'lobby' | 'waiting' | 'arena' | 'result' | 'guide' | 'leaderboard'
  | 'tryout-menu' | 'tryout-exam' | 'tryout-result' | 'tryout-review'
  | 'tryout-room' | 'tryout-room-exam' | 'tryout-room-result'
  | 'study-room'
  | 'photobooth' | 'photobooth-wall' | 'arcade';

// View full-screen game — sembunyikan panel komunitas
const FULLSCREEN_VIEWS: View[] = ['arena', 'tryout-exam', 'tryout-room-exam', 'waiting', 'arcade'];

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
  const backdropMood: BackdropMood =
    currentView === 'tryout-exam' || currentView === 'tryout-room-exam'
      ? 'calm'
      : currentView === 'arena'
        ? 'arena'
        : 'lobby';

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
      ? 'w-full max-w-md sm:max-w-2xl md:max-w-4xl lg:max-w-5xl'
      : currentView === 'lobby' ||
          currentView === 'study' ||
          currentView === 'tryout-review' ||
          currentView === 'tryout-menu' ||
          currentView === 'menu' ||
          currentView === 'leaderboard' ||
          currentView === 'guide' ||
          currentView === 'photobooth-wall'
        ? 'w-full max-w-md sm:max-w-2xl md:max-w-3xl lg:max-w-4xl'
        : 'w-full max-w-md sm:max-w-xl md:max-w-2xl';

  return (
    <div className="relative min-h-[100dvh] flex flex-col lg:flex-row bg-[#0b1120] text-slate-100">
      <AmbientArenaBackdrop mood={backdropMood} />
      <div className="relative z-10 flex w-full min-w-0 flex-col lg:flex-row">
        {!isFullscreen && (
          <SideNav currentView={currentView} profile={profile} onNavigate={onNavigate} onOpenProfile={onOpenProfile} />
        )}
        <main
          ref={mainRef}
          className={`min-h-[100dvh] min-w-0 flex-1 overflow-y-auto ${
            isFullscreen
              ? 'pb-[env(safe-area-inset-bottom)] md:pb-0'
              : 'pb-[calc(5.25rem+env(safe-area-inset-bottom))] scroll-pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-6 lg:scroll-pb-6'
          }`}
        >
          <div className={`mx-auto md:py-4 md:px-4 ${containerWidthClass}`}>
            <OfflineStatusBar />
            {children}
          </div>
        </main>
        {!isFullscreen && <CommunityPanel />}
        <BottomNav currentView={currentView} onNavigate={onNavigate} />
      </div>
    </div>
  );
}
