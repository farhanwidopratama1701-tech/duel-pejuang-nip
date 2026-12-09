import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpen, Clock, Compass, Target } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/seo/PublicChrome';
import { STRATEGY_GUIDES } from '@/lib/strategyGuides';

export const metadata: Metadata = {
  title: 'Panduan Strategi SKD CPNS 2026: TWK, TIU & TKP | Duel Pejuang NIP',
  description:
    'Kumpulan 6 panduan strategi menjawab soal Silogisme, Deret Angka, Figural SVG, TWK HOTS, TKP Skor 5, dan manajemen waktu 100 menit Tryout CAT BKN.',
  alternates: {
    canonical: '/panduan',
  },
};

export default function PanduanIndexPage() {
  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100">
      <PublicNavbar />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        <section className="rounded-3xl border border-slate-800 bg-gradient-to-br from-[#131c31] via-[#0f172a] to-[#0b1120] p-6 sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-xs font-display font-extrabold text-emerald-300">
            <Compass className="h-3.5 w-3.5" />
            Panduan Praktis Berbasis Bank 5.000 Soal
          </span>
          <h1 className="mt-4 font-display text-2xl font-black tracking-tight text-white sm:text-4xl">
            Panduan strategi SKD CPNS &amp; manajemen Tryout CAT BKN
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Setiap panduan di bawah membedah pola soal nyata dari 5.000 bank soal aktif di Duel Pejuang NIP lengkap dengan tabel rumus cepat, contoh soal, dan latihan interaktif tanpa timer maupun duel.
          </p>
        </section>

        <section className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
          {STRATEGY_GUIDES.map((guide) => (
            <Link
              key={guide.slug}
              href={`/panduan/${guide.slug}`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#131c31] p-5 transition-colors hover:border-sky-500/60 hover:bg-[#17223b]"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="rounded-md border border-sky-400/35 bg-sky-500/15 px-2 py-0.5 text-[10px] font-extrabold text-sky-300">
                    {guide.kategori} · {guide.targetSubcategory}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400">
                    <Clock className="h-3 w-3" />
                    {guide.readMinutes} mnt
                  </span>
                </div>
                <h2 className="font-display text-lg font-black text-white leading-snug group-hover:text-sky-300">
                  {guide.title}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm line-clamp-3">
                  {guide.leadAnswer}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-display font-extrabold text-emerald-300">
                <span>Baca panduan &amp; lihat contoh soal</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          ))}
        </section>

        <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Link
            href="/?view=tryout"
            className="flex items-center justify-between rounded-2xl border border-slate-800 bg-[#131c31] p-5 hover:border-amber-400/50"
          >
            <div>
              <p className="font-display text-sm font-black text-white">Simulasi Tryout CAT 110 Soal</p>
              <p className="mt-1 text-xs text-slate-400">Uji target waktu 100 menit sesuai formasi Umum, Cumlaude, atau Daerah.</p>
            </div>
            <Target className="h-6 w-6 text-amber-400 flex-shrink-0" />
          </Link>
          <Link
            href="/latihan-soal"
            className="flex items-center justify-between rounded-2xl border border-slate-800 bg-[#131c31] p-5 hover:border-sky-400/50"
          >
            <div>
              <p className="font-display text-sm font-black text-white">Direktori 5.000 Bank Soal CASN</p>
              <p className="mt-1 text-xs text-slate-400">Jelajahi bank soal TWK, TIU, TKP lengkap dengan pembahasan 4 bagian.</p>
            </div>
            <BookOpen className="h-6 w-6 text-sky-400 flex-shrink-0" />
          </Link>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
