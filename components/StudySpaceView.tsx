'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import Image from 'next/image';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BarChart3,
  Bookmark,
  BookOpen,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Flame,
  Layers,
  Lightbulb,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Swords,
  Target,
  Wifi,
  X,
  XCircle,
} from 'lucide-react';
import {
  loadCatalogManifest,
  loadModulePackQuestions,
  loadQuestionBank,
} from '@/lib/questionBankClient';
import type { ExamTrack, Formasi, Kategori, Question, StudyCatalogManifest } from '@/lib/types';
import { loadSesiFromLocal, shuffleArray } from '@/lib/tryoutLogic';
import { isSkdTryoutMode, type TryoutSesiRingkas } from '@/lib/tryoutTypes';
import { loadStudyStreak, type StudyStreakState } from '@/lib/dailyMissions';
import {
  formatSubkategori,
  getQuestionBadgeLabel,
  hasWeightedOptionScores,
  isPlayableQuestion,
} from '@/lib/gameLogic';
import { FiguralDiagram, FiguralOptionText } from './FiguralVisual';
import {
  ALL_STUDY_CATALOG_CARDS,
  STUDY_TRACK_GROUPS,
  countQuestionsForCard,
  filterStudyTrackGroupsByQuery,
  getStudySourceCollections,
  type StudyCatalogCard,
} from '@/lib/studyCatalog';
import {
  STUDY_MATERIALS,
  matchModuleQuestions,
  countModuleQuestionsFromManifest,
  type StudyMaterialModule,
} from '@/lib/studyMaterials';
import {
  OPTION_KEYS,
  type ReviewEntry,
  type ReviewQueueItem,
  buildSmartDrillSelection,
  computePassingGradeReadiness,
  evaluateReviewEntry,
  getTopPriorityTopics,
  loadBookmarkedQuestionIds,
  loadReviewQueue,
  loadTopicMastery,
  loadWrongHistoryIds,
  parseExplanationSections,
  toggleBookmarkedQuestionId,
} from '@/lib/studyReview';
import QuestionReviewExplorer from './QuestionReviewExplorer';
import PagedSavedReview from './PagedSavedReview';
import StudyBankBrowser from './StudyBankBrowser';
import YudiSummaryGallery from './study/YudiSummaryGallery';
import IritTechModules from './study/IritTechModules';
import RichMathText from './RichMathText';
import QuestionExplanationExtras from './QuestionExplanationExtras';
import QuestionSourceStatus from './QuestionSourceStatus';
import { playSound } from '@/lib/soundEffects';
import { loadSkdOverview, lookupQuestions, lookupQuestionSummaries, practiceSkd, saveOfflineSkd, type SkdOverview, type SkdFilters, type QuestionSummary } from '@/lib/skdClient';

export interface StudyResumeLocation {
  kind: 'directory' | 'source-models' | 'workspace' | 'module';
  safe: boolean;
  tab: StudyTab;
  pilarFilter: 'ALL' | Kategori;
  scope?: WorkspaceScope;
  moduleId?: string;
  collectionId?: string;
}

export const STUDY_RESUME_LOCATION_KEY = 'dpn_study_resume_location_v1';

interface StudySpaceViewProps {
  questions: Question[];
  onBack: () => void;
  onOpenRoom?: () => void;
  onPracticeInDuel: (questionIds: string[]) => void;
  initialModuleSlug?: string;
  initialMateriId?: string;
  initialResumeLocation?: StudyResumeLocation | null;
  selectedFormasi?: Formasi;
  nickname?: string;
}

type StudyTab = 'materi' | 'bank' | 'rapor';
export type WorkspaceScope = {
  slug: string;
  title: string;
  pilar: 'ALL' | Kategori;
  moduleSlug?: string;
  sourceCollectionId?: string;
  sourceModelId?: 'model-baru' | 'model-lama';
  track?: ExamTrack;
  trackLabel?: string;
  scoreScale?: '5-4-3-2-1' | '1-4';
};
type SubView =
  | { kind: 'directory' }
  | { kind: 'source-models'; collectionId: string }
  | { kind: 'workspace'; scope: WorkspaceScope }
  | { kind: 'module'; mod: StudyMaterialModule; returnScope?: WorkspaceScope }
  | { kind: 'saved-review'; title: string; ids: string[]; returnTo: 'directory' | 'workspace'; scope?: WorkspaceScope }
  | {
      kind: 'practice';
      title: string;
      pool: Question[];
      sourcePool?: Question[];
      timedSeconds?: number;
      skdFilters?: SkdFilters;
      returnTo: 'directory' | 'workspace' | 'module';
      scope?: WorkspaceScope;
      mod?: StudyMaterialModule;
    }
  | {
      kind: 'review';
      title: string;
      entries: ReviewEntry[];
      returnTo: 'directory' | 'workspace' | 'module';
      scope?: WorkspaceScope;
      mod?: StudyMaterialModule;
    };

const ACCENT_ICON_STYLE: Record<StudyCatalogCard['accent'], string> = {
  sky: 'bg-sky-500/20 border-sky-400/40 text-sky-700',
  amber: 'bg-amber-500/20 border-amber-400/40 text-amber-800',
  emerald: 'bg-emerald-500/20 border-emerald-400/40 text-emerald-700',
  violet: 'bg-violet-500/20 border-violet-400/40 text-violet-700',
  rose: 'bg-rose-500/20 border-rose-400/40 text-rose-700',
  teal: 'bg-teal-500/20 border-teal-400/40 text-teal-700',
};

const KATEGORI_BADGE: Record<Kategori, string> = {
  TWK: 'bg-sky-500/20 border-sky-400/40 text-sky-700',
  TIU: 'bg-amber-500/20 border-amber-400/40 text-amber-800',
  TKP: 'bg-emerald-500/20 border-emerald-400/40 text-emerald-700',
};

function pickPracticeSet(pool: Question[], limit = 10): Question[] {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(limit, copy.length));
}

function getReviewSnapshotTime(): number {
  return Date.now();
}

function StudyPracticeRunner({
  title,
  sessionQuestions,
  timedSeconds = 0,
  bookmarkedIds,
  onToggleBookmark,
  onOpenReview,
  onRestartSet,
  onBack,
}: {
  title: string;
  sessionQuestions: Question[];
  timedSeconds?: number;
  bookmarkedIds: string[];
  onToggleBookmark: (id: string) => void;
  onOpenReview: (entries: ReviewEntry[]) => void;
  onRestartSet: () => void;
  onBack: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const [chosenMap, setChosenMap] = useState<Record<number, string>>({});
  const [finished, setFinished] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(timedSeconds);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!timedSeconds || timedSeconds <= 0 || finished) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [timedSeconds, finished]);

  const goToIdx = (nextIdx: number) => {
    setIdx(nextIdx);
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const scroller = topRef.current?.closest('main');
    if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const current = sessionQuestions[idx];
  const chosen = chosenMap[idx] ?? null;
  const selectedAnswer = chosen;

  const entries: ReviewEntry[] = useMemo(
    () =>
      sessionQuestions.map((q, i) => ({
        uid: `${q.id}-study-${i}`,
        number: i + 1,
        question: q,
        chosen: chosenMap[i] ?? null,
      })),
    [sessionQuestions, chosenMap]
  );

  if (!current || finished) {
    const answeredEntries = timedSeconds > 0 ? entries.filter((e) => Boolean(e.chosen)) : entries;
    const targetEntries = answeredEntries.length > 0 ? answeredEntries : entries;
    const evaluated = targetEntries.map((e) => evaluateReviewEntry(e));
    const perfectCount = evaluated.filter((ev) => ev.status === 'perfect').length;
    const total = timedSeconds > 0 ? answeredEntries.length : entries.length;
    const pct = total > 0 ? Math.round((perfectCount / total) * 100) : 0;

    return (
      <div className="min-h-[calc(100dvh-6.5rem)] md:min-h-0 flex flex-col gap-4 p-4 pb-6 md:p-5 md:pb-6 bg-background md:bg-surface md:rounded-[24px] md:border md:border-line">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="w-11 h-11 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-ink hover:bg-surface-2 cursor-pointer flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="font-display font-black text-base text-ink">
              {timedSeconds > 0 ? `Selesai Mode Kecermatan (${timedSeconds}s)` : 'Selesai Latihan Santai'}
            </h2>
            <p className="text-[11px] font-bold text-ink-2">{title}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-500/30 bg-surface p-5 text-center">
          <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
            {timedSeconds > 0 ? 'Skor Kecermatan & Ketelitian' : 'Skor Penguasaan Set'}
          </p>
          <p className="font-display font-black text-4xl text-ink mt-1 tabular-nums">
            {perfectCount}
            <span className="text-lg text-ink-2">/{total}</span>
          </p>
          <p className="text-xs font-bold text-ink-2 mt-1">
            {timedSeconds > 0
              ? `Terjawab ${answeredEntries.length} soal dalam ${timedSeconds - secondsLeft} detik · Akurasi ${pct}%`
              : `${pct}% tepat / maksimal · Hasil otomatis tercatat ke Rapor Topik`}
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              onOpenReview(entries);
            }}
            className="w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-400 border-b-4 border-sky-700 active:border-b-0 text-white font-display font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            Bedah Semua Pembahasan Set Ini
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click');
              onRestartSet();
            }}
            className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 border-b-4 border-emerald-700 active:border-b-0 text-white font-display font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            {timedSeconds > 0 ? 'Ulangi Tantangan Kecermatan' : 'Latih 10 Soal Lainnya'}
          </button>
          <button
            type="button"
            onClick={onBack}
            className="w-full py-2.5 rounded-xl bg-surface-2 border border-line text-ink font-display font-extrabold text-xs cursor-pointer"
          >
            Kembali ke Materi
          </button>
        </div>
      </div>
    );
  }

  const evalResult = chosen
    ? evaluateReviewEntry({ uid: current.id, number: idx + 1, question: current, chosen })
    : null;
  const sections = chosen ? parseExplanationSections(current.pembahasan) : [];
  const isBookmarked = bookmarkedIds.includes(current.id);
  const subLabel = formatSubkategori(current.subkategori) || current.kategori;

  const handlePick = (opt: string) => {
    const ev = evaluateReviewEntry({ uid: current.id, number: idx + 1, question: current, chosen: opt });
    setChosenMap((prev) => ({ ...prev, [idx]: opt }));
    playSound(ev.status === 'perfect' ? 'correct' : 'wrong');
  };

  return (
    <div ref={topRef} className="scroll-mt-4 flex flex-col gap-3.5 p-4 pb-5 md:p-6 bg-background md:bg-surface md:rounded-[24px] md:border md:border-line">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="w-11 h-11 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-ink hover:bg-surface-2 cursor-pointer flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h2 className="font-display font-black text-sm sm:text-base text-ink truncate">{title}</h2>
            <p className={`text-[11px] font-bold ${timedSeconds > 0 ? 'text-amber-800 tabular-nums' : 'text-emerald-400'}`}>
              {timedSeconds > 0
                ? `Mode Kecermatan · Sisa ${secondsLeft}s · Soal ${idx + 1}/${sessionQuestions.length}`
                : `Mode Santai Tanpa Timer · Soal ${idx + 1} dari ${sessionQuestions.length}`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleBookmark(current.id)}
          aria-label="Simpan soal sulit"
          className={`p-2 rounded-xl border cursor-pointer flex-shrink-0 ${
            isBookmarked
              ? 'bg-amber-500/20 border-amber-400/50 text-amber-800'
              : 'bg-surface-2 border-line text-ink-2 hover:text-amber-800'
          }`}
        >
          <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-amber-400' : ''}`} />
        </button>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-1.5 bg-surface-2 rounded-full overflow-hidden">
        <div
          className="h-full bg-emerald-400 transition-all duration-300"
          style={{ width: `${Math.round(((idx + (chosen ? 1 : 0)) / sessionQuestions.length) * 100)}%` }}
        />
      </div>

      {/* Question Card */}
      <div className="rounded-2xl border border-line bg-surface p-4 flex flex-col gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${KATEGORI_BADGE[current.kategori]}`}>
            {getQuestionBadgeLabel(current)}
          </span>
          <span className="text-[11px] font-bold text-ink-2">{subLabel}</span>
          {current.scoreScale === '1-4' && (
            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded border border-amber-400/35 bg-amber-500/15 text-amber-800">
              Skala 1–4
            </span>
          )}
        </div>

        <div className="text-sm sm:text-base font-semibold text-ink leading-relaxed">
          <RichMathText text={current.pertanyaan} />
        </div>
        {current.imageSrc && (
          <div className="overflow-hidden rounded-xl border border-line bg-surface-2/40">
            <Image
              src={current.imageSrc}
              alt={current.imageAlt || `Gambar soal ${current.id}`}
              width={960}
              height={432}
              sizes="(max-width: 768px) 100vw, 960px"
              className="block h-auto max-h-[480px] w-full object-contain"
              priority
            />
          </div>
        )}
        <FiguralDiagram questionId={current.id} theme="light" />

        <div className="flex flex-col gap-2">
          {OPTION_KEYS.filter((k) => Boolean(current.pilihan[k])).map((k) => {
            const isPicked = selectedAnswer === k;
            const isBest = evalResult ? k === evalResult.bestKey : false;
            const tkpScore = hasWeightedOptionScores(current) ? (current.tkpScores?.[k] ?? 0) : null;

            let cls = 'border-line bg-surface-2 hover:border-sky-400 text-ink';
            if (chosen) {
              if (isBest) cls = 'border-emerald-400 bg-emerald-500/15 text-emerald-900';
              else if (isPicked && evalResult?.status === 'suboptimal')
                cls = 'border-amber-400 bg-amber-500/15 text-amber-900';
              else if (isPicked) cls = 'border-rose-400 bg-rose-500/15 text-rose-900';
              else cls = 'border-line bg-surface-2/70 text-ink-2';
            } else if (isPicked) {
              cls = 'border-primary bg-primary-soft text-on-primary-soft';
            }

            return (
              <button
                key={k}
                type="button"
                onClick={() => handlePick(k)}
                className={`w-full text-left flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm transition-colors cursor-pointer ${cls}`}
              >
                <span className="font-display font-black w-5 flex-shrink-0">{k}.</span>
                <span className="flex-1 leading-relaxed">
                  <FiguralOptionText text={current.pilihan[k]} subkategori={current.subkategori} theme="light" />
                </span>
                {chosen && tkpScore !== null && (
                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-surface-2 text-ink flex-shrink-0">
                    {tkpScore} poin
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Instant Detailed Explanation */}
      {chosen && evalResult && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-indigo-500/35 bg-indigo-950/35 p-4 flex flex-col gap-2.5"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-xs font-display font-extrabold text-ink">
              {evalResult.status === 'perfect' ? (
                <>
                  <CheckCircle className="w-4 h-4 text-emerald-400" />
                  Mantap! Jawaban Tepat
                </>
              ) : evalResult.status === 'suboptimal' ? (
                <>
                  <Target className="w-4 h-4 text-amber-400" />
                  Skor {evalResult.tkpScore}/{evalResult.bestTkpScore} — Cek Opsi Poin {evalResult.bestTkpScore}
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-rose-400" />
                  Kurang Tepat · Kunci: {evalResult.bestKey}
                </>
              )}
            </span>

            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-300">
              <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
              Pembahasan Langsung
            </span>
            <QuestionSourceStatus question={current} />
          </div>

          <div className="flex flex-col gap-2">
            {sections.map((sec, sIdx) => (
              <div key={sIdx} className="min-w-0 rounded-xl bg-surface-2/80 border border-line px-3.5 py-3 sm:px-4">
                <p className="text-xs font-bold text-sky-700 mb-1">
                  {sec.title}
                </p>
                <div className="min-w-0 max-w-full text-sm text-ink leading-7 break-words [overflow-wrap:anywhere]">
                  <RichMathText text={sec.body} />
                </div>
              </div>
            ))}
            <QuestionExplanationExtras sourceNote={current.sourceNote} langkahHitung={current.langkahHitung} legacyNote={current.legacyNote} />
          </div>

          <div className="flex flex-wrap gap-2 mt-1">
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setChosenMap((prev) => {
                  const next = { ...prev };
                  delete next[idx];
                  return next;
                });
              }}
              className="w-full sm:w-auto px-3.5 py-3 rounded-xl bg-surface-2 hover:bg-primary-soft border border-line text-ink font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-1 cursor-pointer flex-shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              Batalkan Jawaban
            </button>
            {idx > 0 && (
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  goToIdx(idx - 1);
                }}
                className="px-3.5 py-3 rounded-xl bg-surface-2 hover:bg-primary-soft border border-line text-ink font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-1 cursor-pointer flex-shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
                Sebelumnya
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                playSound('click');
                if (idx + 1 < sessionQuestions.length) {
                  goToIdx(idx + 1);
                } else {
                  setFinished(true);
                }
              }}
              className="flex-1 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 border-b-4 border-emerald-700 active:border-b-0 text-white font-display font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {idx + 1 < sessionQuestions.length ? 'Lanjut Soal Berikutnya' : 'Lihat Ringkasan Latihan'}
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}

      {!chosen && idx > 0 && (
        <button
          type="button"
          onClick={() => {
            playSound('click');
            goToIdx(idx - 1);
          }}
          className="self-start px-3.5 py-2 rounded-xl bg-surface-2 hover:bg-primary-soft border border-line text-ink-2 font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          Kembali ke Soal No. {idx}
        </button>
      )}
    </div>
  );
}

function resolveInitialScope(slug?: string): WorkspaceScope | null {
  if (!slug) return null;
  const s = slug.toLowerCase();
  if (s === 'tiu') return { slug: 'tiu', title: 'Tes Intelegensi Umum', pilar: 'TIU' };
  if (s === 'twk') return { slug: 'twk', title: 'Tes Wawasan Kebangsaan', pilar: 'TWK' };
  if (s === 'tkp') return { slug: 'tkp', title: 'Tes Karakteristik Pribadi', pilar: 'TKP' };
  if (s === 'all' || s === 'all-bank') return { slug: 'all-bank', title: 'Semua Bank & Pembahasan SKD', pilar: 'ALL' };

  const card = ALL_STUDY_CATALOG_CARDS.find((c) => c.slug === s && c.status === 'active');
  if (card) {
    return {
      slug: card.slug,
      title: card.title,
      pilar: card.track === 'pppk' ? 'TKP' : 'TIU',
      moduleSlug: card.slug,
      track: card.track,
      trackLabel: card.trackLabel,
      scoreScale: card.scoreScale,
    };
  }
  return null;
}

const OFFLINE_CACHE_NAME = 'pejuang-nip-v10';
const OFFLINE_CACHE_URLS_KEY = 'dpn_offline_pack_urls';
const OFFLINE_SAVED_AT_KEY = 'dpn_offline_pack_at';

function isOfflineCacheUrlList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((url) => typeof url === 'string' && url.startsWith('/'));
}

export default function StudySpaceView({
  questions,
  onBack,
  onOpenRoom,
  onPracticeInDuel,
  initialModuleSlug,
  initialMateriId,
  initialResumeLocation,
  selectedFormasi = 'umum',
  nickname = '',
}: StudySpaceViewProps) {
  const initialScope = initialResumeLocation?.kind === 'workspace'
    ? initialResumeLocation.scope
    : resolveInitialScope(initialModuleSlug);
  const initialMateri = initialResumeLocation?.kind === 'module'
    ? STUDY_MATERIALS.find((m) => m.id === initialResumeLocation.moduleId)
    : initialMateriId
      ? STUDY_MATERIALS.find((m) => m.id === initialMateriId)
    : undefined;

  const [activeTab, setActiveTab] = useState<StudyTab>(() =>
    initialResumeLocation?.tab ?? (initialModuleSlug === 'all-bank' ? 'bank' : 'materi')
  );
  const [pilarFilter, setPilarFilter] = useState<'ALL' | Kategori>(
    () => initialResumeLocation?.pilarFilter ?? initialScope?.pilar ?? 'ALL'
  );
  const [directoryQuery, setDirectoryQuery] = useState('');
  const [comingSoonCard, setComingSoonCard] = useState<StudyCatalogCard | null>(null);
  const [subView, setSubView] = useState<SubView>(() => {
    if (initialResumeLocation?.kind === 'source-models' && initialResumeLocation.collectionId) {
      return { kind: 'source-models', collectionId: initialResumeLocation.collectionId };
    }
    if (initialResumeLocation?.kind === 'directory') return { kind: 'directory' };
    if (initialResumeLocation?.kind === 'workspace' && initialResumeLocation.scope) {
      return { kind: 'workspace', scope: initialResumeLocation.scope };
    }
    if (initialMateri) {
      const scopeByModule = initialMateri.moduleSlug
        ? resolveInitialScope(initialMateri.moduleSlug)
        : undefined;
      return {
        kind: 'module',
        mod: initialMateri,
        returnScope: scopeByModule ?? {
          slug: initialMateri.kategori.toLowerCase(),
          title:
            initialMateri.kategori === 'TIU'
              ? 'Tes Intelegensi Umum'
              : initialMateri.kategori === 'TWK'
                ? 'Tes Wawasan Kebangsaan'
                : 'Tes Karakteristik Pribadi',
          pilar: initialMateri.kategori,
        },
      };
    }
    if (initialScope) {
      return { kind: 'workspace', scope: initialScope };
    }
    return { kind: 'directory' };
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let location: StudyResumeLocation;
    if (subView.kind === 'workspace') {
      location = { kind: 'workspace', safe: true, tab: activeTab, pilarFilter, scope: subView.scope };
    } else if (subView.kind === 'module') {
      location = { kind: 'module', safe: true, tab: activeTab, pilarFilter, moduleId: subView.mod.id };
    } else if (subView.kind === 'source-models') {
      location = { kind: 'source-models', safe: true, tab: activeTab, pilarFilter, collectionId: subView.collectionId };
    } else if (subView.kind === 'practice' || subView.kind === 'review') {
      location = subView.mod
        ? { kind: 'module', safe: false, tab: activeTab, pilarFilter, moduleId: subView.mod.id }
        : subView.scope
          ? { kind: 'workspace', safe: false, tab: activeTab, pilarFilter, scope: subView.scope }
          : { kind: 'directory', safe: false, tab: activeTab, pilarFilter };
    } else {
      location = { kind: 'directory', safe: true, tab: activeTab, pilarFilter };
    }
    try {
      window.sessionStorage.setItem(STUDY_RESUME_LOCATION_KEY, JSON.stringify(location));
    } catch {
      // Resume location is a convenience; keep the study screen usable if storage is unavailable.
    }
  }, [subView, activeTab, pilarFilter]);
  const [practiceNonce, setPracticeNonce] = useState(0);
  const [catalogManifest, setCatalogManifest] = useState<StudyCatalogManifest | null>(null);
  const [manifestLoading, setManifestLoading] = useState(true);
  const [loadedModulePacks, setLoadedModulePacks] = useState<Record<string, Question[]>>({});
  const [skdOverview, setSkdOverview] = useState<SkdOverview | null>(null);
  const [savedQuestions, setSavedQuestions] = useState<Question[]>([]);
  const [savedSummaries, setSavedSummaries] = useState<QuestionSummary[]>([]);
  const [skdLoadError, setSkdLoadError] = useState('');
  useEffect(() => {
    let active = true;
    loadSkdOverview().then((data) => { if (active) setSkdOverview(data); }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/data/source-packs/irit-tech-id-skb-prakom.json')
      .then((res) => (res.ok ? res.json() : []))
      .then((data: unknown) => {
        if (cancelled || !Array.isArray(data) || data.length === 0) return;
        const valid = (data as Question[]).filter(isPlayableQuestion);
        if (valid.length === 0) return;
        setLoadedModulePacks((prev) =>
          prev['source-irit-tech-id-skb-prakom']
            ? prev
            : { ...prev, 'source-irit-tech-id-skb-prakom': valid }
        );
      })
      .catch(() => {
        // ignore offline/optional source pack fetch failure
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const [failedPackSlugs, setFailedPackSlugs] = useState<Record<string, boolean>>({});
  const [packRetryNonce, setPackRetryNonce] = useState(0);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => loadBookmarkedQuestionIds());
  const [wrongIds, setWrongIds] = useState<string[]>(() => loadWrongHistoryIds());
  const [reviewQueue, setReviewQueue] = useState<ReviewQueueItem[]>(() => loadReviewQueue());
  const [reviewSnapshotAt, setReviewSnapshotAt] = useState<number>(() => Date.now());
  const [masteryList, setMasteryList] = useState(() => loadTopicMastery());
  const [studyStreak, setStudyStreak] = useState<StudyStreakState>(() => loadStudyStreak());
  const [latestTryout, setLatestTryout] = useState<TryoutSesiRingkas | null>(
    () => loadSesiFromLocal(nickname).find((s) => !s.mode || isSkdTryoutMode(s.mode)) ?? null
  );
  const [offlinePackState, setOfflinePackState] = useState<'idle' | 'saving' | 'ready' | 'error'>('idle');
  const [offlineSavedAt, setOfflineSavedAt] = useState<string | null>(null);

  const activeRequestedPackSlug = useMemo(() => {
    if (subView.kind === 'workspace') {
      if (subView.scope.moduleSlug) return subView.scope.moduleSlug;
      return null;
    }
    if (subView.kind === 'module') {
      return subView.mod.moduleSlug ?? null;
    }
    return null;
  }, [subView]);
  const activePackHasFailed = Boolean(
    activeRequestedPackSlug && failedPackSlugs[activeRequestedPackSlug]
  );

  useEffect(() => {
    let active = true;
    const checkCached = async () => {
      try {
        const savedMeta = typeof window !== 'undefined' ? localStorage.getItem(OFFLINE_SAVED_AT_KEY) : null;
        const savedUrlsRaw = typeof window !== 'undefined' ? localStorage.getItem(OFFLINE_CACHE_URLS_KEY) : null;
        const parsedUrls: unknown = savedUrlsRaw ? JSON.parse(savedUrlsRaw) : null;
        const savedUrls = isOfflineCacheUrlList(parsedUrls) ? parsedUrls : [];
        if (savedMeta && savedUrls.length > 0 && typeof caches !== 'undefined') {
          const cache = await caches.open(OFFLINE_CACHE_NAME);
          const cachedResponses = await Promise.all(savedUrls.map((url) => cache.match(url)));
          if (active && cachedResponses.every(Boolean)) {
            setOfflinePackState('ready');
            setOfflineSavedAt(savedMeta);
            return;
          }
        }
        if (active && typeof window !== 'undefined' && (savedMeta || savedUrlsRaw)) {
          localStorage.removeItem(OFFLINE_SAVED_AT_KEY);
          localStorage.removeItem(OFFLINE_CACHE_URLS_KEY);
        }
      } catch {
        if (active) setOfflinePackState('error');
      }
    };
    Promise.resolve().then(checkCached);
    loadCatalogManifest()
      .then((man) => {
        if (active && man) setCatalogManifest(man);
      })
      .finally(() => {
        if (active) setManifestLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!activeRequestedPackSlug) return;
    if (['twk', 'tiu', 'tkp'].includes(activeRequestedPackSlug)) return;
    if (loadedModulePacks[activeRequestedPackSlug]?.length) return;
    if (activePackHasFailed) return;
    const packSlug = activeRequestedPackSlug;
    let active = true;
    loadModulePackQuestions(packSlug)
      .then((packQs) => {
        if (!active) return;
        if (packQs.length > 0) {
          setLoadedModulePacks((prev) => ({
            ...prev,
            [packSlug]: packQs,
          }));
        } else {
          setFailedPackSlugs((prev) => ({ ...prev, [packSlug]: true }));
        }
      })
      .catch(() => {
        if (active) {
          setFailedPackSlugs((prev) => ({ ...prev, [packSlug]: true }));
        }
      });
    return () => {
      active = false;
    };
  }, [activeRequestedPackSlug, loadedModulePacks, activePackHasFailed, packRetryNonce]);

  const isPackLoading = Boolean(
    activeRequestedPackSlug &&
      !loadedModulePacks[activeRequestedPackSlug]?.length &&
      !activePackHasFailed
  );

  const retryActivePack = () => {
    if (!activeRequestedPackSlug) return;
    setFailedPackSlugs((prev) => {
      const next = { ...prev };
      delete next[activeRequestedPackSlug];
      return next;
    });
    setPackRetryNonce((nonce) => nonce + 1);
  };

  const handleSaveOfflinePack = async () => {
    if (offlinePackState === 'saving') return;
    playSound('click');
    setOfflinePackState('saving');
    try {
      const modulePackPromise = activeRequestedPackSlug
        ? loadModulePackQuestions(activeRequestedPackSlug)
        : Promise.resolve(null);
      const [bank, manifest, modulePack] = await Promise.all([
        loadQuestionBank(),
        loadCatalogManifest(),
        modulePackPromise,
      ]);
      if (bank.length === 0 || !manifest || (activeRequestedPackSlug && !modulePack?.length)) {
        throw new Error('Bank soal atau manifest tidak tersedia untuk disimpan offline.');
      }
      if (typeof caches === 'undefined') {
        throw new Error('Cache offline tidak didukung browser ini.');
      }
      await saveOfflineSkd();
      const cacheUrls = [
        '/data/catalog-manifest.json',
        '/api/questions/meta',
        ...(activeRequestedPackSlug
          ? [`/data/packs/${encodeURIComponent(activeRequestedPackSlug)}.json`]
          : []),
      ];
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      await Promise.all(cacheUrls.map((url) => cache.add(url)));
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready.catch(() => null);
        reg?.active?.postMessage({ type: 'CACHE_OFFLINE_PACK' });
      }
      const nowIso = new Date().toISOString();
      if (typeof window !== 'undefined') {
        localStorage.setItem(OFFLINE_CACHE_URLS_KEY, JSON.stringify(cacheUrls));
        localStorage.setItem(OFFLINE_SAVED_AT_KEY, nowIso);
      }
      playSound('correct');
      setOfflineSavedAt(nowIso);
      setOfflinePackState('ready');
    } catch {
      setOfflinePackState('error');
    }
  };

  const playableQuestions = useMemo(() => questions.filter(isPlayableQuestion), [questions]);
  const coreSkdIdSet = useMemo(() => new Set(playableQuestions.map((q) => q.id)), [playableQuestions]);
  const allCatalogQuestions = useMemo(() => {
    const byId = new Map<string, Question>();
    for (const q of playableQuestions) byId.set(q.id, q);
    for (const q of savedQuestions) byId.set(q.id, q);
    for (const list of Object.values(loadedModulePacks)) {
      for (const q of list) byId.set(q.id, q);
    }
    return Array.from(byId.values());
  }, [playableQuestions, loadedModulePacks, savedQuestions]);
  const sourceCollections = useMemo(
    () => {
      const collections = new Map(getStudySourceCollections(allCatalogQuestions).map((c) => [c.id, c]));
      for (const c of skdOverview?.collections ?? []) collections.set(c.id, c);
      return [...collections.values()];
    },
    [allCatalogQuestions, skdOverview]
  );
  const questionById = useMemo(() => {
    const map = new Map<string, Question>();
    allCatalogQuestions.forEach((q) => map.set(q.id, q));
    return map;
  }, [allCatalogQuestions]);

  const dueQueueIds = useMemo(
    () => reviewQueue.filter((item) => item.dueAt <= reviewSnapshotAt).map((item) => item.questionId),
    [reviewQueue, reviewSnapshotAt]
  );

  useEffect(() => {
    const ids = [...new Set([...wrongIds, ...bookmarkedIds, ...dueQueueIds])];
    let active = true;
    if (!ids.length) {
      void Promise.resolve().then(() => {
        if (active) { setSavedSummaries([]); setSavedQuestions([]); }
      });
      return () => { active = false; };
    }
    lookupQuestionSummaries(ids).then((items) => { if (active) setSavedSummaries(items); }).catch(() => {});
    lookupQuestions(ids.slice(0, 100)).then((items) => { if (active) setSavedQuestions(items); }).catch(() => {});
    return () => { active = false; };
  }, [wrongIds, bookmarkedIds, dueQueueIds]);

  const scheduledSrsCount = useMemo(
    () => reviewQueue.filter((item) => item.dueAt > reviewSnapshotAt).length,
    [reviewQueue, reviewSnapshotAt]
  );

  const dueQueueQuestions = useMemo(() => {
    const picked: Question[] = [];
    const seen = new Set<string>();
    for (const id of [...dueQueueIds, ...bookmarkedIds]) {
      if (seen.has(id)) continue;
      const q = questionById.get(id);
      if (q) {
        seen.add(id);
        picked.push(q);
      }
    }
    return picked;
  }, [dueQueueIds, bookmarkedIds, questionById]);

  const priorityTopics = useMemo(
    () => getTopPriorityTopics(masteryList, reviewQueue, questionById, 3),
    [masteryList, reviewQueue, questionById]
  );

  const readiness = useMemo(
    () =>
      computePassingGradeReadiness({
        mastery: masteryList,
        latestTryout,
        formasi: selectedFormasi,
      }),
    [masteryList, latestTryout, selectedFormasi]
  );

  const smartDrill = useMemo(
    () =>
      buildSmartDrillSelection(playableQuestions, {
        wrongIds,
        dueIds: dueQueueIds,
        mastery: masteryList,
        limit: 10,
      }),
    [playableQuestions, wrongIds, dueQueueIds, masteryList]
  );

  const handleRefreshSavedState = () => {
    setBookmarkedIds(loadBookmarkedQuestionIds());
    setWrongIds(loadWrongHistoryIds());
    setReviewQueue(loadReviewQueue());
    setReviewSnapshotAt(getReviewSnapshotTime());
    setMasteryList(loadTopicMastery());
    setStudyStreak(loadStudyStreak());
    setLatestTryout(loadSesiFromLocal(nickname)[0] ?? null);
  };

  const handleToggleBookmark = (id: string) => {
    playSound('click');
    setBookmarkedIds(toggleBookmarkedQuestionId(id));
  };

  const handleOpenWorkspace = (scope: WorkspaceScope, tab: StudyTab = 'materi') => {
    handleRefreshSavedState();
    setPilarFilter(scope.pilar);
    setActiveTab(tab);
    setSubView({ kind: 'workspace', scope });
  };

  const startPractice = (
    title: string,
    pool: Question[],
    returnTo: 'directory' | 'workspace' | 'module',
    scope?: WorkspaceScope,
    mod?: StudyMaterialModule,
    timedSeconds = 0
  ) => {
    const limit = timedSeconds > 0 ? Math.min(25, pool.length) : 10;
    const picked = pickPracticeSet(pool, limit);
    if (picked.length === 0) return;
    setPracticeNonce((n) => n + 1);
    setSubView({ kind: 'practice', title, pool: picked, sourcePool: pool, timedSeconds, returnTo, scope, mod });
  };

  const startSkdPractice = (
    title: string, filters: SkdFilters, returnTo: 'directory' | 'workspace' | 'module',
    scope?: WorkspaceScope, mod?: StudyMaterialModule
  ) => {
    setSkdLoadError('');
    void practiceSkd(filters).then((items) => {
      if (!items.length) {
        setSkdLoadError('Belum ada soal sumber yang cocok untuk latihan ini.');
        return;
      }
      setPracticeNonce((n) => n + 1);
      setSubView({ kind: 'practice', title, pool: items, sourcePool: items, returnTo, scope, mod, skdFilters: filters });
    }).catch(() => setSkdLoadError('Gagal menyiapkan latihan SKD. Coba lagi.'));
  };

  const openBankReview = (
    title: string,
    ids: string[],
    returnTo: 'directory' | 'workspace' = 'workspace',
    scope?: WorkspaceScope
  ) => {
    if (ids.length) setSubView({ kind: 'saved-review', title, ids, returnTo, scope });
  };

  if (subView.kind === 'saved-review') {
    return <PagedSavedReview title={subView.title} ids={subView.ids}
      onPracticeQuestions={onPracticeInDuel}
      onBack={() => setSubView(subView.returnTo === 'workspace' && subView.scope
        ? { kind: 'workspace', scope: subView.scope } : { kind: 'directory' })} />;
  }

  // Sub-view: Review Explorer
  if (subView.kind === 'review') {
    return (
      <QuestionReviewExplorer
        title={subView.title}
        subtitle={`${subView.entries.length} soal tersimpan siap dipelajari`}
        entries={subView.entries}
        onBack={() => {
          handleRefreshSavedState();
          if (subView.returnTo === 'module' && subView.mod) {
            setSubView({ kind: 'module', mod: subView.mod, returnScope: subView.scope });
          } else if (subView.returnTo === 'workspace' && subView.scope) {
            setSubView({ kind: 'workspace', scope: subView.scope });
          } else {
            setSubView({ kind: 'directory' });
          }
        }}
        onPracticeQuestions={(ids) => onPracticeInDuel(ids)}
      />
    );
  }

  // Sub-view: Interactive Practice (Untimed or Kecermatan 60s)
  if (subView.kind === 'practice') {
    return (
      <StudyPracticeRunner
        key={practiceNonce}
        title={subView.title}
        sessionQuestions={subView.pool}
        timedSeconds={subView.timedSeconds}
        bookmarkedIds={bookmarkedIds}
        onToggleBookmark={handleToggleBookmark}
        onOpenReview={(entries) =>
          setSubView({
            kind: 'review',
            title: `Pembahasan: ${subView.title}`,
            entries,
            returnTo: subView.returnTo,
            scope: subView.scope,
            mod: subView.mod,
          })
        }
        onRestartSet={() => {
          if (subView.skdFilters) {
            startSkdPractice(subView.title, subView.skdFilters, subView.returnTo, subView.scope, subView.mod);
            return;
          }
          const fullPool = subView.sourcePool && subView.sourcePool.length > 0
            ? subView.sourcePool
            : subView.mod
            ? matchModuleQuestions(subView.mod, allCatalogQuestions)
            : subView.scope?.moduleSlug
            ? allCatalogQuestions.filter((q) => q.moduleSlug === subView.scope?.moduleSlug)
            : subView.scope && subView.scope.pilar !== 'ALL'
            ? playableQuestions.filter((q) => q.kategori === subView.scope?.pilar)
            : playableQuestions.filter((q) => wrongIds.includes(q.id) || bookmarkedIds.includes(q.id));
          startPractice(
            subView.title,
            fullPool.length > 0 ? fullPool : subView.pool,
            subView.returnTo,
            subView.scope,
            subView.mod,
            subView.timedSeconds ?? 0
          );
        }}
        onBack={() => {
          handleRefreshSavedState();
          if (subView.returnTo === 'module' && subView.mod) {
            setSubView({ kind: 'module', mod: subView.mod, returnScope: subView.scope });
          } else if (subView.returnTo === 'workspace' && subView.scope) {
            setSubView({ kind: 'workspace', scope: subView.scope });
          } else {
            setSubView({ kind: 'directory' });
          }
        }}
      />
    );
  }

  // Sub-view: Reading Module Detail
  if (subView.kind === 'module') {
    const mod = subView.mod;
    const modQuestions = matchModuleQuestions(mod, allCatalogQuestions);
    const modIds = modQuestions.map((q) => q.id);
    const modCount = countModuleQuestionsFromManifest(mod, catalogManifest?.subStatsByModule, catalogManifest?.modules) ?? modQuestions.length;

    return (
      <div className="flex flex-col gap-4 p-4 pb-5 md:p-6 bg-background md:bg-surface md:rounded-[24px] md:border md:border-line">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              if (subView.returnScope) {
                setSubView({ kind: 'workspace', scope: subView.returnScope });
              } else {
                setSubView({ kind: 'directory' });
              }
            }}
            aria-label="Kembali ke daftar materi"
            className="w-11 h-11 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-ink hover:bg-surface-2 cursor-pointer flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${KATEGORI_BADGE[mod.kategori]}`}>
                {mod.trackLabel ?? mod.kategori}
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-ink-2">
                <Clock className="w-3 h-3" /> Baca {mod.readMinutes} mnt · {modCount} soal latihan
              </span>
            </div>
            <h1 className="font-display font-black text-base sm:text-lg text-ink mt-0.5 leading-snug">
              {mod.title}
            </h1>
          </div>
        </div>

        {/* Material Sections */}
        <div className="flex flex-col gap-3">
          {mod.sections.map((sec, sIdx) => (
            <div key={sIdx} className="rounded-2xl border border-line bg-surface p-4">
              <h2 className="font-display font-black text-sm text-sky-700 mb-2.5 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 flex-shrink-0" />
                {sec.heading}
              </h2>
              <ul className="space-y-2">
                {sec.points.map((pt, pIdx) => (
                  <li key={pIdx} className="flex items-start gap-2 text-xs sm:text-sm text-ink leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-2 flex-shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {mod.sourceMaterials && mod.sourceMaterials.length > 0 && (
            <div className="rounded-2xl border border-sky-300/50 bg-sky-50 p-4">
              <p className="font-display text-sm font-black text-sky-900">Materi Lengkap</p>
              <p className="mt-1 text-xs leading-relaxed text-sky-800">
                Buka dokumen sumber untuk tabel, ilustrasi, dan pembahasan lengkap.
              </p>
              <div className="mt-3 flex flex-col gap-2">
                {mod.sourceMaterials.map((source) => (
                  <a
                    key={source.href}
                    href={source.href}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-sky-200 bg-white px-3 py-2 text-xs font-extrabold text-sky-800 hover:border-sky-400 sm:text-sm"
                  >
                    <span>{source.title}</span>
                    <ExternalLink className="h-4 w-4 flex-shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {mod.sourcePdfReferences && mod.sourcePdfReferences.length > 0 && (
            <details className="rounded-2xl border border-sky-300/50 bg-sky-50 p-4">
              <summary className="cursor-pointer font-display text-sm font-black text-sky-900">
                Rujukan PDF yang dicocokkan ({mod.sourcePdfReferences.length})
              </summary>
              <p className="mt-1 text-xs leading-relaxed text-sky-800">
                Halaman soal dan pembahasan dicatat dari metadata sumber bank. Gunakan nomor halaman ini untuk memeriksa asal contoh dan rumus.
              </p>
              <ul className="mt-3 flex flex-col gap-2">
                {mod.sourcePdfReferences.map((source) => (
                  <li key={source.title} className="rounded-xl border border-sky-200 bg-white px-3 py-2 text-xs leading-relaxed text-sky-950">
                    <p className="font-bold">{source.title}</p>
                    <p className="mt-0.5">Soal PDF hlm. {source.questionPages} · Pembahasan PDF hlm. {source.explanationPages}</p>
                    <p className="mt-0.5 text-sky-800">Topik: {source.topics.join(', ')}</p>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {/* Trap Warning */}
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-display font-extrabold uppercase tracking-wider text-amber-800">
                Jebakan yang Sering Muncul
              </p>
              <p className="text-xs sm:text-sm text-amber-900 leading-relaxed mt-0.5">{mod.trapWarning}</p>
            </div>
          </div>
        </div>

        {/* Practice CTAs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            disabled={modCount === 0}
            onClick={() => {
              playSound('click');
              if (!mod.moduleSlug) startSkdPractice(mod.title, { kategori: mod.kategori, material: mod.id }, 'module', subView.returnScope, mod);
              else startPractice(mod.title, modQuestions, 'module', subView.returnScope, mod);
            }}
            className="py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 border-b-4 border-emerald-700 active:border-b-0 text-white font-display font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            Latihan Santai (10 Soal)
          </button>

          {mod.moduleSlug ? (
            <button
              type="button"
              disabled={modQuestions.length === 0}
              onClick={() => {
                playSound('click');
                if (mod.moduleSlug === 'skb-psikotes') {
                  startPractice('Mode Kecermatan Psikotes SKB', modQuestions, 'module', subView.returnScope, mod, 60);
                } else {
                  const scope = resolveInitialScope(mod.moduleSlug);
                  if (scope) handleOpenWorkspace(scope, 'bank');
                }
              }}
              className="py-3 px-4 rounded-2xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 border-b-4 border-sky-700 active:border-b-0 text-white font-display font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {mod.moduleSlug === 'skb-psikotes' ? (
                <>
                  <Clock className="w-4 h-4" />
                  Mode Kecermatan (60 Detik)
                </>
              ) : (
                <>
                  <BookOpen className="w-4 h-4" />
                  Buka Bank Soal {modQuestions.length.toLocaleString('id-ID')} Item
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              disabled={modIds.length === 0}
              onClick={() => {
                playSound('click');
                const coreIds = modIds.filter((id) => coreSkdIdSet.has(id));
                onPracticeInDuel(coreIds.length > 0 ? coreIds : modIds);
              }}
              className="py-3 px-4 rounded-2xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 border-b-4 border-sky-700 active:border-b-0 text-white font-display font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Swords className="w-4 h-4" />
              Duel Bot Topik Ini
            </button>
          )}
        </div>
      </div>
    );
  }

  // ============================================================
  // LEVEL 1: DIREKTORI RUANG BELAJAR 2.0 (SKD CPNS + Peta CASN)
  // ============================================================
  if (subView.kind === 'directory') {
    const filteredGroups = filterStudyTrackGroupsByQuery(STUDY_TRACK_GROUPS, directoryQuery);
    const normalizedQuery = directoryQuery.trim().toLowerCase();
    const filteredSourceCollections = sourceCollections.filter((collection) =>
      [collection.title, ...collection.topics].some((value) =>
        value.toLowerCase().includes(normalizedQuery)
      )
    );

    return (
      <div className="stitch-study mx-auto flex w-full max-w-[960px] flex-col gap-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                playSound('click');
                onBack();
              }}
              aria-label="Kembali ke Beranda"
              className="w-11 h-11 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-ink hover:bg-surface-2 cursor-pointer flex-shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-bold text-ink leading-tight sm:text-[28px]">
                Direktori Belajar &amp; Sumber Soal
              </h1>
              <p className="text-[11px] sm:text-xs font-bold text-ink-2 mt-0.5">
                {catalogManifest
                  ? `${catalogManifest.total.toLocaleString('id-ID')} soal aktif di ${catalogManifest.moduleCount} modul`
                  : `${playableQuestions.length.toLocaleString('id-ID')} soal SKD aktif · Materi & Peta Jalur CASN`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-display font-black px-2.5 py-1.5 rounded-xl bg-orange-500/15 border border-orange-400/35 text-orange-300 tabular-nums">
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              Streak {studyStreak.streakDays} Hari · {Math.min(studyStreak.todaySolved, studyStreak.dailyGoal)}/{studyStreak.dailyGoal} soal
            </span>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-display font-black uppercase tracking-wider px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-700">
              <Layers className="w-3.5 h-3.5" />
              SKD 2026 Aktif
            </span>
          </div>
        </div>

        {/* Search + Shortcut Pills */}
        <div className="stitch-panel flex flex-col gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-ink-2 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={directoryQuery}
              onChange={(e) => setDirectoryQuery(e.target.value)}
              placeholder="Cari modul atau paket sumber: TWK, TIU, TKP, CPNS by Yudi..."
              className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-surface-2/70 border border-line focus:border-sky-400 focus:outline-none text-xs sm:text-sm text-ink placeholder:text-ink-2/75"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                playSound('click');
                handleOpenWorkspace({ slug: 'all-bank', title: 'Semua Bank & Pembahasan SKD', pilar: 'ALL' }, 'bank');
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-surface-2 hover:bg-primary-soft border border-line text-sky-700 font-display font-extrabold text-[11px] flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Semua Bank ({(skdOverview?.total ?? playableQuestions.length).toLocaleString('id-ID')})
            </button>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                if (dueQueueQuestions.length > 0) {
                  startPractice('Ulangi Soal Salah & Ragu', dueQueueQuestions, 'directory');
                } else {
                  handleOpenWorkspace({ slug: 'all-pr', title: 'PR Soal Salah & Tersimpan ★', pilar: 'ALL' }, 'bank');
                }
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-surface-2 hover:bg-primary-soft border border-line text-rose-700 font-display font-extrabold text-[11px] flex items-center gap-1.5 cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Ulangi Salah &amp; Ragu ({dueQueueIds.length})
            </button>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                handleOpenWorkspace({ slug: 'all-bookmark', title: 'Soal Tersimpan ★', pilar: 'ALL' }, 'bank');
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-surface-2 hover:bg-primary-soft border border-line text-amber-800 font-display font-extrabold text-[11px] flex items-center gap-1.5 cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5" />
              Tersimpan ★ ({bookmarkedIds.length})
            </button>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                handleOpenWorkspace({ slug: 'all-rapor', title: 'Rapor Kelemahan Topik SKD', pilar: 'ALL' }, 'rapor');
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-surface-2 hover:bg-primary-soft border border-line text-emerald-700 font-display font-extrabold text-[11px] flex items-center gap-1.5 cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Rapor Topik
            </button>
          </div>
        </div>

        {filteredSourceCollections.length > 0 && (
          <section className="flex flex-col gap-2.5">
            <div>
              <h2 className="font-display text-xl font-bold text-ink tracking-tight">
                Sumber Utama SKD CPNS
              </h2>
              <p className="text-[11px] text-ink-2 leading-snug">
                Jelajahi soal berdasarkan paket dan subtopik asal.
              </p>
            </div>
            <div className="stitch-source-list">
              {filteredSourceCollections.map((collection) => (
                <button key={collection.id} type="button" onClick={() => {
                  playSound('click');
                  setSubView({ kind: 'source-models', collectionId: collection.id });
                }} className="stitch-source-row">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-sm border border-[#172033] bg-secondary text-ink">
                    <BookOpen size={19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-base font-bold text-ink">{collection.title}</span>
                    <span className="mt-1 line-clamp-2 text-sm leading-relaxed text-ink-2">{collection.topics.join(' · ')}</span>
                  </span>
                  <span className="stitch-source-link">
                    <span className="font-mono-tabular text-xs font-bold">{collection.questionCount.toLocaleString('id-ID')} soal</span>
                    <span className="inline-flex items-center gap-1 rounded-sm border-2 border-[#172033] bg-primary px-3 py-2 text-xs font-bold text-white">
                      Buka Sumber <ChevronRight size={15} />
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Offline PWA Strip + Smart Drill */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-stretch">
          {/* Paket Belajar Offline PWA */}
          <details className="self-start rounded-2xl border border-line bg-surface">
            <summary className="min-h-[44px] cursor-pointer px-3.5 py-2.5 text-xs font-display font-extrabold text-ink marker:text-sky-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400">
              Paket soal offline
              <span className="ml-2 text-[10px] font-sans font-medium text-ink-2">
                {offlinePackState === 'ready'
                  ? 'Tersimpan'
                  : offlinePackState === 'error'
                    ? 'Gagal menyimpan'
                    : `${playableQuestions.length.toLocaleString('id-ID')} soal tersedia`}
              </span>
            </summary>
            <div className="px-3.5 pb-3.5">
              <div className="flex items-center justify-between gap-2.5 border-t border-line pt-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                      offlinePackState === 'ready' ? 'bg-emerald-500/20 text-emerald-700' : 'bg-sky-500/15 text-sky-700'
                    }`}
                  >
                    {offlinePackState === 'ready' ? <Wifi className="w-4 h-4" /> : <Download className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-display font-extrabold text-ink">
                      {offlinePackState === 'ready' ? 'Paket Bank Soal Tersimpan Offline' : 'Simpan Paket Soal Offline'}
                    </p>
                    <p className="text-[10px] text-ink-2 truncate">
                      {offlinePackState === 'ready'
                        ? offlineSavedAt
                          ? `${playableQuestions.length.toLocaleString('id-ID')} soal siap offline · ${new Date(offlineSavedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}`
                          : `${playableQuestions.length.toLocaleString('id-ID')} soal sudah ter-cache untuk belajar tanpa kuota`
                        : offlinePackState === 'error'
                          ? 'Gagal menyimpan cache — cek koneksi lalu coba lagi'
                          : `Unduh ${playableQuestions.length.toLocaleString('id-ID')} soal & shard SKD ke penyimpanan perangkat`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={offlinePackState === 'saving'}
                  onClick={handleSaveOfflinePack}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-[11px] font-display font-black flex items-center gap-1.5 flex-shrink-0 cursor-pointer disabled:opacity-60 ${
                    offlinePackState === 'ready'
                      ? 'bg-surface-2 hover:bg-primary-soft border-line text-emerald-700'
                      : 'bg-sky-500 hover:bg-sky-400 border-sky-400/50 text-white'
                  }`}
                >
                  {offlinePackState === 'saving' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Menyimpan…
                    </>
                  ) : offlinePackState === 'ready' ? (
                    <>
                      <CheckCircle className="w-3.5 h-3.5" />
                      Perbarui
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" />
                      Simpan Offline
                    </>
                  )}
                </button>
              </div>
            </div>
          </details>

          {/* Smart Drill Adaptif */}
          {smartDrill.questions.length > 0 && (
            <div className="rounded-2xl border border-primary/30 bg-primary-soft/50 px-3.5 py-2.5 flex items-center justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-1.5">
                <Target className="w-3.5 h-3.5 flex-shrink-0 text-amber-400" />
                <p className="font-display font-black text-xs text-ink truncate">
                  {smartDrill.title} · {smartDrill.questions.length} soal
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    startPractice(smartDrill.title, smartDrill.questions, 'directory');
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-black text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" /> Latih
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    onPracticeInDuel(smartDrill.questions.map((q) => q.id));
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-display font-black text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <Swords className="w-3.5 h-3.5" /> Duel
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Grouped Track Cards */}
        {filteredGroups.length === 0 && filteredSourceCollections.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface py-10 px-4 text-center">
            <p className="font-display font-bold text-sm text-ink-2">
              Tidak ada modul yang cocok dengan pencarian &ldquo;{directoryQuery}&rdquo;
            </p>
          </div>
        ) : filteredGroups.length > 0 ? (
          <div className="flex flex-col gap-5">
            {filteredGroups.map((group) => (
              <section key={group.track} className="flex flex-col gap-2.5">
                <div>
                  <h2 className="font-display font-black text-base text-ink tracking-tight">
                    {group.heading}
                  </h2>
                  <p className="text-[11px] text-ink-2 leading-snug">{group.subtitle}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3">
                  {group.cards.map((card) => {
                    const count = countQuestionsForCard(
                      card,
                      allCatalogQuestions,
                      catalogManifest?.modules
                    );
                    const isActive = card.status === 'active';

                    return (
                      <button
                        key={card.slug}
                        type="button"
                        onClick={() => {
                          playSound('click');
                          if (isActive && card.kategoriFilter) {
                            handleOpenWorkspace(
                              {
                                slug: card.slug,
                                title: card.title,
                                pilar: card.kategoriFilter,
                              },
                              'materi'
                            );
                          } else if (isActive) {
                            handleOpenWorkspace(
                              {
                                slug: card.slug,
                                title: card.title,
                                pilar: card.track === 'pppk' ? 'TKP' : 'TIU',
                                moduleSlug: card.slug,
                                track: card.track,
                                trackLabel: card.trackLabel,
                                scoreScale: card.scoreScale,
                              },
                              'materi'
                            );
                          } else {
                            setComingSoonCard(card);
                          }
                        }}
                        className={`text-left rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all cursor-pointer ${
                          isActive
                            ? 'border-line hover:border-sky-400/70 bg-surface hover:bg-surface-2 shadow-sm'
                            : 'border-line hover:border-line bg-surface-2/70 hover:bg-surface'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`w-10 h-10 rounded-xl border flex items-center justify-center font-display font-black text-base flex-shrink-0 ${
                              ACCENT_ICON_STYLE[card.accent]
                            } ${!isActive ? 'opacity-75' : ''}`}
                          >
                            {card.emoji}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span
                                className={`text-[10px] font-display font-black uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                                  isActive
                                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-700'
                                    : 'bg-surface-2 border-line text-ink-2'
                                }`}
                              >
                                {isActive
                                  ? card.kategoriFilter
                                    ? 'AKTIF · SKD'
                                    : card.scoreScale === '1-4'
                                      ? 'AKTIF · SKOR 1–4'
                                      : `AKTIF · ${card.trackLabel.toUpperCase()}`
                                  : 'SEGERA HADIR'}
                              </span>
                            </div>
                            <h3 className="font-display font-black text-sm text-ink mt-1.5 leading-snug">
                              {card.title}
                            </h3>
                            <p className="text-xs text-ink-2 mt-1 line-clamp-2 leading-relaxed">
                              {card.description}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-line">
                          <span
                            className={`text-xs font-display font-extrabold tabular-nums ${
                              isActive ? 'text-sky-700' : 'text-ink-2/75'
                            }`}
                          >
                            {isActive
                              ? manifestLoading && count === 0
                                ? 'Memuat paket jalur…'
                                : (() => {
                                    const baseMods = card.kategoriFilter
                                      ? STUDY_MATERIALS.filter(
                                          (m) => !m.moduleSlug && m.kategori === card.kategoriFilter
                                        ).length
                                      : STUDY_MATERIALS.filter((m) => m.moduleSlug === card.slug).length;
                                    const totalMods = baseMods + (card.slug === 'skb-komputer' ? 6 : 0);
                                    return totalMods > 0
                                      ? `${totalMods} modul · ${count.toLocaleString('id-ID')} soal`
                                      : `${count.toLocaleString('id-ID')} soal tersedia`;
                                  })()
                              : '0 soal tersedia · Roadmap'}
                          </span>
                          {isActive ? (
                            <ChevronRight className="w-4 h-4 text-sky-600 flex-shrink-0" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-ink-2/75 flex-shrink-0" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : null}

        {/* Bottom Readiness CTA Banner */}
        <div className="rounded-2xl border border-sky-500/40 bg-gradient-to-r from-sky-600/20 via-indigo-600/20 to-emerald-600/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="font-display font-black text-sm sm:text-base text-ink flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-800" />
              Siap Menguji Ketajaman SKD Sekarang?
            </p>
            <p className="text-xs text-ink-2 mt-0.5">
              Terapkan materi ke sesi Latihan Santai bebas timer atau langsung tantang Duel Bot interaktif.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => {
                playSound('click');
                startPractice('Latihan Campuran SKD', smartDrill.questions.length ? smartDrill.questions : playableQuestions, 'directory');
              }}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 border-b-[3px] border-emerald-700 active:border-b-0 text-white font-display font-black text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> Latihan Cerdas SKD
            </button>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                onPracticeInDuel(smartDrill.questions.map((q) => q.id));
              }}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 border-b-[3px] border-sky-700 active:border-b-0 text-white font-display font-black text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Swords className="w-3.5 h-3.5" /> Duel Bot Arena
            </button>
          </div>
        </div>

        {/* Roadmap Transparency Modal for Segera Hadir Cards */}
        {comingSoonCard && (
          <div
            className="fixed inset-0 z-50 bg-inverse/50 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-5 shadow-2xl flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center text-base ${ACCENT_ICON_STYLE[comingSoonCard.accent]}`}
                  >
                    {comingSoonCard.emoji}
                  </div>
                  <div>
                    <span className="text-[10px] font-display font-black uppercase tracking-wider text-amber-800">
                      SEGERA HADIR · {comingSoonCard.trackLabel}
                    </span>
                    <h3 className="font-display font-black text-base text-ink leading-tight">
                      {comingSoonCard.title}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Tutup dialog roadmap"
                  onClick={() => setComingSoonCard(null)}
                  className="w-9 h-9 rounded-lg bg-surface-2 border border-line flex items-center justify-center text-ink-2 hover:text-ink cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs sm:text-sm text-ink-2 leading-relaxed">
                {comingSoonCard.description}
              </p>

              <div className="rounded-xl bg-surface-2/70 border border-line p-3 text-xs text-sky-800 leading-relaxed">
                <strong className="text-sky-700 block mb-0.5">Info Roadmap &amp; Transparansi Bank:</strong>
                {comingSoonCard.roadmapNote ||
                  'Modul ini masih dalam tahap kurasi bank soal bersih bebas duplikat agar standar pembahasan tetap tinggi.'}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    const fallbackPilar: Kategori =
                      comingSoonCard.track === 'pppk'
                        ? 'TKP'
                        : comingSoonCard.track === 'kedinasan' || comingSoonCard.track === 'psikotes-skb'
                          ? 'TIU'
                          : 'TWK';
                    const targetSlug = fallbackPilar.toLowerCase();
                    const titleMap: Record<Kategori, string> = {
                      TIU: 'Tes Intelegensi Umum',
                      TWK: 'Tes Wawasan Kebangsaan',
                      TKP: 'Tes Karakteristik Pribadi',
                    };
                    setComingSoonCard(null);
                    handleOpenWorkspace({ slug: targetSlug, title: titleMap[fallbackPilar], pilar: fallbackPilar }, 'materi');
                  }}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" /> Latih Modul SKD Serupa
                </button>
                <button
                  type="button"
                  onClick={() => setComingSoonCard(null)}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-surface-2 hover:bg-primary-soft border border-line text-ink font-display font-extrabold text-xs cursor-pointer"
                >
                  Mengerti, Kembali
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (subView.kind === 'source-models') {
    const collection = sourceCollections.find((item) => item.id === subView.collectionId);
    if (!collection) return null;

    return (
      <div className="flex flex-col gap-4 p-4 pb-5 md:p-6 bg-background md:bg-surface md:rounded-[24px] md:border md:border-line">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setSubView({ kind: 'directory' });
            }}
            aria-label="Kembali ke Direktori Ruang Belajar"
            className="w-11 h-11 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-ink hover:bg-surface-2 cursor-pointer flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-violet-700">Paket Sumber</p>
            <h1 className="font-display font-black text-lg sm:text-xl text-ink leading-tight">
              {collection.title}
            </h1>
            <p className="text-xs text-ink-2 mt-0.5">
              Pilih model paket untuk melihat kumpulan soalnya.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {collection.models.map((model) => (
            <button
              key={model.id}
              type="button"
              onClick={() => {
                playSound('click');
                handleOpenWorkspace(
                  {
                    slug: `source-${collection.id}-${model.id}`,
                    title: `${collection.title} · ${model.title}`,
                    pilar: 'ALL',
                    sourceCollectionId: collection.id,
                    sourceModelId: model.id,
                  },
                  'materi'
                );
              }}
              className="text-left rounded-2xl border border-violet-300 p-4 flex flex-col gap-3 transition-colors cursor-pointer bg-violet-50 hover:border-violet-400 hover:bg-violet-100/70"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl border border-violet-400/40 bg-violet-500/15 text-violet-800 flex items-center justify-center flex-shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-display font-black uppercase tracking-wider px-2 py-0.5 rounded-md border bg-violet-500/15 border-violet-400/35 text-violet-800">
                    MODEL PAKET
                  </span>
                  <h2 className="font-display font-black text-sm text-ink mt-1.5 leading-snug">
                    {model.title}
                  </h2>
                  <p className="text-xs text-ink-2 mt-1 line-clamp-2 leading-relaxed">
                    {model.topics.join(' · ')}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-violet-400/15">
                <span className="text-xs font-display font-extrabold tabular-nums text-violet-800">
                  {model.questionCount.toLocaleString('id-ID')} soal tersedia
                </span>
                <ChevronRight className="w-4 h-4 text-violet-700 flex-shrink-0" />
              </div>
            </button>
          ))}
        </div>

        {collection.id === 'cpns-by-yudi' && <YudiSummaryGallery />}
      </div>
    );
  }

  // ============================================================
  // LEVEL 2: WORKSPACE TOPIK TERFOKUS (Materi, Bank Soal, Rapor)
  // ============================================================
  const activeScope: WorkspaceScope =
    subView.kind === 'workspace'
      ? subView.scope
      : { slug: 'all', title: 'Semua Bank & Materi SKD', pilar: 'ALL' };
  const activeSourceCollection = activeScope.sourceCollectionId
    ? sourceCollections.find((collection) => collection.id === activeScope.sourceCollectionId)
    : undefined;
  const returnToSourceModels = () => {
    if (activeScope.sourceCollectionId && activeScope.sourceModelId) {
      setSubView({ kind: 'source-models', collectionId: activeScope.sourceCollectionId });
    } else {
      setSubView({ kind: 'directory' });
    }
  };

  const isInActiveSourceScope = (question: QuestionSummary) =>
    question.source?.collectionId === activeScope.sourceCollectionId &&
    (!activeScope.sourceModelId || question.source?.modelId === activeScope.sourceModelId);

  const scopedQuestions = activeScope.sourceCollectionId
    ? allCatalogQuestions.filter(isInActiveSourceScope)
    : activeScope.moduleSlug
      ? (loadedModulePacks[activeScope.moduleSlug] ??
        allCatalogQuestions.filter((q) => q.moduleSlug === activeScope.moduleSlug))
      : activeScope.pilar === 'ALL'
        ? playableQuestions
        : (loadedModulePacks[activeScope.pilar.toLowerCase()] ??
          playableQuestions.filter((q) => q.kategori === activeScope.pilar));

  // Source packages can contain only one or two SKD categories. Derive their
  // material filters from the questions in the selected source/model so a TIU
  // package never inherits TWK/TKP guides from the global catalog.
  const skdWorkspace = !activeScope.moduleSlug && (
    !activeScope.sourceCollectionId ||
    Boolean(skdOverview?.collections.some((c) => c.id === activeScope.sourceCollectionId))
  );
  const scopedCollection = skdOverview?.collections.find((c) => c.id === activeScope.sourceCollectionId);
  const scopedModel = scopedCollection?.models.find((m) => m.id === activeScope.sourceModelId);
  const skdScopeCount = activeScope.sourceCollectionId
    ? (scopedModel?.questionCount ?? scopedCollection?.questionCount ?? scopedQuestions.length)
    : activeScope.pilar === 'ALL'
      ? (skdOverview?.total ?? scopedQuestions.length)
      : (skdOverview?.counts[activeScope.pilar] ?? scopedQuestions.length);
  const skdFilters: SkdFilters = {
    kategori: activeScope.pilar,
    source: activeScope.sourceCollectionId,
    model: activeScope.sourceModelId,
  };
  const sourceCategories = activeScope.sourceCollectionId
    ? new Set<Kategori>(scopedModel || scopedCollection
      ? (scopedModel?.topics ?? scopedCollection?.topics ?? [])
          .map((topic) => topic.slice(0, 3))
          .filter((kat): kat is Kategori => kat === 'TWK' || kat === 'TIU' || kat === 'TKP')
      : scopedQuestions.map((question) => question.kategori))
    : null;
  const effectivePilarFilter = sourceCategories && pilarFilter !== 'ALL' && !sourceCategories.has(pilarFilter)
    ? 'ALL'
    : pilarFilter;
  const availableMaterialCategories = (['TWK', 'TIU', 'TKP'] as const).filter((category) =>
    sourceCategories ? sourceCategories.has(category) : true
  );

  const savedById = new Map([...playableQuestions, ...savedSummaries].map((q) => [q.id, q]));
  const inScope = (q: QuestionSummary) => activeScope.sourceCollectionId
    ? isInActiveSourceScope(q)
    : activeScope.moduleSlug ? q.moduleSlug === activeScope.moduleSlug
    : activeScope.pilar === 'ALL' || q.kategori === activeScope.pilar;
  const scopedWrongIds = wrongIds.filter((id) => { const q = savedById.get(id); return q && inScope(q); });
  const scopedBookmarkedIds = bookmarkedIds.filter((id) => { const q = savedById.get(id); return q && inScope(q); });
  const startSavedPractice = (title: string, ids: string[], scope: WorkspaceScope) => {
    void lookupQuestions(shuffleArray(ids).slice(0, 10)).then((items) => {
      if (items.length) startPractice(title, items, 'workspace', scope);
    }).catch(() => setSkdLoadError('Gagal memuat soal tersimpan.'));
  };

  const filteredModules = activeScope.sourceCollectionId === 'irit-tech-id-skb-prakom'
    ? STUDY_MATERIALS.filter((m) => m.moduleSlug === 'skb-komputer')
    : activeScope.sourceCollectionId
      ? STUDY_MATERIALS.filter(
          (m) => !m.moduleSlug && sourceCategories?.has(m.kategori) &&
            (effectivePilarFilter === 'ALL' || m.kategori === effectivePilarFilter)
        )
        : activeScope.moduleSlug
          ? STUDY_MATERIALS.filter((m) => m.moduleSlug === activeScope.moduleSlug)
          : STUDY_MATERIALS.filter(
              (m) => !m.moduleSlug && (activeScope.pilar !== 'ALL' ? m.kategori === activeScope.pilar : effectivePilarFilter === 'ALL' || m.kategori === effectivePilarFilter)
            );

  const scopedMasteryList = activeScope.sourceCollectionId
    ? masteryList.filter((item) =>
        scopedQuestions.some(
          (q) =>
            q.kategori === item.kategori &&
            (formatSubkategori(q.subkategori) || q.kategori).toLowerCase() === item.label.toLowerCase()
        )
      )
    : activeScope.moduleSlug
      ? masteryList.filter((item) =>
          scopedQuestions.some(
            (q) => (formatSubkategori(q.subkategori) || q.kategori).toLowerCase() === item.label.toLowerCase()
          )
        )
      : activeScope.pilar === 'ALL'
        ? masteryList
        : masteryList.filter((item) => item.kategori === activeScope.pilar);

  const pilarSummary = activeScope.sourceCollectionId || activeScope.moduleSlug
    ? []
    : (activeScope.pilar === 'ALL' ? (['TWK', 'TIU', 'TKP'] as const) : ([activeScope.pilar] as const)).map((kat) => {
    const items = masteryList.filter((m) => m.kategori === kat);
    const total = items.reduce((s, x) => s + x.total, 0);
    const perfect = items.reduce((s, x) => s + x.perfectCount, 0);
    return {
      kategori: kat,
      total,
      perfect,
      pct: total > 0 ? Math.round((perfect / total) * 100) : 0,
    };
  });

  return (
    <div className="flex flex-col gap-4 p-4 pb-5 md:p-6 bg-background md:bg-surface md:rounded-[24px] md:border md:border-line">
      {/* Header Breadcrumb Workspace */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              returnToSourceModels();
            }}
            aria-label={
              activeScope.sourceModelId
                ? `Kembali ke pilihan model ${activeSourceCollection?.title ?? 'paket sumber'}`
                : 'Kembali ke Direktori Ruang Belajar'
            }
            className="w-11 h-11 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-ink hover:bg-surface-2 cursor-pointer flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => {
                playSound('click');
                returnToSourceModels();
              }}
              className="text-[11px] font-bold text-sky-600 hover:text-sky-700 cursor-pointer flex items-center gap-1"
            >
              Direktori Ruang Belajar / {activeSourceCollection?.title ?? (activeScope.trackLabel ?? (activeScope.pilar === 'ALL' ? 'Semua SKD' : activeScope.pilar))}
            </button>
            <h1 className="font-display font-black text-base sm:text-lg text-ink leading-tight truncate mt-0.5">
              {activeScope.title}
            </h1>
          </div>
        </div>

        <span className="text-[11px] font-display font-black px-2.5 py-1 rounded-xl bg-surface-2 border border-line text-sky-700 tabular-nums">
          {activeRequestedPackSlug &&
          activePackHasFailed &&
          scopedQuestions.length === 0
            ? 'Gagal memuat soal'
            : isPackLoading && scopedQuestions.length === 0
              ? 'Memuat 5.000 soal modul…'
              : `${scopedQuestions.length.toLocaleString('id-ID')} soal tersedia`}
        </span>
      </div>

      {activeRequestedPackSlug && activePackHasFailed && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-800"
        >
          <p>Gagal memuat paket soal modul. Periksa koneksi, lalu coba lagi.</p>
          <button
            type="button"
            onClick={retryActivePack}
            className="min-h-9 rounded-lg border border-rose-300/40 px-3 text-xs font-black text-rose-900 transition hover:bg-rose-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-200"
          >
            Coba lagi
          </button>
        </div>
      )}

      {onOpenRoom && scopedQuestions.length > 0 && (
        <button
          type="button"
          onClick={() => {
            playSound('click');
            onOpenRoom();
          }}
          className="flex min-h-12 items-center justify-between rounded-[18px] border border-primary/25 bg-primary-soft/60 px-4 py-2.5 text-left transition-colors hover:bg-primary-soft cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span>
            <span className="block font-display text-sm font-bold text-on-primary-soft">Belajar Bareng Room</span>
            <span className="block text-[11px] font-medium text-ink-2">Satu soal, jawaban bersama, diskusi realtime</span>
          </span>
          <Swords className="h-5 w-5 text-primary shrink-0" />
        </button>
      )}

      {/* Topic Quick Action Strip */}
      {skdLoadError && <p role="alert" className="text-xs text-danger">{skdLoadError}</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={skdWorkspace ? skdScopeCount === 0 : scopedQuestions.length === 0}
          onClick={() => {
            playSound('click');
            if (skdWorkspace) startSkdPractice(`Latihan Cepat ${activeScope.title}`, skdFilters, 'workspace', activeScope);
            else startPractice(`Latihan Cepat ${activeScope.title}`, scopedQuestions, 'workspace', activeScope);
          }}
          className="min-h-[44px] py-2.5 px-5 rounded-full bg-primary hover:bg-inverse disabled:opacity-50 text-on-primary font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Play className="w-4 h-4" /> Latihan Santai (10 Soal Acak)
        </button>
        {activeScope.moduleSlug === 'skb-psikotes' ? (
          <button
            type="button"
            disabled={scopedQuestions.length === 0}
            onClick={() => {
              playSound('click');
              startPractice('Mode Kecermatan Psikotes SKB', scopedQuestions, 'workspace', activeScope, undefined, 60);
            }}
            className="min-h-[44px] py-2.5 px-5 rounded-full bg-danger hover:opacity-90 disabled:opacity-50 text-on-danger font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-opacity cursor-pointer"
          >
            <Clock className="w-4 h-4" /> Mode Kecermatan (60 Detik)
          </button>
        ) : activeScope.moduleSlug ? (
          <button
            type="button"
            disabled={scopedQuestions.length === 0}
            onClick={() => {
              playSound('click');
              setActiveTab('bank');
            }}
            className="min-h-[44px] py-2.5 px-5 rounded-full bg-primary-soft hover:bg-surface-2 disabled:opacity-50 text-on-primary-soft font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4" /> Buka Bank &amp; Pembahasan ({scopedQuestions.length.toLocaleString('id-ID')})
          </button>
        ) : (
          <button
            type="button"
            disabled={scopedQuestions.length === 0}
            onClick={() => {
              playSound('click');
              if (skdWorkspace) {
                void practiceSkd(skdFilters, 25)
                  .then((items) => { if (items.length) onPracticeInDuel(items.map((q) => q.id)); })
                  .catch(() => setSkdLoadError('Gagal menyiapkan soal duel.'));
              } else {
                const coreIds = scopedQuestions.filter((q) => coreSkdIdSet.has(q.id)).map((q) => q.id);
                onPracticeInDuel(coreIds.length > 0 ? coreIds : scopedQuestions.map((q) => q.id));
              }
            }}
            className="min-h-[44px] py-2.5 px-5 rounded-full bg-secondary/25 hover:bg-secondary/40 disabled:opacity-50 text-ink font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Swords className="w-4 h-4" /> Duel Bot Topik Ini
          </button>
        )}
      </div>

      {/* Tabs inside Workspace */}
      <div className="grid grid-cols-3 gap-1.5 bg-surface-2/70 p-1.5 rounded-2xl border border-line">
        {[
          {
            key: 'materi' as const,
            label:
              activeScope.sourceCollectionId === 'irit-tech-id-skb-prakom' ||
              activeScope.moduleSlug === 'skb-komputer'
                ? `Modul (${filteredModules.length + 6})`
                : activeScope.sourceCollectionId === 'cpns-by-yudi'
                  ? `Modul (${filteredModules.length})`
                  : `Materi (${filteredModules.length})`,
            icon: BookOpen,
          },
          { key: 'bank' as const, label: `Bank (${(skdWorkspace ? skdScopeCount : scopedQuestions.length).toLocaleString('id-ID')})`, icon: Bookmark },
          { key: 'rapor' as const, label: 'Rapor', icon: BarChart3 },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              playSound('click');
              handleRefreshSavedState();
              setActiveTab(key);
            }}
            className={`py-2 px-2 rounded-xl font-display font-extrabold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === key ? 'bg-sky-500 text-white' : 'text-ink-2 hover:text-ink'
            }`}
          >
            <Icon className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: MATERI & SUBTOPIK */}
      {activeTab === 'materi' && (
        <div className="flex flex-col gap-3">
          {activeScope.sourceCollectionId && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface-2/70 px-4 py-3">
              <div className="min-w-0">
                <p className="font-display font-extrabold text-sm text-ink">
                  Pelajari modulnya dulu sebelum latihan soal
                </p>
                <p className="text-[11px] text-ink-2">
                  Kalau sudah paham konsepnya, langsung lanjut ke bank soal &amp; pembahasan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  setActiveTab('bank');
                }}
                className="min-h-[38px] px-4 py-2 rounded-full bg-primary hover:bg-inverse text-on-primary font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer flex-shrink-0"
              >
                Buka Bank Soal ({scopedQuestions.length.toLocaleString('id-ID')})
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {activeScope.sourceCollectionId === 'cpns-by-yudi' && <YudiSummaryGallery />}
          {(activeScope.sourceCollectionId === 'irit-tech-id-skb-prakom' ||
            activeScope.moduleSlug === 'skb-komputer') && <IritTechModules />}

          {activeScope.pilar === 'ALL' && !activeScope.moduleSlug && activeScope.sourceCollectionId !== 'irit-tech-id-skb-prakom' && (
            <div className="flex flex-wrap gap-1.5">
              {(['ALL', ...availableMaterialCategories] as const).map((kat) => (
                <button
                  key={kat}
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setPilarFilter(kat);
                  }}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-display font-black cursor-pointer transition-colors ${
                    effectivePilarFilter === kat
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-800'
                      : 'bg-surface border-line text-ink-2 hover:text-ink'
                  }`}
                >
                  {kat === 'ALL' ? `Semua (${activeScope.sourceCollectionId
                    ? STUDY_MATERIALS.filter((m) => !m.moduleSlug && sourceCategories?.has(m.kategori)).length
                    : STUDY_MATERIALS.filter((m) => !m.moduleSlug).length})` : kat}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            {filteredModules.map((mod) => {
              const count = matchModuleQuestions(
                mod,
                activeScope.sourceCollectionId ? scopedQuestions : allCatalogQuestions
              ).length;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setSubView({ kind: 'module', mod, returnScope: activeScope });
                  }}
                  className="w-full text-left rounded-2xl border border-line hover:border-sky-500/50 bg-surface hover:bg-surface-2 p-3.5 flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${KATEGORI_BADGE[mod.kategori]}`}>
                        {mod.trackLabel ?? mod.kategori}
                      </span>
                      <span className="text-[10px] font-bold text-ink-2">
                        {mod.readMinutes} mnt baca · {count} soal
                      </span>
                    </div>
                    <p className="font-display font-black text-sm text-ink leading-snug">{mod.title}</p>
                    <p className="text-xs text-ink-2 mt-0.5 line-clamp-2">{mod.tagline}</p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-ink-2 flex-shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: BANK SOAL, PR SALAH & TERSIMPAN */}
      {activeTab === 'bank' && (
        <div className="flex flex-col gap-3">
          {/* Compact 2-column row: PR Soal Salah & Bookmark */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* PR Soal Salah */}
            <div className="rounded-[20px] border border-line bg-surface p-3.5 sm:p-4 flex flex-col justify-between gap-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display font-bold text-sm text-ink">PR Soal Salah / Belum Maks</p>
                  <p className="text-[11px] text-ink-2 mt-0.5 leading-snug">
                    Otomatis terkumpul dari Duel, Tryout &amp; Latihan.
                  </p>
                </div>
                <span className="font-display font-bold text-xl text-danger tabular-nums shrink-0">
                  {scopedWrongIds.length}
                </span>
              </div>

              {scopedWrongIds.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click');
                      startSavedPractice('Latihan PR Soal Salah', scopedWrongIds, activeScope);
                    }}
                    className="flex-1 py-2 px-3 rounded-full bg-success hover:opacity-90 text-on-success font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" /> Latihan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click');
                      openBankReview(
                        'Pembahasan PR Soal Salah',
                        scopedWrongIds,
                        'workspace',
                        activeScope
                      );
                    }}
                    className="flex-1 py-2 px-3 rounded-full bg-primary-soft hover:bg-surface-2 text-on-primary-soft font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" /> Bedah
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click');
                      onPracticeInDuel(scopedWrongIds);
                    }}
                    className="py-2 px-3 rounded-full bg-warning-soft text-on-warning-soft font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Swords className="w-3.5 h-3.5" /> Duel
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-ink-2 bg-background border border-line rounded-xl px-3 py-2">
                  Belum ada PR soal salah di topik ini.
                </p>
              )}
            </div>

            {/* Soal Tersimpan ★ */}
            <div className="rounded-[20px] border border-line bg-surface p-3.5 sm:p-4 flex flex-col justify-between gap-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display font-bold text-sm text-ink">Soal Tersimpan (Bookmark ★)</p>
                  <p className="text-[11px] text-ink-2 mt-0.5 leading-snug">
                    Soal sulit yang kamu tandai untuk diulas ulang.
                  </p>
                </div>
                <span className="font-display font-bold text-xl text-warning tabular-nums shrink-0">
                  {scopedBookmarkedIds.length}
                </span>
              </div>

              {scopedBookmarkedIds.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click');
                      openBankReview(
                        'Soal Tersimpan ★',
                        scopedBookmarkedIds,
                        'workspace',
                        activeScope
                      );
                    }}
                    className="flex-1 py-2 px-3 rounded-full bg-primary hover:bg-inverse text-on-primary font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" /> Pembahasan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click');
                      startSavedPractice('Latihan Soal Tersimpan ★', scopedBookmarkedIds, activeScope);
                    }}
                    className="flex-1 py-2 px-3 rounded-full bg-success-soft text-on-success-soft font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" /> Latihan
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-ink-2 bg-background border border-line rounded-xl px-3 py-2">
                  Belum ada soal disimpan. Tekan ikon pita untuk menyimpan.
                </p>
              )}
            </div>
          </div>

          {/* Jelajahi Bank Soal & Pembahasan */}
          <StudyBankBrowser
            key={activeScope.slug}
            skdScope={skdWorkspace ? { source: activeScope.sourceCollectionId, model: activeScope.sourceModelId } : undefined}
            questions={
              activeScope.sourceCollectionId || activeScope.moduleSlug || activeScope.pilar !== 'ALL'
                ? scopedQuestions
                : playableQuestions
            }
            initialPilar={
              skdWorkspace ? activeScope.pilar : activeScope.sourceCollectionId || activeScope.moduleSlug || activeScope.pilar !== 'ALL'
                ? 'ALL'
                : activeScope.pilar
            }
            hidePilarTabs={Boolean(activeScope.sourceCollectionId || activeScope.moduleSlug || activeScope.pilar !== 'ALL')}
            bookmarkedIds={bookmarkedIds}
            onToggleBookmark={handleToggleBookmark}
            onStartFilteredPractice={(title, pool) =>
              startPractice(
                activeScope.sourceCollectionId ? `${activeScope.title} · ${title}` : title,
                pool,
                'workspace',
                activeScope
              )
            }
          />
        </div>
      )}

      {/* TAB 3: RAPOR TOPIK, METERAN PASSING GRADE & PRIORITAS */}
      {activeTab === 'rapor' && (
        <div className="flex flex-col gap-3">
          {activeScope.moduleSlug ? (
            <div className="rounded-2xl border border-line bg-surface p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="font-display font-black text-sm text-ink flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-amber-400" />
                  Rapor Penguasaan Jalur {activeScope.trackLabel ?? activeScope.title}
                </p>
                <span className="text-[10px] font-display font-black px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/35 text-sky-700">
                  {activeScope.scoreScale === '1-4' ? 'Penilaian Bobot 1–4' : 'Penilaian Jawaban Benar'}
                </span>
              </div>
              <p className="text-xs text-ink-2 leading-relaxed">
                {activeScope.scoreScale === '1-4'
                  ? 'Pada jalur PPPK (Manajerial, Sosiokultural, & Wawancara), opsi A–D bernilai bertingkat 1 sampai 4. Latih kepekaan memilih respons skor 4 secara konsisten.'
                  : 'Tingkatkan akurasi dan kecepatan baca pola soal agar statistik subtopik pada peta penguasaan di bawah menembus 80%+.'}
              </p>
            </div>
          ) : (
          <>
          {/* Meteran Kesiapan Passing Grade Resmi BKN */}
          <div className="rounded-2xl border border-line bg-surface p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-display font-black text-sm text-ink flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-amber-400" />
                  Meteran Kesiapan Passing Grade SKD
                </p>
                <p className="text-[11px] font-semibold text-ink-2 mt-0.5">
                  {readiness.formasiLabel} ({readiness.ruleSummary})
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-surface-2 border border-line text-ink-2">
                  {readiness.source === 'tryout'
                    ? 'Basis: Tryout Terakhir'
                    : readiness.source === 'estimasi'
                      ? 'Basis: Estimasi Akurasi'
                      : 'Belum Ada Data'}
                </span>
                <span
                  className={`text-[10px] font-display font-black px-2 py-0.5 rounded-full border ${
                    readiness.overallReady
                      ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-700'
                      : 'bg-amber-500/15 border-amber-400/40 text-amber-800'
                  }`}
                >
                  {readiness.overallReady ? 'Lolos PG' : `Total ${readiness.totalScore}/${readiness.totalMax}`}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {readiness.pilars.map((p) => {
                const pgPct = p.threshold !== null ? Math.round((p.threshold / p.maxSkor) * 100) : null;
                return (
                  <div key={p.kategori} className="rounded-xl border border-line bg-surface-2/70 p-3">
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${KATEGORI_BADGE[p.kategori]}`}>
                        {p.kategori}
                      </span>
                      <span className="font-display font-black text-sm text-ink tabular-nums">
                        {p.score}
                        <span className="text-[11px] font-semibold text-ink-2">/{p.maxSkor}</span>
                      </span>
                    </div>
                    <div className="relative h-2 bg-surface-2 rounded-full overflow-visible my-2">
                      {pgPct !== null && (
                        <div
                          className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-amber-400 z-10"
                          style={{ left: `${pgPct}%` }}
                          title={`Ambang batas PG ${p.threshold}`}
                        />
                      )}
                      <motion.div
                        className={`h-full rounded-full ${
                          !p.hasData ? 'bg-line' : p.met ? 'bg-emerald-400' : 'bg-rose-400'
                        }`}
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, Math.max(p.hasData ? 4 : 0, p.pct))}%` }}
                        transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
                      />
                    </div>
                    <p
                      className={`text-[10px] font-bold ${
                        !p.hasData
                          ? 'text-ink-2'
                          : p.threshold === null
                            ? 'text-sky-700'
                            : p.met
                              ? 'text-emerald-700'
                              : 'text-rose-700'
                      }`}
                    >
                      {p.threshold === null
                        ? 'Masuk target total formasi'
                        : !p.hasData
                          ? `Target PG: ≥ ${p.threshold}`
                          : p.met
                            ? `Memenuhi PG (≥ ${p.threshold})`
                            : `Kurang ${p.threshold - p.score} dr PG ${p.threshold}`}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3 Topik Prioritas Pekan Ini + 1-Klik Latih Topik Lemah */}
          <div className="rounded-2xl border border-indigo-500/35 bg-surface p-4 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-display font-black text-sm text-ink flex items-center gap-1.5">
                <Target className="w-4 h-4 text-amber-400" />
                3 Topik Prioritas Pekan Ini
              </p>
              <span className="text-[10px] font-bold text-indigo-200 bg-indigo-500/15 border border-indigo-400/30 px-2 py-0.5 rounded-full">
                SRS 1→3→7h: {dueQueueIds.length} jatuh tempo · {scheduledSrsCount} terjadwal
              </span>
            </div>

            {priorityTopics.length > 0 ? (
              <div className="flex flex-col gap-2">
                {priorityTopics.map((item, rank) => {
                  const topicPool = playableQuestions.filter((q) => {
                    if (q.kategori !== item.kategori) return false;
                    const lbl = formatSubkategori(q.subkategori) || q.kategori;
                    return lbl.toLowerCase() === item.label.toLowerCase();
                  });
                  return (
                    <div
                      key={item.key}
                      className="rounded-xl bg-surface-2/70 border border-line px-3 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-black text-amber-800 tabular-nums">#{rank + 1}</span>
                          <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded border ${KATEGORI_BADGE[item.kategori]}`}>
                            {item.kategori}
                          </span>
                          <span className="text-xs font-extrabold text-ink truncate">{item.label}</span>
                        </div>
                        <p className="text-[10px] font-semibold text-ink-2 mt-0.5">
                          Akurasi {item.accuracyPct}% ({item.perfectCount}/{item.total})
                          {item.dueCount > 0 ? ` · ${item.dueCount} PR jatuh tempo` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={skdWorkspace ? false : topicPool.length === 0}
                        onClick={() => {
                          playSound('click');
                          if (skdWorkspace) startSkdPractice(`Latih Topik: ${item.label}`, { ...skdFilters, kategori: item.kategori, topic: item.kategori + '::' + item.label }, 'workspace', activeScope);
                          else startPractice(`Latih Topik: ${item.label}`, topicPool, 'workspace', activeScope);
                        }}
                        className="flex-shrink-0 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white font-display font-black text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3 h-3" /> Latih Topik Lemah
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl bg-surface-2/70 border border-line px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-ink-2">
                  Belum ada riwayat salah/latihan — mulai 10 soal adaptif untuk memetakan 3 topik prioritasmu.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    startPractice(smartDrill.title, smartDrill.questions, 'workspace', activeScope);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-black text-[11px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-3 h-3" /> Mulai Smart Drill
                </button>
              </div>
            )}
          </div>

          <div className={`grid gap-2 ${pilarSummary.length === 1 ? 'grid-cols-1' : 'grid-cols-3'}`}>
            {pilarSummary.map((p) => (
              <div key={p.kategori} className="rounded-2xl border border-line bg-surface p-3 text-center">
                <span className={`inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-md border mb-1 ${KATEGORI_BADGE[p.kategori]}`}>
                  {p.kategori}
                </span>
                <p className="font-display font-black text-xl text-ink tabular-nums">{p.pct}%</p>
                <p className="text-[10px] font-bold text-ink-2">
                  {p.perfect}/{p.total} tepat
                </p>
              </div>
            ))}
          </div>
          </>
          )}

          {scopedMasteryList.length === 0 ? (
            <div className="rounded-2xl border border-line bg-surface py-10 px-4 text-center">
              <BarChart3 className="w-8 h-8 text-ink-2/75 mx-auto mb-2" />
              <p className="font-display font-extrabold text-sm text-ink">
                Rapor kelemahan topik masih kosong
              </p>
              <p className="text-xs text-ink-2 mt-1">
                Selesaikan minimal 1 sesi Latihan Santai, Duel, atau Tryout agar sistem memetakan topik terlemahmu.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-line bg-surface p-3.5 flex flex-col gap-2.5">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-2">
                Peta Penguasaan Topik (Terlemah → Terkuat)
              </p>
              {scopedMasteryList.map((item) => {
                const matchedMod = STUDY_MATERIALS.find(
                  (m) =>
                    m.kategori === item.kategori &&
                    m.subcategories.some((s) => formatSubkategori(s).toLowerCase() === item.label.toLowerCase())
                );
                return (
                  <div
                    key={item.key}
                    className="rounded-xl bg-surface-2/70 border border-line p-2.5 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded border ${KATEGORI_BADGE[item.kategori]}`}>
                          {item.kategori}
                        </span>
                        <span className="text-xs font-bold text-ink truncate">{item.label}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-surface-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              item.accuracyPct >= 75
                                ? 'bg-emerald-400'
                                : item.accuracyPct >= 50
                                ? 'bg-amber-400'
                                : 'bg-rose-400'
                            }`}
                            style={{ width: `${Math.max(4, item.accuracyPct)}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-extrabold text-ink-2 tabular-nums">
                          {item.perfectCount}/{item.total} ({item.accuracyPct}%)
                        </span>
                      </div>
                    </div>

                    {matchedMod && (
                      <button
                        type="button"
                        onClick={() => {
                          playSound('click');
                          setSubView({ kind: 'module', mod: matchedMod, returnScope: activeScope });
                        }}
                        className="flex-shrink-0 px-2.5 py-1.5 rounded-lg bg-surface-2 border border-line hover:border-sky-400 text-[10px] font-display font-extrabold text-sky-700 cursor-pointer"
                      >
                        Pelajari
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
