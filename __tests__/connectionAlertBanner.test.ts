import { describe, expect, it } from 'vitest';
import { classifyConnectionBannerAction } from '../components/shared/ConnectionAlertBanner';

describe('ConnectionAlertBanner action classifier', () => {
  it('always offers Refresh Jaringan for CLOSED, CHANNEL_ERROR, TIMED_OUT, and connection loss messages', () => {
    expect(
      classifyConnectionBannerAction('Gagal tersambung ke room (CLOSED). Menyambungkan ulang atau tekan Refresh Jaringan.')
    ).toBe('refresh');
    expect(
      classifyConnectionBannerAction('Koneksi realtime room terputus (CHANNEL_ERROR).')
    ).toBe('refresh');
    expect(
      classifyConnectionBannerAction('Host sedang terkendala jaringan.')
    ).toBe('refresh');
    expect(
      classifyConnectionBannerAction('Terjadi gangguan sementara', 'disconnected')
    ).toBe('refresh');
    expect(
      classifyConnectionBannerAction('Sedang memulihkan', 'reconnecting')
    ).toBe('refresh');
  });

  it('switches to Kembali ke Lobby for terminal room closures instead of looping reconnect', () => {
    expect(classifyConnectionBannerAction('Room sudah ditutup oleh host.', 'disconnected')).toBe('back_to_lobby');
    expect(classifyConnectionBannerAction('Room ini sudah dibubarkan oleh host.', 'error')).toBe('back_to_lobby');
    expect(classifyConnectionBannerAction('Kamu dikeluarkan oleh host dari room ini.')).toBe('back_to_lobby');
  });

  it('does not show reconnect button on plain validation errors when connected', () => {
    expect(classifyConnectionBannerAction('Masukkan kode room terlebih dahulu.', 'connected')).toBe('none');
    expect(classifyConnectionBannerAction('Soal habis.', undefined)).toBe('none');
  });
});
