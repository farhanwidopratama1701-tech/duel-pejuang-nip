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

  const friendlyHostError = /auth session missing/i.test(hostError)
    ? 'Masuk akun ID + PIN di menu Profil untuk mengundang teman langsung.'
    : hostError;

  return (
    <section className="rounded-[18px] border border-primary/25 bg-primary-soft/45 p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-on-primary-soft">
            <Users className="h-4 w-4 text-primary shrink-0" />
            Undang teman langsung
          </p>
          <p className="mt-0.5 text-[11px] leading-snug text-ink-2">
            Teman menerima undangan di dalam aplikasi.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleOpen()}
          disabled={!hostReady || isRoomFull}
          className="inline-flex min-h-[38px] flex-shrink-0 items-center gap-1.5 rounded-full bg-primary hover:bg-inverse px-3.5 text-xs font-semibold text-on-primary transition-colors cursor-pointer disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-ink-2"
        >
          {hostReady ? (
            <UserPlus className="h-3.5 w-3.5" />
          ) : hostError ? (
            <UserPlus className="h-3.5 w-3.5" />
          ) : (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          )}
          {isRoomFull ? 'Room penuh' : hostReady ? (isOpen ? 'Tutup' : 'Pilih teman') : hostError ? 'Perlu Login' : 'Menyiapkan…'}
        </button>
      </div>

      {friendlyHostError && (
        <p role="alert" className="mt-2.5 rounded-xl bg-warning-soft border border-warning/30 px-3 py-2 text-[11px] font-semibold leading-snug text-on-warning-soft">
          {friendlyHostError}
        </p>
      )}

      {isOpen && (
        <div className="mt-3 border-t border-line pt-3">
          {loadingFriends ? (
            <p className="flex items-center gap-2 py-2 text-xs text-ink-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" /> Memuat daftar teman…
            </p>
          ) : friends.length === 0 && friendsLoaded ? (
            <p className="py-2 text-xs text-ink-2">
              Belum ada teman. Tambahkan teman dari tab Daftar Teman terlebih dahulu.
            </p>
          ) : (
            <ul className="flex max-h-40 flex-col gap-2 overflow-y-auto">
              {friends.map((friend) => (
                <li key={friend.userId} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2">
                  <span className="min-w-0 truncate text-xs font-semibold text-ink">{friend.nickname}</span>
                  <button
                    type="button"
                    onClick={() => void handleInvite(friend)}
                    disabled={Boolean(busyFriendId) || !hostReady}
                    className="min-h-[32px] flex-shrink-0 rounded-full bg-primary-soft hover:bg-primary hover:text-on-primary px-3 text-[11px] font-semibold text-on-primary-soft transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {busyFriendId === friend.userId ? 'Mengirim…' : 'Undang'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {error && <p role="alert" className="mt-2 rounded-xl bg-danger-soft px-3 py-2 text-[11px] font-semibold text-on-danger-soft">{error}</p>}
      {message && <p role="status" className="mt-2 rounded-xl bg-success-soft px-3 py-2 text-[11px] font-semibold text-on-success-soft">{message}</p>}
    </section>
  );
}
