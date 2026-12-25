'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Zap, Swords, BookOpen, ClipboardList, Users } from 'lucide-react';

const features = [
  { title: 'Bank Soal & Pembahasan', label: '01 · BANK SOAL', text: 'Saring soal TWK, TIU, dan TKP berdasarkan topik dan sumber belajar.', href: '/latihan-soal', action: 'Buka Bank Soal', icon: BookOpen, color: 'bg-surface' },
  { title: 'Simulasi CAT', label: '02 · TRYOUT CAT', text: 'Latihan dengan pilihan paket dan batas waktu untuk mengukur kesiapan ujian.', href: '/tryout-cat-cpns', action: 'Pelajari Tryout', icon: ClipboardList, color: 'bg-primary text-white' },
  { title: 'Duel Arena', label: '03 · ARENA', text: 'Asah kecepatan menjawab melalui duel soal bersama pemain lain.', href: '/?view=lobby', action: 'Masuk Arena', icon: Swords, color: 'bg-[#ffd9d3]' },
  { title: 'Ruang Belajar', label: '04 · BELAJAR', text: 'Pelajari materi terstruktur dan temukan teman untuk belajar bersama.', href: '/materi', action: 'Buka Materi', icon: Users, color: 'bg-surface' },
];

const answers = [
  'Semua peserta Formasi Umum pasti lulus SKD tahun ini.',
  'Sebagian peserta Formasi Umum memenuhi syarat minimal skor TWK.',
  'Tidak ada peserta Formasi Umum yang memiliki skor TWK di bawah 65.',
  'Peserta yang skor TWK-nya 85 berasal dari Formasi Umum saja.',
  'Semua peserta yang lulus SKD berasal dari Formasi Umum.',
];

const faqs = [
  ['Apakah bisa belajar tanpa membuat akun?', 'Kamu dapat membuka materi dan latihan sebagai tamu. Gunakan profil akun untuk menyimpan progres antarperangkat.'],
  ['Bagaimana sistem Tryout CAT bekerja?', 'Pilih paket, periksa komposisi dan durasinya, lalu mulai simulasi. Hasil tersedia setelah ujian selesai.'],
  ['Kapan pembahasan soal ditampilkan?', 'Pembahasan tersedia saat latihan atau setelah menyelesaikan tryout.'],
  ['Apa itu Duel Arena?', 'Arena adalah mode duel berbasis soal SKD yang dapat dimainkan bersama lawan.'],
];

export default function StitchLanding() {
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  return (
    <main className="stitch-app stitch-landing">
      <header className="border-b-2 border-[#172033]">
        <div className="mx-auto flex max-w-[1264px] flex-wrap items-center justify-between gap-3 px-5 py-4">
          <Link href="/" className="flex items-center gap-3 font-display font-bold">
            <span className="grid h-10 w-10 place-items-center rounded-sm border-2 border-[#172033] bg-primary text-white"><Zap size={21} /></span>
            <span>Duel Pejuang NIP <small className="block font-mono-tabular text-[11px] uppercase">Persiapan CPNS Indonesia</small></span>
          </Link>
          <nav className="hidden gap-6 text-sm font-bold md:flex" aria-label="Navigasi landing">
            <a href="#fitur">Fitur</a><a href="#alur">Cara Kerja</a><a href="#faq">FAQ</a>
          </nav>
          <div className="flex gap-2">
            <Link href="/" className="stitch-action bg-primary text-white">Mulai Belajar <ArrowRight size={16} /></Link>
          </div>
        </div>
      </header>
      <section className="mx-auto grid max-w-[1264px] items-center gap-8 px-5 py-12 md:grid-cols-2">
        <div className="flex flex-col items-start gap-5">
          <span className="rounded-sm border border-[#172033] bg-secondary px-3 py-1 font-mono-tabular text-xs font-bold">SKD CPNS · TWK · TIU · TKP</span>
          <h1 className="font-display text-4xl font-bold leading-tight sm:text-[40px]">Persiapan CPNS,<br />Naik Level Bareng.</h1>
          <p className="max-w-lg text-lg text-ink-2">Latihan soal SKD, simulasi CAT, dan duel bersama pejuang lainnya dalam satu platform.</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/" className="stitch-action bg-primary text-white">Mulai Belajar <ArrowRight size={16} /></Link>
            <Link href="/tryout-cat-cpns" className="stitch-action bg-surface text-ink">Coba Tryout</Link>
          </div>
        </div>
        <div className="stitch-feature-frame overflow-hidden bg-surface">
          <Image src="/images/stitch/pejuang-beranda.png" alt="Ilustrasi Pejuang NIP" width={1200} height={896} priority className="h-56 w-full object-cover sm:h-72" />
          <div className="border-t-2 border-[#172033] bg-secondary px-4 py-3 font-mono-tabular text-xs font-bold">PEJUANG NIP · MODE SIMULASI & DUEL</div>
          <div className="p-4"><p className="text-sm font-bold">Simulasi CAT · TWK, TIU, TKP</p><div className="mt-2 h-3 rounded-sm border border-[#172033] bg-surface-2"><div className="h-full w-1/3 bg-primary" /></div></div>
        </div>
      </section>
      <section id="fitur" className="border-y-2 border-[#172033] bg-surface-2">
        <div className="mx-auto max-w-[1264px] px-5 py-12">
          <p className="font-mono-tabular text-xs font-bold">FITUR UNGGULAN</p>
          <h2 className="mb-6 mt-2 font-display text-2xl font-bold">Empat Pilar Belajar Terpadu</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {features.map(({ title, label, text, href, action, icon: Icon, color }) => (
              <article key={title} className={`rounded-md border-2 border-[#172033] p-6 ${color}`}>
                <span className="inline-flex items-center gap-2 rounded-sm border border-[#172033] bg-secondary px-2 py-1 font-mono-tabular text-xs font-bold text-[#172033]"><Icon size={14} /> {label}</span>
                <h3 className="mt-4 font-display text-xl font-bold">{title}</h3>
                <p className="mt-2">{text}</p>
                <Link href={href} className="mt-4 inline-flex items-center gap-2 font-bold underline">{action} <ArrowRight size={16} /></Link>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-[1000px] px-5 py-12">
        <p className="font-mono-tabular text-xs font-bold">SOAL CONTOH · TIU SILOGISME</p>
        <h2 className="mt-2 font-display text-2xl font-bold">Coba Satu Soal SKD Sekarang</h2>
        <div className="mt-5 rounded-md border-2 border-[#172033] bg-surface p-5">
          <p>Semua peserta yang lulus SKD memiliki skor TWK minimal 65. Sebagian peserta Formasi Umum memiliki skor TWK 85. Simpulan yang paling tepat adalah...</p>
          <div className="mt-4 flex flex-col gap-2">
            {answers.map((answer, index) => (
              <button key={answer} type="button" aria-pressed={selected === index} onClick={() => { setSelected(index); setChecked(false); }}
                className={`flex items-start gap-3 rounded-sm border border-[#172033] p-3 text-left text-sm ${selected === index ? 'bg-primary-soft' : 'bg-background'}`}>
                <span className="font-mono-tabular font-bold">{String.fromCharCode(65 + index)}</span>{answer}
              </button>
            ))}
          </div>
          <button type="button" disabled={selected === null} onClick={() => setChecked(true)} className="stitch-action mt-4 bg-primary text-white disabled:opacity-50">Periksa Jawaban</button>
          {checked && <p role="status" className="mt-3 font-semibold">{selected === 1 ? 'Benar.' : 'Jawaban yang tepat adalah B.'} Sebagian peserta dengan skor 85 memenuhi syarat minimal TWK 65.</p>}
        </div>
      </section>
      <section id="alur" className="border-y-2 border-[#172033] bg-secondary">
        <div className="mx-auto grid max-w-[1264px] gap-5 px-5 py-10 sm:grid-cols-3">
          {['Pilih Materi', 'Latihan & Tryout', 'Evaluasi Progres'].map((title, index) => (
            <div key={title}><span className="font-mono-tabular text-sm font-bold">0{index + 1}</span><h2 className="mt-2 font-display text-xl font-bold">{title}</h2></div>
          ))}
        </div>
      </section>
      <section id="faq" className="mx-auto max-w-[900px] px-5 py-12">
        <h2 className="mb-5 font-display text-2xl font-bold">Pertanyaan yang Sering Diajukan</h2>
        {faqs.map(([question, answer]) => <details key={question} className="mb-2 rounded-md border border-[#172033] bg-surface p-4">
          <summary className="cursor-pointer font-bold">{question}</summary><p className="mt-3 text-ink-2">{answer}</p>
        </details>)}
      </section>
      <footer className="border-t-2 border-[#172033] bg-primary px-5 py-10 text-white">
        <div className="mx-auto flex max-w-[1264px] flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-3xl font-bold">Siap Mulai Perjalananmu?</h2>
          <Link href="/" className="stitch-action bg-secondary text-ink">Mulai Belajar <ArrowRight size={16} /></Link>
        </div>
      </footer>
    </main>
  );
}
