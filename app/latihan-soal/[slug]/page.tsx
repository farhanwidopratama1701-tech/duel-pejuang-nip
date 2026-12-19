import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { ArrowLeft, BookOpen, CheckCircle2, Lock, Play, Swords } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/seo/PublicChrome';
import {
  getExtraTrackQuestions,
  getPlayableQuestionBank,
  getPlayableQuestionsByPack,
  getStudyCatalogManifest,
  getStudyModuleCount,
} from '@/lib/server/questionBank';
import {
  ALL_STUDY_CATALOG_CARDS,
  STUDY_TRACK_GROUPS,
  countQuestionsForCard,
} from '@/lib/studyCatalog';
import { STUDY_MATERIALS } from '@/lib/studyMaterials';
import { formatSubkategori, getBestTkpOption, hasWeightedOptionScores } from '@/lib/gameLogic';
import { OPTION_KEYS, parseExplanationSections } from '@/lib/studyReview';
import RichMathText from '@/components/RichMathText';

export function generateStaticParams() {
  return ALL_STUDY_CATALOG_CARDS.map((card) => ({ slug: card.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const card = ALL_STUDY_CATALOG_CARDS.find((c) => c.slug === slug);
  if (!card) {
    return { title: 'Modul Tidak Ditemukan' };
  }
  const playable = getPlayableQuestionBank();
  const allCatalog = [...playable, ...getExtraTrackQuestions()];
  const studyManifest = getStudyCatalogManifest();
  const count = countQuestionsForCard(card, allCatalog, studyManifest?.modules);
  const title =
    card.status === 'active'
      ? `Latihan Soal ${card.title} (${count.toLocaleString('id-ID')} Soal)`
      : `Kisi-Kisi ${card.title} — ${card.trackLabel} (Roadmap)`;

  return {
    title,
    description: card.description,
    alternates: { canonical: `/latihan-soal/${card.slug}` },
    openGraph: {
      title,
      description: card.description,
      type: 'article',
      url: `/latihan-soal/${card.slug}`,
    },
  };
}

export default async function LatihanSoalDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const card = ALL_STUDY_CATALOG_CARDS.find((c) => c.slug === slug);
  if (!card) notFound();

  const isActive = card.status === 'active';
  const studyManifest = getStudyCatalogManifest();
  const moduleCount = isActive ? getStudyModuleCount(card.slug) : 0;
  const packSlug = (card.kategoriFilter?.toLowerCase() ?? 'tiu') as 'twk' | 'tiu' | 'tkp';
  const packQuestions = isActive
    ? card.kategoriFilter
      ? getPlayableQuestionsByPack(packSlug)
      : getExtraTrackQuestions(card.slug)
    : [];

  // Rekap distribusi subtopik per modul aktif (pakai manifest 5.000 jika tersedia agar hemat RAM)
  const manifestSubMap = studyManifest?.subStatsByModule?.[card.slug];
  let subStats: [string, number][] = [];
  if (manifestSubMap) {
    subStats = Object.entries(manifestSubMap).sort((a, b) => b[1] - a[1]);
  } else {
    const subStatsMap = new Map<string, number>();
    for (const q of packQuestions) {
      const label = formatSubkategori(q.subkategori);
      subStatsMap.set(label, (subStatsMap.get(label) ?? 0) + 1);
    }
    subStats = Array.from(subStatsMap.entries()).sort((a, b) => b[1] - a[1]);
  }

  // Pilih 4 contoh soal representatif beragam subkategori untuk SSR HTML
  const manifestSamples = studyManifest?.sampleByModule?.[card.slug];
  const samples: typeof packQuestions = manifestSamples && manifestSamples.length > 0 ? manifestSamples : [];
  if (samples.length === 0) {
    const pickedSubs = new Set<string>();
    for (const q of packQuestions) {
      const label = formatSubkategori(q.subkategori);
      if (!pickedSubs.has(label)) {
        pickedSubs.add(label);
        samples.push(q);
        if (samples.length >= 4) break;
      }
    }
  }

  const relatedModules = STUDY_MATERIALS.filter((m) => {
    if (!isActive) {
      return (
        !m.moduleSlug &&
        m.kategori ===
          (card.track === 'pppk' ? 'TKP' : card.track === 'kedinasan' || card.track === 'psikotes-skb' ? 'TIU' : 'TWK')
      );
    }
    if (card.kategoriFilter) {
      return !m.moduleSlug && m.kategori === card.kategoriFilter;
    }
    return m.moduleSlug === card.slug;
  });

  const fallbackActiveSlug =
    card.track === 'pppk' ? 'tkp' : card.track === 'kedinasan' || card.track === 'psikotes-skb' ? 'tiu' : 'twk';

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Beranda', item: 'https://duel-pejuang-nip.vercel.app/' },
      { '@type': 'ListItem', position: 2, name: 'Latihan Soal', item: 'https://duel-pejuang-nip.vercel.app/latihan-soal' },
      { '@type': 'ListItem', position: 3, name: card.title, item: `https://duel-pejuang-nip.vercel.app/latihan-soal/${card.slug}` },
    ],
  };

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <PublicNavbar />

      <main className="mx-auto flex max-w-5xl flex-col gap-7 px-4 py-8 sm:px-6">
        <div>
          <Link
            href="/latihan-soal"
            className="inline-flex items-center gap-1.5 text-xs font-display font-extrabold text-sky-400 hover:text-sky-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Direktori Latihan Soal
          </Link>
        </div>

        {/* Hero */}
        <section className="rounded-3xl border border-slate-800 bg-[#11192c] p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-slate-700 bg-[#18233d] px-2.5 py-0.5 text-[11px] font-display font-extrabold text-sky-300">
              {card.trackLabel}
            </span>
            <span
              className={`rounded-md border px-2.5 py-0.5 text-[11px] font-display font-black uppercase ${
                isActive
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-400/40 bg-amber-500/15 text-amber-300'
              }`}
            >
              {isActive ? `${moduleCount.toLocaleString('id-ID')} Soal Tersedia` : 'Segera Hadir · Roadmap'}
            </span>
          </div>

          <h1 className="mt-2 font-display text-2xl font-black text-white sm:text-3xl">
            {isActive ? `Latihan Soal ${card.title} (${moduleCount.toLocaleString('id-ID')} Soal & Pembahasan)` : `Peta Kisi-Kisi ${card.title}`}
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
            {card.description}
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            {isActive ? (
              <>
                <Link
                  href={`/?view=study&module=${card.slug}`}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-b-4 border-emerald-700 bg-emerald-500 px-5 py-2.5 text-sm font-display font-black text-white hover:bg-emerald-400"
                >
                  <Play className="h-4 w-4" />
                  Mulai Latihan {card.kategoriFilter ?? card.title} di Ruang Belajar
                </Link>
                {card.kategoriFilter ? (
                  <Link
                    href="/?view=lobby"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-b-4 border-sky-700 bg-sky-500 px-5 py-2.5 text-sm font-display font-black text-white hover:bg-sky-400"
                  >
                    <Swords className="h-4 w-4" />
                    Tantang Lawan di Duel Mabar
                  </Link>
                ) : (
                  <Link
                    href="/latihan-soal"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-700 bg-[#18233d] px-5 py-2.5 text-sm font-display font-extrabold text-sky-300 hover:border-sky-400"
                  >
                    Jelajahi Jalur CASN Lainnya
                  </Link>
                )}
              </>
            ) : (
              <>
                <Link
                  href={`/?view=study&module=${fallbackActiveSlug}`}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-b-4 border-emerald-700 bg-emerald-500 px-5 py-2.5 text-sm font-display font-black text-white hover:bg-emerald-400"
                >
                  <Play className="h-4 w-4" />
                  Latih Modul SKD Serupa ({fallbackActiveSlug.toUpperCase()}) Sekarang
                </Link>
                <Link
                  href="/?view=tryout"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-700 bg-[#18233d] px-5 py-2.5 text-sm font-display font-extrabold text-slate-200 hover:border-sky-400"
                >
                  Coba Tryout CAT 110 Soal
                </Link>
              </>
            )}
          </div>
        </section>

        {/* Tabel Subtopik Aktif / Kisi-Kisi Roadmap */}
        {isActive ? (
          <section className="rounded-3xl border border-slate-800 bg-[#11192c] p-6">
            <h2 className="font-display text-xl font-black text-white">
              Apa Saja Sebaran Subtopik di Bank Soal {card.kategoriFilter ?? card.title}?
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              Seluruh butir soal telah dinormalisasi bebas duplikat dan dilengkapi pembahasan langkah demi langkah.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[420px] border-collapse text-left text-xs sm:text-sm">
                <caption className="sr-only">Sebaran jumlah soal per subtopik {card.title}</caption>
                <thead>
                  <tr className="border-b border-slate-700 text-slate-300">
                    <th scope="col" className="py-2.5 pr-4 font-display font-black">Subkategori / Topik</th>
                    <th scope="col" className="py-2.5 px-4 font-display font-black">Jumlah Soal Aktif</th>
                    <th scope="col" className="py-2.5 pl-4 font-display font-black">Status Pembahasan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-200">
                  {subStats.map(([label, qty]) => (
                    <tr key={label}>
                      <th scope="row" className="py-2.5 pr-4 font-bold text-white">{label}</th>
                      <td className="py-2.5 px-4 tabular-nums font-bold text-sky-300">{qty.toLocaleString('id-ID')} soal</td>
                      <td className="py-2.5 pl-4 text-emerald-300">4 Bagian Terstruktur</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <section className="rounded-3xl border border-slate-800 bg-[#11192c] p-6">
            <h2 className="font-display text-xl font-black text-white flex items-center gap-2">
              <Lock className="h-5 w-5 text-amber-400" />
              Bagaimana Status Pengembangan Modul {card.title}?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              {card.roadmapNote}
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[440px] border-collapse text-left text-xs sm:text-sm">
                <caption className="sr-only">Informasi spesifikasi roadmap modul {card.title}</caption>
                <thead>
                  <tr className="border-b border-slate-700 text-slate-300">
                    <th scope="col" className="py-2.5 pr-4 font-display font-black">Komponen</th>
                    <th scope="col" className="py-2.5 pl-4 font-display font-black">Keterangan Saat Ini</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-200">
                  <tr>
                    <th scope="row" className="py-2.5 pr-4 font-bold">Jalur Seleksi</th>
                    <td className="py-2.5 pl-4">{card.trackLabel}</td>
                  </tr>
                  <tr>
                    <th scope="row" className="py-2.5 pr-4 font-bold">Jumlah Soal Saat Ini</th>
                    <td className="py-2.5 pl-4">0 soal (dijadwalkan rilis pasca validasi kurasi)</td>
                  </tr>
                  <tr>
                    <th scope="row" className="py-2.5 pr-4 font-bold">Rekomendasi Pemanasan Aktif</th>
                    <td className="py-2.5 pl-4">
                      <Link href={`/latihan-soal/${fallbackActiveSlug}`} className="font-bold text-emerald-300 hover:underline">
                        Modul {fallbackActiveSlug.toUpperCase()} SKD CPNS
                      </Link>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Sampel Soal & Pembahasan SSR */}
        {isActive && samples.length > 0 && (
          <section className="flex flex-col gap-4">
            <div>
              <h2 className="font-display text-xl font-black text-white">
                Contoh Soal &amp; Bedah Pembahasan {card.kategoriFilter ?? card.title}
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Cuplikan soal dari bank aktif {card.title} untuk menguji tingkat kesulitan sebelum masuk arena latihan.
              </p>
            </div>

            {samples.map((q, idx) => {
              const sections = parseExplanationSections(q.pembahasan);
              const isWeighted = hasWeightedOptionScores(q);
              const bestKey = isWeighted ? getBestTkpOption(q) : q.jawaban;
              return (
                <article key={q.id} className="rounded-2xl border border-slate-800 bg-[#131c31] p-5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                    <span className="rounded-md border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-sky-300">
                      Contoh {idx + 1} · {formatSubkategori(q.subkategori)}
                    </span>
                    {q.scoreScale === '1-4' && (
                      <span className="rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-amber-300">
                        Bobot 1–4
                      </span>
                    )}
                    <span className="text-slate-500">{q.id}</span>
                  </div>
                  <div className="mt-2.5 text-sm font-semibold leading-relaxed text-white">
                    <RichMathText text={q.pertanyaan} />
                  </div>
                  {q.imageSrc && (
                    <div className="mt-3 overflow-hidden rounded-xl border border-slate-700 bg-white">
                      <Image
                        src={q.imageSrc}
                        alt={q.imageAlt || `Gambar soal ${q.id}`}
                        width={960}
                        height={432}
                        sizes="(max-width: 768px) 100vw, 960px"
                        className="block h-auto max-h-[420px] w-full object-contain"
                      />
                    </div>
                  )}
                  <ul className="mt-3 grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2 sm:text-sm">
                    {OPTION_KEYS.filter((key) => Boolean(q.pilihan[key]?.trim())).map((key) => {
                      const isBest = key === bestKey;
                      return (
                        <li
                          key={key}
                          className={`rounded-xl border px-3 py-2 ${
                            isBest
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                              : 'border-slate-800 bg-[#0d1527] text-slate-300'
                          }`}
                        >
                          <strong className="font-display">{key}.</strong>{' '}
                          <RichMathText text={q.pilihan[key]} />
                          {isWeighted && q.tkpScores?.[key] != null && q.tkpScores[key] > 0 && (
                            <span className="ml-2 text-[11px] font-bold text-emerald-300">
                              (Skor {q.tkpScores[key]})
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  <div className="mt-3 min-w-0 rounded-xl border border-slate-800 bg-[#0d1527] p-3.5 text-sm leading-7 text-slate-300 space-y-3 break-words [overflow-wrap:anywhere]">
                    <p className="flex items-center gap-1.5 font-display font-black text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Kunci Jawaban Terbaik: {bestKey}
                    </p>
                    {sections.slice(0, 2).map((sec, sIdx) => (
                      <div key={sIdx} className="min-w-0">
                        <strong className="block text-xs text-white mb-1">{sec.title}</strong>
                        <RichMathText text={sec.body} />
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {/* Modul Materi Terkait */}
        {relatedModules.length > 0 && (
          <section className="rounded-3xl border border-slate-800 bg-[#11192c] p-6">
            <h2 className="font-display text-xl font-black text-white">
              Materi &amp; Rumus Cepat Terkait
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {relatedModules.map((mod) => (
                <Link
                  key={mod.id}
                  href={`/materi/${mod.id}`}
                  className="rounded-2xl border border-slate-800 bg-[#131c31] p-4 hover:border-emerald-400"
                >
                  <span className="inline-flex items-center gap-1 text-[10px] font-display font-extrabold uppercase text-emerald-300">
                    <BookOpen className="h-3 w-3" />
                    {mod.kategori} · {mod.readMinutes} menit baca
                  </span>
                  <h3 className="mt-1 font-display text-sm font-black text-white">{mod.title}</h3>
                  <p className="mt-1 text-xs text-slate-400">{mod.tagline}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Pautan Lintas Modul */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#131c31] p-4 text-xs">
          <span className="font-bold text-slate-300">
            Jelajahi grup lain: {STUDY_TRACK_GROUPS.map((g) => g.heading).join(' · ')}
          </span>
          <Link href="/latihan-soal" className="font-display font-black text-sky-300 hover:underline">
            Lihat Semua Modul CASN →
          </Link>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
