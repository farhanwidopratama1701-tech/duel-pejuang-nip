'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Download, FileUp, Plus } from 'lucide-react';
import WorkspaceFrame from './WorkspaceFrame';
import RichMathText from '../RichMathText';
import { downloadWorkspaceFile } from '@/lib/studyWorkspace';

const sections = [
  { id: 'ringkasan', label: 'Ringkasan Bank Soal', description: 'Kelola draf editorial pada perangkat ini.' },
  { id: 'impor', label: 'Impor Sumber', description: 'Muat soal JSON atau buka PDF sebagai referensi penyuntingan.' },
  { id: 'proses', label: 'Detail Proses Impor', description: 'Tinjau hasil impor dan kelengkapan draf.' },
  { id: 'pemeriksaan', label: 'Pemeriksaan Soal', description: 'Periksa pertanyaan, pilihan, kunci, dan pembahasan.' },
  { id: 'publikasi', label: 'Pratinjau Publikasi', description: 'Ekspor draf yang telah ditinjau untuk proses publikasi aplikasi.' },
  { id: 'riwayat', label: 'Riwayat Penyuntingan', description: 'Lihat salinan versi draf yang tersimpan.' },
  { id: 'pdf', label: 'Detail Editor PDF', description: 'Bandingkan draf dengan dokumen PDF yang dibuka pada sesi ini.' },
  { id: 'duplikasi', label: 'Laporan Duplikasi', description: 'Temukan pertanyaan dengan teks yang sama di draf lokal.' },
  { id: 'gambar', label: 'Validasi Kunci Gambar', description: 'Periksa gambar dan kunci jawaban pada draf.' },
  { id: 'versi', label: 'Pusat Versi Bank Soal', description: 'Simpan dan pulihkan versi draf lokal.' },
  { id: 'pratinjau', label: 'Pratinjau Sebelum Publikasi', description: 'Lihat tampilan soal sebelum mengekspor draf.' },
] as const;

type Draft = {
  id: string; kategori: 'TWK' | 'TIU' | 'TKP'; subkategori: string; pertanyaan: string;
  pilihan: Record<'A' | 'B' | 'C' | 'D' | 'E', string>; jawaban: string; pembahasan: string; imageSrc?: string;
};
type StudioData = { drafts: Draft[]; versions: { date: string; drafts: Draft[] }[] };
const KEY = 'dpn_question_studio_v1';
const EVENT = 'dpn-question-studio';
const blank = (): Draft => ({
  id: 'draft-' + crypto.randomUUID(), kategori: 'TWK', subkategori: '', pertanyaan: '',
  pilihan: { A: '', B: '', C: '', D: '', E: '' }, jawaban: 'A', pembahasan: '',
});
const subscribe = (callback: () => void) => {
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', callback);
  return () => { window.removeEventListener(EVENT, callback); window.removeEventListener('storage', callback); };
};
const snapshot = () => localStorage.getItem(KEY) ?? '';
const serverSnapshot = () => '';
function parseData(raw: string): StudioData {
  try { return raw ? JSON.parse(raw) as StudioData : { drafts: [], versions: [] }; }
  catch { return { drafts: [], versions: [] }; }
}
function isComplete(d: Draft) {
  return Boolean(d.pertanyaan.trim() && d.pembahasan.trim() && /^[A-E]$/.test(d.jawaban)
    && Object.values(d.pilihan).every((value) => value.trim()));
}
function normalizeDraft(value: unknown): Draft | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Partial<Draft>;
  if (typeof v.pertanyaan !== 'string' || !v.pilihan || typeof v.pilihan !== 'object') return null;
  const result = blank();
  result.kategori = v.kategori === 'TIU' || v.kategori === 'TKP' ? v.kategori : 'TWK';
  result.subkategori = typeof v.subkategori === 'string' ? v.subkategori : '';
  result.pertanyaan = v.pertanyaan;
  for (const key of ['A', 'B', 'C', 'D', 'E'] as const) result.pilihan[key] = typeof v.pilihan[key] === 'string' ? v.pilihan[key] : '';
  result.jawaban = typeof v.jawaban === 'string' && /^[A-E]$/.test(v.jawaban) ? v.jawaban : 'A';
  result.pembahasan = typeof v.pembahasan === 'string' ? v.pembahasan : '';
  if (typeof v.imageSrc === 'string' && (v.imageSrc.startsWith('/images/') || v.imageSrc.startsWith('/materials/'))) result.imageSrc = v.imageSrc;
  return result;
}
const field = 'min-h-11 w-full rounded-md border border-[#172033] bg-background px-3 py-2 text-sm';
const action = 'stitch-action bg-primary text-white';

export default function QuestionStudio({ initialSection }: { initialSection?: string }) {
  const active = sections.find((s) => s.id === initialSection) ?? sections[0];
  const raw = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const data = parseData(raw);
  const [selected, setSelected] = useState('');
  const [json, setJson] = useState('');
  const [notice, setNotice] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfName, setPdfName] = useState('');
  const [edit, setEdit] = useState<Draft | null>(null);
  useEffect(() => () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); }, [pdfUrl]);
  const save = (next: StudioData) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(EVENT));
      setNotice('Draf tersimpan di perangkat ini.');
      return true;
    } catch { setNotice('Penyimpanan perangkat tidak tersedia atau penuh.'); return false; }
  };
  const importJson = () => {
    try {
      const parsed: unknown = JSON.parse(json);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      const normalized = list.map(normalizeDraft);
      if (!list.length || normalized.some((d) => !d)) { setNotice('Setiap soal harus memiliki pertanyaan dan pilihan.'); return; }
      if (save({ ...data, drafts: [...data.drafts, ...normalized.filter((d): d is Draft => Boolean(d))] })) setJson('');
    } catch { setNotice('JSON tidak dapat dibaca.'); }
  };
  const current = edit ?? data.drafts.find((d) => d.id === selected) ?? data.drafts[0];
  const update = (patch: Partial<Draft>) => { if (current) setEdit({ ...current, ...patch }); };
  const saveEdit = () => {
    if (!current) return;
    const exists = data.drafts.some((d) => d.id === current.id);
    if (save({ ...data, drafts: exists ? data.drafts.map((d) => d.id === current.id ? current : d) : [...data.drafts, current] })) {
      setSelected(current.id); setEdit(null);
    }
  };
  const groups = new Map<string, Draft[]>();
  for (const draft of data.drafts) {
    const key = draft.pertanyaan.trim().toLowerCase().replace(/\s+/g, ' ');
    if (key) groups.set(key, [...(groups.get(key) ?? []), draft]);
  }
  const duplicates = [...groups.values()].filter((g) => g.length > 1);
  const newDraft = () => { setEdit(blank()); setNotice('Draf baru. Isi soal lalu simpan.'); };
  const selector = <label className="mb-4 block text-sm font-bold">Pilih draf
    <select className={'mt-1 ' + field} value={current?.id ?? ''} onChange={(e) => { setSelected(e.target.value); setEdit(null); }}>
      {current && !data.drafts.some((d) => d.id === current.id) && <option value={current.id}>Draf baru</option>}
      {data.drafts.map((d, i) => <option key={d.id} value={d.id}>{i + 1}. {d.pertanyaan.slice(0, 65) || 'Tanpa judul'}</option>)}
    </select>
  </label>;
  let content: React.ReactNode;
  if (active.id === 'impor' || active.id === 'pdf') {
    content = <div className="grid gap-4 xl:grid-cols-2">
      <section className="rounded-md border border-[#172033] bg-surface p-4">
        <h2 className="mb-3 font-display text-lg font-bold">Dokumen referensi</h2>
        <input type="file" accept="application/pdf,.pdf,.json,application/json" className={field} onChange={async (e) => {
          const file = e.target.files?.[0]; if (!file) return;
          if (file.name.toLowerCase().endsWith('.pdf')) { setPdfUrl(URL.createObjectURL(file)); setPdfName(file.name); }
          else { setJson(await file.text()); setNotice('JSON dimuat. Periksa isinya sebelum impor.'); }
        }} />
        {pdfUrl && <><p className="my-2 text-sm">{pdfName}</p><iframe title="Pratinjau PDF" src={pdfUrl} className="h-[55vh] w-full rounded border border-line" /></>}
        <p className="mt-2 text-xs text-ink-2">PDF dibuka untuk referensi. Masukkan soal secara manual atau impor JSON.</p>
      </section>
      <section className="rounded-md border border-[#172033] bg-surface p-4">
        <h2 className="mb-3 font-display text-lg font-bold">Impor JSON</h2>
        <textarea rows={12} value={json} onChange={(e) => setJson(e.target.value)} placeholder={'[{"kategori":"TWK","pertanyaan":"…","pilihan":{"A":"…","B":"…","C":"…","D":"…","E":"…"},"jawaban":"A","pembahasan":"…"}]'} className={field} />
        <button type="button" disabled={!json.trim()} onClick={importJson} className={action + ' mt-3 disabled:opacity-50'}><FileUp size={16} /> Impor Draf</button>
      </section>
    </div>;
  } else if (active.id === 'pemeriksaan' || active.id === 'gambar') {
    content = <section className="rounded-md border border-[#172033] bg-surface p-4">
      <div className="mb-4 flex justify-between gap-3"><h2 className="font-display text-lg font-bold">Editor soal</h2>
        <button type="button" onClick={newDraft} className="stitch-action bg-secondary"><Plus size={16} /> Draf Baru</button></div>
      {selector}
      {current ? <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); saveEdit(); }}>
        <label className="block text-sm font-bold">Pilar<select value={current.kategori} onChange={(e) => update({ kategori: e.target.value as Draft['kategori'] })} className={'mt-1 ' + field}>
          {['TWK', 'TIU', 'TKP'].map((p) => <option key={p}>{p}</option>)}</select></label>
        <label className="block text-sm font-bold">Topik<input value={current.subkategori} onChange={(e) => update({ subkategori: e.target.value })} className={'mt-1 ' + field} /></label>
        <label className="block text-sm font-bold">Pertanyaan<textarea required rows={4} value={current.pertanyaan} onChange={(e) => update({ pertanyaan: e.target.value })} className={'mt-1 ' + field} /></label>
        <label className="block text-sm font-bold">Jalur gambar lokal (opsional)
          <input value={current.imageSrc ?? ''} onChange={(e) => update({ imageSrc: e.target.value })} placeholder="/images/soal.png"
            pattern="(/images/|/materials/).*" title="Gunakan jalur /images/ atau /materials/"
            className={'mt-1 ' + field} />
        </label>
        {current.imageSrc && /^\/(images|materials)\//.test(current.imageSrc) &&
          <img src={current.imageSrc} alt="Gambar soal" className="max-h-56 object-contain" />}
        {(['A', 'B', 'C', 'D', 'E'] as const).map((k) => <label key={k} className="flex items-center gap-3 text-sm font-bold">{k}
          <input value={current.pilihan[k]} onChange={(e) => update({ pilihan: { ...current.pilihan, [k]: e.target.value } })} className={field} /></label>)}
        <label className="block text-sm font-bold">Kunci<select value={current.jawaban} onChange={(e) => update({ jawaban: e.target.value })} className={'mt-1 ' + field}>
          {['A', 'B', 'C', 'D', 'E'].map((k) => <option key={k}>{k}</option>)}</select></label>
        <label className="block text-sm font-bold">Pembahasan<textarea rows={4} value={current.pembahasan} onChange={(e) => update({ pembahasan: e.target.value })} className={'mt-1 ' + field} /></label>
        <button className={action} type="submit">Simpan Draf</button>
      </form> : <p className="text-sm">Buat draf baru atau impor soal terlebih dahulu.</p>}
    </section>;
  } else if (active.id === 'duplikasi') {
    content = <section className="rounded-md border border-[#172033] bg-surface p-4">
      <h2 className="mb-3 font-display text-lg font-bold">{duplicates.length} kelompok duplikat</h2>
      {duplicates.map((group) => <p key={group[0].id} className="border-b border-line py-3 text-sm">{group.length} draf · {group[0].pertanyaan}</p>)}
      {!duplicates.length && <p className="text-sm">Tidak ada pertanyaan identik dalam draf lokal.</p>}
    </section>;
  } else if (active.id === 'versi' || active.id === 'riwayat') {
    content = <section className="rounded-md border border-[#172033] bg-surface p-4">
      <button className={action} type="button" onClick={() => save({ ...data, versions: [...data.versions, { date: new Date().toISOString(), drafts: data.drafts }] })}>Simpan Versi</button>
      {data.versions.map((v, i) => <div key={i} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3">
        <span className="text-sm font-bold">{new Date(v.date).toLocaleString('id-ID')} · {v.drafts.length} soal</span>
        <button type="button" className="stitch-action bg-secondary" onClick={() => {
          if (window.confirm('Pulihkan versi ini? Draf saat ini akan diganti.')) save({ ...data, drafts: v.drafts });
        }}>Pulihkan</button>
      </div>)}
      {!data.versions.length && <p className="mt-3 text-sm">Belum ada versi tersimpan.</p>}
    </section>;
  } else {
    content = <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[['Draf', data.drafts.length], ['Lengkap', data.drafts.filter(isComplete).length],
          ['Perlu diperiksa', data.drafts.filter((d) => !isComplete(d)).length], ['Duplikat', duplicates.length]].map(([label, count]) =>
          <div key={label} className="rounded-md border border-[#172033] bg-surface p-4"><p className="text-xs font-bold text-ink-2">{label}</p>
            <p className="font-display text-2xl font-bold">{count}</p></div>)}
      </div>
      <section className="rounded-md border border-[#172033] bg-surface p-4">
        <h2 className="mb-3 font-display text-lg font-bold">{active.id === 'pratinjau' ? 'Pratinjau soal' : 'Daftar draf'}</h2>
        {data.drafts.map((d, i) => <details key={d.id} className="border-b border-line py-3">
          <summary className="cursor-pointer text-sm font-bold">{i + 1}. {d.kategori} · {d.pertanyaan || 'Tanpa pertanyaan'}</summary>
          <div className="mt-3 space-y-2 text-sm">
            <RichMathText text={d.pertanyaan} />
            {d.imageSrc && <img src={d.imageSrc} alt="Gambar soal" className="max-h-56" />}
            {Object.entries(d.pilihan).map(([k, v]) => (
              <div key={k} className="flex gap-1.5">
                <span className="font-bold">{k}.</span>
                <RichMathText text={v} />
              </div>
            ))}
            <p className="font-bold">Kunci {d.jawaban}</p>
            <RichMathText text={d.pembahasan} />
          </div>
        </details>)}
        {!data.drafts.length && <p className="text-sm">Belum ada draf. Impor JSON atau buat soal melalui pemeriksaan.</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/studio-soal?bagian=impor" className={action}>Impor Sumber</Link>
          <Link href="/studio-soal?bagian=pemeriksaan" className="stitch-action bg-secondary">Periksa Soal</Link>
          {(active.id === 'publikasi' || active.id === 'pratinjau') && <button type="button" disabled={!data.drafts.some(isComplete)} className={action + ' disabled:opacity-50'}
            onClick={() => downloadWorkspaceFile('bank-soal-draf.json', JSON.stringify(data.drafts.filter(isComplete), null, 2), 'application/json')}>
            <Download size={16} /> Ekspor Draf Lengkap</button>}
        </div>
        {active.id === 'publikasi' && <p className="mt-3 text-xs text-ink-2">Ekspor menghasilkan berkas lokal. Publikasi ke bank soal aplikasi memerlukan proses impor pengelola.</p>}
      </section>
    </div>;
  }
  return <WorkspaceFrame title="Studio Soal Lokal" description={active.description} items={[...sections]} active={active.id} basePath="/studio-soal">
    {notice && <p role="status" className="mb-3 rounded border border-line bg-surface px-3 py-2 text-sm">{notice}</p>}
    {content}
  </WorkspaceFrame>;
}
