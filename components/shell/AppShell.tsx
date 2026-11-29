'use client';

import { ReactNode } from 'react';
import { PlayerProfile } from '@/lib/types';
import BottomNav from './BottomNav';

type View =
  | 'menu' | 'lobby' | 'waiting' | 'arena' | 'result' | 'guide' | 'leaderboard'
  | 'tryout-menu' | 'tryout-exam' | 'tryout-result' | 'tryout-review'
  | 'tryout-room' | 'tryout-room-exam' | 'tryout-room-result'
  | 'photobooth' | 'photobooth-wall';

const BARE_VIEWS: View[] = ['menu', 'arena', 'waiting', 'tryout-exam', 'tryout-room-exam'];

interface AppShellProps {
  currentView: View;
  profile: PlayerProfile;
  onNavigate: (view: View) => void;
  children: ReactNode;
}

export default function AppShell({ currentView, profile, onNavigate, children }: AppShellProps) {
  const bare = BARE_VIEWS.includes(currentView);

  if (bare) {
    return (
      <div className="min-h-screen w-full" style={{ backgroundColor: '#1a2d5c' }}>
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#e7eef8' }}>
      <BottomNav currentView={currentView} onNavigate={onNavigate} placement="top" nickname={profile.nickname || 'Pejuang'} />
      <main className="pb-24 md:pb-10">
        <div className="mx-auto w-full max-w-3xl px-3 py-4 md:px-6 md:py-8">
          {children}
        </div>
      </main>
      <BottomNav currentView={currentView} onNavigate={onNavigate} placement="bottom" />
    </div>
  );
}
