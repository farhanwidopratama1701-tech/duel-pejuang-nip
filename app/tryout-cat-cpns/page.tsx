import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpen, CheckCircle2, Play, Swords } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/seo/PublicChrome';
import {
  getQuestionBankManifest,
  getStudyCatalogManifest,
  getStudyModuleCount,
} from '@/lib/server/questionBank';
import { TRYOUT_MODE_INFO } from '@/lib/tryoutTypes';

export const metadata: Metadata = {
  title: 'Simulasi Tryout CAT CPNS, PPPK, Kedinasan & SKB Gratis (Standar BKN)',
  description:
    'Ikuti simulasi Tryout CAT BKN 110 soal SKD (15.000 pool soal), Tryout PPPK (30.000 soal, Skala 1-4), Kedinasan STAN/STIS (15.000 soal), & SKB (25.000 soal) dengan pembahasan.',
  alternates: { canonical: '/tryout-cat-cpns' },
  openGraph: {
    title: 'Simulasi Tryout CAT CPNS 110 Soal Gratis — Duel Pejuang NIP',
    description:
      'Latihan ujian CAT SKD CPNS gratis berstandar BKN dengan panel nomor interaktif, timer akurat, autosave anti-refresh, dan bedah pembahasan.',
    type: 'website',
    url: '/tryout-cat-cpns',
  },
};

export default function TryoutCatLandingPage() {
  const manifest = getQuestionBankManifest();
  const catalog = getStudyCatalogManifest();
  const twkBankCount = getStudyModuleCount('twk') || manifest.counts.TWK;
  const tiuBankCount = getStudyModuleCount('tiu') || manifest.counts.TIU;
  const tkpBankCount = getStudyModuleCount('tkp') || manifest.counts.TKP;
  const skdPoolTotal = twkBankCount + tiuBankCount + tkpBankCount;
  const catalogTotal = catalog?.total ?? skdPoolTotal;

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100">
      <PublicNavbar />

      <main className="mx-auto flex max-w-5xl flex-col gap-7 px-4 py-8 sm:px-6">
        <section className="rounded-3xl border border-slate-800 bg-[#11192c] p-6 sm:p-8">
          <p className="text-xs font-display font-extrabold uppercase tracking-wider text-amber-400">
            Simulasi Resmi 110 Soal · 100 Menit
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-black text-white sm:text-4xl">
            Simulasi Tryout CAT CPNS Gratis Berstandar BKN
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Mode Tryout CAT di Duel Pejuang NIP menguji kesiapanmu menghadapi 110 butir soal SKD CPNS dalam batas waktu 100 menit, lengkap dengan Panel Nomor Soal, penanda Ragu-ragu, autosave anti-hilang bila tab ter-refresh, dan evaluasi kelulusan Passing Grade resmi langsung dari pool {skdPoolTotal.toLocaleString('id-ID')} soal unik SKD (serta jalur PPPK, Kedinasan STAN/STIS, dan SKB/Psikotes dari total {catalogTotal.toLocaleString('id-ID')} bank soal).
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/?view=tryout"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-b-4 border-emerald-700 bg-emerald-500 px-5 py-2.5 text-sm font-display font-black text-white hover:bg-emerald-400"
            >
              <Play className="h-4 w-4" />
              Mulai Tryout CAT Sekarang
            </Link>
            <Link
              href="/?view=lobby"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-b-4 border-sky-700 bg-sky-500 px-5 py-2.5 text-sm font-display font-black text-white hover:bg-sky-400"
            >
              <Swords className="h-4 w-4" />
              Coba Mode Duel 1v1 Cepat
            </Link>
          </div>
        </section>

        {/* Tabel Standar Passing Grade BKN */}
        <section className="rounded-3xl border border-slate-800 bg-[#11192c] p-6">
          <h2 className="font-display text-xl font-black text-white">
            Berapa Passing Grade Resmi SKD CPNS &amp; Skema Penilaiannya?
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            Mengacu standar ambang batas BKN, peserta wajib melampaui batas minimum pada masing-masing ketiga subtes berikut secara bersamaan untuk lolos ke tahap SKB.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-xs sm:text-sm">
              <caption className="sr-only">Tabel jumlah soal, aturan nilai, dan passing grade SKD CPNS</caption>
              <thead>
                <tr className="border-b border-slate-700 text-slate-300">
                  <th scope="col" className="py-3 pr-4 font-display font-black">Subtes SKD</th>
                  <th scope="col" className="py-3 px-4 font-display font-black">Jumlah Soal</th>
                  <th scope="col" className="py-3 px-4 font-display font-black">Bobot Nilai</th>
                  <th scope="col" className="py-3 px-4 font-display font-black">Ambang Batas Umum</th>
                  <th scope="col" className="py-3 pl-4 font-display font-black">Total Bank Tersedia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-200">
                <tr>
                  <th scope="row" className="py-3 pr-4 font-bold text-sky-300">
                    <Link href="/latihan-soal/twk" className="hover:underline">TWK (Wawasan Kebangsaan)</Link>
                  </th>
                  <td className="py-3 px-4">30 soal</td>
                  <td className="py-3 px-4">Benar +5, Salah/Kosong 0</td>
                  <td className="py-3 px-4 font-bold text-white">65 poin</td>
                  <td className="py-3 pl-4 tabular-nums">{twkBankCount.toLocaleString('id-ID')} soal</td>
                </tr>
                <tr>
                  <th scope="row" className="py-3 pr-4 font-bold text-amber-300">
                    <Link href="/latihan-soal/tiu" className="hover:underline">TIU (Intelegensi Umum)</Link>
                  </th>
                  <td className="py-3 px-4">35 soal</td>
                  <td className="py-3 px-4">Benar +5, Salah/Kosong 0</td>
                  <td className="py-3 px-4 font-bold text-white">80 poin (85 Cumlaude)</td>
                  <td className="py-3 pl-4 tabular-nums">{tiuBankCount.toLocaleString('id-ID')} soal</td>
                </tr>
                <tr>
                  <th scope="row" className="py-3 pr-4 font-bold text-emerald-300">
                    <Link href="/latihan-soal/tkp" className="hover:underline">TKP (Karakteristik Pribadi)</Link>
                  </th>
                  <td className="py-3 px-4">45 soal</td>
                  <td className="py-3 px-4">Terbaik +5 hingga terendah +1 (kosong 0)</td>
                  <td className="py-3 px-4 font-bold text-white">166 poin</td>
                  <td className="py-3 pl-4 tabular-nums">{tkpBankCount.toLocaleString('id-ID')} soal</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Visible Q&A Sections */}
        <section className="rounded-3xl border border-slate-800 bg-[#11192c] p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-black text-white">
              Bagaimana Cara Kerja Pengacakan Soal di Mode Tryout CAT?
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
              Setiap sesi Tryout mengambil komposisi 30 TWK, 35 TIU, dan 45 TKP secara acak dari server tanpa mengulang ID soal yang baru saja kamu kerjakan pada sesi sebelumnya. Penilaian akhir dihitung ulang secara otoritatif oleh server saat sesi dikirim untuk menjaga validitas skor.
            </p>
          </div>
          <div>
            <h2 className="font-display text-lg font-black text-white">
              Apakah Bisa Mengikuti Tryout Paket Singkat, PPPK, Kedinasan, SKB, atau Bareng Teman?
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
              Ya. Selain Tryout Akbar 110 soal, Mini Tryout {TRYOUT_MODE_INFO.mini.composition.TOTAL} soal, dan fokus satu pilar (TWK/TIU/TKP), tersedia juga tab Tryout PPPK (Pendidikan, Kesehatan, Administrasi, dan Mansoswa skala 1–4), Kedinasan PKN STAN &amp; Polstat STIS, SKB Rumpun &amp; Psikotes Kecermatan, serta Tryout Bareng lewat kode room.
            </p>
          </div>
          <div>
            <h2 className="font-display text-lg font-black text-white">
              Keunggulan Belajar Setelah Selesai Ujian
            </h2>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 flex-shrink-0" />
                Seluruh butir salah otomatis masuk ke daftar PR Soal Salah di Ruang Belajar.
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 flex-shrink-0" />
                Rapor penguasaan topik memetakan subtes terlemah agar latihan berikutnya lebih terarah.
              </li>
            </ul>
          </div>
          <div className="pt-1 flex flex-wrap gap-4">
            <Link href="/latihan-soal" className="inline-flex items-center gap-1.5 text-sm font-display font-black text-sky-300 hover:underline">
              <BookOpen className="h-4 w-4" />
              Buka Direktori Bank Soal CASN →
            </Link>
            <Link href="/materi" className="inline-flex items-center gap-1.5 text-sm font-display font-black text-emerald-300 hover:underline">
              Pelajari 14 Modul Materi SKD →
            </Link>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
