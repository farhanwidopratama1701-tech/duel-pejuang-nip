'use client';

import { ArrowLeft, RefreshCw, X } from 'lucide-react';

export type BannerConnectionState =
  | 'connected'
  | 'connecting'
  | 'reconnecting'
  | 'syncing'
  | 'disconnected'
  | 'error'
  | 'idle';

export type BannerActionKind = 'refresh' | 'back_to_lobby' | 'none';

/**
 * Classifies an error banner into the single clear recovery action a user should see.
 * Terminal room closures never offer a reconnect loop; network/CLOSED states ALWAYS
 * surface a large tappable "Refresh Jaringan" button.
 */
export function classifyConnectionBannerAction(
  message: string,
  status?: BannerConnectionState
): BannerActionKind {
  const m = message.toLowerCase();
  if (
    m.includes('sudah ditutup') ||
    m.includes('ditutup oleh host') ||
    m.includes('sudah dibubarkan') ||
    m.includes('room_dissolved') ||
    m.includes('dikeluarkan oleh host')
  ) {
    return 'back_to_lobby';
  }
  if (
    m.includes('closed') ||
    m.includes('channel_error') ||
    m.includes('timed_out') ||
    m.includes('gagal tersambung') ||
    m.includes('gagal terhubung') ||
    m.includes('terputus') ||
    m.includes('refresh jaringan') ||
    m.includes('host sedang') ||
    m.includes('jaringan') ||
    m.includes('koneksi') ||
    m.includes('offline')
  ) {
    return 'refresh';
  }
  if (
    status === 'disconnected' ||
    status === 'error' ||
    status === 'reconnecting' ||
    status === 'syncing'
  ) {
    return 'refresh';
  }
  return 'none';
}

interface ConnectionAlertBannerProps {
  message: string;
  status?: BannerConnectionState;
  attempt?: number;
  busy?: boolean;
  onRefresh?: () => void;
  onBackToLobby?: () => void;
  onDismiss?: () => void;
  sticky?: boolean;
  variant?: 'light' | 'dark';
}

export default function ConnectionAlertBanner({
  message,
  status,
  attempt = 0,
  busy = false,
  onRefresh,
  onBackToLobby,
  onDismiss,
  sticky = false,
  variant = 'light',
}: ConnectionAlertBannerProps) {
  if (!message) return null;

  const action = classifyConnectionBannerAction(message, status);
  const isBusy = busy || status === 'reconnecting' || status === 'syncing';
  const showRefresh = action === 'refresh' && Boolean(onRefresh);
  const showBack = action === 'back_to_lobby' && Boolean(onBackToLobby);

  const containerClass =
    variant === 'dark'
      ? 'bg-rose-950/95 border-rose-400/50 text-rose-100'
      : 'bg-danger-soft border-danger/40 text-on-danger-soft';

  const primaryBtnClass =
    variant === 'dark'
      ? 'bg-rose-500 hover:bg-rose-400 text-white'
      : 'bg-danger hover:opacity-90 text-on-danger';

  const dismissBtnClass =
    variant === 'dark' ? 'hover:bg-rose-500/25 text-rose-200' : 'hover:bg-danger/15 text-on-danger-soft';

  return (
    <div
      role="alert"
      className={`${sticky ? 'sticky top-2 z-40 shadow-md' : ''} rounded-[16px] border px-4 py-3 text-xs sm:text-sm font-semibold ${containerClass}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="leading-snug break-words">{message}</p>
          {isBusy && (
            <p className="mt-1 text-[11px] font-medium opacity-85">
              Menyambungkan ulang…{attempt > 0 ? ` (percobaan ke-${attempt})` : ''}
            </p>
          )}
          {!isBusy && attempt > 0 && showRefresh && (
            <p className="mt-1 text-[11px] font-medium opacity-85">
              Percobaan otomatis ke-{attempt} belum berhasil. Tekan Refresh Jaringan untuk mencoba sekarang.
            </p>
          )}
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Tutup pesan error"
            className={`shrink-0 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full cursor-pointer transition-colors ${dismissBtnClass}`}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {(showRefresh || showBack) && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {showRefresh && (
            <button
              type="button"
              disabled={isBusy}
              onClick={onRefresh}
              className={`w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold cursor-pointer transition-opacity disabled:opacity-75 ${primaryBtnClass}`}
            >
              <RefreshCw className={`w-4 h-4 shrink-0 ${isBusy ? 'animate-spin' : ''}`} />
              {isBusy ? 'Menyambungkan ulang…' : 'Refresh Jaringan'}
            </button>
          )}
          {showBack && (
            <button
              type="button"
              onClick={onBackToLobby}
              className={`w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold cursor-pointer transition-opacity ${primaryBtnClass}`}
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              Kembali ke Lobby
            </button>
          )}
        </div>
      )}
    </div>
  );
}
