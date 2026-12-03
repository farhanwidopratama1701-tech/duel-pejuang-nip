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

/** Upsert presence user ke Supabase via RPC aman (fallback jika pre-migration) */
export async function upsertPresence(
  userId: string,
  nickname: string,
  deviceType: DeviceType,
  currentView: string
): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !userId || !nickname.trim()) return;
  try {
    const { error } = await supabase.rpc('upsert_user_presence', {
      p_user_id: userId,
      p_nickname: nickname.trim().slice(0, 24),
      p_device_type: deviceType,
      p_current_view: currentView.slice(0, 32),
    });
    if (error && (error.code === 'PGRST202' || error.code === '42883')) {
      await supabase.from('user_presence').upsert(
        {
          user_id: userId,
          nickname: nickname.trim().slice(0, 24),
          device_type: deviceType,
          current_view: currentView.slice(0, 32),
          last_seen: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
    }
  } catch {
    // ignore transient network failure
  }
}

/** Hapus presence saat user leave */
export async function removePresence(userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !userId) return;
  try {
    const { error } = await supabase.rpc('remove_user_presence', { p_user_id: userId });
    if (error && (error.code === 'PGRST202' || error.code === '42883')) {
      await supabase.from('user_presence').delete().eq('user_id', userId);
    }
  } catch {
    // ignore transient network failure
  }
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
