'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import {
  Crown,
  Users,
  Radio,
  LogOut,
  Swords,
  BookOpen,
  GraduationCap,
  Gamepad2,
  Home,
  Pause,
  Play,
} from 'lucide-react';
import {
  broadcastPartyNavigate,
  getPartyState,
  leaveParty,
  requestCloseHostedParty,
  setPartyAutoFollow,
  subscribePartyState,
} from '@/lib/partySync';

type View =
  | 'menu' | 'study' | 'lobby' | 'waiting' | 'arena' | 'result' | 'guide' | 'leaderboard'
  | 'tryout-menu' | 'tryout-exam' | 'tryout-result' | 'tryout-review'
  | 'tryout-room' | 'tryout-room-exam' | 'tryout-room-result'
  | 'study-room'
  | 'photobooth' | 'photobooth-wall' | 'arcade' | 'jadwal';

interface PartyBarProps {
  currentView: View;
  onNavigate: (view: View) => void;
}

const HOST_SHORTCUTS: { view: View; label: string; icon: typeof Home }[] = [
  { view: 'study-room', label: 'Ruang', icon: Users },
  { view: 'lobby', label: 'Arena', icon: Swords },
  { view: 'tryout-menu', label: 'Tryout', icon: BookOpen },
  { view: 'study', label: 'Belajar', icon: GraduationCap },
  { view: 'arcade', label: 'Game', icon: Gamepad2 },
];

export default function PartyBar({ currentView, onNavigate }: PartyBarProps) {
  const party = useSyncExternalStore(
    subscribePartyState,
    getPartyState,
    getPartyState
  );
  const lastSeenAtRef = useRef(0);
  const lastBroadcastViewRef = useRef('');

  // Member: automatically follow Host's navigation when autoFollow is enabled
  useEffect(() => {
    if (!party.active || party.isHost || !party.autoFollow || !party.lastNavigate) return;
    if (party.lastNavigate.at <= lastSeenAtRef.current) return;
    lastSeenAtRef.current = party.lastNavigate.at;
    const target = party.lastNavigate.view as View;
    if (target && target !== currentView) {
      onNavigate(target);
    }
  }, [party.active, party.isHost, party.autoFollow, party.lastNavigate, currentView, onNavigate]);

  // Host: automatically broadcast view changes triggered from SideNav / BottomNav / in-page buttons
  useEffect(() => {
    if (!party.active || !party.isHost) {
      lastBroadcastViewRef.current = '';
      return;
    }
    if (lastBroadcastViewRef.current === currentView) return;
    lastBroadcastViewRef.current = currentView;
    broadcastPartyNavigate(currentView);
  }, [party.active, party.isHost, currentView]);

  if (!party.active) return null;

  return (
    <div
      role="region"
      aria-label="Kontrol Party Room"
      className="mb-3 rounded-[20px] bg-inverse text-on-inverse px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shadow-sm"
    >
      {/* Left: Party identity */}
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-mono-tabular font-bold tracking-wider">
          <Radio className="w-3.5 h-3.5 text-secondary animate-pulse" />
          PARTY {party.code}
        </span>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-white/90 truncate">
          {party.isHost ? (
            <>
              <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">Kamu Host</span>
            </>
          ) : (
            <span className="truncate">Ikut {party.hostName}</span>
          )}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white/80">
          <Users className="w-3 h-3" />
          {party.members.length}
        </span>
      </div>

      {/* Middle / Right: Host quick nav OR Member auto-follow toggle */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {party.isHost ? (
          <>
            {HOST_SHORTCUTS.map(({ view, label, icon: Icon }) => {
              const active =
                currentView === view ||
                (view === 'tryout-menu' && currentView.startsWith('tryout')) ||
                (view === 'lobby' && ['lobby', 'waiting', 'arena', 'result'].includes(currentView));
              return (
                <button
                  key={view}
                  type="button"
                  onClick={() => {
                    onNavigate(view);
                    broadcastPartyNavigate(view);
                  }}
                  title={`Pindahkan semua anggota party ke ${label}`}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'bg-white/12 text-white/90 hover:bg-white/25'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              );
            })}
          </>
        ) : (
          <button
            type="button"
            onClick={() => setPartyAutoFollow(!party.autoFollow)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
              party.autoFollow
                ? 'bg-success text-on-success'
                : 'bg-white/15 text-white/85 hover:bg-white/25'
            }`}
          >
            {party.autoFollow ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
            {party.autoFollow ? 'Auto-Ikut Aktif' : 'Jeda Ikut'}
          </button>
        )}

        <button
          type="button"
          onClick={() => { if (party.isHost) void requestCloseHostedParty(); else leaveParty(); }}
          title={party.isHost ? 'Bubarkan party untuk semua peserta' : 'Keluar dari party'}
          className="inline-flex items-center gap-1 rounded-full bg-danger/85 hover:bg-danger px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{party.isHost ? 'Bubarkan' : 'Keluar'}</span>
        </button>
      </div>
    </div>
  );
}
