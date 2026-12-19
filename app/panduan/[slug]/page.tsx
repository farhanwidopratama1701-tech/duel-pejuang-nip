import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Play, Swords } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/seo/PublicChrome';
import { STRATEGY_GUIDES, getGuideBySlug } from '@/lib/strategyGuides';
import { getPlayableQuestionBank } from '@/lib/server/questionBank';
import { formatSubkategori } from '@/lib/gameLogic';
import { evaluateReviewEntry, parseExplanationSections } from '@/lib/studyReview';
import { FiguralDiagram, FiguralOptionText } from '@/components/FiguralVisual';
import RichMathText from '@/components/RichMathText';

export function generateStaticParams() {
  return STRATEGY_GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) return { title: 'Panduan Tidak Ditemukan' };

  return {
    title: guide.metaTitle,
    description: guide.description,
    alternates: { canonical: `/panduan/${guide.slug}` },
    openGraph: {
      title: guide.metaTitle,
      description: guide.description,
      type: 'article',
    },
  };
}

export default async function PanduanDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) notFound();

  const bank = getPlayableQuestionBank();
  const samplePool = bank.filter(
    (q) =>
      q.kategori === guide.kategori &&
      formatSubkategori(q.subkategori).toLowerCase() === guide.targetSubcategory.toLowerCase()
  );
  const samples = (samplePool.length > 0 ? samplePool : bank.filter((q) => q.kategori === guide.kategori)).slice(
    0,
    2
  );
  const otherGuides = STRATEGY_GUIDES.filter((g) => g.slug !== guide.slug).slice(0, 3);

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: guide.title,
    description: guide.description,
    author: { '@type': 'Organization', name: 'Duel Pejuang NIP' },
    mainEntityOfPage: `https://duel-pejuang-nip.vercel.app/panduan/${guide.slug}`,
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: guide.faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <PublicNavbar />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="mb-4 flex items-center gap-2 text-xs font-bold text-slate-400">
          <Link href="/panduan" className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300">
            <ArrowLeft className="h-3.5 w-3.5" />
            Panduan Strategi SKD
          </Link>
          <span>/</span>
          <span>{guide.kategori}</span>
        </div>

        <article className="space-y-8">
          <header className="rounded-3xl border border-slate-800 bg-[#131c31] p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="rounded-md border border-sky-400/35 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-sky-300">
                {guide.kategori} · {guide.targetSubcategory}
              </span>
              <span className="text-xs font-bold text-slate-400">
                Estimasi baca {guide.readMinutes} menit · {samplePool.length.toLocaleString('id-ID')} soal tersedia
              </span>
            </div>
            <h1 className="font-display text-2xl font-black text-white sm:text-3xl leading-snug">
              {guide.title}
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-200 sm:text-base">
              {guide.leadAnswer}
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link
                href={`/?view=study&module=${guide.studySlug}&materi=${guide.materiSlug}`}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border-b-4 border-emerald-700 bg-emerald-500 px-4 py-2 font-display text-xs font-black text-white hover:bg-emerald-400"
              >
                <Play className="h-3.5 w-3.5" />
                Latihan Topik Ini di Aplikasi
              </Link>
              <Link
                href="/?view=lobby"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-700 bg-[#18233d] px-4 py-2 font-display text-xs font-extrabold text-sky-300 hover:border-sky-400"
              >
                <Swords className="h-3.5 w-3.5" />
                Tantang Bot SKD
              </Link>
            </div>
          </header>

          {/* Tabel Ringkas Kaidah & Pola */}
          <section className="rounded-2xl border border-slate-800 bg-[#131c31] p-5 sm:p-6">
            <h2 className="font-display text-lg font-black text-white mb-3">{guide.table.caption}</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-sky-300">
                    {guide.table.headers.map((h) => (
                      <th key={h} className="py-2.5 pr-4 font-display font-extrabold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-slate-200">
                  {guide.table.rows.map((row, idx) => (
                    <tr key={idx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className={`py-2.5 pr-4 ${cIdx === 0 ? 'font-bold text-white' : 'text-slate-300'}`}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Bagian Inti Q&A */}
          {guide.sections.map((sec, idx) => (
            <section key={idx} className="rounded-2xl border border-slate-800 bg-[#131c31] p-5 sm:p-6">
              <h2 className="font-display text-lg font-black text-white sm:text-xl">{sec.heading}</h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-200">{sec.directAnswer}</p>
              <ul className="mt-4 space-y-2">
                {sec.bullets.map((b, bIdx) => (
                  <li key={bIdx} className="flex items-start gap-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {/* Contoh Soal Asli Bank 5.000 */}
          <section className="space-y-3">
            <h2 className="font-display text-lg font-black text-white sm:text-xl">
              Contoh soal dan pembahasan dari bank soal aktif
            </h2>
            {samples.map((q, qIdx) => {
              const ev = evaluateReviewEntry({ uid: q.id, number: qIdx + 1, question: q, chosen: null });
              const explSections = parseExplanationSections(q.pembahasan);
              return (
                <div key={q.id} className="rounded-2xl border border-slate-800 bg-[#131c31] p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-display font-black text-amber-300">Contoh #{qIdx + 1} · {q.id}</span>
                    <span className="text-slate-400 font-bold">{formatSubkategori(q.subkategori)}</span>
                  </div>
                  <div className="text-sm font-semibold text-white leading-relaxed">
                    <RichMathText text={q.pertanyaan} />
                  </div>
                  {q.imageSrc && (
                    <div className="overflow-hidden rounded-xl border border-slate-700 bg-white">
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
                  <FiguralDiagram questionId={q.id} theme="dark" />
                  <div className="space-y-1.5">
                    {(['A', 'B', 'C', 'D', 'E'] as const).map((k) => {
                      const isBest = k === ev.bestKey;
                      return (
                        <div
                          key={k}
                          className={`rounded-xl border px-3 py-2 text-xs flex items-start gap-2 ${
                            isBest
                              ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-100'
                              : 'border-slate-800 bg-[#0b1120] text-slate-300'
                          }`}
                        >
                          <span className="font-display font-black w-4 flex-shrink-0">{k}.</span>
                          <span className="flex-1">
                            <FiguralOptionText text={q.pilihan[k]} subkategori={q.subkategori} theme="dark" />
                          </span>
                          {isBest && (
                            <span className="rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                              Kunci
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="min-w-0 rounded-xl border border-indigo-500/30 bg-[#0b1120] p-3.5 space-y-3 text-sm leading-7 break-words [overflow-wrap:anywhere]">
                    {explSections.slice(0, 3).map((es, eIdx) => (
                      <div key={eIdx} className="min-w-0">
                        <p className="text-xs font-bold text-sky-300 mb-1">{es.title}</p>
                        <div className="text-sm text-slate-300 leading-7">
                          <RichMathText text={es.body} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </section>

          {/* FAQ */}
          <section className="rounded-2xl border border-slate-800 bg-[#131c31] p-5 sm:p-6 space-y-3">
            <h2 className="font-display text-lg font-black text-white">Pertanyaan umum</h2>
            {guide.faqs.map((faq, idx) => (
              <div key={idx} className="rounded-xl border border-slate-800 bg-[#0b1120] p-3.5">
                <p className="font-display text-sm font-extrabold text-white">{faq.q}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">{faq.a}</p>
              </div>
            ))}
          </section>

          {/* Internal Linking Panduan Terkait */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-black text-white">Panduan strategi terkait</h2>
              <Link href={`/latihan-soal/${guide.studySlug}`} className="inline-flex items-center gap-1 text-xs font-bold text-sky-300 hover:underline">
                <BookOpen className="h-3.5 w-3.5" />
                Bank Soal {guide.kategori}
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {otherGuides.map((other) => (
                <Link
                  key={other.slug}
                  href={`/panduan/${other.slug}`}
                  className="rounded-2xl border border-slate-800 bg-[#131c31] p-4 hover:border-sky-500/50 flex flex-col justify-between gap-2"
                >
                  <p className="font-display text-xs font-black text-white leading-snug">{other.title}</p>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300">
                    Baca panduan <ArrowRight className="h-3 w-3" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </article>
      </main>

      <PublicFooter />
    </div>
  );
}
