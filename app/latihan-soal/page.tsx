import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpen, Lock, Play, Swords } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/seo/PublicChrome';
import {
  getExtraTrackQuestions,
  getPlayableQuestionBank,
  getQuestionBankManifest,
  getStudyCatalogManifest,
} from '@/lib/server/questionBank';
import { STUDY_TRACK_GROUPS, countQuestionsForCard } from '@/lib/studyCatalog';

export const metadata: Metadata = {
  title: 'Latihan Soal CPNS & Direktori CASN 2026 (85.000 Soal)',
  description:
    'Akses 85.000 soal unik lintas 17 modul CASN (masing-masing 5.000 soal: TIU, TWK, TKP, SKB Rumpun, Kedinasan STAN/STIS, PPPK 1–4 & Teknis, serta Psikotes).',
  alternates: {
    canonical: '/latihan-soal',
  },
  openGraph: {
    title: 'Latihan Soal CPNS & Direktori CASN 2026 — 85.000 Soal Unik',
    description:
      'Direktori 17 modul latihan soal CASN masing-masing 5.000 butir unik dengan pembahasan 4 bagian dan statistik bank soal langsung.',
    type: 'website',
    url: '/latihan-soal',
  },
};

export default function LatihanSoalDirectoryPage() {
  const playable = getPlayableQuestionBank();
  const extraTracks = getExtraTrackQuestions();
  const allCatalogQuestions = [...playable, ...extraTracks];
  const manifest = getQuestionBankManifest();
  const studyManifest = getStudyCatalogManifest();
  const totalBankCount = studyManifest?.total ?? manifest.total;
  const tiuStockCount = studyManifest?.modules?.tiu ?? manifest.counts.TIU;
  const twkStockCount = studyManifest?.modules?.twk ?? manifest.counts.TWK;
  const tkpStockCount = studyManifest?.modules?.tkp ?? manifest.counts.TKP;

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Beranda', item: 'https://duel-pejuang-nip.vercel.app/' },
      { '@type': 'ListItem', position: 2, name: 'Latihan Soal CASN', item: 'https://duel-pejuang-nip.vercel.app/latihan-soal' },
    ],
  };

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <PublicNavbar />

      <main className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6">
        <section className="rounded-3xl border border-slate-800 bg-[#11192c] p-6 sm:p-8">
          <p className="text-xs font-display font-extrabold uppercase tracking-wider text-emerald-400">
            Direktori Bank Soal CASN 2026
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-black leading-tight text-white sm:text-4xl">
            Latihan Soal CPNS Online &amp; Direktori Jalur CASN ({totalBankCount.toLocaleString('id-ID')} Soal)
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Duel Pejuang NIP menyediakan {totalBankCount.toLocaleString('id-ID')} soal latihan terverifikasi bebas duplikat pada {studyManifest?.moduleCount ?? 17} modul jalur CASN lengkap dengan pembahasan empat bagian. Modul SKD TWK ({twkStockCount.toLocaleString('id-ID')} soal), TIU ({tiuStockCount.toLocaleString('id-ID')} soal), TKP ({tkpStockCount.toLocaleString('id-ID')} soal), SKB Rumpun Keppres, Kedinasan, PPPK skala 1–4, hingga PPPK Teknis dan Psikotes siap dipelajari gratis.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/?view=study"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-b-4 border-emerald-700 bg-emerald-500 px-5 py-2.5 text-sm font-display font-black text-white hover:bg-emerald-400"
            >
              <Play className="h-4 w-4" />
              Buka Ruang Belajar Interaktif
            </Link>
            <Link
              href="/?view=tryout"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-b-4 border-sky-700 bg-sky-500 px-5 py-2.5 text-sm font-display font-black text-white hover:bg-sky-400"
            >
              <Swords className="h-4 w-4" />
              Simulasi Tryout CAT 110 Soal
            </Link>
          </div>
        </section>

        {/* Semantic Table Komposisi Bank Soal Aktif */}
        <section className="rounded-3xl border border-slate-800 bg-[#11192c] p-6">
          <h2 className="font-display text-xl font-black text-white">
            Berapa Jumlah Soal &amp; Passing Grade SKD CPNS Resmi?
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            Bank soal aktif dibagi sesuai tiga pilar utama SKD BKN beserta standar nilai ambang batas formasi umum dan skor maksimal per bagian.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
              <caption className="sr-only">Rekap bank soal SKD CPNS aktif dan passing grade BKN</caption>
              <thead>
                <tr className="border-b border-slate-700 text-slate-300">
                  <th scope="col" className="py-3 pr-4 font-display font-black">Pilar SKD</th>
                  <th scope="col" className="py-3 px-4 font-display font-black">Stok Bank Soal</th>
                  <th scope="col" className="py-3 px-4 font-display font-black">Soal Ujian CAT</th>
                  <th scope="col" className="py-3 px-4 font-display font-black">Passing Grade Umum</th>
                  <th scope="col" className="py-3 pl-4 font-display font-black">Skor Maksimal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-200">
                <tr>
                  <th scope="row" className="py-3 pr-4 font-bold text-amber-300">
                    <Link href="/latihan-soal/tiu" className="hover:underline">
                      Tes Intelegensi Umum (TIU)
                    </Link>
                  </th>
                  <td className="py-3 px-4 tabular-nums font-bold">{tiuStockCount.toLocaleString('id-ID')} soal</td>
                  <td className="py-3 px-4">35 butir</td>
                  <td className="py-3 px-4">80 poin</td>
                  <td className="py-3 pl-4">175 poin (+5 / 0)</td>
                </tr>
                <tr>
                  <th scope="row" className="py-3 pr-4 font-bold text-sky-300">
                    <Link href="/latihan-soal/twk" className="hover:underline">
                      Tes Wawasan Kebangsaan (TWK)
                    </Link>
                  </th>
                  <td className="py-3 px-4 tabular-nums font-bold">{twkStockCount.toLocaleString('id-ID')} soal</td>
                  <td className="py-3 px-4">30 butir</td>
                  <td className="py-3 px-4">65 poin</td>
                  <td className="py-3 pl-4">150 poin (+5 / 0)</td>
                </tr>
                <tr>
                  <th scope="row" className="py-3 pr-4 font-bold text-emerald-300">
                    <Link href="/latihan-soal/tkp" className="hover:underline">
                      Tes Karakteristik Pribadi (TKP)
                    </Link>
                  </th>
                  <td className="py-3 px-4 tabular-nums font-bold">{tkpStockCount.toLocaleString('id-ID')} soal</td>
                  <td className="py-3 px-4">45 butir</td>
                  <td className="py-3 px-4">166 poin</td>
                  <td className="py-3 pl-4">225 poin (Skor 1–5)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Direktori Kelompok Jalur */}
        {STUDY_TRACK_GROUPS.map((group) => (
          <section key={group.track} className="flex flex-col gap-3">
            <div>
              <h2 className="font-display text-xl font-black text-white">{group.heading}</h2>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-400">{group.subtitle}</p>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {group.cards.map((card) => {
                const count = countQuestionsForCard(
                  card,
                  allCatalogQuestions,
                  studyManifest?.modules
                );
                const isActive = card.status === 'active';
                return (
                  <Link
                    key={card.slug}
                    href={`/latihan-soal/${card.slug}`}
                    className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-colors ${
                      isActive
                        ? 'border-slate-700 bg-[#131c31] hover:border-sky-400'
                        : 'border-slate-800/80 bg-[#101829] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-[#18233d] text-base">
                        {card.emoji}
                      </span>
                      <div className="min-w-0">
                        <span
                          className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-display font-black uppercase ${
                            isActive
                              ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                              : 'border-slate-700 bg-slate-800 text-slate-400'
                          }`}
                        >
                          {isActive
                            ? card.kategoriFilter
                              ? 'AKTIF · SKD'
                              : card.scoreScale === '1-4'
                                ? 'AKTIF · SKOR 1–4'
                                : 'AKTIF'
                            : 'SEGERA HADIR'}
                        </span>
                        <h3 className="mt-1 font-display text-sm font-black text-white">{card.title}</h3>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-400">{card.description}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-800/80 pt-2.5 text-xs font-display font-extrabold">
                      <span className={isActive ? 'text-sky-300' : 'text-slate-500'}>
                        {isActive ? `${count.toLocaleString('id-ID')} soal tersedia` : '0 soal · Roadmap'}
                      </span>
                      {isActive ? (
                        <ArrowRight className="h-4 w-4 text-sky-400" />
                      ) : (
                        <Lock className="h-3.5 w-3.5 text-slate-500" />
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}

        {/* Q&A Section */}
        <section className="rounded-3xl border border-slate-800 bg-[#11192c] p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-black text-white">
              Bagaimana Cara Mengerjakan Bank Soal Tanpa Batas Waktu?
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
              Pilih modul TIU, TWK, atau TKP di atas lalu masuk ke Ruang Belajar Interaktif. Di dalam workspace topik, fitur Latihan Santai menyajikan 10 soal acak bebas timer dan langsung memunculkan pembahasan empat bagian (Inti Soal, Cara Pahami, Bedah Pilihan, dan Tips Anti Ketipu) tepat setelah jawaban dipilih.
            </p>
          </div>
          <div>
            <h2 className="font-display text-lg font-black text-white">
              Jalur Seleksi Apa Saja yang Sudah Aktif Tersedia?
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
              Seluruh 17 modul di katalog sudah aktif penuh dengan masing-masing 5.000 butir soal unik (total 85.000 soal): SKD CPNS (TWK, TIU, TKP), 4 modul SKB Rumpun Keppres 87/1999 (Matematika/Statistika, Kekomputeran, Ilmu Hayat, Sosial-Budaya-Kearsipan), Psikotes SKB Kecermatan 60 detik, Kedinasan (TPA STAN, TBI STAN, Matematika STIS), serta PPPK Manajerial, Sosiokultural, Wawancara berskala 1–4, dan PPPK Kompetensi Teknis (Pendidikan, Kesehatan, Administrasi).
            </p>
          </div>
          <div className="pt-1">
            <Link href="/materi" className="inline-flex items-center gap-1.5 text-sm font-display font-black text-emerald-300 hover:underline">
              <BookOpen className="h-4 w-4" />
              Baca Seluruh Ringkasan Materi &amp; Rumus Cepat SKD →
            </Link>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
