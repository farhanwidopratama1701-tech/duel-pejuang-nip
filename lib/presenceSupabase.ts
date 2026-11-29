// lib/presenceSupabase.ts
// Kelola presence user (online status, device type, current view)

import { supabase, isSupabaseConfigured } from './supabase';

export type DeviceType = 'mobile' | 'desktop';

export interface UserPresence {
  user_id: string;
  nickname: string;
  device_type: DeviceType;
  current_view: string;
  last_seen: string;
}

/** Deteksi device berdasarkan lebar viewport */
export function detectDevice(): DeviceType {
  if (typeof window === 'undefined') return 'desktop';
  return window.innerWidth < 768 ? 'mobile' : 'desktop';
}

/** Upsert presence user ke Supabase */
export async function upsertPresence(
  userId: string,
  nickname: string,
  deviceType: DeviceType,
  currentView: string
): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !userId || !nickname) return;
  await supabase.from('user_presence').upsert(
    {
      user_id: userId,
      nickname,
      device_type: deviceType,
      current_view: currentView,
      last_seen: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
}

/** Hapus presence saat user leave */
export async function removePresence(userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !userId) return;
  await supabase.from('user_presence').delete().eq('user_id', userId);
}

/** Ambil list presence yang aktif (last_seen dalam 2 menit terakhir) */
export async function getActivePresence(): Promise<UserPresence[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
  const { data } = await supabase
    .from('user_presence')
    .select('*')
    .gte('last_seen', twoMinutesAgo)
    .order('last_seen', { ascending: false })
    .limit(50);
  return (data as UserPresence[]) ?? [];
}

/** Subscribe realtime perubahan presence */
export function subscribePresence(callback: (rows: UserPresence[]) => void) {
  if (!isSupabaseConfigured || !supabase) return null;
  const client = supabase;
  const channelName = `presence-global-${Math.random().toString(36).slice(2, 8)}`;

  const channel = client
    .channel(channelName)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'user_presence' },
      async () => {
        const rows = await getActivePresence();
        callback(rows);
      }
    )
    .subscribe();

  return () => {
    client.removeChannel(channel);
  };
}
