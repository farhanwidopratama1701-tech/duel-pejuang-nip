export type JadwalPhase = 'administrasi' | 'skd' | 'skb' | 'nip';

export interface JadwalSeleksiItem {
  no: number;
  kegiatan: string;
  jadwalLabel: string;
  startDate: string; // YYYY-MM-DD (local WIB)
  endDate: string;   // YYYY-MM-DD (local WIB)
  phase: JadwalPhase;
}

export const JADWAL_SOURCE = {
  nomorSurat: '7758/B-KS.04.01/SD/K/2026',
  tanggalSurat: '24 November 2026',
  kepalaBkn: 'Prof. Dr. Zudan Arif Fakrulloh, S.H., M.H',
  dasarHukum: 'Keputusan MenPANRB Nomor 613 Tahun 2026',
};

export const JADWAL_SELEKSI_CPNS_2026: JadwalSeleksiItem[] = [
  { no: 1, kegiatan: 'Pengumuman Seleksi', jadwalLabel: '25 November - 9 Desember 2026', startDate: '2026-11-25', endDate: '2026-12-09', phase: 'administrasi' },
  { no: 2, kegiatan: 'Pendaftaran Seleksi', jadwalLabel: '27 November - 21 Desember 2026', startDate: '2026-11-27', endDate: '2026-12-21', phase: 'administrasi' },
  { no: 3, kegiatan: 'Seleksi Administrasi', jadwalLabel: '27 November 2026 - 4 Januari 2027', startDate: '2026-11-27', endDate: '2027-01-04', phase: 'administrasi' },
  { no: 4, kegiatan: 'Pengumuman Hasil Seleksi Administrasi', jadwalLabel: '5 - 8 Januari 2027', startDate: '2027-01-05', endDate: '2027-01-08', phase: 'administrasi' },
  { no: 5, kegiatan: 'Masa Sanggah', jadwalLabel: '9 - 11 Januari 2027', startDate: '2027-01-09', endDate: '2027-01-11', phase: 'administrasi' },
  { no: 6, kegiatan: 'Jawab Sanggah', jadwalLabel: '9 - 13 Januari 2027', startDate: '2027-01-09', endDate: '2027-01-13', phase: 'administrasi' },
  { no: 7, kegiatan: 'Pengumuman Pasca Masa Sanggah', jadwalLabel: '14 - 16 Januari 2027', startDate: '2027-01-14', endDate: '2027-01-16', phase: 'administrasi' },
  { no: 8, kegiatan: 'Pemetaan Lokasi SKD CPNS', jadwalLabel: '17 - 22 Januari 2027', startDate: '2027-01-17', endDate: '2027-01-22', phase: 'skd' },
  { no: 9, kegiatan: 'Penjadwalan SKD CPNS', jadwalLabel: '23 - 26 Januari 2027', startDate: '2027-01-23', endDate: '2027-01-26', phase: 'skd' },
  { no: 10, kegiatan: 'Pengumuman Daftar Peserta, Waktu dan Tempat Seleksi SKD CPNS', jadwalLabel: '27 Januari - 1 Februari 2027', startDate: '2027-01-27', endDate: '2027-02-01', phase: 'skd' },
  { no: 11, kegiatan: 'Pelaksanaan SKD CPNS', jadwalLabel: '2 - 21 Februari 2027', startDate: '2027-02-02', endDate: '2027-02-21', phase: 'skd' },
  { no: 12, kegiatan: 'Pengolahan Nilai SKD CPNS', jadwalLabel: '17 - 28 Februari 2027', startDate: '2027-02-17', endDate: '2027-02-28', phase: 'skd' },
  { no: 13, kegiatan: 'Pengumuman Hasil SKD CPNS', jadwalLabel: '1 - 7 Maret 2027', startDate: '2027-03-01', endDate: '2027-03-07', phase: 'skd' },
  { no: 14, kegiatan: 'Pemetaan Titik Lokasi SKB CPNS dengan CAT', jadwalLabel: '16 - 17 Maret 2027', startDate: '2027-03-16', endDate: '2027-03-17', phase: 'skb' },
  { no: 15, kegiatan: 'Pemilihan Titik Lokasi SKB CPNS dengan CAT oleh peserta', jadwalLabel: '18 - 20 Maret 2027', startDate: '2027-03-18', endDate: '2027-03-20', phase: 'skb' },
  { no: 16, kegiatan: 'Penjadwalan SKB CPNS dengan CAT', jadwalLabel: '21 - 23 Maret 2027', startDate: '2027-03-21', endDate: '2027-03-23', phase: 'skb' },
  { no: 17, kegiatan: 'Pengumuman Daftar Peserta, Waktu dan Tempat SKB CPNS dengan CAT', jadwalLabel: '24 - 29 Maret 2027', startDate: '2027-03-24', endDate: '2027-03-29', phase: 'skb' },
  { no: 18, kegiatan: 'Pelaksanaan SKB CPNS', jadwalLabel: '30 Maret - 6 April 2027', startDate: '2027-03-30', endDate: '2027-04-06', phase: 'skb' },
  { no: 19, kegiatan: 'Pelaksanaan SKB CPNS Non CAT', jadwalLabel: '3 - 12 April 2027', startDate: '2027-04-03', endDate: '2027-04-12', phase: 'skb' },
  { no: 20, kegiatan: 'Integrasi Nilai SKD dan SKB CPNS', jadwalLabel: '13 - 17 April 2027', startDate: '2027-04-13', endDate: '2027-04-17', phase: 'skb' },
  { no: 21, kegiatan: 'Pengumuman Hasil CPNS', jadwalLabel: '15 - 20 April 2027', startDate: '2027-04-15', endDate: '2027-04-20', phase: 'nip' },
  { no: 22, kegiatan: 'Masa Sanggah', jadwalLabel: '21 - 23 April 2027', startDate: '2027-04-21', endDate: '2027-04-23', phase: 'nip' },
  { no: 23, kegiatan: 'Jawab Sanggah', jadwalLabel: '21 - 24 April 2027', startDate: '2027-04-21', endDate: '2027-04-24', phase: 'nip' },
  { no: 24, kegiatan: 'Pengolahan Seleksi Hasil Sanggah', jadwalLabel: '25 - 28 April 2027', startDate: '2027-04-25', endDate: '2027-04-28', phase: 'nip' },
  { no: 25, kegiatan: 'Pengumuman Pasca Masa Sanggah', jadwalLabel: '29 April - 2 Mei 2027', startDate: '2027-04-29', endDate: '2027-05-02', phase: 'nip' },
  { no: 26, kegiatan: 'Pengisian DRH NIP CPNS', jadwalLabel: '3 - 17 Mei 2027', startDate: '2027-05-03', endDate: '2027-05-17', phase: 'nip' },
  { no: 27, kegiatan: 'Usul Penetapan NIP CPNS', jadwalLabel: '8 - 22 Mei 2027', startDate: '2027-05-08', endDate: '2027-05-22', phase: 'nip' },
];

export const INSTANSI_PUSAT_CPNS_2026: string[] = [
  'Kementerian Pendidikan Tinggi, Sains, dan Teknologi',
  'Kementerian Pendidikan Dasar dan Menengah',
  'Kementerian Kesehatan',
  'Kementerian Agama',
  'Kementerian Kehutanan',
  'Badan Pengawasan Keuangan dan Pembangunan',
  'Kementerian Koperasi',
  'Badan Gizi Nasional',
  'Mahkamah Agung',
  'Kementerian Pemuda dan Olahraga',
  'Kejaksaan Agung',
  'Badan Pusat Statistik',
  'Badan Pemeriksa Keuangan',
  'Kementerian Kelautan dan Perikanan',
  'Kementerian Hukum',
  'Kementerian Imigrasi dan Pemasyarakatan',
  'Kementerian Hak Asasi Manusia',
  'Badan Intelijen Negara',
  'Kementerian Kependudukan dan Pembangunan Keluarga',
  'Kementerian Luar Negeri',
  'Kementerian Keuangan',
  'Kementerian Pertanian',
  'Badan Siber dan Sandi Negara',
  'Kepolisian Negara Republik Indonesia',
];

export type JadwalStatus = 'selesai' | 'berlangsung' | 'akan-datang';

export function getJadwalStatus(item: JadwalSeleksiItem, now: Date = new Date()): {
  status: JadwalStatus;
  daysHint: string;
} {
  const start = new Date(`${item.startDate}T00:00:00+07:00`).getTime();
  const end = new Date(`${item.endDate}T23:59:59+07:00`).getTime();
  const ts = now.getTime();
  const dayMs = 86_400_000;

  if (ts > end) {
    return { status: 'selesai', daysHint: 'Selesai' };
  }
  if (ts >= start) {
    const daysLeft = Math.max(0, Math.ceil((end - ts) / dayMs));
    return {
      status: 'berlangsung',
      daysHint: daysLeft === 0 ? 'Hari terakhir' : `Sisa ${daysLeft} hari`,
    };
  }
  const daysUntil = Math.max(1, Math.ceil((start - ts) / dayMs));
  return { status: 'akan-datang', daysHint: `H-${daysUntil}` };
}
