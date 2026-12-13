import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpen, Clock, Play } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/seo/PublicChrome';
import {
  getExtraTrackQuestions,
  getPlayableQuestionBank,
  getStudyCatalogManifest,
} from '@/lib/server/questionBank';
import {
  STUDY_MATERIALS,
  countModuleQuestionsFromManifest,
  matchModuleQuestions,
} from '@/lib/studyMaterials';

export const metadata: Metadata = {
  title: 'Materi SKD CPNS Lengkap & Rumus Cepat (TWK, TIU, TKP)',
  description:
    'Pelajari 14 modul materi inti SKD CPNS: Pancasila, UUD 1945, Bahasa Indonesia, Silogisme, Deret Angka, Analitis, Figural, dan 6 aspek TKP.',
  alternates: { canonical: '/materi' },
  openGraph: {
    title: 'Materi SKD CPNS Lengkap & Rumus Cepat (TWK, TIU, TKP)',
    description:
      'Ringkasan padat kisi-kisi resmi Permenpan-RB lengkap dengan peringatan jebakan soal dan tautan latihan langsung.',
    type: 'website',
    url: '/materi',
  },
};

export default function MateriIndexPage() {
  const playable = [...getPlayableQuestionBank(), ...getExtraTrackQuestions()];
  const studyManifest = getStudyCatalogManifest();
  const categories = ['TWK', 'TIU', 'TKP'] as const;
  const extendedModules = STUDY_MATERIALS.filter((m) => Boolean(m.moduleSlug));
  const getMatCount = (mod: (typeof STUDY_MATERIALS)[number]) =>
    countModuleQuestionsFromManifest(mod, studyManifest?.subStatsByModule, studyManifest?.modules) ??
    matchModuleQuestions(mod, playable).length;

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100">
      <PublicNavbar />

      <main className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6">
        <section className="rounded-3xl border border-slate-800 bg-[#11192c] p-6 sm:p-8">
          <p className="text-xs font-display font-extrabold uppercase tracking-wider text-sky-400">
            Kurikulum Terstruktur SKD CPNS
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-black text-white sm:text-4xl">
            Ringkasan Materi SKD CPNS &amp; Trik Cepat Anti Ketipu
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Empat belas modul materi terkurasi merangkum inti kisi-kisi SKD CPNS untuk TWK, TIU, dan TKP dalam format poin ringkas. Setiap modul langsung terhubung ke ratusan soal latihan interaktif di Ruang Belajar maupun simulasi Tryout CAT 110 soal.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/?view=study"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-b-4 border-emerald-700 bg-emerald-500 px-5 py-2.5 text-sm font-display font-black text-white hover:bg-emerald-400"
            >
              <Play className="h-4 w-4" />
              Buka Ruang Belajar 2.0
            </Link>
            <Link
              href="/latihan-soal"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-700 bg-[#18233d] px-5 py-2.5 text-sm font-display font-extrabold text-slate-200 hover:border-sky-400"
            >
              Lihat 85.000 Bank Soal
            </Link>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-800 bg-[#11192c] p-6">
          <h2 className="font-display text-xl font-black text-white">
            Daftar Modul Materi SKD Berdasarkan Pilar Ujian
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[500px] border-collapse text-left text-xs sm:text-sm">
              <caption className="sr-only">Daftar seluruh modul materi SKD CPNS beserta jumlah soal latihan</caption>
              <thead>
                <tr className="border-b border-slate-700 text-slate-300">
                  <th scope="col" className="py-2.5 pr-4 font-display font-black">Pilar</th>
                  <th scope="col" className="py-2.5 px-4 font-display font-black">Nama Modul Materi</th>
                  <th scope="col" className="py-2.5 px-4 font-display font-black">Waktu Baca</th>
                  <th scope="col" className="py-2.5 pl-4 font-display font-black">Soal Latihan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-200">
                {STUDY_MATERIALS.map((mod) => {
                  const qCount = getMatCount(mod);
                  return (
                    <tr key={mod.id}>
                      <td className="py-2.5 pr-4 font-display font-bold text-sky-300">
                        {mod.trackLabel ?? mod.kategori}
                      </td>
                      <th scope="row" className="py-2.5 px-4 font-bold">
                        <Link href={`/materi/${mod.id}`} className="text-white hover:text-emerald-300 hover:underline">
                          {mod.title}
                        </Link>
                      </th>
                      <td className="py-2.5 px-4">{mod.readMinutes} menit</td>
                      <td className="py-2.5 pl-4 tabular-nums font-bold text-emerald-300">
                        {qCount.toLocaleString('id-ID')} soal
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {categories.map((kat) => {
          const items = STUDY_MATERIALS.filter((m) => !m.moduleSlug && m.kategori === kat);
          return (
            <section key={kat} className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-black text-white">Modul Materi {kat}</h2>
                <Link
                  href={`/latihan-soal/${kat.toLowerCase()}`}
                  className="text-xs font-display font-extrabold text-sky-300 hover:underline"
                >
                  Semua Soal {kat} →
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {items.map((mod) => {
                  const count = getMatCount(mod);
                  return (
                    <Link
                      key={mod.id}
                      href={`/materi/${mod.id}`}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800 bg-[#131c31] p-4 hover:border-emerald-400"
                    >
                      <div>
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-400">
                          <Clock className="h-3 w-3" /> {mod.readMinutes} menit baca · {count.toLocaleString('id-ID')} soal
                        </span>
                        <h3 className="mt-1 font-display text-base font-black text-white">{mod.title}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-slate-400">{mod.tagline}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-display font-extrabold text-emerald-300">
                        <BookOpen className="h-3.5 w-3.5" />
                        Pelajari Modul <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
        {extendedModules.length > 0 && (
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-black text-white">
                Modul Jalur Lanjutan (PPPK 1–4, Psikotes SKB &amp; Kedinasan)
              </h2>
              <Link href="/latihan-soal" className="text-xs font-display font-extrabold text-sky-300 hover:underline">
                Semua Bank Soal CASN →
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {extendedModules.map((mod) => {
                const count = getMatCount(mod);
                return (
                  <Link
                    key={mod.id}
                    href={`/materi/${mod.id}`}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800 bg-[#131c31] p-4 hover:border-emerald-400"
                  >
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-amber-300">
                        <Clock className="h-3 w-3" /> {mod.trackLabel} · {count.toLocaleString('id-ID')} soal
                      </span>
                      <h3 className="mt-1 font-display text-base font-black text-white">{mod.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-400">{mod.tagline}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-display font-extrabold text-emerald-300">
                      <BookOpen className="h-3.5 w-3.5" />
                      Pelajari Modul <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
