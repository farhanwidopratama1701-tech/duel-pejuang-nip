'use client';

// components/shell/AppShell.tsx
// Wrapper responsif: Mobile = BottomNav, Desktop = SideNav + main + CommunityPanel

import { ReactNode } from 'react';
import { PlayerProfile } from '@/lib/types';
import BottomNav from './BottomNav';
import SideNav from './SideNav';
import CommunityPanel from './CommunityPanel';
import AmbientArenaBackdrop, { type BackdropMood } from '../AmbientArenaBackdrop';

type View =
  | 'menu' | 'study' | 'lobby' | 'waiting' | 'arena' | 'result' | 'guide' | 'leaderboard'
  | 'tryout-menu' | 'tryout-exam' | 'tryout-result' | 'tryout-review'
  | 'tryout-room' | 'tryout-room-exam' | 'tryout-room-result'
  | 'photobooth' | 'photobooth-wall';

// View full-screen game — sembunyikan panel komunitas
const FULLSCREEN_VIEWS: View[] = ['arena', 'tryout-exam', 'tryout-room-exam', 'waiting'];

interface AppShellProps {
  currentView: View;
  profile: PlayerProfile;
  onNavigate: (view: View) => void;
  children: ReactNode;
}

export default function AppShell({ currentView, profile, onNavigate, children }: AppShellProps) {
  const isFullscreen = FULLSCREEN_VIEWS.includes(currentView);
  const backdropMood: BackdropMood =
    currentView === 'tryout-exam' || currentView === 'tryout-room-exam'
      ? 'calm'
      : currentView === 'arena'
        ? 'arena'
        : 'lobby';

  return (
    <div className="relative min-h-screen flex flex-col md:flex-row bg-[#0b1120] text-slate-100">
      <AmbientArenaBackdrop mood={backdropMood} />
      <div className="relative z-10 flex w-full flex-col md:flex-row">
        <SideNav currentView={currentView} profile={profile} onNavigate={onNavigate} />
        <main className="min-h-screen flex-1 overflow-y-auto pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
          <div
            className={`mx-auto md:py-4 md:px-4 ${
              currentView === 'arena'
                ? 'max-w-md lg:max-w-5xl'
                : currentView === 'lobby'
                  ? 'max-w-md lg:max-w-4xl'
                  : currentView === 'study'
                    ? 'max-w-md lg:max-w-3xl'
                    : 'max-w-md md:max-w-xl'
            }`}
          >
            {children}
          </div>
        </main>
        {!isFullscreen && <CommunityPanel />}
        <BottomNav currentView={currentView} onNavigate={onNavigate} />
      </div>
    </div>
  );
}
