'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { readWorkspace, writeWorkspace, type WorkspaceData } from '@/lib/studyWorkspace';

const targets: { value: WorkspaceData['target']; label: string }[] = [
  { value: 'umum', label: 'Persiapan CPNS umum' },
  { value: 'cumlaude', label: 'Formasi cumlaude' },
  { value: 'daerah', label: 'Formasi daerah' },
];

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const [target, setTarget] = useState<WorkspaceData['target']>('umum');
  const [goal, setGoal] = useState(10);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      const data = readWorkspace();
      if (['umum', 'cumlaude', 'daerah'].includes(data.target)) setTarget(data.target);
      if (Number.isFinite(data.dailyGoal)) setGoal(data.dailyGoal);
    });
    return () => { active = false; };
  }, []);
  const finish = () => {
    if (!writeWorkspace({ ...readWorkspace(), target, dailyGoal: goal })) {
      setError('Pengaturan belum tersimpan di perangkat ini.');
      return;
    }
    setSaved(true);
  };
  const field = 'flex w-full items-center gap-3 rounded-md border-2 border-[#172033] p-3 text-left font-semibold';
  return <main className="stitch-app flex min-h-dvh items-center justify-center bg-background p-4 text-ink">
    <section className="w-full max-w-xl rounded-lg border-2 border-[#172033] bg-surface p-5 shadow-[5px_5px_0_#172033] sm:p-8">
      <Link href="/pusat-belajar" className="inline-flex items-center gap-2 text-sm font-bold"><ArrowLeft size={16} /> Pusat Belajar</Link>
      <div className="my-5 flex gap-2" aria-label={'Langkah ' + (step + 1) + ' dari 3'}>
        {[0, 1, 2].map(n => <span key={n} className={'h-2 flex-1 rounded-sm ' + (n <= step ? 'bg-primary' : 'bg-surface-2')} />)}
      </div>
      <p className="font-mono-tabular text-xs font-bold uppercase">Pengenalan · {step + 1}/3</p>
      <h1 className="mt-2 font-display text-2xl font-bold">{saved ? 'Pengaturan tersimpan' : ['Pilih target belajar', 'Atur target harian', 'Periksa rencana'][step]}</h1>
      {!saved && step === 0 && <div className="mt-5 space-y-2">
        {targets.map(t => <button key={t.value} type="button" aria-pressed={target === t.value} onClick={() => setTarget(t.value)}
          className={field + (target === t.value ? ' bg-secondary' : ' bg-background')}>
          <span className="grid h-5 w-5 place-items-center rounded-full border border-[#172033]">{target === t.value && <Check size={14} />}</span>{t.label}
        </button>)}
      </div>}
      {!saved && step === 1 && <div className="mt-5 space-y-3">
        <p className="text-sm text-ink-2">Jumlah soal yang ingin kamu kerjakan setiap hari.</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[5, 10, 20, 30].map(n =>
          <button key={n} type="button" aria-pressed={goal === n} onClick={() => setGoal(n)} className={field + (goal === n ? ' bg-secondary' : ' bg-background')}>{n} soal</button>)}</div>
      </div>}
      {!saved && step === 2 && <div className="mt-5 rounded-md border border-line bg-background p-4 text-sm">
        <p>Target belajar · <strong>{targets.find(t => t.value === target)?.label}</strong></p>
        <p className="mt-2">Target harian · <strong>{goal} soal</strong></p>
        <p className="mt-3 text-ink-2">Pengaturan disimpan di perangkat ini dan dapat diubah melalui Pusat Belajar.</p>
      </div>}
      {error && <p role="alert" className="mt-3 text-danger">{error}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        {saved ? <Link href="/pusat-belajar" className="stitch-action bg-primary text-white">Ke Pusat Belajar <ArrowRight size={16} /></Link> : <>
          {step > 0 && <button type="button" className="stitch-action bg-surface" onClick={() => setStep(step - 1)}>Kembali</button>}
          <button type="button" className="stitch-action bg-primary text-white" onClick={() => step < 2 ? setStep(step + 1) : finish()}>
            {step === 2 ? 'Simpan pengaturan' : 'Lanjut'} <ArrowRight size={16} />
          </button>
        </>}
      </div>
    </section>
  </main>;
}
