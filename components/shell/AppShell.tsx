'use client';

// components/shell/AppShell.tsx
// Wrapper responsif: Mobile = BottomNav, Desktop = SideNav + main + CommunityPanel

import { ReactNode } from 'react';
import { PlayerProfile } from '@/lib/types';
import { THEME as T } from '@/lib/theme';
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
    <div className="min-h-screen flex flex-col md:flex-row" style={{ backgroundColor: T.paper }}>
      <SideNav currentView={currentView} profile={profile} onNavigate={onNavigate} />
      <main className="flex-1 min-h-screen overflow-y-auto pb-16 md:pb-0">
        <div className="max-w-sm md:max-w-2xl mx-auto md:py-6 md:px-4">
          {children}
        </div>
      </main>
      {!isFullscreen && <CommunityPanel />}
      <BottomNav currentView={currentView} onNavigate={onNavigate} />
    </div>
  );
}
