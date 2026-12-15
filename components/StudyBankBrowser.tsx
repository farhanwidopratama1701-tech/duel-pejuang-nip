'use client';

import { useMemo, useRef, useState } from 'react';
import { Bookmark, BookOpen, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Lightbulb, Play, Search } from 'lucide-react';
import type { Kategori, Question } from '@/lib/types';
import { formatSubkategori, getQuestionBadgeLabel, hasWeightedOptionScores } from '@/lib/gameLogic';
import { FiguralDiagram, FiguralOptionText } from './FiguralVisual';
import {
  OPTION_KEYS,
  evaluateReviewEntry,
  parseExplanationSections,
} from '@/lib/studyReview';
import { playSound } from '@/lib/soundEffects';

interface StudyBankBrowserProps {
  questions: Question[];
  bookmarkedIds: string[];
  onToggleBookmark: (id: string) => void;
  onStartFilteredPractice: (title: string, pool: Question[]) => void;
  initialPilar?: 'ALL' | Kategori;
  hidePilarTabs?: boolean;
}

const PAGE_SIZE = 15;

const KATEGORI_BADGE: Record<Kategori, string> = {
  TWK: 'bg-sky-500/20 border-sky-400/40 text-sky-300',
  TIU: 'bg-amber-500/20 border-amber-400/40 text-amber-300',
  TKP: 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300',
};

export default function StudyBankBrowser({
  questions,
  bookmarkedIds,
  onToggleBookmark,
  onStartFilteredPractice,
  initialPilar = 'ALL',
  hidePilarTabs = false,
}: StudyBankBrowserProps) {
  const [pilar, setPilar] = useState<'ALL' | Kategori>(initialPilar);
  const [topic, setTopic] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const sectionTopRef = useRef<HTMLDivElement>(null);

  const availableTopics = useMemo(() => {
    const map = new Map<string, string>();
    for (const q of questions) {
      if (pilar !== 'ALL' && q.kategori !== pilar) continue;
      const label = formatSubkategori(q.subkategori) || q.kategori;
      const key = `${q.kategori}::${label}`;
      if (!map.has(key)) {
        map.set(key, pilar === 'ALL' ? `${q.kategori} · ${label}` : label);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1], 'id'));
  }, [questions, pilar]);

  const effectiveTopic = availableTopics.some(([k]) => k === topic) ? topic : 'ALL';

  const filtered = useMemo(() => {
    const qLower = query.trim().toLowerCase();
    return questions.filter((q) => {
      if (pilar !== 'ALL' && q.kategori !== pilar) return false;
      if (effectiveTopic !== 'ALL') {
        const key = `${q.kategori}::${formatSubkategori(q.subkategori) || q.kategori}`;
        if (key !== effectiveTopic) return false;
      }
      if (qLower) {
        const optText = Object.values(q.pilihan ?? {}).join(' ');
        const hay = `${q.id} ${q.pertanyaan} ${formatSubkategori(q.subkategori)} ${optText} ${q.pembahasan}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [questions, pilar, effectiveTopic, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const goPage = (nextPage: number) => {
    playSound('click');
    setPage(nextPage);
    sectionTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const practiceTitle =
    effectiveTopic !== 'ALL'
      ? `Bank Soal · ${availableTopics.find(([k]) => k === effectiveTopic)?.[1] ?? effectiveTopic}`
      : pilar === 'ALL'
        ? 'Latihan Santai · Bank Soal Campuran'
        : `Latihan Santai · ${pilar}`;

  return (
    <div ref={sectionTopRef} className="scroll-mt-4 rounded-2xl border border-slate-800 bg-[#131c31] p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <p className="font-display font-black text-sm text-white flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-sky-400" />
            Jelajahi Bank Soal &amp; Pembahasan
          </p>
          <p className="text-xs text-slate-400 mt-0.5">
            Cari, baca pembahasan santai, dan tandai soal dari total {questions.length.toLocaleString('id-ID')} soal aktif.
          </p>
        </div>
        <span className="text-[11px] font-black px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-400/35 text-sky-300 tabular-nums">
          {filtered.length.toLocaleString('id-ID')} soal cocok
        </span>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2">
        {!hidePilarTabs && (
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'TWK', 'TIU', 'TKP'] as const).map((kat) => (
              <button
                key={kat}
                type="button"
                onClick={() => {
                  playSound('click');
                  setPilar(kat);
                  setTopic('ALL');
                  setPage(1);
                }}
                className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-display font-black cursor-pointer transition-colors ${
                  pilar === kat
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                    : 'bg-[#0d1527] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {kat === 'ALL' ? 'Semua Pilar' : kat}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
            aria-label="Filter topik soal"
            value={effectiveTopic}
            onChange={(e) => {
              setTopic(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 rounded-xl bg-[#0d1527] border border-slate-800 focus:border-sky-400 focus:outline-none text-xs font-bold text-slate-200"
          >
            <option value="ALL">Semua Topik ({availableTopics.length})</option>
            {availableTopics.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Cari kata kunci soal/pembahasan..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#0d1527] border border-slate-800 focus:border-sky-400 focus:outline-none text-xs text-slate-200 placeholder:text-slate-500"
            />
          </div>
        </div>

        {filtered.length > 0 && (
          <button
            type="button"
            onClick={() => {
              playSound('click');
              onStartFilteredPractice(practiceTitle, filtered);
            }}
            className="w-full py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 border-b-[3px] border-emerald-700 active:border-b-0 text-white font-display font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Latih Santai {Math.min(10, filtered.length)} Soal dari Filter Ini
          </button>
        )}
      </div>

      {/* Results List */}
      {pageItems.length === 0 ? (
        <div className="rounded-xl bg-[#0d1527] border border-slate-800 py-8 px-4 text-center">
          <p className="text-xs font-bold text-slate-300">Tidak ada soal yang cocok dengan pencarianmu.</p>
          <button
            type="button"
            onClick={() => {
              setPilar('ALL');
              setTopic('ALL');
              setQuery('');
              setPage(1);
            }}
            className="mt-2.5 px-3 py-1.5 rounded-lg bg-[#18233d] border border-slate-700 text-xs font-bold text-sky-300 cursor-pointer"
          >
            Reset Filter Bank Soal
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {pageItems.map((q, idx) => {
            const globalNo = (safePage - 1) * PAGE_SIZE + idx + 1;
            const isOpen = Boolean(expandedIds[q.id]);
            const isBookmarked = bookmarkedIds.includes(q.id);
            const subLabel = formatSubkategori(q.subkategori) || q.kategori;
            const ev = isOpen
              ? evaluateReviewEntry({ uid: q.id, number: globalNo, question: q, chosen: null })
              : null;
            const sections = isOpen ? parseExplanationSections(q.pembahasan) : [];

            return (
              <div
                key={q.id}
                className="rounded-xl border border-slate-800 bg-[#0d1527] overflow-hidden"
              >
                <div className="flex items-start gap-2 p-3">
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click');
                      setExpandedIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }));
                    }}
                    className="flex-1 flex items-start gap-2.5 text-left min-w-0 cursor-pointer"
                  >
                    <span className="font-display font-black text-xs text-slate-400 tabular-nums mt-0.5 flex-shrink-0">
                      #{globalNo}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap mb-1">
                        <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded border ${KATEGORI_BADGE[q.kategori]}`}>
                          {getQuestionBadgeLabel(q)}
                        </span>
                        <span className="text-[11px] font-bold text-slate-400 truncate max-w-[200px]">
                          {subLabel}
                        </span>
                      </div>
                      <p className={`text-xs sm:text-sm font-semibold text-slate-100 leading-snug ${isOpen ? '' : 'line-clamp-2'}`}>
                        {q.pertanyaan}
                      </p>
                    </div>
                    <span className="text-slate-400 mt-0.5 flex-shrink-0">
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleBookmark(q.id)}
                    aria-label={isBookmarked ? 'Hapus bookmark soal' : 'Simpan soal sulit'}
                    className={`flex-shrink-0 p-1.5 rounded-lg border cursor-pointer ${
                      isBookmarked
                        ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                        : 'bg-[#131c31] border-slate-800 text-slate-400 hover:text-amber-300'
                    }`}
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-amber-400' : ''}`} />
                  </button>
                </div>

                {isOpen && ev && (
                  <div className="px-3 pb-3 pt-2 border-t border-slate-800/80 bg-[#0b1120] flex flex-col gap-2.5">
                    {q.imageSrc && (
                      <div className="overflow-hidden rounded-xl border border-slate-700 bg-slate-950/40">
                        <img
                          src={q.imageSrc}
                          alt={q.imageAlt || `Gambar soal ${q.id}`}
                          className="block h-auto w-full max-h-[420px] object-contain"
                          loading="lazy"
                        />
                      </div>
                    )}
                    <FiguralDiagram questionId={q.id} theme="dark" />
                    <div className="flex flex-col gap-1">
                      {OPTION_KEYS.filter((k) => Boolean(q.pilihan[k])).map((k) => {
                        const isBest = k === ev.bestKey;
                        const isWeighted = hasWeightedOptionScores(q);
                        const tkpVal = isWeighted ? (q.tkpScores?.[k] ?? 0) : null;
                        return (
                          <div
                            key={k}
                            className={`flex items-start gap-2 px-2.5 py-1.5 rounded-lg border text-xs ${
                              isBest
                                ? 'border-emerald-500/55 bg-emerald-500/12 text-emerald-100'
                                : 'border-slate-800 bg-[#131c31] text-slate-300'
                            }`}
                          >
                            <span className="font-display font-black w-4 flex-shrink-0">{k}.</span>
                            <span className="flex-1 leading-relaxed">
                              <FiguralOptionText text={q.pilihan[k]} subkategori={q.subkategori} theme="dark" />
                            </span>
                            {tkpVal !== null && (
                              <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-slate-900/80 text-slate-200 flex-shrink-0">
                                {tkpVal} poin
                              </span>
                            )}
                            {isBest && (
                              <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 flex-shrink-0">
                                {hasWeightedOptionScores(q) ? 'Terbaik' : 'Kunci'}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/30 p-2.5 flex flex-col gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-display font-extrabold text-indigo-300">
                        <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                        Pembahasan ({ev.bestKey ? (hasWeightedOptionScores(q) ? `Terbaik: ${ev.bestKey}` : `Kunci: ${ev.bestKey}`) : '-'})
                      </span>
                      {sections.map((sec, sIdx) => (
                        <div key={sIdx} className="rounded-lg bg-[#0d1527] border border-slate-800 px-2.5 py-2">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-sky-300 mb-0.5">
                            {sec.title}
                          </p>
                          <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">
                            {sec.body}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => goPage(safePage - 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0d1527] border border-slate-800 text-xs font-display font-bold text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Prev
          </button>
          <span className="text-xs font-bold text-slate-400 tabular-nums">
            Halaman {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => goPage(safePage + 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0d1527] border border-slate-800 text-xs font-display font-bold text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            Next <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
