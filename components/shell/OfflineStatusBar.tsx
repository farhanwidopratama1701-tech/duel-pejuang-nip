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
      className="mb-3 rounded-xl border border-warning/30 bg-warning-soft px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-on-warning-soft"
    >
      <WifiOff className="w-4 h-4 text-warning flex-shrink-0" />
      <span>Mode Offline aktif — Ruang Belajar &amp; paket soal tersimpan tetap bisa diakses.</span>
    </div>
  );
}
