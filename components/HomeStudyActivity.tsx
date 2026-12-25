'use client';

import { useSyncExternalStore } from 'react';
import { ArrowRight, BookOpen, ClipboardList } from 'lucide-react';
import { STUDY_TRACK_GROUPS } from '@/lib/studyCatalog';
import { loadSesiFromLocal } from '@/lib/tryoutLogic';

const subscribe = () => () => {};
const emptySnapshot = () => false;
const readySnapshot = () => true;
const modules = STUDY_TRACK_GROUPS.find((group) => group.track === 'skd-cpns')?.cards
  .filter((card) => card.status === 'active' && card.kategoriFilter)
  .slice(0, 3) ?? [];

export default function HomeStudyActivity({
  nickname,
  onStudy,
  onTryout,
}: {
  nickname: string;
  onStudy?: () => void;
  onTryout: () => void;
}) {
  const mounted = useSyncExternalStore(subscribe, readySnapshot, emptySnapshot);
  const sessions = mounted ? loadSesiFromLocal(nickname).slice(0, 3) : [];

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {onStudy && (
        <section aria-labelledby="home-study-heading" className="rounded-[24px] border border-line bg-surface p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="home-study-heading" className="font-display text-xl font-bold text-ink">Rekomendasi Materi Belajar</h2>
            <button type="button" onClick={onStudy} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline">
              Lihat semua <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          <ul className="divide-y divide-line">
            {modules.map((card, index) => (
              <li key={card.slug} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft font-semibold text-on-primary-soft" aria-hidden="true">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-ink">{card.title}</span>
                    <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold text-on-primary-soft">{card.kategoriFilter}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-ink-2">{card.description.split(' — ')[1] ?? card.description}</p>
                </div>
                <BookOpen size={18} className="mt-1 shrink-0 text-primary" aria-hidden="true" />
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="home-activity-heading" className="rounded-[24px] border border-line bg-surface p-4 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="home-activity-heading" className="font-display text-xl font-bold text-ink">Riwayat Aktivitas Terbaru</h2>
          <button type="button" onClick={onTryout} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline">
            Tryout <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
        {sessions.length ? (
          <ul className="divide-y divide-line">
            {sessions.map((session, index) => (
              <li key={session.id ?? `${session.tanggal}-${index}`} className="flex items-center gap-3 py-3 first:pt-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-on-primary-soft"><ClipboardList size={18} aria-hidden="true" /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">Tryout CAT</p>
                  <p className="text-sm text-ink-2">{session.tanggal} · TWK {session.skorTWK} / TIU {session.skorTIU} / TKP {session.skorTKP}</p>
                </div>
                <span className="shrink-0 rounded-full bg-surface-2 px-2 py-1 text-xs font-semibold text-ink">{session.skorTotal} skor</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl bg-surface-2 p-4 text-sm text-ink-2">Riwayat tryout akan muncul setelah kamu menyelesaikan sesi.</p>
        )}
      </section>
    </div>
  );
}
