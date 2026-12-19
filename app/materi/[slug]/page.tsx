import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AlertTriangle, ArrowLeft, BookOpen, Clock, ExternalLink, Play, Swords } from 'lucide-react';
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
  type StudyMaterialModule,
} from '@/lib/studyMaterials';

function buildMateriSeoTitle(mod: StudyMaterialModule): string {
  const rawBase = mod.title.trim();
  const shortSuffix = mod.moduleSlug ? 'CASN' : `${mod.kategori} CPNS`;
  const candidate = `${rawBase} | ${shortSuffix}`;
  if (candidate.length <= 58) return candidate;
  if (rawBase.length <= 58) return rawBase;
  const sliced = rawBase.slice(0, 56);
  const lastSpace = sliced.lastIndexOf(' ');
  const cutoff = lastSpace > 24 ? sliced.slice(0, lastSpace) : sliced;
  return cutoff.replace(/[\s,&—:-]+$/, '');
}

export function generateStaticParams() {
  return STUDY_MATERIALS.map((mod) => ({ slug: mod.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const mod = STUDY_MATERIALS.find((m) => m.id === slug);
  if (!mod) return { title: 'Materi Tidak Ditemukan' };

  const seoTitle = buildMateriSeoTitle(mod);
  const ogLabel = mod.moduleSlug ? (mod.trackLabel ?? 'Jalur CASN') : `${mod.kategori} SKD CPNS`;

  return {
    title: seoTitle,
    description: `${mod.tagline}. Dilengkapi rangkuman poin inti, peringatan jebakan SKD, dan bank latihan soal interaktif gratis.`,
    alternates: { canonical: `/materi/${mod.id}` },
    openGraph: {
      title: `${mod.title} (${ogLabel})`,
      description: mod.tagline,
      type: 'article',
      url: `/materi/${mod.id}`,
    },
  };
}

export default async function MateriDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const mod = STUDY_MATERIALS.find((m) => m.id === slug);
  if (!mod) notFound();

  const playable = [...getPlayableQuestionBank(), ...getExtraTrackQuestions()];
  const studyManifest = getStudyCatalogManifest();
  const modQuestionCount =
    countModuleQuestionsFromManifest(mod, studyManifest?.subStatsByModule, studyManifest?.modules) ??
    matchModuleQuestions(mod, playable).length;
  const siblings = STUDY_MATERIALS.filter((m) =>
    mod.moduleSlug ? Boolean(m.moduleSlug) && m.id !== mod.id : !m.moduleSlug && m.kategori === mod.kategori && m.id !== mod.id
  );

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100">
      <PublicNavbar />

      <main className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6">
        <div>
          <Link
            href="/materi"
            className="inline-flex items-center gap-1.5 text-xs font-display font-extrabold text-sky-400 hover:text-sky-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Daftar Materi SKD
          </Link>
        </div>

        <article className="flex flex-col gap-6">
          <header className="rounded-3xl border border-slate-800 bg-[#11192c] p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="rounded-md border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 font-display font-black text-sky-300">
                {mod.trackLabel ?? `${mod.kategori} SKD`}
              </span>
              <span className="inline-flex items-center gap-1 text-slate-400">
                <Clock className="h-3.5 w-3.5" /> {mod.readMinutes} menit baca · {modQuestionCount.toLocaleString('id-ID')} soal latihan terkait
              </span>
            </div>
            <h1 className="mt-2 font-display text-2xl font-black text-white sm:text-3xl">
              {mod.title}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300 sm:text-base">
              {mod.tagline}. Ringkasan materi berikut memadatkan konsep yang paling sering diujikan pada seleksi SKD CPNS agar mudah dihafal sebelum masuk sesi latihan atau tryout.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href={`/?view=study&materi=${mod.id}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-b-4 border-emerald-700 bg-emerald-500 px-5 py-2.5 text-sm font-display font-black text-white hover:bg-emerald-400"
              >
                <Play className="h-4 w-4" />
                Latihan Langsung Topik Ini
              </Link>
              <Link
                href={`/latihan-soal/${mod.moduleSlug ?? mod.kategori.toLowerCase()}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-700 bg-[#18233d] px-4 py-2.5 text-sm font-display font-extrabold text-sky-300 hover:border-sky-400"
              >
                Bank Soal {mod.trackLabel ?? mod.kategori} →
              </Link>
            </div>
          </header>

          {/* Ringkasan Tabel Cepat */}
          <section className="rounded-2xl border border-slate-800 bg-[#11192c] p-5">
            <h2 className="font-display text-lg font-black text-white">Peta Konsep Modul Ini</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <caption className="sr-only">Ringkasan bagian materi {mod.title}</caption>
                <thead>
                  <tr className="border-b border-slate-700 text-slate-300">
                    <th scope="col" className="py-2 pr-4 font-display font-black">Bagian Pembahasan</th>
                    <th scope="col" className="py-2 pl-4 font-display font-black">Jumlah Poin Inti</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-200">
                  {mod.sections.map((sec, idx) => (
                    <tr key={idx}>
                      <th scope="row" className="py-2 pr-4 font-semibold text-white">{sec.heading}</th>
                      <td className="py-2 pl-4 text-emerald-300 font-bold">{sec.points.length} poin ringkas</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {mod.sections.map((sec, idx) => (
            <section key={idx} className="rounded-2xl border border-slate-800 bg-[#131c31] p-5">
              <h2 className="flex items-center gap-2 font-display text-lg font-black text-sky-300">
                <BookOpen className="h-4 w-4 flex-shrink-0" />
                {sec.heading}
              </h2>
              <ul className="mt-3 space-y-2.5">
                {sec.points.map((pt, pIdx) => (
                  <li key={pIdx} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-200">
                    <span className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-emerald-400" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {mod.sourceMaterials && mod.sourceMaterials.length > 0 && (
            <section className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-5">
              <h2 className="font-display text-lg font-black text-sky-200">Materi Lengkap</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-300">
                Buka dokumen sumber untuk membaca penjelasan lengkap beserta tabel dan ilustrasinya.
              </p>
              <ul className="mt-3 flex flex-col gap-2">
                {mod.sourceMaterials.map((source) => (
                  <li key={source.href}>
                    <a
                      href={source.href}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-sky-500/30 bg-[#11192c] px-4 py-2.5 text-sm font-bold text-sky-200 hover:border-sky-300"
                    >
                      <span>{source.title}</span>
                      <ExternalLink className="h-4 w-4 flex-shrink-0" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5">
            <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-400" />
            <div>
              <h2 className="font-display text-sm font-black uppercase tracking-wider text-amber-300">
                Jebakan yang Sering Muncul di Ujian
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-amber-100">{mod.trapWarning}</p>
            </div>
          </section>
        </article>

        {/* Internal Links ke Modul Sejenis */}
        {siblings.length > 0 && (
          <section className="rounded-3xl border border-slate-800 bg-[#11192c] p-6">
            <h2 className="font-display text-lg font-black text-white">
              Lanjutkan Belajar Materi {mod.kategori} Lainnya
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {siblings.map((sib) => (
                <Link
                  key={sib.id}
                  href={`/materi/${sib.id}`}
                  className="rounded-2xl border border-slate-800 bg-[#131c31] p-4 hover:border-sky-400"
                >
                  <p className="font-display text-sm font-black text-white">{sib.title}</p>
                  <p className="mt-1 text-xs text-slate-400">{sib.tagline}</p>
                </Link>
              ))}
            </div>
            <div className="mt-4">
              <Link
                href="/?view=tryout"
                className="inline-flex items-center gap-1.5 text-xs font-display font-black text-amber-300 hover:underline"
              >
                <Swords className="h-3.5 w-3.5" />
                Uji Hasil Belajar di Tryout CAT 110 Soal →
              </Link>
            </div>
          </section>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
