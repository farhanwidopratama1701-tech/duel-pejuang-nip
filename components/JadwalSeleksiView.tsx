'use client';

import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  DOKUMEN_WAJIB_DISIAPKAN,
  INSTANSI_PUSAT_CPNS_2026,
  JADWAL_SELEKSI_CPNS_2026,
  JADWAL_SOURCE,
  KEPMENPANRB_674_2026,
  PERSYARATAN_UMUM_PELAMAR,
  getJadwalStatus,
  type JadwalStatus,
} from '@/lib/jadwalCpns2026';
import { playSound } from '@/lib/soundEffects';

interface JadwalSeleksiViewProps {
  onBack: () => void;
}

type FilterKey = 'all' | 'berlangsung' | 'akan-datang' | 'selesai' | 'skd' | 'skb' | 'instansi' | 'aturan';

export default function JadwalSeleksiView({ onBack }: JadwalSeleksiViewProps) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [instansiQuery, setInstansiQuery] = useState('');
  const [openDetailId, setOpenDetailId] = useState<string>('kuota-pusat-daerah');

  const { enriched, selesaiCount, berlangsungCount, nextSkdHint } = useMemo(() => {
    const now = new Date();
    const list = JADWAL_SELEKSI_CPNS_2026.map((item) => ({
      item,
      ...getJadwalStatus(item, now),
    }));
    const skdItem = list.find((x) => x.item.no === 11);
    return {
      enriched: list,
      selesaiCount: list.filter((x) => x.status === 'selesai').length,
      berlangsungCount: list.filter((x) => x.status === 'berlangsung').length,
      nextSkdHint: skdItem?.daysHint ?? '',
    };
  }, []);

  const visibleItems = useMemo(() => {
    if (filter === 'all') return enriched;
    if (filter === 'skd' || filter === 'skb') {
      return enriched.filter((x) => x.item.phase === filter);
    }
    if (filter === 'instansi' || filter === 'aturan') return [];
    return enriched.filter((x) => x.status === (filter as JadwalStatus));
  }, [enriched, filter]);

  const filteredInstansi = useMemo(() => {
    const q = instansiQuery.trim().toLowerCase();
    if (!q) return INSTANSI_PUSAT_CPNS_2026;
    return INSTANSI_PUSAT_CPNS_2026.filter((name) => name.toLowerCase().includes(q));
  }, [instansiQuery]);

  const filterTabs: { key: FilterKey; label: string }[] = [
    { key: 'all', label: `Semua (${enriched.length})` },
    { key: 'berlangsung', label: `Berlangsung (${berlangsungCount})` },
    { key: 'akan-datang', label: 'Akan Datang' },
    { key: 'skd', label: 'SKD' },
    { key: 'skb', label: 'SKB' },
    { key: 'selesai', label: `Selesai (${selesaiCount})` },
    { key: 'instansi', label: `Instansi (${INSTANSI_PUSAT_CPNS_2026.length})` },
    { key: 'aturan', label: 'Aturan & Ambang Batas' },
  ];

  return (
    <div className="flex flex-col gap-4 p-4 pb-6 md:p-6 bg-background md:bg-surface md:rounded-[24px] md:border md:border-line">
      {/* Header */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              onBack();
            }}
            aria-label="Kembali"
            className="w-10 h-10 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-ink hover:bg-primary-soft cursor-pointer flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-soft border border-primary/20 text-on-primary-soft text-[11px] font-bold">
            <CalendarCheck className="w-3.5 h-3.5" />
            Jadwal Resmi BKN
          </span>
        </div>

        <div className="mt-1">
          <h1 className="font-display font-black text-2xl sm:text-3xl text-ink tracking-tight leading-tight">
            Jadwal Seleksi <span className="text-primary">CPNS 2026</span>
          </h1>
          <p className="text-xs sm:text-sm text-ink-2 mt-1">
            Sumber: Surat BKN No. <span className="font-mono font-semibold text-ink">{JADWAL_SOURCE.nomorSurat}</span>{' '}
            tanggal {JADWAL_SOURCE.tanggalSurat}.
          </p>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Selesai</p>
          <p className="font-display font-black text-xl text-emerald-900 tabular-nums mt-0.5">
            {selesaiCount}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Berlangsung</p>
          <p className="font-display font-black text-xl text-amber-900 tabular-nums mt-0.5">
            {berlangsungCount}
          </p>
        </div>
        <div className="rounded-2xl border border-sky-200 bg-sky-50/80 px-3.5 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">Pelaksanaan SKD</p>
          <p className="font-display font-black text-lg text-sky-900 tabular-nums mt-0.5">
            {nextSkdHint || '2 Feb 2027'}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface-2/70 px-3.5 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-ink-2">Instansi Pusat</p>
          <p className="font-display font-black text-xl text-ink tabular-nums mt-0.5">
            {INSTANSI_PUSAT_CPNS_2026.length}
          </p>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {filterTabs.map((tab) => {
          const active = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                playSound('click');
                setFilter(tab.key);
              }}
              className={`min-h-[34px] px-3 py-1.5 rounded-full text-xs font-display font-bold border transition-colors cursor-pointer ${
                active
                  ? 'bg-primary text-on-primary border-primary shadow-sm'
                  : 'bg-surface border-line text-ink-2 hover:bg-surface-2 hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Timeline List, 24 Instansi Pusat, OR KepmenPANRB 674/2026 Rules */}
      {filter === 'aturan' ? (
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl border border-primary/25 bg-primary-soft/45 px-4 py-3 flex items-start gap-3">
            <Scale className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="font-display font-black text-sm text-ink">
                KepmenPANRB Nomor {KEPMENPANRB_674_2026.nomor}
              </p>
              <p className="text-xs text-ink-2 mt-0.5 leading-relaxed">
                {KEPMENPANRB_674_2026.judul} · Ditetapkan {KEPMENPANRB_674_2026.tanggal} oleh{' '}
                {KEPMENPANRB_674_2026.menteri}.
              </p>
            </div>
          </div>

          {/* Ambang Batas SKD */}
          <section className="flex flex-col gap-2">
            <h2 className="font-display font-black text-base text-ink flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-primary" />
              Nilai Ambang Batas SKD 2026
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {KEPMENPANRB_674_2026.ambangBatas.map((row) => {
                const toneClass =
                  row.tone === 'primary'
                    ? 'border-sky-200 bg-sky-50/75'
                    : row.tone === 'amber'
                      ? 'border-amber-200 bg-amber-50/75'
                      : row.tone === 'emerald'
                        ? 'border-emerald-200 bg-emerald-50/75'
                        : 'border-line bg-surface-2/70';
                return (
                  <div key={row.jalur} className={`rounded-2xl border p-3.5 ${toneClass}`}>
                    <p className="text-xs font-bold text-ink-2 uppercase tracking-wider">{row.jalur}</p>
                    <p className="font-display font-black text-base text-ink mt-1 tabular-nums">
                      {row.aturan}
                    </p>
                    <p className="text-[11px] text-ink-2 mt-1 leading-snug">{row.catatan}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Ketentuan SKD & SKB */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <section className="rounded-2xl border border-line bg-surface p-4 flex flex-col gap-2.5">
              <h2 className="font-display font-black text-sm text-ink">Ketentuan SKD (CAT BKN)</h2>
              <div className="flex flex-col divide-y divide-line">
                {KEPMENPANRB_674_2026.ketentuanSkd.map((item) => (
                  <div key={item.label} className="py-2 flex items-start justify-between gap-3 text-xs">
                    <span className="text-ink-2 font-medium">{item.label}</span>
                    <span className="text-ink font-bold text-right">{item.value}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-line bg-surface p-4 flex flex-col gap-2.5">
              <h2 className="font-display font-black text-sm text-ink">Ketentuan SKB (CAT BKN)</h2>
              <div className="flex flex-col divide-y divide-line">
                {KEPMENPANRB_674_2026.ketentuanSkb.map((item) => (
                  <div key={item.label} className="py-2 flex items-start justify-between gap-3 text-xs">
                    <span className="text-ink-2 font-medium">{item.label}</span>
                    <span className="text-ink font-bold text-right">{item.value}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Kisi-kisi Materi SKD 2026 */}
          <section className="flex flex-col gap-2">
            <h2 className="font-display font-black text-base text-ink flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              Cakupan Materi Resmi SKD 2026
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {KEPMENPANRB_674_2026.materiSkd2026.map((group) => (
                <div key={group.pilar} className="rounded-2xl border border-line bg-surface p-3.5">
                  <p className="font-display font-black text-sm text-primary mb-2">{group.pilar}</p>
                  <ul className="flex flex-col gap-1.5">
                    {group.items.map((pt) => (
                      <li key={pt} className="flex items-start gap-2 text-xs text-ink leading-snug">
                        <CheckCircle2 className="w-3.5 h-3.5 text-success mt-0.5 flex-shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          {/* Nilai SKD 2024 & Syarat Penting */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 flex flex-col gap-2">
              <h2 className="font-display font-black text-sm text-amber-900">
                Ketentuan Pakai Nilai SKD 2024
              </h2>
              <ul className="flex flex-col gap-1.5">
                {KEPMENPANRB_674_2026.skd2024Rules.map((rule) => (
                  <li key={rule} className="flex items-start gap-2 text-xs text-amber-950/90 leading-snug">
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-700 mt-0.5 flex-shrink-0" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border border-line bg-surface p-4 flex flex-col gap-2">
              <h2 className="font-display font-black text-sm text-ink">
                Ringkasan Syarat Pelamaran
              </h2>
              <ul className="flex flex-col gap-1.5">
                {KEPMENPANRB_674_2026.syaratPenting.map((rule) => (
                  <li key={rule} className="flex items-start gap-2 text-xs text-ink leading-snug">
                    <CheckCircle2 className="w-3.5 h-3.5 text-primary mt-0.5 flex-shrink-0" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Detail Tambahan KepmenPANRB 674/2026 (Accordion) */}
          <section className="flex flex-col gap-2">
            <h2 className="font-display font-black text-base text-ink flex items-center gap-2">
              <Scale className="w-4 h-4 text-primary" />
              Detail Lengkap KepmenPANRB 674/2026
            </h2>
            <div className="flex flex-col gap-2">
              {KEPMENPANRB_674_2026.detailTambahan.map((sec) => {
                const isOpen = openDetailId === sec.id;
                return (
                  <div
                    key={sec.id}
                    className="rounded-2xl border border-line bg-surface overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => {
                        playSound('click');
                        setOpenDetailId(isOpen ? '' : sec.id);
                      }}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-surface-2/60 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="font-display font-extrabold text-sm text-ink leading-snug">
                          {sec.title}
                        </p>
                        <p className="text-[11px] text-ink-2 mt-0.5">{sec.subtitle}</p>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-ink-2 flex-shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-ink-2 flex-shrink-0" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-3.5 pt-2 border-t border-line bg-background/50">
                        <ul className="flex flex-col gap-1.5">
                          {sec.points.map((pt) => (
                            <li key={pt} className="flex items-start gap-2 text-xs text-ink leading-relaxed">
                              <CheckCircle2 className="w-3.5 h-3.5 text-primary mt-0.5 flex-shrink-0" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Persyaratan Umum Pelamar (PNS & PPPK) */}
          <section className="rounded-2xl border border-line bg-surface p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-primary flex-shrink-0" />
              <h2 className="font-display font-black text-base text-ink">
                Persyaratan Umum Pelamar (PNS &amp; PPPK)
              </h2>
            </div>
            <p className="text-xs text-ink-2 leading-relaxed">
              <span className="font-bold text-ink">(1)</span> {PERSYARATAN_UMUM_PELAMAR.ayat1Intro}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {PERSYARATAN_UMUM_PELAMAR.ayat1Items.map((item) => (
                <div
                  key={item.key}
                  className="flex items-start gap-2.5 rounded-xl border border-line/80 bg-surface-2/40 px-3 py-2 text-xs text-ink leading-relaxed"
                >
                  <span className="w-5 h-5 rounded-md bg-primary-soft text-on-primary-soft font-mono font-bold text-[11px] flex items-center justify-center flex-shrink-0 mt-0.5">
                    {item.key}
                  </span>
                  <span>{item.text}</span>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-1.5 pt-2 border-t border-line">
              {PERSYARATAN_UMUM_PELAMAR.ayatLain.map((row) => (
                <p key={row.no} className="text-xs text-ink-2 leading-relaxed">
                  <span className="font-bold text-ink">{row.no}</span> {row.text}
                </p>
              ))}
            </div>
          </section>

          {/* Dokumen Wajib Disiapkan */}
          <section className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-black text-base text-ink flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" />
                Dokumen Wajib Disiapkan
              </h2>
              <span className="text-[11px] font-bold text-ink-2">
                {DOKUMEN_WAJIB_DISIAPKAN.filter((d) => d.wajib).length} wajib ·{' '}
                {DOKUMEN_WAJIB_DISIAPKAN.filter((d) => !d.wajib).length} pendukung
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {DOKUMEN_WAJIB_DISIAPKAN.map((doc) => (
                <div
                  key={doc.id}
                  className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-2 ${
                    doc.wajib ? 'border-line bg-surface' : 'border-dashed border-line bg-surface-2/40'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="font-display font-extrabold text-sm text-ink leading-snug">
                        {doc.nama}
                      </p>
                      <span
                        className={`text-[10px] font-display font-black uppercase tracking-wider px-2 py-0.5 rounded-full flex-shrink-0 ${
                          doc.wajib
                            ? 'bg-primary-soft text-on-primary-soft'
                            : 'bg-surface-2 text-ink-2'
                        }`}
                      >
                        {doc.wajib ? 'Wajib' : 'Jika diminta'}
                      </span>
                    </div>
                    <p className="text-xs text-ink-2 mt-1 leading-relaxed">{doc.keterangan}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-line/70">
                    <span className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200/80 text-sky-800 font-mono text-[10px] font-bold">
                      {doc.format}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-surface-2 border border-line text-ink-2 font-mono text-[10px] font-semibold">
                      {doc.maxSize}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : filter === 'instansi' ? (
        <div className="flex flex-col gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-ink-2 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={instansiQuery}
              onChange={(e) => setInstansiQuery(e.target.value)}
              placeholder="Cari kementerian, lembaga, atau badan..."
              className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-2xl border border-line bg-surface text-sm text-ink placeholder:text-ink-2 focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {filteredInstansi.map((name) => {
              const originalIndex = INSTANSI_PUSAT_CPNS_2026.indexOf(name) + 1;
              return (
                <div
                  key={name}
                  className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-3"
                >
                  <span className="w-8 h-8 rounded-xl bg-primary-soft text-on-primary-soft font-display font-black text-xs flex items-center justify-center flex-shrink-0 tabular-nums">
                    {originalIndex}
                  </span>
                  <div className="min-w-0 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-ink-2 flex-shrink-0" />
                    <span className="text-xs sm:text-sm font-semibold text-ink leading-snug">
                      {name}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {visibleItems.map(({ item, status, daysHint }) => {
            const rowClass =
              status === 'selesai'
                ? 'bg-emerald-50/75 border-emerald-200/90'
                : status === 'berlangsung'
                  ? 'bg-amber-50/85 border-amber-200'
                  : 'bg-surface border-line hover:border-primary/35';

            const datePillClass =
              status === 'selesai'
                ? 'bg-emerald-100/80 text-emerald-800 border-emerald-200/80'
                : status === 'berlangsung'
                  ? 'bg-white text-amber-800 border-amber-200 shadow-xs'
                  : 'bg-sky-50 text-sky-700 border-sky-200/70';

            const statusBadge =
              status === 'selesai' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-display font-black uppercase tracking-wider">
                  <CheckCircle2 className="w-3 h-3" />
                  Selesai
                </span>
              ) : status === 'berlangsung' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-display font-black uppercase tracking-wider">
                  <Clock className="w-3 h-3" />
                  Berlangsung · {daysHint}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-2 text-ink-2 text-[10px] font-mono font-bold">
                  {daysHint}
                </span>
              );

            return (
              <div
                key={item.no}
                className={`rounded-2xl border px-3.5 py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 transition-colors ${rowClass}`}
              >
                <div className="flex items-center gap-2 sm:w-[245px] flex-shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-bold tabular-nums ${datePillClass}`}
                  >
                    <Calendar className="w-3 h-3 flex-shrink-0" />
                    {item.jadwalLabel}
                  </span>
                </div>

                <div className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="text-[11px] font-mono font-bold text-ink-2 flex-shrink-0">
                      {String(item.no).padStart(2, '0')}
                    </span>
                    <p
                      className={`text-sm leading-snug ${
                        status === 'selesai'
                          ? 'text-emerald-900/80 font-medium'
                          : 'text-ink font-bold'
                      }`}
                    >
                      {item.kegiatan}
                    </p>
                  </div>
                  {statusBadge}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer note */}
      <div className="rounded-2xl border border-line bg-surface-2/60 px-4 py-3 text-[11px] text-ink-2 leading-relaxed">
        <p className="font-bold text-ink">Catatan Resmi</p>
        <p className="mt-0.5">
          Berdasarkan {JADWAL_SOURCE.dasarHukum} dan lampiran Surat Dinas BKN No. {JADWAL_SOURCE.nomorSurat}{' '}
          (ditandatangani secara elektronik oleh {JADWAL_SOURCE.kepalaBkn}). Jadwal dapat berubah sewaktu-waktu
          mengikuti pengumuman resmi BKN di <span className="font-semibold text-ink">bkn.go.id</span> /{' '}
          <span className="font-semibold text-ink">sscasn.bkn.go.id</span>.
        </p>
      </div>
    </div>
  );
}
