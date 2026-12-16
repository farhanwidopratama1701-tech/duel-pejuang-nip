'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, UserPlus, Users } from 'lucide-react';
import { getOrCreateUserId } from '@/lib/gameLogic';
import { loadFriendNetwork, type FriendProfile } from '@/lib/friendsSupabase';
import {
  registerHostedRoom,
  sendRoomInvitation,
  unregisterHostedRoom,
} from '@/lib/roomInvitationsSupabase';
import type { OpenRoomKind } from '@/lib/openRoomsSupabase';

interface RoomInvitePickerProps {
  roomKind: OpenRoomKind;
  roomCode: string;
  isHost: boolean;
  playerCount: number;
  maxPlayers: number;
}

export default function RoomInvitePicker({
  roomKind,
  roomCode,
  isHost,
  playerCount,
  maxPlayers,
}: RoomInvitePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [friends, setFriends] = useState<FriendProfile[]>([]);
  const [friendsLoaded, setFriendsLoaded] = useState(false);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [hostReady, setHostReady] = useState(false);
  const [hostError, setHostError] = useState('');
  const [busyFriendId, setBusyFriendId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const isRoomFull = playerCount >= maxPlayers;
  const capacityRef = useRef({ playerCount, maxPlayers });

  useEffect(() => {
    capacityRef.current = { playerCount, maxPlayers };
  }, [playerCount, maxPlayers]);

  useEffect(() => {
    if (!isHost || !roomCode) return;
    let active = true;
    const guestUserId = getOrCreateUserId();
    let pendingHeartbeat: Promise<void> = Promise.resolve();
    let heartbeatInProgress = false;

    const heartbeat = () => {
      if (heartbeatInProgress) return;
      heartbeatInProgress = true;
      pendingHeartbeat = registerHostedRoom(
        roomKind,
        roomCode,
        guestUserId,
        capacityRef.current.playerCount,
        capacityRef.current.maxPlayers
      )
        .then(() => {
          if (active) {
            setHostReady(true);
            setHostError('');
          }
        })
        .catch((registerError: unknown) => {
          if (active) {
            setHostReady(false);
            setHostError(
              registerError instanceof Error
                ? registerError.message
                : 'Status host room gagal diperbarui.'
            );
          }
        })
        .finally(() => {
          heartbeatInProgress = false;
        });
    };

    heartbeat();
    const timer = window.setInterval(heartbeat, 20_000);
    return () => {
      active = false;
      window.clearInterval(timer);
      void pendingHeartbeat
        .then(() => unregisterHostedRoom(roomKind, roomCode))
        .catch((unregisterError: unknown) => console.error('Gagal menutup status host room:', unregisterError));
    };
  }, [isHost, roomCode, roomKind]);

  if (!isHost) return null;

  const handleOpen = async () => {
    setIsOpen((open) => !open);
    setError('');
    setMessage('');
    if (friendsLoaded || loadingFriends) return;

    setLoadingFriends(true);
    try {
      const network = await loadFriendNetwork();
      setFriends(network.friends);
      setFriendsLoaded(true);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Daftar teman gagal dimuat.');
    } finally {
      setLoadingFriends(false);
    }
  };

  const handleInvite = async (friend: FriendProfile) => {
    if (busyFriendId || !hostReady) return;
    setBusyFriendId(friend.userId);
    setError('');
    setMessage('');
    try {
      await sendRoomInvitation(roomKind, roomCode, friend.userId);
      setMessage(`Undangan dikirim ke ${friend.nickname}.`);
    } catch (inviteError) {
      setError(inviteError instanceof Error ? inviteError.message : 'Undangan room gagal dikirim.');
    } finally {
      setBusyFriendId('');
    }
  };

  return (
    <section className="rounded-xl border border-sky-400/25 bg-sky-500/5 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-black text-sky-100">
            <Users className="h-3.5 w-3.5" />
            Undang teman langsung
          </p>
          <p className="mt-0.5 text-[10px] leading-snug text-slate-400">
            Teman menerima undangan di dalam aplikasi.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleOpen()}
          disabled={!hostReady || isRoomFull}
          className="inline-flex min-h-9 flex-shrink-0 items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 text-[11px] font-black text-sky-100 hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {hostReady ? (
            <UserPlus className="h-3.5 w-3.5" />
          ) : hostError ? (
            <UserPlus className="h-3.5 w-3.5" />
          ) : (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          )}
          {isRoomFull ? 'Room penuh' : hostReady ? (isOpen ? 'Tutup' : 'Pilih teman') : hostError ? 'Belum siap' : 'Menyiapkan…'}
        </button>
      </div>

      {hostError && (
        <p role="alert" className="mt-2 text-[10px] font-bold leading-snug text-amber-200">
          {hostError}
        </p>
      )}

      {isOpen && (
        <div className="mt-3 border-t border-slate-700/80 pt-2">
          {loadingFriends ? (
            <p className="flex items-center gap-2 py-2 text-[11px] text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Memuat daftar teman…
            </p>
          ) : friends.length === 0 && friendsLoaded ? (
            <p className="py-2 text-[11px] text-slate-400">
              Belum ada teman. Tambahkan teman dari menu profil terlebih dahulu.
            </p>
          ) : (
            <ul className="flex max-h-36 flex-col gap-1.5 overflow-y-auto">
              {friends.map((friend) => (
                <li key={friend.userId} className="flex items-center justify-between gap-2 rounded-lg bg-[#0b1120] px-2.5 py-2">
                  <span className="min-w-0 truncate text-xs font-bold text-white">{friend.nickname}</span>
                  <button
                    type="button"
                    onClick={() => void handleInvite(friend)}
                    disabled={Boolean(busyFriendId) || !hostReady}
                    className="min-h-8 flex-shrink-0 rounded-lg bg-sky-500/20 px-2.5 text-[10px] font-black text-sky-100 hover:bg-sky-500/30 disabled:opacity-50"
                  >
                    {busyFriendId === friend.userId ? 'Mengirim…' : 'Undang'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {error && <p role="alert" className="mt-2 text-[10px] font-bold text-rose-300">{error}</p>}
      {message && <p role="status" className="mt-2 text-[10px] font-bold text-emerald-300">{message}</p>}
    </section>
  );
}
