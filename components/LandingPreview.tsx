'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowDown, ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight,
  Headphones, ShieldCheck, Sparkles, Swords, Target, Users, Pause, Play,
} from 'lucide-react';

const HeroShowcaseScene = dynamic(() => import('@/components/HeroShowcaseScene'), {
  ssr: false,
  loading: () => <div className="absolute inset-0 animate-pulse bg-[radial-gradient(ellipse_at_50%_70%,rgba(85,132,245,0.32),transparent_55%)]" aria-label="Memuat karakter 3D" />,
});

const slides = [
  { id: 'belajar', label: 'Belajar', eyebrow: 'Materi dan bank soal', title: 'Pahami dulu. Latihan dengan yakin.', description: 'Belajar dari materi, lanjutkan ke bank soal, lalu pahami pembahasan setelah menjawab.', icon: BookOpen, tint: 'blue' },
  { id: 'tryout', label: 'Tryout CAT', eyebrow: 'Simulasi ujian', title: 'Latihan dalam suasana ujian.', description: 'Biasakan diri dengan alur CAT dan cek kesiapan sebelum hari seleksi.', icon: Target, tint: 'amber' },
  { id: 'arena', label: 'Arena', eyebrow: 'Duel dan tantangan', title: 'Asah kemampuan lewat duel.', description: 'Tantang teman atau bot dengan pengalaman belajar yang tetap ringan dan seru.', icon: Swords, tint: 'rose' },
  { id: 'ruang', label: 'Teman & Ruang', eyebrow: 'Belajar bersama', title: 'Belajar bareng, saling dukung.', description: 'Temui teman belajar, masuk ruang bersama, dan bahas persiapan dengan santai.', icon: Users, tint: 'green' },
] as const;

const benefits = [
  { icon: BookOpen, title: 'Materi sebelum latihan', text: 'Mulai dari konsep dan rumus, baru masuk ke soal dan pembahasan.' },
  { icon: Target, title: 'Latihan sesuai tujuan', text: 'Pilih bank soal atau simulasi CAT sesuai waktu dan kebutuhanmu.' },
  { icon: Users, title: 'Bisa belajar bareng', text: 'Ajak teman masuk ruang bersama untuk latihan dan berdiskusi.' },
];

export default function LandingPreview() {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const reduceMotion = useReducedMotion();
  const startX = useRef<number | null>(null);
  const slide = slides[active];
  const Icon = slide.icon;

  useEffect(() => {
    if (!playing || hovered || reduceMotion) return;
    const timer = window.setTimeout(() => setActive((value) => (value + 1) % slides.length), 6500);
    return () => window.clearTimeout(timer);
  }, [active, hovered, playing, reduceMotion]);

  const move = (direction: number) => setActive((value) => (value + direction + slides.length) % slides.length);

  return (
    <main className="min-h-screen overflow-hidden bg-[#f7f8fc] text-[#17233b]">
      <div className="border-b border-[#e8ebf3] bg-[#101b34] px-4 py-2 text-center text-xs font-semibold tracking-wide text-white/85">
        Persiapan CPNS lebih terarah, mulai dari materi sampai latihan bersama.
      </div>
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8 lg:px-12">
        <Link href="/landing-preview" className="flex items-center gap-3" aria-label="Duel Pejuang NIP, beranda pratinjau">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#2864f5] text-white shadow-lg shadow-blue-600/20"><ShieldCheck size={23} /></span>
          <span className="leading-tight"><strong className="block text-[15px] font-black tracking-tight">Duel Pejuang NIP</strong><span className="mt-1 block text-xs text-slate-500">Teman persiapan CPNS</span></span>
        </Link>
        <nav className="hidden items-center gap-7 text-sm font-semibold text-slate-600 md:flex" aria-label="Navigasi landing page">
          <a href="#fitur" className="transition hover:text-blue-700">Fitur</a><a href="#alur" className="transition hover:text-blue-700">Cara belajar</a>
        </nav>
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#2864f5] px-5 text-sm font-extrabold text-white shadow-md shadow-blue-600/15 transition hover:-translate-y-0.5 hover:bg-blue-700">Buka aplikasi <ArrowRight size={16} /></Link>
      </header>

      <section className="mx-auto grid max-w-7xl items-center gap-8 px-5 pb-12 pt-5 sm:px-8 md:min-h-[630px] md:grid-cols-[0.9fr_1.1fr] md:gap-10 md:pb-16 lg:px-12 lg:pt-3" aria-label="Pengenalan fitur aplikasi">
        <div className="relative z-10 max-w-xl py-5 md:py-12">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#dce7ff] bg-white px-3.5 py-2 text-xs font-extrabold text-[#2756bd] shadow-sm"><Sparkles size={14} className="text-amber-500" /> Persiapan CPNS, satu langkah setiap hari</div>
          <AnimatePresence mode="wait">
            <motion.div key={slide.id} initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0, y: -8 }} transition={{ duration: 0.28 }}>
              <div className="mb-3 flex items-center gap-2 text-sm font-extrabold text-blue-700"><Icon size={17} /> {slide.eyebrow}</div>
              <h1 className="max-w-2xl text-[2.75rem] font-black leading-[1.04] tracking-[-0.055em] sm:text-6xl lg:text-[4.2rem]">{slide.title}</h1>
              <p className="mt-5 max-w-lg text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">{slide.description}</p>
            </motion.div>
          </AnimatePresence>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#2864f5] px-6 text-sm font-extrabold text-white shadow-lg shadow-blue-600/20 transition hover:-translate-y-0.5 hover:bg-blue-700">Mulai persiapan <ArrowRight size={17} /></Link>
            <a href="#fitur" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[#d8deeb] bg-white px-5 text-sm font-bold text-[#263858] transition hover:border-blue-300">Kenali fiturnya <ArrowDown size={15} /></a>
          </div>
          <div className="mt-9 flex items-center gap-2" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
            <button type="button" onClick={() => move(-1)} aria-label="Slide sebelumnya" className="grid h-10 w-10 place-items-center rounded-full border border-[#d7deeb] bg-white text-slate-700 transition hover:border-blue-300 hover:text-blue-700"><ArrowLeft size={17} /></button>
            <div className="flex items-center gap-2" aria-label={`Slide ${active + 1} dari ${slides.length}`}>
              {slides.map((item, index) => <button key={item.id} type="button" onClick={() => setActive(index)} aria-label={`Tampilkan ${item.label}`} aria-current={active === index ? 'true' : undefined} className={`h-2.5 rounded-full transition-all ${active === index ? 'w-8 bg-[#2864f5]' : 'w-2.5 bg-slate-300 hover:bg-slate-400'}`} />)}
            </div>
            <button type="button" onClick={() => move(1)} aria-label="Slide berikutnya" className="grid h-10 w-10 place-items-center rounded-full border border-[#d7deeb] bg-white text-slate-700 transition hover:border-blue-300 hover:text-blue-700"><ArrowRight size={17} /></button>
            <button type="button" onClick={() => setPlaying((value) => !value)} aria-label={playing ? 'Jeda slider' : 'Putar slider'} className="ml-1 grid h-9 w-9 place-items-center rounded-full text-slate-500 transition hover:bg-white hover:text-slate-900">{playing ? <Pause size={15} /> : <Play size={15} />}</button>
            <span className="ml-1 text-xs font-bold tabular-nums text-slate-400">0{active + 1} / 0{slides.length}</span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[670px]" onPointerDown={(event) => { startX.current = event.clientX; }} onPointerUp={(event) => { if (startX.current !== null && Math.abs(event.clientX - startX.current) > 45) move(event.clientX < startX.current ? 1 : -1); startX.current = null; }} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocus={() => setHovered(true)} onBlur={() => setHovered(false)}>
          <div className="pointer-events-none absolute -inset-5 rounded-[48px] bg-gradient-to-br from-blue-300/35 via-indigo-200/20 to-amber-100/40 blur-2xl" />
          <div className="relative overflow-hidden rounded-[34px] border border-white bg-white p-2 shadow-[0_32px_100px_-48px_rgba(25,43,82,0.45)] sm:rounded-[42px] sm:p-3">
            <div className="relative h-[390px] overflow-hidden rounded-[27px] bg-[#172b58] sm:h-[500px] sm:rounded-[34px]">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(86,133,246,0.36),transparent_46%),linear-gradient(145deg,#1d3972,#101c3d)]" />
              <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between p-5 sm:p-7"><span className="rounded-full border border-white/15 bg-slate-950/35 px-3 py-2 text-[11px] font-bold text-white/90 backdrop-blur-md"><span className="mr-2 inline-block h-2 w-2 rounded-full bg-emerald-400" /> PEJUANG CPNS</span><span className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-[11px] font-bold text-white/85 backdrop-blur-md">BELAJAR · LATIHAN · TUMBUH</span></div>
              <div className="absolute inset-x-[8%] bottom-7 top-14"><HeroShowcaseScene formasi="cumlaude" enhanceAppearance idleOnly className="h-full w-full" /></div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-44 bg-gradient-to-t from-[#101a35] via-[#101a35]/75 to-transparent" />
              <div className="absolute inset-x-5 bottom-5 z-20 flex items-end justify-between gap-3 sm:inset-x-7 sm:bottom-7"><div className="max-w-[290px] text-white"><p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-blue-200">Satu langkah lebih dekat</p><p className="mt-1 text-xl font-black leading-tight sm:text-2xl">Persiapan yang terasa lebih dekat.</p></div><span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-md"><Icon size={19} /></span></div>
              <div className="absolute bottom-[102px] left-5 z-20 hidden rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-[11px] font-bold text-white backdrop-blur-md sm:block"><Check size={13} className="mr-1 inline text-emerald-300" /> Belajar sesuai ritmemu</div>
            </div>
          </div>
          <div className="pointer-events-none absolute -bottom-4 -left-3 hidden items-center gap-2 rounded-2xl border border-[#e6eaf3] bg-white px-4 py-3 text-xs font-bold text-slate-700 shadow-xl sm:flex"><Headphones size={16} className="text-blue-600" /> Teman persiapanmu setiap hari</div>
        </div>
      </section>

      <section id="fitur" className="border-y border-[#e7eaf2] bg-white px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
        <div className="mx-auto max-w-7xl"><div className="flex flex-col justify-between gap-4 md:flex-row md:items-end"><div className="max-w-xl"><p className="text-xs font-black uppercase tracking-[0.2em] text-blue-700">Belajar dengan caramu</p><h2 className="mt-3 text-3xl font-black tracking-[-0.035em] sm:text-4xl">Semua langkah persiapan, dalam satu tempat.</h2></div><p className="max-w-md leading-7 text-slate-600">Pilih yang kamu butuhkan hari ini. Lanjutkan dari materi, latihan mandiri, sampai belajar bersama.</p></div>
          <div className="mt-9 grid gap-4 md:grid-cols-3">{benefits.map(({ icon: BenefitIcon, title, text }, index) => <article key={title} className="group rounded-[26px] border border-[#e5e9f2] bg-[#fbfcff] p-6 transition hover:-translate-y-1 hover:border-blue-200 hover:bg-white hover:shadow-xl hover:shadow-blue-900/5"><div className="flex items-center justify-between"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-700"><BenefitIcon size={21} /></span><span className="text-xs font-black tracking-widest text-slate-300">0{index + 1}</span></div><h3 className="mt-6 text-lg font-extrabold">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{text}</p><Link href="/" className="mt-5 inline-flex items-center gap-1 text-sm font-extrabold text-blue-700">Coba sekarang <ChevronRight size={16} /></Link></article>)}</div>
        </div>
      </section>

      <section id="alur" className="mx-auto grid max-w-7xl gap-8 px-5 py-14 sm:px-8 md:grid-cols-[0.85fr_1.15fr] md:items-center lg:px-12 lg:py-20">
        <div><p className="text-xs font-black uppercase tracking-[0.2em] text-blue-700">Mulai tanpa ribet</p><h2 className="mt-3 text-3xl font-black tracking-[-0.035em] sm:text-4xl">Sedikit demi sedikit, makin siap.</h2><p className="mt-4 max-w-md leading-7 text-slate-600">Kamu bisa mulai dari topik yang ingin dipahami, lalu ukur progres lewat latihan.</p><Link href="/" className="mt-7 inline-flex min-h-12 items-center gap-2 rounded-full bg-[#172b58] px-6 text-sm font-extrabold text-white transition hover:bg-blue-800">Masuk dan mulai <ArrowRight size={17} /></Link></div>
        <div className="grid gap-3 sm:grid-cols-3">{[{ n: '01', title: 'Pilih materi', text: 'Tentukan topik yang ingin kamu pelajari.' }, { n: '02', title: 'Kerjakan soal', text: 'Coba jawab dulu dengan pemahamanmu.' }, { n: '03', title: 'Pahami hasilnya', text: 'Baca pembahasan dan evaluasi langkahmu.' }].map((step) => <div key={step.n} className="relative rounded-3xl border border-[#e5e9f2] bg-white p-5"><span className="text-xs font-black tracking-widest text-blue-600">{step.n}</span><h3 className="mt-5 font-extrabold">{step.title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{step.text}</p></div>)}</div>
      </section>

      <section className="px-5 pb-12 sm:px-8 lg:px-12"><div className="mx-auto flex max-w-7xl flex-col gap-5 rounded-[30px] bg-[#172b58] px-6 py-8 text-white sm:flex-row sm:items-center sm:justify-between sm:px-10 sm:py-10"><div><p className="text-xs font-extrabold uppercase tracking-[0.2em] text-blue-200">Siap melangkah?</p><h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Mulai persiapanmu hari ini.</h2></div><Link href="/" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-extrabold text-[#172b58] transition hover:bg-blue-50">Buka Duel Pejuang NIP <ArrowRight size={17} /></Link></div></section>

      <footer className="border-t border-[#e7eaf2] bg-white"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs font-semibold text-slate-500 sm:px-8 lg:px-12"><span>© Duel Pejuang NIP · Dibuat oleh Farhan</span><Link href="/" className="font-extrabold text-blue-700 hover:text-blue-900">Lanjut ke aplikasi <ArrowRight className="ml-1 inline" size={14} /></Link></div></footer>
    </main>
  );
}
