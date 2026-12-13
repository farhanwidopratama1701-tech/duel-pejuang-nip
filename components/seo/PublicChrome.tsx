import Link from 'next/link';
import { Swords, BookOpen, GraduationCap, Target, Compass } from 'lucide-react';

export function PublicNavbar() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0b1120]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 text-white hover:opacity-90">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border-b-4 border-emerald-700 bg-emerald-500 text-white">
            <Swords className="h-4 w-4" strokeWidth={2.5} />
          </span>
          <span>
            <span className="block font-display text-sm font-black leading-none tracking-tight sm:text-base">
              DUEL PEJUANG NIP
            </span>
            <span className="mt-0.5 block text-[10px] font-bold text-amber-400">
              Bank 85.000 Soal &amp; Tryout CAT 2026
            </span>
          </span>
        </Link>

        <nav aria-label="Navigasi Utama" className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <Link
            href="/latihan-soal"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#131c31] px-3 py-1.5 text-xs font-display font-extrabold text-slate-200 hover:border-sky-400 hover:text-white"
          >
            <BookOpen className="h-3.5 w-3.5 text-sky-400" />
            <span>Latihan Soal</span>
          </Link>
          <Link
            href="/materi"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#131c31] px-3 py-1.5 text-xs font-display font-extrabold text-slate-200 hover:border-emerald-400 hover:text-white"
          >
            <GraduationCap className="h-3.5 w-3.5 text-emerald-400" />
            <span>Materi SKD</span>
          </Link>
          <Link
            href="/panduan"
            className="hidden md:inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#131c31] px-3 py-1.5 text-xs font-display font-extrabold text-slate-200 hover:border-violet-400 hover:text-white"
          >
            <Compass className="h-3.5 w-3.5 text-violet-400" />
            <span>Panduan</span>
          </Link>
          <Link
            href="/tryout-cat-cpns"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#131c31] px-3 py-1.5 text-xs font-display font-extrabold text-slate-200 hover:border-amber-400 hover:text-white"
          >
            <Target className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden sm:inline">Tryout CAT</span>
            <span className="sm:hidden">Tryout</span>
          </Link>
          <Link
            href="/?view=lobby"
            className="inline-flex min-h-[38px] items-center rounded-xl border-b-[3px] border-emerald-700 bg-emerald-500 px-3.5 py-1.5 text-xs font-display font-black text-white hover:bg-emerald-400"
          >
            Main Gratis
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="mt-12 border-t border-slate-800 bg-[#0d1527]">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-8 text-xs text-slate-400 sm:grid-cols-3 sm:px-6">
        <div>
          <p className="font-display text-sm font-black text-white">Duel Pejuang NIP</p>
          <p className="mt-2 leading-relaxed">
            Platform simulasi duel SKD CPNS, Tryout CAT standar BKN 110 soal, dan Ruang Belajar berbasis 85.000 soal unik (17 modul × 5.000 soal) lengkap dengan pembahasan terstruktur.
          </p>
        </div>

        <div>
          <p className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-300">
            Bank Soal SKD CPNS
          </p>
          <ul className="mt-2 space-y-1.5">
            <li>
              <Link href="/latihan-soal/tiu" className="hover:text-sky-300">
                Latihan Soal TIU SKD (5.000 Soal)
              </Link>
            </li>
            <li>
              <Link href="/latihan-soal/twk" className="hover:text-sky-300">
                Latihan Soal TWK SKD (5.000 Soal)
              </Link>
            </li>
            <li>
              <Link href="/latihan-soal/tkp" className="hover:text-sky-300">
                Latihan Soal TKP Skor 1–5 (5.000 Soal)
              </Link>
            </li>
            <li>
              <Link href="/latihan-soal" className="hover:text-sky-300">
                Direktori Lengkap Jalur CASN
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-300">
            Panduan &amp; Simulasi
          </p>
          <ul className="mt-2 space-y-1.5">
            <li>
              <Link href="/panduan" className="hover:text-violet-300">
                Panduan Strategi SKD &amp; Trik Cepat
              </Link>
            </li>
            <li>
              <Link href="/materi" className="hover:text-emerald-300">
                Ringkasan Materi &amp; Rumus Cepat SKD
              </Link>
            </li>
            <li>
              <Link href="/tryout-cat-cpns" className="hover:text-amber-300">
                Panduan &amp; Passing Grade Tryout CAT BKN
              </Link>
            </li>
            <li>
              <Link href="/?view=study" className="hover:text-emerald-300">
                Buka Ruang Belajar Interaktif
              </Link>
            </li>
            <li>
              <Link href="/?view=tryout" className="hover:text-amber-300">
                Mulai Simulasi Tryout CAT Sekarang
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
