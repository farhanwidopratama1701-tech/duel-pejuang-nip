'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import {
  listIncomingRoomInvitations,
  respondToRoomInvitation,
  type IncomingRoomInvitation,
} from '@/lib/roomInvitationsSupabase';

const ROOM_KIND_LABELS: Record<IncomingRoomInvitation['roomKind'], string> = {
  arena: 'Mabar',
  tryout: 'Tryout',
  study: 'Ruang Belajar',
  'boss-raid': 'Boss Raid',
};

export default function RoomInvitationInbox() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [invitations, setInvitations] = useState<IncomingRoomInvitation[]>([]);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const userIdRef = useRef<string | null>(null);

  const refreshInvitations = useCallback(async () => {
    if (!supabase) return;
    try {
      const { data, error: userError } = await supabase.auth.getUser();
      if (userError) throw new Error(`Sesi akun tidak dapat diverifikasi: ${userError.message}`);
      const nextUserId = data.user?.id ?? null;
      userIdRef.current = nextUserId;
      setUserId(nextUserId);
      if (!nextUserId) {
        setInvitations([]);
        setError('');
        return;
      }
      setInvitations(await listIncomingRoomInvitations());
      setError('');
    } catch (refreshError) {
      setError(
        refreshError instanceof Error
          ? refreshError.message
          : 'Undangan room gagal dimuat.'
      );
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      userIdRef.current = session?.user.id ?? null;
      setUserId(userIdRef.current);
      if (!userIdRef.current) {
        setInvitations([]);
        setError('');
      } else {
        window.setTimeout(() => void refreshInvitations(), 0);
      }
    });

    const initialRefresh = window.setTimeout(() => void refreshInvitations(), 0);
    const timer = window.setInterval(() => {
      if (userIdRef.current) void refreshInvitations();
    }, 15_000);

    return () => {
      window.clearTimeout(initialRefresh);
      window.clearInterval(timer);
      subscription.unsubscribe();
    };
  }, [refreshInvitations]);

  const respond = async (invitation: IncomingRoomInvitation, accept: boolean) => {
    if (busyId) return;
    setBusyId(invitation.id);
    setError('');
    try {
      const destination = await respondToRoomInvitation(invitation.id, accept);
      setInvitations((current) => current.filter((item) => item.id !== invitation.id));
      if (destination) {
        const params = new URLSearchParams({
          room_kind: destination.roomKind,
          room: destination.roomCode,
        });
        router.push(`/?${params.toString()}`);
      }
    } catch (responseError) {
      setError(
        responseError instanceof Error
          ? responseError.message
          : 'Undangan room gagal diproses.'
      );
      void refreshInvitations();
    } finally {
      setBusyId('');
    }
  };

  if (!userId || (invitations.length === 0 && !error)) return null;

  return (
    <aside
      aria-label="Undangan room masuk"
      aria-live="polite"
      className="fixed right-3 top-[calc(env(safe-area-inset-top)_+_0.75rem)] z-[100] w-[min(22rem,calc(100vw_-_1.5rem))] space-y-2"
    >
      {error && (
        <div role="alert" className="rounded-xl border border-rose-400/40 bg-[#1a1020] p-3 text-xs font-bold text-rose-200 shadow-xl">
          {error}
        </div>
      )}
      {invitations.map((invitation) => (
        <div key={invitation.id} className="rounded-2xl border border-sky-400/35 bg-[#131c31]/95 p-3 shadow-2xl backdrop-blur">
          <p className="text-[10px] font-black uppercase tracking-wider text-sky-300">
            Undangan {ROOM_KIND_LABELS[invitation.roomKind]}
          </p>
          <p className="mt-1 text-xs font-bold leading-snug text-white">
            {invitation.inviterNickname} mengundangmu ke room {invitation.roomCode}.
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => void respond(invitation, true)}
              disabled={Boolean(busyId)}
              className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500/20 px-2 text-[11px] font-black text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-50"
            >
              {busyId === invitation.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              Gabung
            </button>
            <button
              type="button"
              onClick={() => void respond(invitation, false)}
              disabled={Boolean(busyId)}
              className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#0b1120] px-2 text-[11px] font-black text-slate-300 hover:text-white disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" /> Tolak
            </button>
          </div>
        </div>
      ))}
    </aside>
  );
}
