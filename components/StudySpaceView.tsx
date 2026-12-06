'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Bookmark,
  BookOpen,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  GraduationCap,
  Lightbulb,
  Loader2,
  Play,
  RotateCcw,
  Swords,
  Target,
  Wifi,
  XCircle,
} from 'lucide-react';
import { loadQuestionBank } from '@/lib/questionBankClient';
import type { Kategori, Question } from '@/lib/types';
import { formatSubkategori, isPlayableQuestion } from '@/lib/gameLogic';
import { FiguralDiagram, FiguralOptionText } from './FiguralVisual';
import {
  STUDY_MATERIALS,
  matchModuleQuestions,
  type StudyMaterialModule,
} from '@/lib/studyMaterials';
import {
  OPTION_KEYS,
  type ReviewEntry,
  buildSmartDrillSelection,
  evaluateReviewEntry,
  loadBookmarkedQuestionIds,
  loadTopicMastery,
  loadWrongHistoryIds,
  parseExplanationSections,
  recordStudyOutcomes,
  toggleBookmarkedQuestionId,
} from '@/lib/studyReview';
import QuestionReviewExplorer from './QuestionReviewExplorer';
import StudyBankBrowser from './StudyBankBrowser';
import { playSound } from '@/lib/soundEffects';

interface StudySpaceViewProps {
  questions: Question[];
  onBack: () => void;
  onPracticeInDuel: (questionIds: string[]) => void;
}

type StudyTab = 'materi' | 'bank' | 'rapor';
type SubView =
  | { kind: 'tabs' }
  | { kind: 'module'; mod: StudyMaterialModule }
  | { kind: 'practice'; title: string; pool: Question[]; returnTo: 'tabs' | 'module'; mod?: StudyMaterialModule }
  | { kind: 'review'; title: string; entries: ReviewEntry[]; returnTo: 'tabs' | 'module'; mod?: StudyMaterialModule };

const KATEGORI_BADGE: Record<Kategori, string> = {
  TWK: 'bg-sky-500/20 border-sky-400/40 text-sky-300',
  TIU: 'bg-amber-500/20 border-amber-400/40 text-amber-300',
  TKP: 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300',
};

function pickPracticeSet(pool: Question[], limit = 10): Question[] {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(limit, copy.length));
}

function StudyPracticeRunner({
  title,
  sessionQuestions,
  bookmarkedIds,
  onToggleBookmark,
  onOpenReview,
  onRestartSet,
  onBack,
}: {
  title: string;
  sessionQuestions: Question[];
  bookmarkedIds: string[];
  onToggleBookmark: (id: string) => void;
  onOpenReview: (entries: ReviewEntry[]) => void;
  onRestartSet: () => void;
  onBack: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const [chosenMap, setChosenMap] = useState<Record<number, string>>({});
  const [finished, setFinished] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);

  const goToIdx = (nextIdx: number) => {
    setIdx(nextIdx);
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const scroller = topRef.current?.closest('main');
    if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const current = sessionQuestions[idx];
  const chosen = chosenMap[idx] ?? null;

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
    const evaluated = entries.map((e) => evaluateReviewEntry(e));
    const perfectCount = evaluated.filter((ev) => ev.status === 'perfect').length;
    const total = entries.length;
    const pct = total > 0 ? Math.round((perfectCount / total) * 100) : 0;

    return (
      <div className="min-h-[calc(100dvh-6.5rem)] md:min-h-0 flex flex-col gap-4 p-4 pb-6 md:p-5 bg-[#0b1120] md:bg-[#11192c] md:rounded-3xl md:border md:border-slate-800">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="w-11 h-11 rounded-xl bg-[#18233d] border border-slate-700 flex items-center justify-center text-slate-200 hover:bg-slate-800 cursor-pointer flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="font-display font-black text-base text-white">Selesai Latihan Santai</h2>
            <p className="text-[11px] font-bold text-slate-400">{title}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-500/30 bg-[#131c31] p-5 text-center">
          <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">Skor Penguasaan Set</p>
          <p className="font-display font-black text-4xl text-white mt-1 tabular-nums">
            {perfectCount}
            <span className="text-lg text-slate-400">/{total}</span>
          </p>
          <p className="text-xs font-bold text-slate-300 mt-1">
            {pct}% tepat / maksimal · Hasil otomatis tercatat ke Rapor Topik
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
            Latih 10 Soal Lainnya
          </button>
          <button
            type="button"
            onClick={onBack}
            className="w-full py-2.5 rounded-xl bg-[#18233d] border border-slate-700 text-slate-200 font-display font-extrabold text-xs cursor-pointer"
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
    if (chosen) return;
    const ev = evaluateReviewEntry({ uid: current.id, number: idx + 1, question: current, chosen: opt });
    playSound(ev.status === 'perfect' ? 'correct' : 'wrong');
    setChosenMap((prev) => ({ ...prev, [idx]: opt }));
    recordStudyOutcomes([{ question: current, isPerfect: ev.status === 'perfect' }]);
  };

  return (
    <div ref={topRef} className="scroll-mt-4 min-h-[calc(100dvh-6.5rem)] md:min-h-0 flex flex-col gap-3.5 p-4 pb-24 md:p-5 md:pb-6 bg-[#0b1120] md:bg-[#11192c] md:rounded-3xl md:border md:border-slate-800">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="w-11 h-11 rounded-xl bg-[#18233d] border border-slate-700 flex items-center justify-center text-slate-200 hover:bg-slate-800 cursor-pointer flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h2 className="font-display font-black text-sm sm:text-base text-white truncate">{title}</h2>
            <p className="text-[11px] font-bold text-emerald-400">
              Mode Santai Tanpa Timer · Soal {idx + 1} dari {sessionQuestions.length}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleBookmark(current.id)}
          aria-label="Simpan soal sulit"
          className={`p-2 rounded-xl border cursor-pointer flex-shrink-0 ${
            isBookmarked
              ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
              : 'bg-[#18233d] border-slate-700 text-slate-400 hover:text-amber-300'
          }`}
        >
          <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-amber-400' : ''}`} />
        </button>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-emerald-400 transition-all duration-300"
          style={{ width: `${Math.round(((idx + (chosen ? 1 : 0)) / sessionQuestions.length) * 100)}%` }}
        />
      </div>

      {/* Question Card */}
      <div className="rounded-2xl border border-slate-800 bg-[#131c31] p-4 flex flex-col gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${KATEGORI_BADGE[current.kategori]}`}>
            {current.kategori}
          </span>
          <span className="text-[11px] font-bold text-slate-400">{subLabel}</span>
        </div>

        <p className="text-sm sm:text-base font-semibold text-white leading-relaxed whitespace-pre-line">
          {current.pertanyaan}
        </p>
        <FiguralDiagram questionId={current.id} theme="dark" />

        <div className="flex flex-col gap-2">
          {OPTION_KEYS.filter((k) => Boolean(current.pilihan[k])).map((k) => {
            const isPicked = chosen === k;
            const isBest = evalResult ? k === evalResult.bestKey : false;
            const tkpScore = current.kategori === 'TKP' ? (current.tkpScores?.[k] ?? 0) : null;

            let cls = 'border-slate-700 bg-[#18233d] hover:border-sky-400 text-slate-100';
            if (chosen) {
              if (isBest) cls = 'border-emerald-400 bg-emerald-500/15 text-emerald-100';
              else if (isPicked && evalResult?.status === 'suboptimal')
                cls = 'border-amber-400 bg-amber-500/15 text-amber-100';
              else if (isPicked) cls = 'border-rose-400 bg-rose-500/15 text-rose-100';
              else cls = 'border-slate-800 bg-[#0d1527] text-slate-400';
            }

            return (
              <button
                key={k}
                type="button"
                disabled={Boolean(chosen)}
                onClick={() => handlePick(k)}
                className={`w-full text-left flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm transition-colors ${
                  chosen ? 'cursor-default' : 'cursor-pointer'
                } ${cls}`}
              >
                <span className="font-display font-black w-5 flex-shrink-0">{k}.</span>
                <span className="flex-1 leading-relaxed">
                  <FiguralOptionText text={current.pilihan[k]} subkategori={current.subkategori} theme="dark" />
                </span>
                {chosen && tkpScore !== null && (
                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-slate-900/80 text-slate-200 flex-shrink-0">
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
            <span className="inline-flex items-center gap-1.5 text-xs font-display font-extrabold text-white">
              {evalResult.status === 'perfect' ? (
                <>
                  <CheckCircle className="w-4 h-4 text-emerald-400" />
                  Mantap! Jawaban Tepat
                </>
              ) : evalResult.status === 'suboptimal' ? (
                <>
                  <Target className="w-4 h-4 text-amber-400" />
                  Skor {evalResult.tkpScore}/{evalResult.bestTkpScore} — Cek Opsi Poin 5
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
          </div>

          <div className="flex flex-col gap-2">
            {sections.map((sec, sIdx) => (
              <div key={sIdx} className="rounded-xl bg-[#0b1120]/85 border border-slate-800 px-3 py-2">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-sky-300 mb-0.5">
                  {sec.title}
                </p>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                  {sec.body}
                </p>
              </div>
            ))}
          </div>

          <div className="flex gap-2 mt-1">
            {idx > 0 && (
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  goToIdx(idx - 1);
                }}
                className="px-3.5 py-3 rounded-xl bg-[#18233d] hover:bg-[#1f2d4f] border border-slate-700 text-slate-200 font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-1 cursor-pointer flex-shrink-0"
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
          className="self-start px-3.5 py-2 rounded-xl bg-[#18233d] hover:bg-[#1f2d4f] border border-slate-700 text-slate-300 font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          Kembali ke Soal No. {idx}
        </button>
      )}
    </div>
  );
}

export default function StudySpaceView({
  questions,
  onBack,
  onPracticeInDuel,
}: StudySpaceViewProps) {
  const [activeTab, setActiveTab] = useState<StudyTab>('materi');
  const [pilarFilter, setPilarFilter] = useState<'ALL' | Kategori>('ALL');
  const [subView, setSubView] = useState<SubView>({ kind: 'tabs' });
  const [practiceNonce, setPracticeNonce] = useState(0);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => loadBookmarkedQuestionIds());
  const [wrongIds, setWrongIds] = useState<string[]>(() => loadWrongHistoryIds());
  const [masteryList, setMasteryList] = useState(() => loadTopicMastery());
  const [offlinePackState, setOfflinePackState] = useState<'idle' | 'saving' | 'ready' | 'error'>('idle');
  const [offlineSavedAt, setOfflineSavedAt] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const checkCached = async () => {
      try {
        const savedMeta = typeof window !== 'undefined' ? localStorage.getItem('dpn_offline_pack_at') : null;
        if (typeof caches !== 'undefined') {
          const matched = await caches.match('/api/questions');
          if (active && matched) {
            setOfflinePackState('ready');
            setOfflineSavedAt(savedMeta);
            return;
          }
        }
        if (active && savedMeta) {
          setOfflinePackState('ready');
          setOfflineSavedAt(savedMeta);
        }
      } catch {
        // ignore cache check failure
      }
    };
    Promise.resolve().then(checkCached);
    return () => {
      active = false;
    };
  }, []);

  const handleSaveOfflinePack = async () => {
    if (offlinePackState === 'saving') return;
    playSound('click');
    setOfflinePackState('saving');
    try {
      await loadQuestionBank();
      if (typeof caches !== 'undefined') {
        const cache = await caches.open('pejuang-nip-v4');
        await cache.add('/api/questions');
      }
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready.catch(() => null);
        reg?.active?.postMessage({ type: 'CACHE_OFFLINE_PACK' });
      }
      const nowIso = new Date().toISOString();
      if (typeof window !== 'undefined') {
        localStorage.setItem('dpn_offline_pack_at', nowIso);
      }
      playSound('correct');
      setOfflineSavedAt(nowIso);
      setOfflinePackState('ready');
    } catch {
      setOfflinePackState('error');
    }
  };

  const playableQuestions = useMemo(() => questions.filter(isPlayableQuestion), [questions]);
  const questionById = useMemo(() => {
    const map = new Map<string, Question>();
    playableQuestions.forEach((q) => map.set(q.id, q));
    return map;
  }, [playableQuestions]);

  const smartDrill = useMemo(
    () =>
      buildSmartDrillSelection(playableQuestions, {
        wrongIds,
        mastery: masteryList,
        limit: 10,
      }),
    [playableQuestions, wrongIds, masteryList]
  );

  const refreshSavedState = () => {
    setBookmarkedIds(loadBookmarkedQuestionIds());
    setWrongIds(loadWrongHistoryIds());
    setMasteryList(loadTopicMastery());
  };

  const handleToggleBookmark = (id: string) => {
    playSound('click');
    setBookmarkedIds(toggleBookmarkedQuestionId(id));
  };

  const startPractice = (
    title: string,
    pool: Question[],
    returnTo: 'tabs' | 'module',
    mod?: StudyMaterialModule
  ) => {
    const picked = pickPracticeSet(pool, 10);
    if (picked.length === 0) return;
    setPracticeNonce((n) => n + 1);
    setSubView({ kind: 'practice', title, pool: picked, returnTo, mod });
  };

  const openBankReview = (title: string, ids: string[]) => {
    const entries: ReviewEntry[] = ids
      .map((id) => questionById.get(id))
      .filter((q): q is Question => Boolean(q))
      .map((q, i) => ({
        uid: `${q.id}-bank-${i}`,
        number: i + 1,
        question: q,
        chosen: null,
      }));
    if (entries.length === 0) return;
    setSubView({ kind: 'review', title, entries, returnTo: 'tabs' });
  };

  // Sub-view: Review Explorer
  if (subView.kind === 'review') {
    return (
      <QuestionReviewExplorer
        title={subView.title}
        subtitle={`${subView.entries.length} soal tersimpan siap dipelajari`}
        entries={subView.entries}
        onBack={() => {
          refreshSavedState();
          setSubView(subView.returnTo === 'module' && subView.mod ? { kind: 'module', mod: subView.mod } : { kind: 'tabs' });
        }}
        onPracticeQuestions={(ids) => onPracticeInDuel(ids)}
      />
    );
  }

  // Sub-view: Interactive Untimed Practice
  if (subView.kind === 'practice') {
    return (
      <StudyPracticeRunner
        key={practiceNonce}
        title={subView.title}
        sessionQuestions={subView.pool}
        bookmarkedIds={bookmarkedIds}
        onToggleBookmark={handleToggleBookmark}
        onOpenReview={(entries) =>
          setSubView({
            kind: 'review',
            title: `Pembahasan: ${subView.title}`,
            entries,
            returnTo: subView.returnTo,
            mod: subView.mod,
          })
        }
        onRestartSet={() => {
          const fullPool = subView.mod
            ? matchModuleQuestions(subView.mod, playableQuestions)
            : playableQuestions.filter((q) => wrongIds.includes(q.id) || bookmarkedIds.includes(q.id));
          startPractice(
            subView.title,
            fullPool.length > 0 ? fullPool : subView.pool,
            subView.returnTo,
            subView.mod
          );
        }}
        onBack={() => {
          refreshSavedState();
          setSubView(subView.returnTo === 'module' && subView.mod ? { kind: 'module', mod: subView.mod } : { kind: 'tabs' });
        }}
      />
    );
  }

  // Sub-view: Reading Module Detail
  if (subView.kind === 'module') {
    const mod = subView.mod;
    const modQuestions = matchModuleQuestions(mod, playableQuestions);
    const modIds = modQuestions.map((q) => q.id);

    return (
      <div className="min-h-[calc(100dvh-6.5rem)] md:min-h-0 flex flex-col gap-4 p-4 pb-24 md:p-5 md:pb-6 bg-[#0b1120] md:bg-[#11192c] md:rounded-3xl md:border md:border-slate-800">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setSubView({ kind: 'tabs' });
            }}
            aria-label="Kembali ke daftar materi"
            className="w-11 h-11 rounded-xl bg-[#18233d] border border-slate-700 flex items-center justify-center text-slate-200 hover:bg-slate-800 cursor-pointer flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${KATEGORI_BADGE[mod.kategori]}`}>
                {mod.kategori}
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400">
                <Clock className="w-3 h-3" /> Baca {mod.readMinutes} mnt · {modQuestions.length} soal latihan
              </span>
            </div>
            <h1 className="font-display font-black text-base sm:text-lg text-white mt-0.5 leading-snug">
              {mod.title}
            </h1>
          </div>
        </div>

        {/* Material Sections */}
        <div className="flex flex-col gap-3">
          {mod.sections.map((sec, sIdx) => (
            <div key={sIdx} className="rounded-2xl border border-slate-800 bg-[#131c31] p-4">
              <h2 className="font-display font-black text-sm text-sky-300 mb-2.5 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 flex-shrink-0" />
                {sec.heading}
              </h2>
              <ul className="space-y-2">
                {sec.points.map((pt, pIdx) => (
                  <li key={pIdx} className="flex items-start gap-2 text-xs sm:text-sm text-slate-200 leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-2 flex-shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Trap Warning */}
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-display font-extrabold uppercase tracking-wider text-amber-300">
                Jebakan yang Sering Muncul
              </p>
              <p className="text-xs sm:text-sm text-amber-100 leading-relaxed mt-0.5">{mod.trapWarning}</p>
            </div>
          </div>
        </div>

        {/* Practice CTAs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            disabled={modQuestions.length === 0}
            onClick={() => {
              playSound('click');
              startPractice(mod.title, modQuestions, 'module', mod);
            }}
            className="py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 border-b-4 border-emerald-700 active:border-b-0 text-white font-display font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            Latihan Santai (10 Soal)
          </button>

          <button
            type="button"
            disabled={modIds.length === 0}
            onClick={() => {
              playSound('click');
              onPracticeInDuel(modIds);
            }}
            className="py-3 px-4 rounded-2xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 border-b-4 border-sky-700 active:border-b-0 text-white font-display font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Swords className="w-4 h-4" />
            Duel Bot Topik Ini
          </button>
        </div>
      </div>
    );
  }

  // Main Tabs View
  const filteredModules = STUDY_MATERIALS.filter(
    (m) => pilarFilter === 'ALL' || m.kategori === pilarFilter
  );

  const wrongQuestions = wrongIds.map((id) => questionById.get(id)).filter((q): q is Question => Boolean(q));
  const bookmarkedQuestions = bookmarkedIds.map((id) => questionById.get(id)).filter((q): q is Question => Boolean(q));

  const pilarSummary = (['TWK', 'TIU', 'TKP'] as const).map((kat) => {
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
    <div className="min-h-[calc(100dvh-6.5rem)] md:min-h-0 flex flex-col gap-4 p-4 pb-24 md:p-5 md:pb-6 bg-[#0b1120] md:bg-[#11192c] md:rounded-3xl md:border md:border-slate-800">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            playSound('click');
            onBack();
          }}
          aria-label="Kembali ke Beranda"
          className="w-11 h-11 rounded-xl bg-[#18233d] border border-slate-700 flex items-center justify-center text-slate-200 hover:bg-slate-800 cursor-pointer flex-shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="font-display font-black text-lg text-white leading-none flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-emerald-400" />
            Ruang Belajar SKD
          </h1>
          <p className="text-[11px] font-bold text-slate-400 mt-0.5">
            Pelajari materi ringkas, lalu uji di latihan santai atau duel topik
          </p>
        </div>
      </div>

      {/* Paket Belajar Offline PWA */}
      <div className="rounded-2xl border border-slate-800 bg-[#131c31] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
            offlinePackState === 'ready' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-sky-500/15 text-sky-300'
          }`}>
            {offlinePackState === 'ready' ? <Wifi className="w-4 h-4" /> : <Download className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-display font-extrabold text-white">
              {offlinePackState === 'ready' ? 'Paket Soal Tersimpan Offline' : 'Simpan Paket Soal Offline'}
            </p>
            <p className="text-[10px] text-slate-400 truncate">
              {offlinePackState === 'ready'
                ? offlineSavedAt
                  ? `${playableQuestions.length} soal siap tanpa kuota · disimpan ${new Date(offlineSavedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}`
                  : `${playableQuestions.length} soal sudah ter-cache & siap diakses offline`
                : offlinePackState === 'error'
                  ? 'Gagal menyimpan cache — periksa koneksi lalu coba lagi'
                  : `Unduh ${playableQuestions.length} soal agar tetap bisa belajar saat offline`}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={offlinePackState === 'saving'}
          onClick={handleSaveOfflinePack}
          className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-[11px] font-display font-black flex items-center gap-1.5 flex-shrink-0 cursor-pointer disabled:opacity-60 ${
            offlinePackState === 'ready'
              ? 'bg-[#18233d] hover:bg-[#1f2d4f] border-slate-700 text-emerald-300'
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
              Perbarui Cache
            </>
          ) : (
            <>
              <Download className="w-3.5 h-3.5" />
              Simpan Offline
            </>
          )}
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1.5 bg-[#0d1527] p-1.5 rounded-2xl border border-slate-800">
        {[
          { key: 'materi' as const, label: 'Materi', icon: BookOpen },
          { key: 'bank' as const, label: `Bank (${playableQuestions.length})`, icon: Bookmark },
          { key: 'rapor' as const, label: 'Rapor', icon: BarChart3 },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              playSound('click');
              refreshSavedState();
              setActiveTab(key);
            }}
            className={`py-2 px-2 rounded-xl font-display font-extrabold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === key
                ? 'bg-sky-500 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icon className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: MATERI & TOPIK */}
      {activeTab === 'materi' && (
        <div className="flex flex-col gap-3">
          {/* Smart Drill Adaptif */}
          {smartDrill.questions.length > 0 && (
            <div className="rounded-2xl border border-indigo-500/40 bg-gradient-to-br from-indigo-950/70 via-[#131c31] to-sky-950/40 p-3.5 flex flex-col gap-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 text-[10px] font-display font-black uppercase tracking-wider text-amber-300">
                    <Target className="w-3.5 h-3.5 text-amber-400" />
                    Smart Drill Adaptif
                  </span>
                  <p className="font-display font-black text-sm text-white mt-0.5 truncate">
                    {smartDrill.title}
                  </p>
                  <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                    {smartDrill.subtitle}
                  </p>
                </div>
                <span className="flex-shrink-0 text-[10px] font-black px-2 py-1 rounded-lg bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 tabular-nums">
                  {smartDrill.questions.length} Soal
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    startPractice(smartDrill.title, smartDrill.questions, 'tabs');
                  }}
                  className="py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 border-b-[3px] border-emerald-700 active:border-b-0 text-white font-display font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" /> Latihan Cerdas (Santai)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    onPracticeInDuel(smartDrill.questions.map((q) => q.id));
                  }}
                  className="py-2 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 border-b-[3px] border-sky-700 active:border-b-0 text-white font-display font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Swords className="w-3.5 h-3.5" /> Duel Bot Smart Drill
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'TWK', 'TIU', 'TKP'] as const).map((kat) => (
              <button
                key={kat}
                type="button"
                onClick={() => {
                  playSound('click');
                  setPilarFilter(kat);
                }}
                className={`px-3 py-1.5 rounded-xl border text-xs font-display font-black cursor-pointer transition-colors ${
                  pilarFilter === kat
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-[#131c31] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {kat === 'ALL' ? `Semua (${STUDY_MATERIALS.length})` : kat}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2.5">
            {filteredModules.map((mod) => {
              const count = matchModuleQuestions(mod, playableQuestions).length;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setSubView({ kind: 'module', mod });
                  }}
                  className="w-full text-left rounded-2xl border border-slate-800 hover:border-sky-500/50 bg-[#131c31] hover:bg-[#17223b] p-3.5 flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${KATEGORI_BADGE[mod.kategori]}`}>
                        {mod.kategori}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">
                        {mod.readMinutes} mnt baca · {count} soal
                      </span>
                    </div>
                    <p className="font-display font-black text-sm text-white leading-snug">{mod.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{mod.tagline}</p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-400 flex-shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: BANK SOAL TERSIMPAN & PR SALAH */}
      {activeTab === 'bank' && (
        <div className="flex flex-col gap-3">
          {/* PR Soal Salah */}
          <div className="rounded-2xl border border-slate-800 bg-[#131c31] p-4 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-display font-black text-sm text-white">PR Soal Salah / Belum Maks</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Otomatis terkumpul dari Duel, Tryout, &amp; Latihan. Akan terhapus bila sudah terjawab benar!
                </p>
              </div>
              <span className="font-display font-black text-xl text-rose-400 tabular-nums">
                {wrongQuestions.length}
              </span>
            </div>

            {wrongQuestions.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    startPractice('Latihan PR Soal Salah', wrongQuestions, 'tabs');
                  }}
                  className="py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" /> Latihan Santai
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    openBankReview('Pembahasan PR Soal Salah', wrongIds);
                  }}
                  className="py-2 px-3 rounded-xl bg-[#18233d] border border-slate-700 hover:border-sky-400 text-sky-300 font-display font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" /> Bedah Soal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    onPracticeInDuel(wrongQuestions.map((q) => q.id));
                  }}
                  className="py-2 px-3 rounded-xl bg-amber-400/15 border border-amber-400/40 hover:bg-amber-400/25 text-amber-300 font-display font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Swords className="w-3.5 h-3.5" /> Duel Bot
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-400 bg-[#0d1527] border border-slate-800 rounded-xl p-3">
                Belum ada PR soal salah — mainkan Duel, Tryout, atau Latihan Santai terlebih dahulu!
              </p>
            )}
          </div>

          {/* Soal Tersimpan ★ */}
          <div className="rounded-2xl border border-slate-800 bg-[#131c31] p-4 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-display font-black text-sm text-white">Soal Tersimpan (Bookmark ★)</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Soal sulit yang kamu tandai saat membaca pembahasan atau latihan.
                </p>
              </div>
              <span className="font-display font-black text-xl text-amber-400 tabular-nums">
                {bookmarkedQuestions.length}
              </span>
            </div>

            {bookmarkedQuestions.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    openBankReview('Soal Tersimpan ★', bookmarkedIds);
                  }}
                  className="py-2 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-display font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" /> Buka Semua Pembahasan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    startPractice('Latihan Soal Tersimpan ★', bookmarkedQuestions, 'tabs');
                  }}
                  className="py-2 px-3 rounded-xl bg-[#18233d] border border-slate-700 hover:border-emerald-400 text-emerald-300 font-display font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" /> Latihan Santai
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-400 bg-[#0d1527] border border-slate-800 rounded-xl p-3">
                Belum ada soal disimpan. Tekan ikon pita (Bookmark) pada soal mana pun untuk menyimpannya ke sini.
              </p>
            )}
          </div>

          {/* Jelajahi Semua Bank Soal & Pembahasan */}
          <StudyBankBrowser
            questions={playableQuestions}
            bookmarkedIds={bookmarkedIds}
            onToggleBookmark={handleToggleBookmark}
            onStartFilteredPractice={(title, pool) => startPractice(title, pool, 'tabs')}
          />
        </div>
      )}

      {/* TAB 3: RAPOR TOPIK KUMULATIF */}
      {activeTab === 'rapor' && (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-3 gap-2">
            {pilarSummary.map((p) => (
              <div key={p.kategori} className="rounded-2xl border border-slate-800 bg-[#131c31] p-3 text-center">
                <span className={`inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-md border mb-1 ${KATEGORI_BADGE[p.kategori]}`}>
                  {p.kategori}
                </span>
                <p className="font-display font-black text-xl text-white tabular-nums">{p.pct}%</p>
                <p className="text-[10px] font-bold text-slate-400">
                  {p.perfect}/{p.total} tepat
                </p>
              </div>
            ))}
          </div>

          {masteryList.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#131c31] py-10 px-4 text-center">
              <BarChart3 className="w-8 h-8 text-slate-500 mx-auto mb-2" />
              <p className="font-display font-extrabold text-sm text-slate-200">
                Rapor kelemahan topik masih kosong
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Selesaikan minimal 1 sesi Latihan Santai, Duel, atau Tryout agar sistem memetakan topik terlemahmu.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-800 bg-[#131c31] p-3.5 flex flex-col gap-2.5">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Peta Penguasaan Topik (Terlemah → Terkuat)
              </p>
              {masteryList.map((item) => {
                const matchedMod = STUDY_MATERIALS.find(
                  (m) =>
                    m.kategori === item.kategori &&
                    m.subcategories.some((s) => formatSubkategori(s).toLowerCase() === item.label.toLowerCase())
                );
                return (
                  <div
                    key={item.key}
                    className="rounded-xl bg-[#0d1527] border border-slate-800 p-2.5 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded border ${KATEGORI_BADGE[item.kategori]}`}>
                          {item.kategori}
                        </span>
                        <span className="text-xs font-bold text-white truncate">{item.label}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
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
                        <span className="text-[11px] font-extrabold text-slate-300 tabular-nums">
                          {item.perfectCount}/{item.total} ({item.accuracyPct}%)
                        </span>
                      </div>
                    </div>

                    {matchedMod && (
                      <button
                        type="button"
                        onClick={() => {
                          playSound('click');
                          setSubView({ kind: 'module', mod: matchedMod });
                        }}
                        className="flex-shrink-0 px-2.5 py-1.5 rounded-lg bg-[#18233d] border border-slate-700 hover:border-sky-400 text-[10px] font-display font-extrabold text-sky-300 cursor-pointer"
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
