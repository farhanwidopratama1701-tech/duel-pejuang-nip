'use client';

import { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, CheckCircle2, Layers } from 'lucide-react';
import { playSound } from '@/lib/soundEffects';

interface CompetencyModule {
  id: string;
  number: string;
  title: string;
  timestamp: string;
  summary: string;
  points: string[];
}

const PRAKOM_MODULES: CompetencyModule[] = [
  {
    id: 'it-enterprise',
    number: '01',
    title: 'IT Enterprise',
    timestamp: '01:01',
    summary: 'Tata kelola TI (IT Governance), keselarasan strategi bisnis, dan Enterprise Architecture.',
    points: [
      'Memahami konsep dasar dan kerangka kerja IT governance (seperti COBIT).',
      'Mampu menyelaraskan strategi TI dengan tujuan bisnis (IT alignment).',
      'Menguasai konsep enterprise architecture (EA / TOGAF) dan penerapannya.',
      'Menjelaskan pentingnya transformasi digital dalam mendukung efisiensi organisasi.',
      'Mengidentifikasi kebutuhan dan manfaat teknologi dalam mendukung operasional organisasi.',
    ],
  },
  {
    id: 'manajemen-layanan-ti',
    number: '02',
    title: 'Manajemen Layanan TI',
    timestamp: '01:44',
    summary: 'Kerangka kerja ITIL, SLA/OLA, service desk, dan siklus hidup layanan TI.',
    points: [
      'Memahami prinsip dan kerangka kerja ITIL (Information Technology Infrastructure Library).',
      'Mampu mengelola siklus hidup layanan TI (insiden, masalah, dan perubahan).',
      'Menjelaskan dan menerapkan SLA (Service Level Agreement) serta OLA (Operational Level Agreement).',
      'Memahami konsep service desk dan perannya dalam mendukung layanan TI.',
      'Mengidentifikasi indikator kinerja layanan / KPI dalam teknologi informasi.',
    ],
  },
  {
    id: 'pengelolaan-data',
    number: '03',
    title: 'Pengelolaan Data',
    timestamp: '02:40',
    summary: 'Data governance, DBMS, kualitas & keamanan data, data warehouse, dan big data.',
    points: [
      'Menguasai prinsip manajemen data (integritas, kualitas, dan keamanan data).',
      'Memahami konsep data governance dan pengelolaannya dalam organisasi.',
      'Mampu menggunakan DBMS (Database Management System) untuk mengelola data organisasi.',
      'Menjelaskan peran data warehousing dan big data dalam analisis data organisasi.',
      'Mampu menerapkan standar dan kebijakan pengelolaan data untuk mendukung pengambilan keputusan.',
    ],
  },
  {
    id: 'manajemen-risiko-ti',
    number: '04',
    title: 'Manajemen Risiko TI',
    timestamp: '03:22',
    summary: 'Analisis risiko kualitatif/kuantitatif, mitigasi, COBIT/ISO 27001, dan audit TI.',
    points: [
      'Memahami jenis risiko TI (keamanan, operasional, dan kepatuhan).',
      'Mampu melakukan analisis risiko TI secara kualitatif dan kuantitatif.',
      'Mengidentifikasi risiko inherent dan residual dalam pengelolaan TI.',
      'Menyusun rencana mitigasi risiko sesuai kerangka kerja (seperti COBIT atau ISO 27001).',
      'Menjelaskan pentingnya audit TI dalam mendukung manajemen risiko.',
    ],
  },
  {
    id: 'infrastruktur-ti',
    number: '05',
    title: 'Infrastruktur TI',
    timestamp: '04:04',
    summary: 'Hardware, software, jaringan, virtualisasi, cloud computing, dan teknologi terkini.',
    points: [
      'Memahami komponen utama infrastruktur TI (hardware, software, dan jaringan).',
      'Menguasai konsep virtualisasi dan cloud computing.',
      'Menjelaskan pentingnya perencanaan kapasitas dan pemantauan performa sistem.',
      'Mampu merancang topologi jaringan yang efisien dan aman.',
      'Mengidentifikasi teknologi terkini seperti SDN, IoT, dan edge computing.',
    ],
  },
  {
    id: 'sistem-informasi-multimedia',
    number: '06',
    title: 'Sistem Informasi & Multimedia',
    timestamp: '04:48',
    summary: 'SDLC, pengembangan sistem web/mobile, dan teknologi multimedia.',
    points: [
      'Memahami konsep dasar sistem informasi dan perannya dalam proses bisnis.',
      'Menguasai pengembangan dan implementasi sistem berbasis multimedia.',
      'Menjelaskan siklus hidup pengembangan sistem / SDLC (System Development Life Cycle).',
      'Mengidentifikasi alat dan teknologi multimedia untuk efisiensi operasional.',
      'Mampu merancang dan mengelola sistem informasi berbasis web atau aplikasi mobile.',
    ],
  },
];

export default function IritTechModules() {
  const [openId, setOpenId] = useState<string>('it-enterprise');

  return (
    <section className="rounded-[20px] border border-primary/25 bg-primary-soft/35 p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-primary text-on-primary flex items-center justify-center flex-shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[10px] font-display font-black uppercase tracking-wider text-on-primary-soft">
              Modul Indikator Kompetensi · SKB Prakom
            </p>
            <h2 className="font-display font-black text-sm sm:text-base text-ink leading-tight">
              6 Materi Pokok Pranata Komputer (Irit Tech ID)
            </h2>
          </div>
        </div>
        <span className="text-[11px] font-bold text-on-primary-soft bg-surface border border-primary/20 px-2.5 py-1 rounded-full">
          Pelajari dulu sebelum latihan
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2">
        {PRAKOM_MODULES.map((mod) => {
          const isOpen = openId === mod.id;
          return (
            <div
              key={mod.id}
              className="rounded-2xl border border-line bg-surface overflow-hidden transition-colors"
            >
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  setOpenId(isOpen ? '' : mod.id);
                }}
                className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left hover:bg-surface-2/60 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-primary-soft text-on-primary-soft font-display font-black text-xs flex items-center justify-center flex-shrink-0">
                    {mod.number}
                  </span>
                  <div className="min-w-0">
                    <p className="font-display font-extrabold text-sm text-ink truncate">
                      {mod.title}
                    </p>
                    <p className="text-[11px] text-ink-2 line-clamp-1">{mod.summary}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="hidden sm:inline text-[10px] font-mono text-ink-2 bg-surface-2 px-2 py-0.5 rounded">
                    {mod.timestamp}
                  </span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-ink-2" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-ink-2" />
                  )}
                </div>
              </button>

              {isOpen && (
                <div className="px-4 pb-3.5 pt-1 border-t border-line bg-background/60">
                  <p className="text-[11px] font-bold text-ink-2 mb-2 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-primary" />
                    Poin yang wajib dikuasai:
                  </p>
                  <ul className="flex flex-col gap-1.5">
                    {mod.points.map((pt, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-ink leading-relaxed">
                        <CheckCircle2 className="w-3.5 h-3.5 text-success mt-0.5 flex-shrink-0" />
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
  );
}
