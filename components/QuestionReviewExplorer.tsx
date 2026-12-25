'use client';

import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  Flag,
  Lightbulb,
  RotateCcw,
  Search,
  Target,
  XCircle,
  Zap,
} from 'lucide-react';
import type { Kategori } from '@/lib/types';
import { formatSubkategori, getQuestionBadgeLabel, hasWeightedOptionScores } from '@/lib/gameLogic';
import { FiguralDiagram, FiguralOptionText } from './FiguralVisual';
import RichMathText from './RichMathText';
import QuestionExplanationExtras from './QuestionExplanationExtras';
import QuestionSourceStatus from './QuestionSourceStatus';
import {
  OPTION_KEYS,
  type ReviewEntry,
  type ReviewStatus,
  computeTopicBreakdown,
  evaluateReviewEntry,
  loadBookmarkedQuestionIds,
  parseExplanationSections,
  toggleBookmarkedQuestionId,
} from '@/lib/studyReview';
import { playSound } from '@/lib/soundEffects';

export type ReviewStatusFilter = 'all' | 'needs_review' | 'perfect' | 'flagged' | 'bookmarked';

interface QuestionReviewExplorerProps {
  title: string;
  subtitle?: string;
  entries: ReviewEntry[];
  onBack: () => void;
  backLabel?: string;
  initialFilter?: ReviewStatusFilter;
  onPracticeQuestions?: (questionIds: string[]) => void;
  practiceLabel?: string;
  showFlagFilter?: boolean;
}

const KATEGORI_BADGE: Record<Kategori, string> = {
  TWK: 'bg-sky-500/20 border-sky-400/40 text-primary',
  TIU: 'bg-amber-500/20 border-amber-400/40 text-ink',
  TKP: 'bg-emerald-500/20 border-emerald-400/40 text-on-success-soft',
};

const STATUS_BADGE: Record<ReviewStatus, { label: string; badgeClass: string; pillClass: string }> = {
  perfect: {
    label: 'Tepat',
    badgeClass: 'bg-emerald-500/20 border-emerald-400/40 text-on-success-soft',
    pillClass: 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200 hover:bg-emerald-500/30',
  },
  suboptimal: {
    label: 'Belum Maks',
    badgeClass: 'bg-amber-500/20 border-amber-400/40 text-ink',
    pillClass: 'bg-amber-500/20 border-amber-500/50 text-amber-200 hover:bg-amber-500/30',
  },
  wrong: {
    label: 'Salah',
    badgeClass: 'bg-rose-500/20 border-rose-400/40 text-rose-300',
    pillClass: 'bg-rose-500/20 border-rose-500/50 text-rose-200 hover:bg-rose-500/30',
  },
  unanswered: {
    label: 'Kosong',
    badgeClass: 'bg-slate-700/60 border-slate-500/50 text-ink',
    pillClass: 'bg-slate-800 border-line text-ink hover:bg-slate-700',
  },
};

function QuestionStudyCard({
  entry,
  expanded,
  isBookmarked,
  onToggleExpand,
  onToggleBookmark,
}: {
  entry: ReviewEntry;
  expanded: boolean;
  isBookmarked: boolean;
  onToggleExpand: () => void;
  onToggleBookmark: () => void;
}) {
  const { question, chosen, number, isFlagged, timeSpentSec, damage, isTimeout } = entry;
  const ev = useMemo(() => evaluateReviewEntry(entry), [entry]);
  const sections = useMemo(() => parseExplanationSections(question.pembahasan), [question.pembahasan]);
  const subLabel = formatSubkategori(question.subkategori) || question.kategori;

  const statusText = (() => {
    if (ev.status === 'perfect') {
      return hasWeightedOptionScores(question)
        ? `Skor Maks (${ev.tkpScore}/${ev.bestTkpScore})`
        : 'Benar';
    }
    if (ev.status === 'suboptimal') {
      return `Skor ${ev.tkpScore}/${ev.bestTkpScore}`;
    }
    if (ev.status === 'unanswered') {
      return isTimeout ? 'Waktu Habis' : 'Tidak Dijawab';
    }
    return `Salah (${chosen})`;
  })();

  const statusMeta = STATUS_BADGE[ev.status];

  return (
    <div
      id={`review-q-${number}`}
      className={`scroll-mt-24 rounded-2xl border bg-surface overflow-hidden transition-colors ${
        ev.status === 'perfect'
          ? 'border-emerald-500/30'
          : ev.status === 'suboptimal'
          ? 'border-amber-500/35'
          : ev.status === 'wrong'
          ? 'border-rose-500/35'
          : 'border-line'
      }`}
    >
      {/* Card Header */}
      <div className="flex items-start gap-2.5 p-3.5 sm:p-4">
        <button
          type="button"
          onClick={onToggleExpand}
          className="flex-1 flex items-start gap-3 text-left min-w-0 cursor-pointer"
        >
          <div className="flex-shrink-0 mt-0.5">
            {ev.status === 'perfect' ? (
              <CheckCircle className="w-5 h-5 text-emerald-400" />
            ) : ev.status === 'suboptimal' ? (
              <Target className="w-5 h-5 text-amber-400" />
            ) : ev.status === 'unanswered' ? (
              <Clock className="w-5 h-5 text-ink-2" />
            ) : (
              <XCircle className="w-5 h-5 text-danger" />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
              <span className="font-display font-black text-xs text-ink">No. {number}</span>
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${KATEGORI_BADGE[question.kategori]}`}>
                {getQuestionBadgeLabel(question)}
              </span>
              <span className="text-[11px] font-bold text-ink-2 truncate max-w-[180px]">
                {subLabel}
              </span>
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${statusMeta.badgeClass}`}>
                {statusText}
              </span>
              {isFlagged && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500/15 text-ink border border-amber-400/30">
                  <Flag className="w-3 h-3" /> Ragu
                </span>
              )}
              {typeof timeSpentSec === 'number' && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-ink-2">
                  <Clock className="w-3 h-3" /> {timeSpentSec} dtk
                </span>
              )}
              {typeof damage === 'number' && damage > 0 && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-primary">
                  <Zap className="w-3 h-3" /> {damage} DMG
                </span>
              )}
            </div>

            <div className={`text-sm font-semibold text-ink leading-snug ${expanded ? '' : 'line-clamp-2'}`}>
              <RichMathText text={question.pertanyaan} compact={!expanded} />
            </div>
          </div>

          <span className="flex-shrink-0 text-ink-2 mt-1">
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleBookmark}
          aria-label={isBookmarked ? 'Hapus bookmark soal' : 'Simpan soal sulit'}
          title={isBookmarked ? 'Tersimpan di Soal Sulit' : 'Simpan Soal Sulit'}
          className={`flex-shrink-0 p-2 rounded-xl border transition-colors cursor-pointer ${
            isBookmarked
              ? 'bg-amber-500/20 border-amber-400/50 text-ink'
              : 'bg-surface-2 border-line text-ink-2 hover:text-ink hover:border-line'
          }`}
        >
          <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-amber-400' : ''}`} />
        </button>
      </div>

      {/* Expanded Full Options + Detailed Explanation */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="px-3.5 sm:px-4 pb-4 pt-2 border-t border-line/90 bg-background flex flex-col gap-3">
              {question.imageSrc && (
                <div className="overflow-hidden rounded-xl border border-line bg-white">
                  <Image
                    src={question.imageSrc}
                    alt={question.imageAlt || `Gambar soal ${question.id}`}
                    width={960}
                    height={432}
                    sizes="(max-width: 768px) 100vw, 960px"
                    className="block h-auto max-h-[420px] w-full object-contain"
                  />
                </div>
              )}
              <FiguralDiagram questionId={question.id} theme="light" />
              {/* Pilihan Jawaban A-E */}
              <div className="flex flex-col gap-1.5">
                {OPTION_KEYS.filter((k) => Boolean(question.pilihan[k])).map((k) => {
                  const isBest = k === ev.bestKey;
                  const isUserPick = k === chosen;
                  const isWeighted = hasWeightedOptionScores(question);
                  const tkpVal = isWeighted ? (question.tkpScores?.[k] ?? 0) : null;

                  let rowClass = 'border-line bg-surface text-ink';
                  if (isBest) {
                    rowClass = 'border-emerald-500/60 bg-emerald-500/12 text-emerald-100';
                  } else if (isUserPick && ev.status === 'suboptimal') {
                    rowClass = 'border-amber-500/60 bg-amber-500/12 text-amber-100';
                  } else if (isUserPick) {
                    rowClass = 'border-rose-500/60 bg-rose-500/12 text-rose-100';
                  }

                  return (
                    <div
                      key={k}
                      className={`flex items-start gap-2.5 px-3 py-2 rounded-xl border text-xs sm:text-sm ${rowClass}`}
                    >
                      <span className="font-display font-black flex-shrink-0 w-5">{k}.</span>
                      <span className="flex-1 leading-relaxed">
                        <FiguralOptionText text={question.pilihan[k]} subkategori={question.subkategori} theme="light" />
                      </span>
                      <div className="flex items-center gap-1.5 flex-shrink-0 flex-wrap justify-end">
                        {tkpVal !== null && (
                          <span
                            className={`text-[10px] font-black px-1.5 py-0.5 rounded border ${
                              isBest
                                ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200'
                                : tkpVal >= 4
                                ? 'bg-sky-500/20 border-sky-400/40 text-sky-200'
                                : 'bg-slate-800 border-line text-ink'
                            }`}
                          >
                            {tkpVal} poin
                          </span>
                        )}
                        {isBest && (
                          <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950">
                            {hasWeightedOptionScores(question) ? 'Terbaik' : 'Kunci'}
                          </span>
                        )}
                        {isUserPick && !isBest && (
                          <span
                            className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded ${
                              ev.status === 'suboptimal'
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-rose-500 text-white'
                            }`}
                          >
                            Pilihanmu
                          </span>
                        )}
                        {isUserPick && isBest && (
                          <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-sky-400 text-slate-950">
                            Pilihanmu
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Ringkasan Jawaban & Kunci + TKP Ranking */}
              <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/35 p-3 flex flex-col gap-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-display font-extrabold text-indigo-300">
                    <Lightbulb className="w-4 h-4 text-amber-400" />
                    Pembahasan Lengkap
                  </span>
                  <span className="text-[11px] font-bold text-ink">
                    {chosen ? `Kamu pilih ${chosen}` : 'Tidak dijawab'}
                    {ev.bestKey
                      ? question.kategori === 'TKP'
                        ? ` · Opsi terbaik ${ev.bestKey} (${ev.bestTkpScore} poin)`
                        : ` · Kunci ${ev.bestKey}`
                      : ''}
                  </span>
                </div>

                {ev.status === 'suboptimal' && ev.tkpScore !== null && (
                  <p className="text-xs font-semibold text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1.5">
                    Skor kamu {ev.tkpScore}/{ev.bestTkpScore} ({ev.bestTkpScore - ev.tkpScore} poin lagi untuk skor maksimal di TKP).
                  </p>
                )}

                {sections.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    {sections.map((sec, idx) => (
                      <div
                        key={idx}
                        className="min-w-0 rounded-xl bg-background/80 border border-line px-3.5 py-3 sm:px-4"
                      >
                        <p className="text-xs font-bold text-primary mb-1">
                          {sec.title}
                        </p>
                        <div className="min-w-0 max-w-full text-sm text-ink leading-7 break-words [overflow-wrap:anywhere]">
                          <RichMathText text={sec.body} />
                        </div>
                      </div>
                    ))}
                    <QuestionExplanationExtras sourceNote={question.sourceNote} langkahHitung={question.langkahHitung} legacyNote={question.legacyNote} />
                  </div>
                ) : (
                  <p className="text-xs text-ink bg-background/80 border border-line rounded-lg px-3 py-2 leading-relaxed">
                    Penjelasan detail untuk soal ini sedang dilengkapi pada pembaruan bank soal berikutnya. Untuk sementara, bandingkan opsi pilihan dengan{' '}
                    <span className="font-bold text-on-success-soft">
                      {question.kategori === 'TKP'
                        ? `opsi skor tertinggi (${ev.bestKey}: ${ev.bestTkpScore} poin)`
                        : `kunci jawaban ${ev.bestKey ?? '-'}`}
                    </span>
                    .
                  </p>
                )}

                {ev.rankedTkpOptions.length > 0 && (
                  <div className="pt-1 border-t border-indigo-500/20">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-2 mb-1.5">
                      Urutan Bobot Poin TKP (Tertinggi → Terendah)
                    </p>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {ev.rankedTkpOptions.map((item) => (
                        <span
                          key={item.key}
                          className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md border ${
                            item.score === ev.bestTkpScore
                              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                              : item.key === chosen
                              ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                              : 'bg-slate-900 border-line text-ink-2'
                          }`}
                        >
                          {item.key}: {item.score}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                <QuestionSourceStatus question={question} />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function QuestionReviewExplorer({
  title,
  subtitle,
  entries,
  onBack,
  backLabel = 'Kembali',
  initialFilter = 'all',
  onPracticeQuestions,
  practiceLabel,
  showFlagFilter = false,
}: QuestionReviewExplorerProps) {
  const [statusFilter, setStatusFilter] = useState<ReviewStatusFilter>(initialFilter);
  const [kategoriFilter, setKategoriFilter] = useState<'ALL' | Kategori>('ALL');
  const [topicFilter, setTopicFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [pageState, setPageState] = useState({ key: '', page: 1 });
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => loadBookmarkedQuestionIds());
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>(() => {
    if (entries.length <= 10) return {};
    const initial: Record<string, boolean> = {};
    const priority = entries.filter((e) => evaluateReviewEntry(e).needsReview);
    const seedList = priority.length > 0 ? priority.slice(0, 3) : entries.slice(0, 2);
    for (const item of seedList) {
      initial[item.uid] = true;
    }
    return initial;
  });
  const [expandAll, setExpandAll] = useState(entries.length <= 10);

  const evaluatedList = useMemo(
    () =>
      entries.map((entry) => ({
        entry,
        evalResult: evaluateReviewEntry(entry),
      })),
    [entries]
  );

  const topicBreakdown = useMemo(() => computeTopicBreakdown(entries), [entries]);

  const counts = useMemo(() => {
    let perfect = 0;
    let needsReview = 0;
    let flagged = 0;
    let bookmarked = 0;
    for (const item of evaluatedList) {
      if (item.evalResult.status === 'perfect') perfect += 1;
      if (item.evalResult.needsReview) needsReview += 1;
      if (item.entry.isFlagged) flagged += 1;
      if (bookmarkedIds.includes(item.entry.question.id)) bookmarked += 1;
    }
    return {
      all: evaluatedList.length,
      perfect,
      needs_review: needsReview,
      flagged,
      bookmarked,
    };
  }, [evaluatedList, bookmarkedIds]);

  const needsReviewQuestionIds = useMemo(() => {
    const ids = evaluatedList
      .filter((item) => item.evalResult.needsReview)
      .map((item) => item.entry.question.id);
    return Array.from(new Set(ids));
  }, [evaluatedList]);

  const filteredItems = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return evaluatedList.filter(({ entry, evalResult }) => {
      if (statusFilter === 'needs_review' && !evalResult.needsReview) return false;
      if (statusFilter === 'perfect' && evalResult.status !== 'perfect') return false;
      if (statusFilter === 'flagged' && !entry.isFlagged) return false;
      if (statusFilter === 'bookmarked' && !bookmarkedIds.includes(entry.question.id)) return false;

      if (kategoriFilter !== 'ALL' && entry.question.kategori !== kategoriFilter) return false;

      if (topicFilter !== 'ALL') {
        const key = `${entry.question.kategori}::${formatSubkategori(entry.question.subkategori) || entry.question.kategori}`;
        if (key !== topicFilter) return false;
      }

      if (qLower) {
        const hay = `${entry.question.pertanyaan} ${entry.question.subkategori} ${entry.question.pembahasan}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [evaluatedList, statusFilter, kategoriFilter, topicFilter, searchQuery, bookmarkedIds]);

  const filterKey = [statusFilter, kategoriFilter, topicFilter, searchQuery].join('|');
  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const page = Math.min(pageState.key === filterKey ? pageState.page : 1, totalPages);
  const pageItems = filteredItems.slice((page - 1) * pageSize, page * pageSize);
  const goPage = (next: number) => {
    playSound('click');
    setPageState({ key: filterKey, page: Math.max(1, Math.min(totalPages, next)) });
  };

  const isExpanded = (uid: string) => {
    if (uid in expandedMap) return expandedMap[uid];
    return expandAll;
  };

  const toggleExpand = (uid: string) => {
    playSound('click');
    setExpandedMap((prev) => ({ ...prev, [uid]: !isExpanded(uid) }));
  };

  const handleToggleAll = () => {
    playSound('click');
    const next = !expandAll;
    setExpandAll(next);
    setExpandedMap({});
  };

  const handleToggleBookmark = (questionId: string) => {
    playSound('click');
    setBookmarkedIds(toggleBookmarkedQuestionId(questionId));
  };

  const jumpToQuestion = (number: number, uid: string) => {
    playSound('click');
    setExpandedMap((prev) => ({ ...prev, [uid]: true }));
    const el = document.getElementById(`review-q-${number}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const statusTabs: { key: ReviewStatusFilter; label: string; count: number }[] = [
    { key: 'all', label: 'Semua', count: counts.all },
    { key: 'needs_review', label: 'Perlu Evaluasi', count: counts.needs_review },
    { key: 'perfect', label: 'Tepat / Maks', count: counts.perfect },
    ...(showFlagFilter ? [{ key: 'flagged' as const, label: 'Ragu', count: counts.flagged }] : []),
    { key: 'bookmarked', label: 'Tersimpan ★', count: counts.bookmarked },
  ];

  const weakTopics = topicBreakdown.filter((t) => t.needsReviewCount > 0).slice(0, 4);

  return (
    <div className="stitch-app flex flex-col bg-background overflow-x-clip">
      {/* Sticky Header */}
      <div className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md border-b border-line px-4 py-3">
        <div className="flex items-center justify-between gap-2 max-w-3xl mx-auto">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                playSound('click');
                onBack();
              }}
              aria-label={backLabel}
              className="flex-shrink-0 w-11 h-11 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-ink hover:bg-slate-800 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display font-black text-base sm:text-lg text-ink leading-tight truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-[11px] font-bold text-ink-2 truncate">{subtitle}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleAll}
            className="flex-shrink-0 px-3 py-1.5 rounded-xl bg-surface-2 border border-line hover:border-line text-[11px] font-display font-extrabold text-ink cursor-pointer"
          >
            {expandAll ? 'Ringkas Semua' : 'Buka Semua'}
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="max-w-3xl w-full mx-auto px-4 py-4 pb-6 flex flex-col gap-3.5">
        {/* Ringkasan & Rapor Kelemahan Topik */}
        <div className="rounded-2xl border border-line bg-surface p-3.5 flex flex-col gap-3">
          <div className="grid grid-cols-4 gap-2 text-center">
            {[
              { label: 'Total Soal', value: counts.all, cls: 'text-ink' },
              { label: 'Tepat / Max', value: counts.perfect, cls: 'text-emerald-400' },
              { label: 'Evaluasi', value: counts.needs_review, cls: 'text-amber-400' },
              { label: 'Tersimpan', value: counts.bookmarked, cls: 'text-primary' },
            ].map((s) => (
              <div key={s.label} className="rounded-xl bg-surface-2 border border-line py-2 px-1">
                <p className={`font-display font-black text-base sm:text-lg tabular-nums leading-tight ${s.cls}`}>
                  {s.value}
                </p>
                <p className="text-[10px] font-bold text-ink-2">{s.label}</p>
              </div>
            ))}
          </div>

          {weakTopics.length > 0 && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-2">
                  Topik Perlu Dikuatkan (klik untuk filter)
                </p>
                {topicFilter !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setTopicFilter('ALL')}
                    className="text-[10px] font-bold text-primary hover:underline cursor-pointer"
                  >
                    Reset topik
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {weakTopics.map((topic) => {
                  const active = topicFilter === topic.key;
                  return (
                    <button
                      key={topic.key}
                      type="button"
                      onClick={() => {
                        playSound('click');
                        setTopicFilter((prev) => (prev === topic.key ? 'ALL' : topic.key));
                      }}
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                          : 'bg-surface-2 border-line text-ink hover:border-line'
                      }`}
                    >
                      <span className="font-extrabold text-ink mr-1">{topic.kategori}</span>
                      {topic.label} · {topic.perfectCount}/{topic.total} ({topic.accuracyPct}%)
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {onPracticeQuestions && needsReviewQuestionIds.length > 0 && (
            <motion.button
              type="button"
              whileTap={{ y: 2 }}
              onClick={() => {
                playSound('click');
                onPracticeQuestions(needsReviewQuestionIds);
              }}
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-600 active:border-b-0 text-slate-950 font-display font-black text-xs sm:text-sm cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {practiceLabel ?? `Latih Ulang ${needsReviewQuestionIds.length} Soal Salah / Belum Maks`}
            </motion.button>
          )}
        </div>

        {/* Multi-Axis Filters */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">
            {statusTabs.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setStatusFilter(tab.key);
                  }}
                  className={`flex-shrink-0 px-3 py-1.5 rounded-xl border text-xs font-display font-extrabold transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-surface border-line text-ink-2 hover:text-ink'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="flex gap-1.5 flex-shrink-0">
              {(['ALL', 'TWK', 'TIU', 'TKP'] as const).map((kat) => (
                <button
                  key={kat}
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setKategoriFilter(kat);
                  }}
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-display font-black cursor-pointer transition-colors ${
                    kategoriFilter === kat
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-surface border-line text-ink-2 hover:text-ink'
                  }`}
                >
                  {kat === 'ALL' ? 'Semua Pilar' : kat}
                </button>
              ))}
            </div>

            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-ink-2 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari soal, topik, atau pembahasan..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-surface border border-line focus:border-sky-400 focus:outline-none text-xs text-ink placeholder:text-ink-2"
              />
            </div>
          </div>
        </div>

        {/* Number Jump Strip */}
        {filteredItems.length > 1 && (
          <div className="rounded-2xl border border-line bg-surface p-2.5">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-2 mb-1.5 px-0.5">
              Loncat Cepat ({filteredItems.length} soal, halaman {page})
            </p>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {pageItems.map(({ entry, evalResult }) => (
                <button
                  key={entry.uid}
                  type="button"
                  onClick={() => jumpToQuestion(entry.number, entry.uid)}
                  className={`min-w-7 h-7 px-1.5 rounded-lg border text-[11px] font-display font-black tabular-nums cursor-pointer transition-colors ${STATUS_BADGE[evalResult.status].pillClass}`}
                >
                  {entry.number}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Question Study Cards */}
        {filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface py-12 px-4 text-center">
            <BookOpen className="w-8 h-8 text-ink-2 mx-auto mb-2" />
            <p className="font-display font-extrabold text-sm text-ink">
              Tidak ada soal yang cocok dengan filter ini
            </p>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setKategoriFilter('ALL');
                setTopicFilter('ALL');
                setSearchQuery('');
              }}
              className="mt-3 px-4 py-1.5 rounded-xl bg-surface-2 border border-line text-xs font-bold text-primary hover:border-sky-400 cursor-pointer"
            >
              Reset Semua Filter
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {totalPages > 1 && (
              <div className="flex items-center justify-between gap-2 text-xs text-ink">
                <button type="button" disabled={page === 1} onClick={() => goPage(page - 1)}>Sebelumnya</button>
                <span>Halaman {page} / {totalPages}</span>
                <button type="button" disabled={page === totalPages} onClick={() => goPage(page + 1)}>Berikutnya</button>
              </div>
            )}
            {pageItems.map(({ entry }) => (
              <QuestionStudyCard
                key={entry.uid}
                entry={entry}
                expanded={isExpanded(entry.uid)}
                isBookmarked={bookmarkedIds.includes(entry.question.id)}
                onToggleExpand={() => toggleExpand(entry.uid)}
                onToggleBookmark={() => handleToggleBookmark(entry.question.id)}
              />
            ))}
            {totalPages > 1 && (
              <div className="flex items-center justify-between gap-2 text-xs text-ink">
                <button type="button" disabled={page === 1} onClick={() => goPage(page - 1)}>Sebelumnya</button>
                <span>Halaman {page} / {totalPages}</span>
                <button type="button" disabled={page === totalPages} onClick={() => goPage(page + 1)}>Berikutnya</button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
