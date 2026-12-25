'use client';

import { useState } from 'react';
import Link from 'next/link';
import { recordDailyPractice } from '@/lib/dailyMissions';
import { practiceSkd } from '@/lib/skdClient';
import { evaluateReviewEntry, recordStudyOutcomes } from '@/lib/studyReview';
import { readWorkspace, writeWorkspace } from '@/lib/studyWorkspace';
import type { Question } from '@/lib/types';
import RichMathText from '@/components/RichMathText';

export default function LocalPractice() {
  const [pillar, setPillar] = useState('ALL');
  const [count, setCount] = useState(10);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [perfect, setPerfect] = useState(0);
  const [missed, setMissed] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const question = questions[index];
  const result = question ? evaluateReviewEntry({ uid: question.id, number: index + 1, question, chosen: answer }) : null;
  const start = async () => {
    setBusy(true); setError('');
    try {
      const items = await practiceSkd(pillar === 'ALL' ? {} : { kategori: pillar }, count);
      if (!items.length) { setError('Tidak ada soal untuk pilihan ini.'); return; }
      setQuestions(items); setIndex(0); setAnswer(null); setChecked(false);
      setPerfect(0); setMissed([]); setFinished(false);
    } catch { setError('Soal belum dapat dimuat. Periksa koneksi atau paket offline.'); }
    finally { setBusy(false); }
  };
  const check = () => {
    if (!question || !answer || checked || !result) return;
    const isPerfect = result.status === 'perfect';
    recordStudyOutcomes([{ question, isPerfect }]);
    recordDailyPractice({ count: 1, correctCount: isPerfect ? 1 : 0 });
    if (isPerfect) setPerfect((v) => v + 1);
    else setMissed((v) => [...v, question.id]);
    setChecked(true);
  };
  const next = () => {
    if (index + 1 === questions.length) {
      const data = readWorkspace();
      writeWorkspace({ ...data, lastPractice: { date: new Date().toISOString(), total: questions.length, perfect, missedIds: missed } });
      setFinished(true); return;
    }
    setIndex((v) => v + 1); setAnswer(null); setChecked(false);
  };
  const field = 'mt-1 min-h-11 w-full rounded-md border border-[#172033] bg-background px-3 text-sm';
  const button = 'stitch-action bg-primary text-white disabled:opacity-50';
  if (finished) return <section className="rounded-md border border-[#172033] bg-surface p-5">
    <h2 className="font-display text-xl font-bold">Ringkasan Latihan</h2>
    <p className="my-3 text-2xl font-bold">{perfect} / {questions.length} tepat</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={button} onClick={() => { setQuestions([]); setFinished(false); }}>Atur Latihan Baru</button>
      <Link className="stitch-action bg-secondary" href="/pusat-belajar?bagian=kelemahan">Analisis Topik</Link>
    </div>
  </section>;
  if (!question) return <section className="rounded-md border border-[#172033] bg-surface p-5">
    <h2 className="mb-4 font-display text-lg font-bold">Pengaturan sesi</h2>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-bold">Pilar<select className={field} value={pillar} onChange={(e) => setPillar(e.target.value)}>
        {['ALL', 'TWK', 'TIU', 'TKP'].map((p) => <option key={p} value={p}>{p === 'ALL' ? 'Campuran SKD' : p}</option>)}</select></label>
      <label className="text-sm font-bold">Jumlah soal<select className={field} value={count} onChange={(e) => setCount(Number(e.target.value))}>
        {[5, 10, 20, 30].map((n) => <option key={n} value={n}>{n} soal</option>)}</select></label>
    </div>
    {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
    <button type="button" disabled={busy} onClick={() => void start()} className={button + ' mt-4'}>{busy ? 'Memuat…' : 'Mulai Latihan'}</button>
  </section>;
  return <section className="rounded-md border border-[#172033] bg-surface p-5">
    <div className="mb-4 flex justify-between border-b border-line pb-3 text-sm font-bold">
      <span>{question.kategori} · {question.subkategori}</span><span>{index + 1} / {questions.length}</span>
    </div>
    <p className="mb-4 leading-relaxed"><RichMathText text={question.pertanyaan} /></p>
    {question.imageSrc && <img src={question.imageSrc} alt={question.imageAlt || 'Gambar soal'} className="mb-4 max-h-64 object-contain" />}
    <div className="space-y-2">{(['A', 'B', 'C', 'D', 'E'] as const).filter((k) => question.pilihan[k]).map((k) =>
      <button key={k} type="button" aria-pressed={answer === k} disabled={checked} onClick={() => setAnswer(k)}
        className={'flex w-full gap-3 rounded-md border border-[#172033] p-3 text-left text-sm ' + (answer === k ? 'bg-primary-soft' : 'bg-background')}>
        <strong>{k}</strong><RichMathText text={question.pilihan[k]} />
      </button>)}</div>
    {checked && <div role="status" className="mt-4 rounded-md border border-line bg-background p-3 text-sm">
      <strong>{result?.status === 'perfect' ? 'Tepat' : 'Perlu ditinjau'}</strong>
      <p className="mt-2"><RichMathText text={question.pembahasan} /></p>
    </div>}
    {checked ? <button type="button" className={button + ' mt-4'} onClick={next}>Berikutnya</button>
      : <button type="button" disabled={!answer} className={button + ' mt-4'} onClick={check}>Periksa Jawaban</button>}
  </section>;
}
