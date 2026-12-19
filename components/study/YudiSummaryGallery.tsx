'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  ExternalLink,
  Image as ImageIcon,
  X,
  ChevronLeft,
  ChevronRight,
  Download,
} from 'lucide-react';
import {
  YUDI_KISI_KISI_PDF,
  YUDI_SUMMARY_ITEMS,
  type YudiSummaryItem,
} from '@/lib/yudiSummaries';

type FilterCat = 'ALL' | 'TWK' | 'TIU' | 'TKP';

const CAT_BADGE: Record<YudiSummaryItem['kategori'], string> = {
  TWK: 'bg-primary-soft text-on-primary-soft',
  TIU: 'bg-warning-soft text-on-warning-soft',
  TKP: 'bg-success-soft text-on-success-soft',
};

export default function YudiSummaryGallery() {
  const [filter, setFilter] = useState<FilterCat>('ALL');
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const filtered =
    filter === 'ALL'
      ? YUDI_SUMMARY_ITEMS
      : YUDI_SUMMARY_ITEMS.filter((item) => item.kategori === filter);

  const activeItem = activeIdx !== null ? filtered[activeIdx] ?? null : null;

  const counts = {
    ALL: YUDI_SUMMARY_ITEMS.length,
    TWK: YUDI_SUMMARY_ITEMS.filter((i) => i.kategori === 'TWK').length,
    TIU: YUDI_SUMMARY_ITEMS.filter((i) => i.kategori === 'TIU').length,
    TKP: YUDI_SUMMARY_ITEMS.filter((i) => i.kategori === 'TKP').length,
  };

  return (
    <section className="flex flex-col gap-4 pt-4 border-t border-line">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-2xl bg-primary-soft text-on-primary-soft flex items-center justify-center shrink-0">
            <ImageIcon className="w-4 h-4" />
          </span>
          <div>
            <h2 className="font-display font-bold text-base sm:text-lg text-ink leading-tight">
              Rangkuman Visual &amp; Kisi-Kisi
            </h2>
            <p className="text-xs text-ink-2">
              {YUDI_SUMMARY_ITEMS.length} lembar infografis SKD &amp; 1 dokumen PDF kisi-kisi resmi
            </p>
          </div>
        </div>

        <a
          href={YUDI_KISI_KISI_PDF}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-full bg-primary hover:bg-inverse text-on-primary text-xs font-semibold transition-colors"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Kisi-Kisi SKD 2024 (PDF)</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* Filter pills */}
      <div className="flex items-center gap-2 flex-wrap">
        {(['ALL', 'TWK', 'TIU', 'TKP'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setFilter(cat);
              setActiveIdx(null);
            }}
            className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
              filter === cat
                ? 'bg-primary-soft border-primary/40 text-on-primary-soft'
                : 'bg-surface border-line text-ink-2 hover:bg-surface-2 hover:text-ink'
            }`}
          >
            {cat === 'ALL' ? 'Semua' : cat} ({counts[cat]})
          </button>
        ))}
      </div>

      {/* Gallery Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {filtered.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveIdx(idx)}
            className="group text-left bg-surface border border-line hover:border-primary/50 rounded-[18px] overflow-hidden flex flex-col transition-colors cursor-pointer"
          >
            <div className="relative aspect-[3/4] w-full bg-surface-2 overflow-hidden">
              <img
                src={item.src}
                alt={`Rangkuman ${item.kategori} - ${item.title}`}
                loading="lazy"
                className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-200"
              />
              <span
                className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-semibold ${CAT_BADGE[item.kategori]}`}
              >
                {item.kategori}
              </span>
            </div>
            <div className="p-2.5 sm:p-3">
              <p className="text-xs font-semibold text-ink line-clamp-2 leading-snug">
                {item.title}
              </p>
            </div>
          </button>
        ))}
      </div>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {activeItem && activeIdx !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveIdx(null)}
            className="fixed inset-0 z-tooltip bg-inverse/80 backdrop-blur-sm p-3 sm:p-6 flex items-center justify-center"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={`Rangkuman ${activeItem.title}`}
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[92dvh] bg-surface border border-line rounded-[24px] overflow-hidden flex flex-col shadow-2xl"
            >
              {/* Modal header */}
              <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-line flex-shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold flex-shrink-0 ${CAT_BADGE[activeItem.kategori]}`}
                  >
                    {activeItem.kategori}
                  </span>
                  <h3 className="font-display font-bold text-sm sm:text-base text-ink truncate">
                    {activeItem.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <a
                    href={activeItem.src}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Buka gambar ukuran penuh"
                    className="w-9 h-9 rounded-full bg-surface-2 hover:bg-primary-soft text-ink flex items-center justify-center transition-colors"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setActiveIdx(null)}
                    aria-label="Tutup pratinjau"
                    className="w-9 h-9 rounded-full bg-surface-2 hover:bg-primary-soft text-ink flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable image body */}
              <div className="flex-1 min-h-0 overflow-auto bg-background p-3 sm:p-4 flex justify-center">
                <img
                  src={activeItem.src}
                  alt={`Rangkuman ${activeItem.kategori} - ${activeItem.title}`}
                  className="max-w-full h-auto rounded-xl border border-line object-contain"
                />
              </div>

              {/* Prev / Next footer */}
              <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-line flex-shrink-0 bg-surface">
                <button
                  type="button"
                  disabled={activeIdx <= 0}
                  onClick={() => setActiveIdx(Math.max(0, activeIdx - 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-2 hover:bg-primary-soft disabled:opacity-40 text-ink text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" /> Sebelumnya
                </button>
                <span className="text-xs font-medium text-ink-2 tabular-nums">
                  {activeIdx + 1} / {filtered.length}
                </span>
                <button
                  type="button"
                  disabled={activeIdx >= filtered.length - 1}
                  onClick={() => setActiveIdx(Math.min(filtered.length - 1, activeIdx + 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary hover:bg-inverse disabled:opacity-40 text-on-primary text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  Selanjutnya <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
