'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import type { TryoutModeConfig, TryoutSourceSelection } from '@/lib/tryoutTypes';

export default function TryoutConfirmation({
  config, sources, onCancel, onConfirm, busy,
}: {
  config: TryoutModeConfig;
  sources?: TryoutSourceSelection;
  onCancel: () => void;
  onConfirm: () => void;
  busy: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [read, setRead] = useState(false);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); };
  }, []);
  return <dialog ref={dialog} onCancel={(e) => { e.preventDefault(); if (!busy) onCancel(); }}
    className="stitch-app m-auto max-h-[90dvh] w-[min(94vw,620px)] overflow-y-auto rounded-md border-2 border-[#172033] bg-surface p-0 text-ink shadow-[5px_5px_0_#172033] backdrop:bg-slate-950/40"
    aria-labelledby="tryout-confirm-title">
    <div className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
        <div><p className="font-mono-tabular text-xs font-bold uppercase text-ink-2">Tryout CAT</p>
          <h2 id="tryout-confirm-title" className="mt-1 font-display text-2xl font-bold">Konfirmasi Mulai Tryout</h2></div>
        <button type="button" aria-label="Tutup konfirmasi" onClick={onCancel} disabled={busy} className="rounded border border-line p-2"><X size={18} /></button>
      </div>
      <h3 className="mt-4 font-display text-lg font-bold">{config.label}</h3>
      <div className="my-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[['Jumlah soal', config.composition.TOTAL], ['Durasi', config.durationSeconds / 60 + ' menit'],
          ['TWK', config.composition.TWK], ['TIU / TKP', config.composition.TIU + ' / ' + config.composition.TKP]].map(([label, value]) =>
          <div key={label} className="rounded border border-line bg-background p-3"><p className="text-xs font-bold text-ink-2">{label}</p><p className="font-bold">{value}</p></div>)}
      </div>
      {sources && <details className="mb-4 rounded border border-line p-3">
        <summary className="cursor-pointer text-sm font-bold">Komposisi sumber soal</summary>
        {(['TWK', 'TIU', 'TKP'] as const).map((p) => <p key={p} className="mt-2 text-sm">{p} · {sources[p]}</p>)}
      </details>}
      <h3 className="font-display font-bold">Aturan Ujian</h3>
      <ul className="my-3 list-disc space-y-1 pl-5 text-sm text-ink-2">
        <li>Waktu mulai berjalan setelah sesi dibuat.</li>
        <li>Gunakan navigasi nomor untuk meninjau jawaban.</li>
        <li>Periksa soal kosong dan ragu-ragu sebelum mengirim.</li>
      </ul>
      <label className="flex items-start gap-2 rounded border border-line bg-background p-3 text-sm font-bold">
        <input type="checkbox" checked={read} onChange={(e) => setRead(e.target.checked)} /> Saya sudah membaca aturan ujian.
      </label>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onCancel} disabled={busy} className="stitch-action bg-surface">Kembali</button>
        <button type="button" onClick={onConfirm} disabled={!read || busy} className="stitch-action bg-primary text-white disabled:opacity-50">
          {busy ? 'Menyiapkan…' : 'Mulai Ujian Sekarang'} <ArrowRight size={16} />
        </button>
      </div>
    </div>
  </dialog>;
}
