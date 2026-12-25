'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Download, Plus, Trash2 } from 'lucide-react';
import WorkspaceFrame from './WorkspaceFrame';
import LocalPractice from './LocalPractice';
import { STUDY_MATERIALS } from '@/lib/studyMaterials';
import { loadProfile } from '@/lib/gameLogic';
import { loadSesiFromLocal } from '@/lib/tryoutLogic';
import { loadBookmarkedQuestionIds, loadReviewQueue, loadTopicMastery } from '@/lib/studyReview';
import { loadStudyStreak } from '@/lib/dailyMissions';
import { TRYOUT_MODE_INFO } from '@/lib/tryoutTypes';
import {
  downloadWorkspaceFile, emptyWorkspace, readWorkspace, writeWorkspace,
  WORKSPACE_EVENT, WORKSPACE_KEY, type WorkspaceData,
} from '@/lib/studyWorkspace';

const sections = [
  { id: 'progres', label: 'Dasbor Progres', description: 'Pantau latihan dan kesiapan berdasarkan aktivitas di perangkat ini.' },
  { id: 'riwayat', label: 'Riwayat Tryout', description: 'Tinjau hasil simulasi yang tersimpan di perangkat ini.' },
  { id: 'notifikasi', label: 'Pusat Notifikasi', description: 'Pengingat belajar dan jadwal pengulangan yang perlu diperhatikan.' },
  { id: 'aksesibilitas', label: 'Pengaturan Aksesibilitas', description: 'Sesuaikan keterbacaan dan gerakan antarmuka.' },
  { id: 'luring', label: 'Pusat Luring', description: 'Periksa koneksi dan buka pengaturan paket belajar offline.' },
  { id: 'koleksi', label: 'Koleksi Pribadi', description: 'Kelola materi favorit dan akses soal yang telah disimpan.' },
  { id: 'kelemahan', label: 'Analisis Kelemahan', description: 'Urutkan topik berdasarkan hasil latihan yang tercatat.' },
  { id: 'desain', label: 'Sistem Desain', description: 'Panduan warna, tipografi, dan komponen antarmuka Duel Pejuang NIP.' },
  { id: 'peta', label: 'Peta Belajar', description: 'Jelajahi materi menurut pilar SKD.' },
  { id: 'rencana', label: 'Rencana Belajar Mingguan', description: 'Susun kegiatan belajar dan tandai kegiatan yang selesai.' },
  { id: 'pembahasan', label: 'Pembahasan per Topik', description: 'Pilih materi untuk membaca konsep dan membuka latihan terkait.' },
  { id: 'paket', label: 'Perbandingan Paket Tryout', description: 'Bandingkan jumlah soal dan durasi paket SKD.' },
  { id: 'target', label: 'Target Formasi', description: 'Simpan target belajar pribadi untuk perencanaan.' },
  { id: 'catatan', label: 'Catatan Materi', description: 'Tulis catatan pribadi untuk setiap materi.' },
  { id: 'penanda', label: 'Penanda Bacaan', description: 'Tandai materi yang ingin dibaca kembali.' },
  { id: 'sumber', label: 'Bandingkan Sumber', description: 'Lihat referensi yang tercantum pada setiap materi.' },
  { id: 'filter', label: 'Filter Koleksi', description: 'Cari penanda dan catatan berdasarkan pilar atau judul.' },
  { id: 'latihan', label: 'Atur Latihan Mandiri', description: 'Pilih pilar dan jumlah soal untuk sesi latihan lokal.' },
  { id: 'ringkasan', label: 'Ringkasan Latihan', description: 'Tinjau hasil sesi latihan terakhir di perangkat ini.' },
  { id: 'ulang', label: 'Jadwal Ulang Soal', description: 'Lihat jadwal pengulangan dari riwayat latihan.' },
  { id: 'kalender', label: 'Kalender Aktivitas', description: 'Tinjau kegiatan belajar yang sudah dijadwalkan.' },
  { id: 'referensi', label: 'Referensi Materi', description: 'Buka sumber bacaan yang terhubung dengan materi.' },
  { id: 'banding-hasil', label: 'Bandingkan Hasil Tryout', description: 'Bandingkan dua sesi tryout yang tersimpan.' },
  { id: 'skor', label: 'Rincian Skor Subtes', description: 'Lihat skor TWK, TIU, dan TKP dari sesi tersimpan.' },
  { id: 'filter-pembahasan', label: 'Filter Pembahasan Tryout', description: 'Pilih sesi untuk membuka pembahasan melalui riwayat tryout.' },
  { id: 'ekspor', label: 'Ekspor Ringkasan Hasil', description: 'Unduh ringkasan hasil tryout lokal dalam format CSV.' },
  { id: 'laporan', label: 'Laporan Soal Bermasalah', description: 'Catat laporan lokal dan unduh untuk disampaikan kepada pengelola.' },
] as const;

const subscribe = (callback: () => void) => {
  window.addEventListener(WORKSPACE_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(WORKSPACE_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
};
const snapshot = () => localStorage.getItem(WORKSPACE_KEY) ?? '';
const serverSnapshot = () => '';

function Panel({ children, title }: { children: React.ReactNode; title?: string }) {
  return <section className="rounded-md border border-[#172033] bg-surface p-4 sm:p-5">
    {title && <h2 className="mb-3 font-display text-lg font-bold">{title}</h2>}{children}
  </section>;
}

function ActionLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="stitch-action bg-primary text-white">{children} <ArrowRight size={16} /></Link>;
}

const inputClass = 'min-h-11 w-full rounded-md border border-[#172033] bg-background px-3 py-2 text-sm text-ink';
const buttonClass = 'stitch-action bg-secondary text-ink';
const materialHref = (id: string) => '/?view=study&materi=' + encodeURIComponent(id);

export default function StudyWorkspace({ initialSection }: { initialSection?: string }) {
  const active = sections.find((item) => item.id === initialSection) ?? sections[0];
  const raw = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const data = raw ? readWorkspace() : emptyWorkspace();
  const [material, setMaterial] = useState(STUDY_MATERIALS[0].id);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [query, setQuery] = useState('');
  const [pillar, setPillar] = useState('ALL');
  const [questionId, setQuestionId] = useState('');
  const [reason, setReason] = useState('');
  const [first, setFirst] = useState(0);
  const [second, setSecond] = useState(1);
  const [notice, setNotice] = useState('');
  const [local, setLocal] = useState<{
    history: ReturnType<typeof loadSesiFromLocal>;
    mastery: ReturnType<typeof loadTopicMastery>;
    queue: ReturnType<typeof loadReviewQueue>;
    streak: ReturnType<typeof loadStudyStreak> | null;
    saved: number;
  }>({ history: [], mastery: [], queue: [], streak: null, saved: 0 });

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      const profile = loadProfile();
      setLocal({
        history: loadSesiFromLocal(profile.nickname), mastery: loadTopicMastery(),
        queue: loadReviewQueue(), streak: loadStudyStreak(), saved: loadBookmarkedQuestionIds().length,
      });
    });
    return () => { active = false; };
  }, []);

  const save = (next: WorkspaceData) => {
    setNotice(writeWorkspace(next) ? 'Perubahan tersimpan di perangkat ini.' : 'Penyimpanan perangkat tidak tersedia.');
  };
  const selected = STUDY_MATERIALS.find((item) => item.id === material) ?? STUDY_MATERIALS[0];
  const chooseMaterial = <label className="mb-4 block text-sm font-bold">Materi
    <select value={material} onChange={(e) => setMaterial(e.target.value)} className={'mt-1 ' + inputClass}>
      {STUDY_MATERIALS.map((item) => <option key={item.id} value={item.id}>{item.kategori} · {item.title}</option>)}
    </select>
  </label>;
  const history = local.history;
  const exportHistory = () => {
    const rows = ['Tanggal,TWK,TIU,TKP,Total', ...history.map((h) =>
      [h.tanggal, h.skorTWK, h.skorTIU, h.skorTKP, h.skorTotal].join(','))];
    downloadWorkspaceFile('ringkasan-tryout.csv', rows.join('\n'), 'text/csv;charset=utf-8');
  };
  const matches = STUDY_MATERIALS.filter((m) =>
    (pillar === 'ALL' || m.kategori === pillar) && (m.title + ' ' + m.kategori).toLowerCase().includes(query.toLowerCase()));
  const addPlan = () => {
    if (!title.trim() || !date) return;
    save({ ...data, plans: [...data.plans, { id: crypto.randomUUID(), title: title.trim(), date, done: false }] });
    setTitle(''); setDate('');
  };
  const planList = <Panel title="Kegiatan terjadwal">
    {data.plans.length === 0 && <p className="text-sm text-ink-2">Belum ada kegiatan terjadwal.</p>}
    {[...data.plans].sort((a, b) => a.date.localeCompare(b.date)).map((plan) => (
      <div key={plan.id} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
        <input type="checkbox" checked={plan.done} aria-label={'Selesai ' + plan.title}
          onChange={() => save({ ...data, plans: data.plans.map((p) => p.id === plan.id ? { ...p, done: !p.done } : p) })} />
        <span className="flex-1"><strong className="block text-sm">{plan.title}</strong><small>{plan.date}</small></span>
        <button type="button" aria-label={'Hapus ' + plan.title} onClick={() => save({ ...data, plans: data.plans.filter((p) => p.id !== plan.id) })} className="p-2"><Trash2 size={16} /></button>
      </div>
    ))}
  </Panel>;
  const historyList = <Panel title="Sesi tersimpan">
    {!history.length && <p className="text-sm text-ink-2">Belum ada hasil tryout lokal.</p>}
    {history.map((h, i) => <div key={h.id ?? i} className="flex flex-wrap justify-between gap-2 border-b border-line py-3 last:border-0">
      <span><strong>{h.mode ? TRYOUT_MODE_INFO[h.mode]?.label ?? 'Tryout' : 'Tryout'}</strong><small className="block text-ink-2">{h.tanggal}</small></span>
      <span className="font-mono-tabular font-bold">{h.skorTotal} poin</span>
    </div>)}
    <div className="mt-3"><ActionLink href="/?view=tryout">Buka Tryout</ActionLink></div>
  </Panel>;

  let content: React.ReactNode;
  switch (active.id) {
    case 'progres':
      content = <><div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ['Streak', (local.streak?.streakDays ?? 0) + ' hari'],
          ['Soal hari ini', String(local.streak?.todaySolved ?? 0)],
          ['Sesi tryout', String(history.length)], ['Soal tersimpan', String(local.saved)],
        ].map(([label, value]) => <Panel key={label}><p className="text-xs font-bold text-ink-2">{label}</p><p className="font-display text-2xl font-bold">{value}</p></Panel>)}
      </div><Panel title="Akses progres"><div className="flex flex-wrap gap-2">
        <ActionLink href="/pusat-belajar?bagian=kelemahan">Analisis Topik</ActionLink>
        <ActionLink href="/pusat-belajar?bagian=rencana">Rencana Belajar</ActionLink>
        <ActionLink href="/pusat-belajar?bagian=riwayat">Riwayat Tryout</ActionLink>
      </div><Link href="/studio-soal" className="mt-4 inline-block text-sm font-bold text-primary underline">Studio Soal Lokal</Link></Panel></>;
      break;
    case 'riwayat': case 'skor': case 'filter-pembahasan':
      content = <>{active.id === 'skor' && history.map((h, i) => <Panel key={h.id ?? i} title={h.tanggal}>
        <div className="grid grid-cols-3 gap-2">{[['TWK', h.skorTWK], ['TIU', h.skorTIU], ['TKP', h.skorTKP]].map(([label, score]) =>
          <div key={label} className="rounded border border-line bg-background p-3"><p className="text-xs font-bold">{label}</p><strong>{score}</strong></div>)}</div>
      </Panel>)}{historyList}<p className="mt-3 text-sm text-ink-2">Pembahasan sesi yang mendukung pemutaran ulang tersedia di riwayat pada menu Tryout.</p></>;
      break;
    case 'banding-hasil':
      content = <Panel title="Pilih dua sesi">
        {history.length < 2 ? <p className="text-sm">Selesaikan minimal dua tryout untuk membandingkan hasil.</p> : <>
          <div className="grid gap-3 sm:grid-cols-2">{[first, second].map((value, i) => <label key={i} className="text-sm font-bold">Sesi {i + 1}
            <select className={'mt-1 ' + inputClass} value={value} onChange={(e) => (i === 0 ? setFirst : setSecond)(Number(e.target.value))}>
              {history.map((h, idx) => <option key={idx} value={idx}>{h.tanggal} · {h.skorTotal}</option>)}
            </select></label>)}</div>
          {history[first] && history[second] && <div className="mt-4 space-y-2">
            {(['skorTWK', 'skorTIU', 'skorTKP', 'skorTotal'] as const).map((key) =>
              <p key={key} className="flex justify-between border-b border-line py-2 text-sm"><strong>{key.replace('skor', '')}</strong>
                <span>{history[first][key]} → {history[second][key]} ({history[second][key] - history[first][key]})</span></p>)}
          </div>}
        </>}
      </Panel>;
      break;
    case 'ekspor':
      content = <Panel title="Unduh hasil"><p className="mb-3 text-sm">{history.length} sesi tersedia untuk diekspor.</p>
        <button type="button" disabled={!history.length} onClick={exportHistory} className={buttonClass + ' disabled:opacity-50'}><Download size={16} /> Unduh CSV</button>
      </Panel>;
      break;
    case 'aksesibilitas':
      content = <Panel title="Tampilan">
        {([['largeText', 'Perbesar teks'], ['highContrast', 'Kontras tinggi'], ['reducedMotion', 'Kurangi animasi']] as const).map(([key, label]) =>
          <label key={key} className="flex items-center justify-between border-b border-line py-3 text-sm font-bold">
            {label}<input type="checkbox" checked={data[key]} onChange={(e) => save({ ...data, [key]: e.target.checked })} />
          </label>)}
      </Panel>;
      break;
    case 'target':
      content = <Panel title="Target pribadi"><label className="block text-sm font-bold">Formasi
        <select className={'mt-1 ' + inputClass} value={data.target} onChange={(e) => save({ ...data, target: e.target.value as WorkspaceData['target'] })}>
          <option value="umum">Umum</option><option value="cumlaude">Cumlaude</option><option value="daerah">Daerah</option>
        </select></label>
        <label className="mt-4 block text-sm font-bold">Target soal harian
          <select className={'mt-1 ' + inputClass} value={data.dailyGoal} onChange={(e) => save({ ...data, dailyGoal: Number(e.target.value) })}>
            {[...new Set([5, 10, 20, 30, 40, 50, data.dailyGoal])].sort((a, b) => a - b).map(n => <option key={n} value={n}>{n} soal</option>)}
          </select>
        </label><p className="mt-3 text-sm text-ink-2">Formasi profil permainan tetap diatur melalui profil akun.</p></Panel>;
      break;
    case 'rencana': case 'kalender':
      content = <div className="space-y-4"><Panel title="Tambah kegiatan">
        <form onSubmit={(e) => { e.preventDefault(); addPlan(); }} className="grid gap-3 sm:grid-cols-[1fr_180px_auto]">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nama kegiatan" aria-label="Nama kegiatan" className={inputClass} />
          <input required type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Tanggal kegiatan" className={inputClass} />
          <button className={buttonClass} type="submit"><Plus size={16} /> Tambah</button>
        </form>
      </Panel>{planList}</div>;
      break;
    case 'catatan':
      content = <Panel title="Editor catatan">{chooseMaterial}
        <form key={material + ':' + (data.notes[material] ?? '')} onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          save({ ...data, notes: { ...data.notes, [material]: String(form.get('note') ?? '') } });
        }}>
          <textarea name="note" defaultValue={data.notes[material] ?? ''} rows={8} placeholder="Tulis catatan materi…" className={inputClass} />
          <button type="submit" className={buttonClass + ' mt-3'}>Simpan Catatan</button>
        </form>
      </Panel>;
      break;
    case 'penanda':
      content = <Panel title="Penanda materi">{chooseMaterial}
        <button type="button" className={buttonClass} onClick={() => save({ ...data, bookmarks: data.bookmarks.includes(material)
          ? data.bookmarks.filter((id) => id !== material) : [...data.bookmarks, material] })}>
          {data.bookmarks.includes(material) ? 'Hapus Penanda' : 'Tandai Materi'}
        </button>
        <div className="mt-4 space-y-2">{STUDY_MATERIALS.filter((m) => data.bookmarks.includes(m.id)).map((m) =>
          <Link key={m.id} href={materialHref(m.id)} className="block border-b border-line py-2 font-bold text-primary">{m.title}</Link>)}</div>
      </Panel>;
      break;
    case 'koleksi': case 'filter':
      content = <Panel title="Cari koleksi">
        <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_130px]">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari judul materi" aria-label="Cari judul materi" className={inputClass} />
          <select value={pillar} onChange={(e) => setPillar(e.target.value)} aria-label="Pilar" className={inputClass}>
            {['ALL', 'TWK', 'TIU', 'TKP'].map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>
        {matches.filter((m) => data.bookmarks.includes(m.id) || Boolean(data.notes[m.id])).map((m) =>
          <Link key={m.id} href={materialHref(m.id)} className="block border-b border-line py-3 font-bold text-primary">{m.kategori} · {m.title}</Link>)}
        {!matches.some((m) => data.bookmarks.includes(m.id) || Boolean(data.notes[m.id])) && <p className="text-sm text-ink-2">Belum ada koleksi yang sesuai.</p>}
        <ActionLink href="/?view=study">Buka Ruang Belajar</ActionLink>
      </Panel>;
      break;
    case 'kelemahan':
      content = <Panel title="Prioritas topik">
        {[...local.mastery].sort((a, b) => a.accuracyPct - b.accuracyPct).map((m) =>
          <div key={m.key} className="border-b border-line py-3"><div className="flex justify-between text-sm font-bold"><span>{m.kategori} · {m.label}</span><span>{m.accuracyPct}%</span></div>
            <div className="mt-2 h-2 overflow-hidden rounded-sm bg-surface-2"><div className="h-full bg-primary" style={{ width: m.accuracyPct + '%' }} /></div></div>)}
        {!local.mastery.length && <p className="text-sm text-ink-2">Selesaikan latihan untuk melihat analisis topik.</p>}
        <div className="mt-3"><ActionLink href="/?view=study">Mulai Belajar</ActionLink></div>
      </Panel>;
      break;
    case 'peta': case 'pembahasan':
      content = <div className="grid gap-3 md:grid-cols-3">{(['TWK', 'TIU', 'TKP'] as const).map((p) => <Panel key={p} title={p}>
        {STUDY_MATERIALS.filter((m) => m.kategori === p).map((m) => <Link key={m.id} href={materialHref(m.id)}
          className="block border-b border-line py-2 text-sm font-semibold text-primary">{m.title}</Link>)}
      </Panel>)}</div>;
      break;
    case 'sumber': case 'referensi':
      content = <Panel title="Referensi materi">{chooseMaterial}
        {selected.sourceMaterials?.map((source) => <a key={source.href} href={source.href} target="_blank" rel="noreferrer"
          className="block border-b border-line py-3 font-bold text-primary">{source.title} ↗</a>)}
        {!selected.sourceMaterials?.length && <p className="text-sm text-ink-2">Belum ada tautan referensi untuk materi ini.</p>}
        <Link href={materialHref(material)} className="mt-3 inline-block font-bold text-primary">Buka materi →</Link>
      </Panel>;
      break;
    case 'paket':
      content = <Panel title="Paket SKD CPNS"><div className="overflow-x-auto"><table className="w-full text-left text-sm">
        <thead><tr className="border-b border-line"><th>Paket</th><th>Soal</th><th>Menit</th></tr></thead>
        <tbody>{(['full', 'mini', 'twk', 'tiu', 'tkp'] as const).map((key) => {
          const p = TRYOUT_MODE_INFO[key];
          return <tr key={key} className="border-b border-line"><td className="py-3 font-bold">{p.label}</td><td>{p.composition.TOTAL}</td><td>{p.durationSeconds / 60}</td></tr>;
        })}</tbody></table></div><div className="mt-4"><ActionLink href="/?view=tryout">Pilih Paket</ActionLink></div></Panel>;
      break;
    case 'ulang': case 'notifikasi':
      content = <><Panel title={active.id === 'ulang' ? 'Jadwal pengulangan' : 'Pengingat belajar'}>
        {local.queue.length ? [...local.queue].sort((a, b) => a.dueAt - b.dueAt).slice(0, 100).map((q) =>
          <div key={q.questionId} className="flex justify-between gap-2 border-b border-line py-2 text-sm">
            <strong>{q.questionId}</strong><span>{new Date(q.dueAt).toLocaleDateString('id-ID')}</span></div>)
          : <p className="text-sm text-ink-2">Belum ada jadwal pengulangan.</p>}
        <div className="mt-3"><ActionLink href="/?view=study">Buka Ruang Belajar</ActionLink></div>
      </Panel>{active.id === 'notifikasi' && planList}</>;
      break;
    case 'luring':
      content = <Panel title="Paket belajar offline"><p className="mb-3 text-sm">Pengunduhan paket tersedia di direktori belajar pada bagian Paket soal offline.</p>
        <ActionLink href="/?view=study">Kelola Paket</ActionLink></Panel>;
      break;
    case 'latihan':
      content = <LocalPractice />;
      break;
    case 'ringkasan':
      content = <Panel title="Aktivitas terakhir">
        {data.lastPractice ? <p className="text-sm">{data.lastPractice.perfect} / {data.lastPractice.total} tepat · {new Date(data.lastPractice.date).toLocaleDateString('id-ID')}</p>
          : <p className="text-sm">Belum ada sesi latihan mandiri tersimpan.</p>}
        <div className="mt-3"><ActionLink href="/pusat-belajar?bagian=latihan">Lanjut Latihan</ActionLink></div></Panel>;
      break;
    case 'laporan':
      content = <div className="space-y-4"><Panel title="Buat laporan lokal"><form className="space-y-3" onSubmit={(e) => {
        e.preventDefault();
        if (!questionId.trim() || !reason.trim()) return;
        save({ ...data, reports: [...data.reports, { id: crypto.randomUUID(), questionId: questionId.trim(), reason: reason.trim(), date: new Date().toISOString() }] });
        setQuestionId(''); setReason('');
      }}>
        <input className={inputClass} required value={questionId} onChange={(e) => setQuestionId(e.target.value)} placeholder="ID soal" aria-label="ID soal" />
        <textarea className={inputClass} required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Jelaskan masalah soal" aria-label="Masalah soal" rows={4} />
        <button className={buttonClass} type="submit">Simpan Laporan</button>
      </form></Panel><Panel title="Laporan tersimpan">
        {data.reports.map((r) => <p key={r.id} className="border-b border-line py-2 text-sm"><strong>{r.questionId}</strong> · {r.reason}</p>)}
        <button type="button" disabled={!data.reports.length} className={buttonClass + ' mt-3 disabled:opacity-50'}
          onClick={() => downloadWorkspaceFile('laporan-soal.json', JSON.stringify(data.reports, null, 2), 'application/json')}>
          <Download size={16} /> Unduh Laporan</button>
      </Panel></div>;
      break;
    case 'desain':
      content = <Panel title="Warna dan komponen"><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[['Utama', '#2966ff'], ['Sekunder', '#ffd447'], ['Aksen', '#ff765f'], ['Latar', '#fff8e7'], ['Teks', '#172033'], ['Berhasil', '#75ddb0']].map(([label, color]) =>
          <div key={label} className="overflow-hidden rounded-md border border-[#172033]"><div className="h-16" style={{ backgroundColor: color }} />
            <p className="p-2 text-xs font-bold">{label} · {color}</p></div>)}
      </div><h3 className="mt-5 font-display text-2xl font-bold">Tipografi Judul</h3>
        <p className="mt-2 text-sm">Teks isi menggunakan Plus Jakarta Sans. Label menggunakan huruf monospace.</p>
        <div className="mt-4 flex gap-2"><Link href="/?view=study" className={buttonClass}><BookOpen size={16} /> Contoh Tombol</Link></div>
      </Panel>;
      break;
  }
  return <WorkspaceFrame title="Pusat Belajar" description={active.description} items={[...sections]} active={active.id} basePath="/pusat-belajar">
    <div className="mb-4 flex flex-wrap gap-3">
      <Link href="/pengenalan" className="text-sm font-bold text-primary underline">Atur target belajar</Link>
    </div>
    {notice && <p role="status" className="mb-3 rounded border border-line bg-surface px-3 py-2 text-sm">{notice}</p>}
    {content}
  </WorkspaceFrame>;
}
