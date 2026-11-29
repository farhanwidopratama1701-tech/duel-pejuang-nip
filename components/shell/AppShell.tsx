'use client';

// components/shell/AppShell.tsx
// Wrapper responsif: Mobile = BottomNav, Desktop = SideNav + main + CommunityPanel

import { ReactNode } from 'react';
import { PlayerProfile } from '@/lib/types';
import BottomNav from './BottomNav';
import SideNav from './SideNav';
import CommunityPanel from './CommunityPanel';

type View =
  | 'menu' | 'lobby' | 'waiting' | 'arena' | 'result' | 'guide' | 'leaderboard'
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

  return (
    <>
      {/* Desktop layout */}
      <div className="hidden md:flex min-h-screen">
        <SideNav currentView={currentView} profile={profile} onNavigate={onNavigate} />
        <main className="flex-1 min-h-screen overflow-y-auto bg-slate-100">
          <div className="max-w-2xl mx-auto py-6 px-4">
            {children}
          </div>
        </main>
        {!isFullscreen && <CommunityPanel />}
      </div>

      {/* Mobile layout */}
      <div className="md:hidden min-h-screen flex flex-col bg-slate-100">
        <main className="flex-1 overflow-y-auto pb-16">
          <div className="max-w-sm mx-auto">
            {children}
          </div>
        </main>
        <BottomNav currentView={currentView} onNavigate={onNavigate} />
      </div>
    </>
  );
}
