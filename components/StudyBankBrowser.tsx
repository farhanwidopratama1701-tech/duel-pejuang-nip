'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import {
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Lightbulb,
  Play,
  Search,
} from 'lucide-react';
import type { Kategori, Question } from '@/lib/types';
import { formatSubkategori, getQuestionBadgeLabel, hasWeightedOptionScores } from '@/lib/gameLogic';
import { FiguralDiagram, FiguralOptionText } from './FiguralVisual';
import RichMathText, { renderMathInline } from './RichMathText';
import QuestionExplanationExtras from './QuestionExplanationExtras';
import QuestionSourceStatus from './QuestionSourceStatus';
import {
  OPTION_KEYS,
  evaluateReviewEntry,
  parseExplanationSections,
} from '@/lib/studyReview';
import { playSound } from '@/lib/soundEffects';
import { browseSkd, practiceSkd, type SkdBrowseResult } from '@/lib/skdClient';

interface StudyBankBrowserProps {
  questions: Question[];
  bookmarkedIds: string[];
  onToggleBookmark: (id: string) => void;
  onStartFilteredPractice: (title: string, pool: Question[]) => void;
  initialPilar?: 'ALL' | Kategori;
  hidePilarTabs?: boolean;
  skdScope?: { source?: string; model?: string };
}

const PAGE_SIZE = 15;

const KATEGORI_BADGE: Record<Kategori, string> = {
  TWK: 'bg-primary-soft text-on-primary-soft',
  TIU: 'bg-warning-soft text-on-warning-soft',
  TKP: 'bg-success-soft text-on-success-soft',
};

const KATEGORI_CHIP_ACTIVE: Record<Kategori, string> = {
  TWK: 'bg-primary text-on-primary border-primary',
  TIU: 'bg-warning text-white border-warning',
  TKP: 'bg-success text-on-success border-success',
};

export default function StudyBankBrowser({
  questions,
  bookmarkedIds,
  onToggleBookmark,
  onStartFilteredPractice,
  initialPilar = 'ALL',
  hidePilarTabs = false,
  skdScope,
}: StudyBankBrowserProps) {
  const [pilar, setPilar] = useState<'ALL' | Kategori>(initialPilar);
  const [topic, setTopic] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const sectionTopRef = useRef<HTMLDivElement>(null);
  const [remote, setRemote] = useState<SkdBrowseResult | null>(null);
  const [remoteError, setRemoteError] = useState('');
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  const [reviewOnly, setReviewOnly] = useState(false);
  const remoteEnabled = Boolean(skdScope);
  const source = skdScope?.source;
  const model = skdScope?.model;
  useEffect(() => {
    if (!remoteEnabled) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setRemoteLoading(true);
      setRemoteError('');
      browseSkd({ kategori: pilar, source, model, topic, search: query, page, review: reviewOnly }, controller.signal)
        .then((data) => {
          if (controller.signal.aborted) return;
          setRemote(data);
          if (data.page !== page) setPage(data.page);
        })
        .catch(() => {
          if (!controller.signal.aborted) setRemoteError('Gagal memuat bank soal.');
        })
        .finally(() => {
          if (!controller.signal.aborted) setRemoteLoading(false);
        });
    }, query ? 200 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [remoteEnabled, source, model, pilar, topic, query, page, retry, reviewOnly]);

  const availableTopics = useMemo(() => {
    if (remoteEnabled) return remote?.topics ?? [];
    const map = new Map<string, { key: string; kategori: Kategori; shortLabel: string; label: string; count: number }>();
    for (const q of questions) {
      if (pilar !== 'ALL' && q.kategori !== pilar) continue;
      const shortLabel = formatSubkategori(q.subkategori) || q.kategori;
      const key = `${q.kategori}::${shortLabel}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          key,
          kategori: q.kategori,
          shortLabel,
          label: pilar === 'ALL' ? `${q.kategori} · ${shortLabel}` : shortLabel,
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label, 'id'));
  }, [questions, pilar, remoteEnabled, remote]);

  const groupedTopics = useMemo(() => {
    const groups: { kategori: Kategori; items: typeof availableTopics }[] = [];
    for (const kat of ['TWK', 'TIU', 'TKP'] as const) {
      const items = availableTopics.filter((t) => t.kategori === kat);
      if (items.length > 0) groups.push({ kategori: kat, items });
    }
    return groups;
  }, [availableTopics]);

  const effectiveTopic = availableTopics.some((t) => t.key === topic) ? topic : 'ALL';

  const filtered = useMemo(() => {
    if (remoteEnabled) return remote?.questions ?? [];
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
  }, [questions, pilar, effectiveTopic, query, remoteEnabled, remote]);

  const totalPages = remoteEnabled ? remote?.totalPages ?? 1 : Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = useMemo(() => {
    if (remoteEnabled) return remote?.questions ?? [];
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage, remoteEnabled, remote]);
  const resultCount = remoteEnabled ? remote?.total ?? 0 : filtered.length;
  const scopeCount = remoteEnabled ? availableTopics.reduce((sum, item) => sum + item.count, 0) : questions.length;

  const goPage = (nextPage: number) => {
    playSound('click');
    setPage(nextPage);
    sectionTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const selectTopic = (nextTopic: string) => {
    playSound('click');
    setTopic(nextTopic);
    setPage(1);
  };

  const activeTopicInfo = availableTopics.find((t) => t.key === effectiveTopic);
  const practiceTitle = activeTopicInfo
    ? `Bank Soal · ${activeTopicInfo.label}`
    : pilar === 'ALL'
      ? 'Latihan Santai · Bank Soal Campuran'
      : `Latihan Santai · ${pilar}`;

  return (
    <div
      ref={sectionTopRef}
      className="scroll-mt-4 rounded-[24px] border border-line bg-surface p-4 sm:p-5 flex flex-col gap-4"
    >
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <p className="font-display font-bold text-base text-ink flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-primary" />
            Jelajahi Bank Soal &amp; Pembahasan
          </p>
          <p className="text-xs text-ink-2 mt-0.5">
            Pilih subtopik di bawah untuk belajar terarah dari total {scopeCount.toLocaleString('id-ID')} soal aktif.
          </p>
        </div>
        <span className="text-xs font-semibold px-3 py-1 rounded-full bg-primary-soft text-on-primary-soft tabular-nums">
          {resultCount.toLocaleString('id-ID')} soal cocok
        </span>
      </div>

      {remoteEnabled && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button type="button" onClick={() => { setReviewOnly(false); setPage(1); setTopic('ALL'); }}
            className={reviewOnly ? 'text-ink-2' : 'font-bold text-primary'}>Soal aktif</button>
          <button type="button" onClick={() => { setReviewOnly(true); setPage(1); setTopic('ALL'); }}
            className={reviewOnly ? 'font-bold text-primary' : 'text-ink-2'}>Perlu verifikasi</button>
          {reviewOnly && <span className="text-ink-2">Pratinjau sumber, belum digunakan untuk latihan atau penilaian.</span>}
        </div>
      )}

      {/* Grouped Subtopic Chips Picker (TWK / TIU / TKP) */}
      {availableTopics.length > 1 && (
        <div className="rounded-[18px] border border-line bg-background p-3 sm:p-3.5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-semibold text-ink">
              Pilih Materi / Subtopik
            </span>
            <button
              type="button"
              onClick={() => selectTopic('ALL')}
              className={`px-3 py-1 rounded-full border text-[11px] font-semibold cursor-pointer transition-colors ${
                effectiveTopic === 'ALL'
                  ? 'bg-primary text-on-primary border-primary'
                  : 'bg-surface border-line text-ink-2 hover:bg-surface-2 hover:text-ink'
              }`}
            >
              Semua Topik ({scopeCount.toLocaleString('id-ID')})
            </button>
          </div>

          <div className="flex flex-col gap-2.5">
            {groupedTopics.map((group) => (
              <div key={group.kategori} className="flex flex-col gap-1.5">
                <span
                  className={`w-fit px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide ${KATEGORI_BADGE[group.kategori]}`}
                >
                  {group.kategori} ({group.items.reduce((sum, i) => sum + i.count, 0)})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {group.items.map((item) => {
                    const isSelected = effectiveTopic === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => selectTopic(isSelected ? 'ALL' : item.key)}
                        className={`px-3 py-1.5 rounded-full border text-xs font-medium cursor-pointer transition-colors ${
                          isSelected
                            ? KATEGORI_CHIP_ACTIVE[group.kategori]
                            : 'bg-surface border-line text-ink hover:bg-surface-2'
                        }`}
                      >
                        {item.shortLabel}{' '}
                        <span className={`tabular-nums text-[11px] ${isSelected ? 'opacity-90' : 'text-ink-2'}`}>
                          ({item.count})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Dropdown Filters */}
      <div className="flex flex-col gap-2.5">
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
                className={`px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer transition-colors ${
                  pilar === kat
                    ? 'bg-primary-soft border-primary/40 text-on-primary-soft'
                    : 'bg-surface border-line text-ink-2 hover:bg-surface-2 hover:text-ink'
                }`}
              >
                {kat === 'ALL' ? 'Semua Pilar' : kat}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <select
            aria-label="Filter topik soal"
            value={effectiveTopic}
            onChange={(e) => selectTopic(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-full bg-background border border-line focus:border-primary focus:outline-none text-xs font-semibold text-ink"
          >
            <option value="ALL">Semua Topik ({availableTopics.length})</option>
            {availableTopics.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label} ({item.count})
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-4 h-4 text-ink-2 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Cari kata kunci soal/pembahasan..."
              className="w-full pl-9 pr-3.5 py-2.5 rounded-full bg-background border border-line focus:border-primary focus:outline-none text-xs text-ink placeholder:text-ink-2/70"
            />
          </div>
        </div>

        {resultCount > 0 && !(remoteEnabled && reviewOnly) && (
          <button
            type="button"
            onClick={() => {
              playSound('click');
              if (remoteEnabled) {
                void practiceSkd({ kategori: pilar, source, model, topic: effectiveTopic, search: query })
                  .then((items) => onStartFilteredPractice(practiceTitle, items))
                  .catch(() => setRemoteError('Gagal menyiapkan latihan.'));
              } else onStartFilteredPractice(practiceTitle, filtered);
            }}
            className="w-full py-2.5 px-4 rounded-full bg-primary hover:bg-inverse text-on-primary font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            {activeTopicInfo
              ? `Latih Santai ${Math.min(10, resultCount)} Soal · ${activeTopicInfo.shortLabel}`
              : `Latih Santai ${Math.min(10, resultCount)} Soal dari Filter Ini`}
          </button>
        )}
      </div>

      {/* Results List */}
      {remoteError ? (
        <div className="text-xs text-ink-2">
          {remoteError} <button type="button" onClick={() => setRetry((n) => n + 1)}>Coba lagi</button>
        </div>
      ) : remoteEnabled && remoteLoading ? (
        <p className="text-xs text-ink-2">Memuat soal…</p>
      ) : pageItems.length === 0 ? (
        <div className="rounded-[18px] bg-background border border-line py-8 px-4 text-center">
          <p className="text-xs font-semibold text-ink-2">Tidak ada soal yang cocok dengan pencarianmu.</p>
          <button
            type="button"
            onClick={() => {
              setPilar('ALL');
              setTopic('ALL');
              setQuery('');
              setPage(1);
            }}
            className="mt-3 px-4 py-1.5 rounded-full bg-surface border border-line hover:bg-surface-2 text-xs font-semibold text-primary cursor-pointer"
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
            const selectedAnswer = selectedAnswers[q.id] ?? null;
            const ev = isOpen && selectedAnswer && !reviewOnly
              ? evaluateReviewEntry({ uid: q.id, number: globalNo, question: q, chosen: selectedAnswer })
              : null;
            const sections = ev ? parseExplanationSections(q.pembahasan) : [];

            return (
              <div
                key={q.id}
                className="rounded-[16px] border border-line bg-background/60 overflow-hidden"
              >
                <div className="flex items-start gap-2 p-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click');
                      setExpandedIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }));
                    }}
                    className="flex-1 flex items-start gap-2.5 text-left min-w-0 cursor-pointer"
                  >
                    <span className="font-mono-tabular font-semibold text-xs text-ink-2 mt-0.5 flex-shrink-0">
                      #{globalNo}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap mb-1">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${KATEGORI_BADGE[q.kategori]}`}>
                          {getQuestionBadgeLabel(q)}
                        </span>
                        <span className="text-[11px] font-medium text-ink-2 truncate max-w-[220px]">
                          {subLabel}
                        </span>
                      </div>
                      <QuestionSourceStatus question={q} />
                      {remoteEnabled && reviewOnly && (
                        <p className="text-[11px] font-medium text-warning">
                          Perlu verifikasi · {(remote?.reviewReasons?.[q.id] ?? []).join(', ')}
                        </p>
                      )}
                      {isOpen ? (
                        <div className="text-xs sm:text-sm font-medium text-ink leading-snug">
                          <RichMathText text={q.pertanyaan} />
                        </div>
                      ) : (
                        <p className="text-xs sm:text-sm font-medium text-ink leading-snug line-clamp-2">
                          <RichMathText text={q.pertanyaan} compact />
                        </p>
                      )}
                    </div>
                    <span className="text-ink-2 mt-0.5 flex-shrink-0">
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </button>

                  {!reviewOnly && <button
                    type="button"
                    onClick={() => onToggleBookmark(q.id)}
                    aria-label={isBookmarked ? 'Hapus bookmark soal' : 'Simpan soal sulit'}
                    className={`flex-shrink-0 p-2 rounded-full border cursor-pointer transition-colors ${
                      isBookmarked
                        ? 'bg-warning-soft border-warning/40 text-warning'
                        : 'bg-surface border-line text-ink-2 hover:bg-warning-soft/50 hover:text-warning'
                    }`}
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-warning' : ''}`} />
                  </button>}
                </div>

                {isOpen && (
                  <div className="px-3.5 pb-3.5 pt-3 border-t border-line bg-surface flex flex-col gap-3">
                    {q.imageSrc && (
                      <div className="overflow-hidden rounded-xl border border-line bg-surface-2/40">
                        <Image
                          src={q.imageSrc}
                          alt={q.imageAlt || `Gambar soal ${q.id}`}
                          width={960}
                          height={432}
                          sizes="(max-width: 768px) 100vw, 960px"
                          className="block h-auto w-full max-h-[420px] object-contain"
                        />
                      </div>
                    )}
                    <FiguralDiagram questionId={q.id} theme="light" />
                    <div className="flex flex-col gap-1.5">
                      {OPTION_KEYS.filter((k) => Boolean(q.pilihan[k])).map((k) => {
                        const isBest = Boolean(ev && k === ev.bestKey);
                        const isSelected = k === selectedAnswer;
                        const isWeighted = hasWeightedOptionScores(q);
                        const tkpVal = isWeighted ? (q.tkpScores?.[k] ?? 0) : null;
                        return (
                          <button
                            key={k}
                            type="button"
                            disabled={remoteEnabled && reviewOnly}
                            onClick={() => {
                              const result = evaluateReviewEntry({ uid: q.id, number: globalNo, question: q, chosen: k });
                              setSelectedAnswers((prev) => ({ ...prev, [q.id]: k }));
                              playSound(result.status === 'perfect' ? 'correct' : 'wrong');
                            }}
                            aria-pressed={isSelected}
                            className={`w-full text-left flex items-start gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                              ev && isBest
                                ? 'border-success/40 bg-success-soft text-on-success-soft font-semibold'
                                : ev && isSelected
                                  ? 'border-rose-400/50 bg-rose-500/10 text-rose-800'
                                  : isSelected
                                    ? 'border-primary/50 bg-primary-soft text-on-primary-soft'
                                    : 'border-line bg-background text-ink hover:border-primary/40'
                            }`}
                          >
                            <span className="font-bold w-4 flex-shrink-0">{k}.</span>
                            <span className="flex-1 leading-relaxed">
                              {q.subkategori?.toLowerCase().includes('figural') ? (
                                <FiguralOptionText text={q.pilihan[k]} subkategori={q.subkategori} theme="light" />
                              ) : (
                                renderMathInline(q.pilihan[k], `opt-${q.id}-${k}`)
                              )}
                            </span>
                            {ev && tkpVal !== null && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-surface text-ink flex-shrink-0">
                                {tkpVal} poin
                              </span>
                            )}
                            {ev && isBest && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-success text-on-success flex-shrink-0">
                                {isWeighted ? 'Terbaik' : 'Kunci'}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {remoteEnabled && reviewOnly ? (
                      <div className="rounded-xl border border-line p-3 text-xs text-ink-2">
                        <p className="font-semibold">Pembahasan sumber yang belum terverifikasi</p>
                        <RichMathText text={q.pembahasan || 'Pembahasan tidak tersedia.'} />
                      </div>
                    ) : !selectedAnswer && (
                      <p className="rounded-xl border border-primary/15 bg-primary-soft/30 px-3 py-2 text-xs font-medium text-ink-2">
                        Pilih jawabanmu untuk melihat kunci dan pembahasan. Kamu masih bisa mengganti pilihan setelahnya.
                      </p>
                    )}

                    {ev && (
                      <div className="rounded-[14px] border border-primary/20 bg-primary-soft/40 p-3 flex flex-col gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-primary-soft">
                          <Lightbulb className="w-3.5 h-3.5 text-warning" />
                          Pembahasan ({ev.bestKey ? (hasWeightedOptionScores(q) ? `Terbaik: ${ev.bestKey}` : `Kunci: ${ev.bestKey}`) : '-'})
                        </span>
                        {sections.map((sec, sIdx) => (
                          <div key={sIdx} className="min-w-0 rounded-xl bg-surface border border-line px-3.5 py-3 sm:px-4">
                            <p className="text-xs font-bold text-primary mb-1">
                              {sec.title}
                            </p>
                            <div className="min-w-0 max-w-full text-sm text-ink leading-7 break-words [overflow-wrap:anywhere]">
                              <RichMathText text={sec.body} />
                            </div>
                          </div>
                        ))}
                        <QuestionExplanationExtras sourceNote={q.sourceNote} langkahHitung={q.langkahHitung} legacyNote={q.legacyNote} />
                      </div>
                    )}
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
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-surface border border-line hover:bg-surface-2 text-xs font-semibold text-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Prev
          </button>
          <span className="text-xs font-medium text-ink-2 tabular-nums">
            Halaman {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => goPage(safePage + 1)}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-surface border border-line hover:bg-surface-2 text-xs font-semibold text-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            Next <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
