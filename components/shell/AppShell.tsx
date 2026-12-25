'use client';

// components/shell/AppShell.tsx
// Wrapper responsif Zest Hybrid: Mobile = BottomNav (5 tab inti), Desktop = SideNav (256px) + Main Workspace

import { ReactNode, useEffect, useRef, useState } from 'react';
import { Calculator as CalculatorIcon } from 'lucide-react';
import { PlayerProfile } from '@/lib/types';
import BottomNav from './BottomNav';
import SideNav from './SideNav';
import OfflineStatusBar from './OfflineStatusBar';
import PartyBar from './PartyBar';
import AmbientArenaBackdrop from '../AmbientArenaBackdrop';
import FloatingCalculator from '../FloatingCalculator';
import FloatingMusicPlayer from './FloatingMusicPlayer';

type View =
  | 'menu' | 'study' | 'lobby' | 'waiting' | 'arena' | 'result' | 'guide' | 'leaderboard'
  | 'tryout-menu' | 'tryout-exam' | 'tryout-result' | 'tryout-review'
  | 'tryout-room' | 'tryout-room-exam' | 'tryout-room-result'
  | 'study-room'
  | 'photobooth' | 'photobooth-wall' | 'arcade' | 'jadwal';

// View full-screen (tanpa sidebar & bottom nav)
const FULLSCREEN_VIEWS: View[] = ['arena', 'tryout-exam', 'tryout-room-exam', 'waiting'];

// View game yang tetap mempertahankan atmosfer dark navy battle
const DARK_ARENA_VIEWS: View[] = ['arena'];

interface AppShellProps {
  currentView: View;
  profile: PlayerProfile;
  onNavigate: (view: View) => void;
  onOpenProfile?: () => void;
  children: ReactNode;
}

export default function AppShell({ currentView, profile, onNavigate, onOpenProfile, children }: AppShellProps) {
  const mainRef = useRef<HTMLElement>(null);
  const [calculatorEnabled, setCalculatorEnabled] = useState(false);
  const isFullscreen = FULLSCREEN_VIEWS.includes(currentView);
  const isDarkArena = DARK_ARENA_VIEWS.includes(currentView);
  const supportsCalculator = ['study', 'study-room', 'tryout-exam', 'tryout-room-exam', 'tryout-review'].includes(currentView);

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
      className={`relative min-h-[100dvh] flex flex-col lg:flex-row transition-colors duration-200 ${isDarkArena ? '' : 'stitch-app'} ${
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
      <FloatingMusicPlayer
        fullscreen={isFullscreen}
        nickname={profile.nickname || 'Pejuang'}
        roomContext={currentView === 'study-room'}
      />
      {supportsCalculator && (
        calculatorEnabled ? (
          <FloatingCalculator fullscreen={isFullscreen} onDisable={() => setCalculatorEnabled(false)} />
        ) : (
          <button
            type="button"
            onClick={() => setCalculatorEnabled(true)}
            aria-label="Aktifkan kalkulator melayang"
            aria-pressed={false}
            className={`fixed right-4 z-50 inline-flex min-h-12 items-center gap-2 rounded-full border border-amber-300 bg-gradient-to-b from-amber-300 to-amber-500 px-4 text-sm font-black text-slate-950 shadow-lg shadow-amber-950/20 transition hover:-translate-y-0.5 hover:from-amber-200 hover:to-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-2 ${isFullscreen ? 'bottom-[calc(7rem+env(safe-area-inset-bottom))] lg:bottom-5' : 'bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-5'}`}
          >
            <CalculatorIcon className="h-4 w-4" aria-hidden="true" />
            Kalkulator
          </button>
        )
      )}
    </div>
  );
}
