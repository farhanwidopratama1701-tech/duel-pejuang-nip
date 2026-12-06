'use client';

import { useSyncExternalStore } from 'react';
import { WifiOff } from 'lucide-react';

function subscribeOnlineStatus(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOnlineSnapshot() {
  return typeof navigator !== 'undefined' ? navigator.onLine : true;
}

export default function OfflineStatusBar() {
  const isOnline = useSyncExternalStore(subscribeOnlineStatus, getOnlineSnapshot, () => true);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-3 mt-2 mb-1 md:mx-4 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 flex items-center gap-2 text-xs font-bold text-amber-200"
    >
      <WifiOff className="w-4 h-4 text-amber-400 flex-shrink-0" />
      <span>Mode Offline aktif — Ruang Belajar &amp; paket soal tersimpan tetap bisa diakses.</span>
    </div>
  );
}
