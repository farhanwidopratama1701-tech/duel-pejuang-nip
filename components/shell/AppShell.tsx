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

// Layar yang tidak boleh dijepit sidebar / bottom nav
const BARE_VIEWS: View[] = ['menu', 'arena', 'waiting', 'tryout-exam', 'tryout-room-exam'];

interface AppShellProps {
  currentView: View;
  profile: PlayerProfile;
  onNavigate: (view: View) => void;
  children: ReactNode;
}

export default function AppShell({ currentView, profile, onNavigate, children }: AppShellProps) {
  const bare = BARE_VIEWS.includes(currentView);
  const stage = currentView === 'menu' || currentView === 'arena' || currentView === 'waiting';

  return (
    <div
      className="min-h-screen flex flex-col md:flex-row"
      style={{ backgroundColor: stage ? '#1a2d5c' : T.paper }}
    >
      {!bare && <SideNav currentView={currentView} profile={profile} onNavigate={onNavigate} />}
      <main className={bare ? 'flex-1 min-h-screen w-full overflow-x-hidden' : 'flex-1 min-h-screen overflow-y-auto pb-16 md:pb-0'}>
        <div className={bare ? 'w-full min-h-screen' : 'max-w-sm md:max-w-2xl mx-auto md:py-6 md:px-4'}>
          {children}
        </div>
      </main>
      {!bare && <CommunityPanel />}
      {!bare && <BottomNav currentView={currentView} onNavigate={onNavigate} />}
    </div>
  );
}
