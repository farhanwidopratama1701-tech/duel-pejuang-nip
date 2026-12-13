import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Award, CheckCircle2, Swords, Target, XCircle } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/seo/PublicChrome';

interface ShareSearchParams {
  mode?: string;
  name?: string;
  formasi?: string;
  total?: string;
  max?: string;
  twk?: string;
  tiu?: string;
  tkp?: string;
  pass?: string;
  won?: string;
  rp?: string;
  acc?: string;
  dmg?: string;
}

function clampInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function cleanText(raw: string | undefined, fallback: string, maxLen = 28): string {
  const s = (raw ?? '').replace(/[<>]/g, '').trim();
  return s ? s.slice(0, maxLen) : fallback;
}

function buildOgQuery(params: ShareSearchParams): string {
  const q = new URLSearchParams();
  const mode = params.mode === 'duel' ? 'duel' : 'tryout';
  q.set('mode', mode);
  q.set('name', cleanText(params.name, 'Pejuang NIP', 24));
  q.set('formasi', cleanText(params.formasi, 'Umum', 18));
  if (mode === 'duel') {
    q.set('won', params.won === '1' ? '1' : '0');
    q.set('rp', String(clampInt(params.rp, 120, 0, 99999)));
    q.set('acc', String(clampInt(params.acc, 85, 0, 100)));
    q.set('dmg', String(clampInt(params.dmg, 120, 0, 9999)));
  } else {
    q.set('total', String(clampInt(params.total, 360, 0, 1000)));
    q.set('max', String(clampInt(params.max, 550, 1, 1000)));
    q.set('twk', String(clampInt(params.twk, 90, 0, 500)));
    q.set('tiu', String(clampInt(params.tiu, 100, 0, 500)));
    q.set('tkp', String(clampInt(params.tkp, 170, 0, 500)));
    q.set('pass', params.pass === '1' ? '1' : '0');
  }
  return q.toString();
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<ShareSearchParams>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const mode = sp.mode === 'duel' ? 'duel' : 'tryout';
  const name = cleanText(sp.name, 'Pejuang NIP', 24);
  const ogUrl = `/api/og/scorecard?${buildOgQuery(sp)}`;

  if (mode === 'duel') {
    const acc = clampInt(sp.acc, 85, 0, 100);
    const title = `Kartu Duel ${name} (${acc}% Akurasi) | Duel Pejuang NIP`;
    const description = `${name} mencatat akurasi ${acc}% di Arena Duel SKD CPNS. Tantang skornya gratis di Duel Pejuang NIP!`;
    return {
      title,
      description,
      alternates: { canonical: '/share' },
      openGraph: {
        title,
        description,
        images: [{ url: ogUrl, width: 1200, height: 630 }],
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: [ogUrl],
      },
    };
  }

  const total = clampInt(sp.total, 360, 0, 1000);
  const max = clampInt(sp.max, 550, 1, 1000);
  const title = `Skor Tryout CAT ${name}: ${total}/${max} | Duel Pejuang NIP`;
  const description = `Hasil simulasi Tryout CAT BKN ${name}: total ${total}/${max}. Uji kesiapanmu dan kalahkan skor ini secara gratis!`;
  return {
    title,
    description,
    alternates: { canonical: '/share' },
    openGraph: {
      title,
      description,
      images: [{ url: ogUrl, width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogUrl],
    },
  };
}

async function ShareCardBody({
  searchParams,
}: {
  searchParams: Promise<ShareSearchParams>;
}) {
  const sp = await searchParams;
  const mode = sp.mode === 'duel' ? 'duel' : 'tryout';
  const name = cleanText(sp.name, 'Pejuang NIP', 24);
  const formasi = cleanText(sp.formasi, 'Umum', 18);

  const total = clampInt(sp.total, 360, 0, 1000);
  const max = clampInt(sp.max, 550, 1, 1000);
  const twk = clampInt(sp.twk, 90, 0, 500);
  const tiu = clampInt(sp.tiu, 100, 0, 500);
  const tkp = clampInt(sp.tkp, 170, 0, 500);
  const passed = sp.pass === '1';

  const won = sp.won === '1';
  const rp = clampInt(sp.rp, 120, 0, 99999);
  const acc = clampInt(sp.acc, 85, 0, 100);
  const dmg = clampInt(sp.dmg, 120, 0, 9999);

  return (
    <div className="rounded-3xl border border-slate-800 bg-[#131c31] p-6 sm:p-8 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/15 px-3 py-1 text-xs font-display font-black text-sky-300">
          <Award className="h-3.5 w-3.5" />
          {mode === 'duel' ? 'Kartu Hasil Duel Arena' : 'Kartu Skor Tryout CAT BKN'}
        </span>
        <span className="text-xs font-bold text-slate-400">Formasi {formasi}</span>
      </div>

      <h1 className="font-display text-2xl font-black text-white sm:text-3xl">{name}</h1>

      {mode === 'duel' ? (
        <div className="mt-5 space-y-4">
          <div
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-display font-black ${
              won
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                : 'border-rose-400/40 bg-rose-500/15 text-rose-300'
            }`}
          >
            {won ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
            {won ? 'Menang Duel SKD Arena' : 'Tantangan Duel Terbuka'}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 text-center">
              <p className="text-[11px] font-bold text-slate-400">Rank Points</p>
              <p className="mt-1 font-display text-2xl font-black text-amber-400 tabular-nums">{rp}</p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 text-center">
              <p className="text-[11px] font-bold text-slate-400">Akurasi</p>
              <p className="mt-1 font-display text-2xl font-black text-emerald-400 tabular-nums">{acc}%</p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 text-center">
              <p className="text-[11px] font-bold text-slate-400">Total Damage</p>
              <p className="mt-1 font-display text-2xl font-black text-sky-400 tabular-nums">{dmg}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0b1120] p-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Skor CAT</p>
              <p className="mt-1 font-display text-4xl font-black text-amber-400 tabular-nums">
                {total}
                <span className="text-xl text-slate-400">/{max}</span>
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-display font-black ${
                passed
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-400/40 bg-amber-500/15 text-amber-300'
              }`}
            >
              {passed ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
              {passed ? 'Lulus Passing Grade' : 'Target Masih Dikejar'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'TWK', val: twk, cls: 'text-sky-400' },
              { label: 'TIU', val: tiu, cls: 'text-amber-400' },
              { label: 'TKP', val: tkp, cls: 'text-emerald-400' },
            ].map((p) => (
              <div key={p.label} className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 text-center">
                <p className="text-xs font-bold text-slate-400">{p.label}</p>
                <p className={`mt-1 font-display text-2xl font-black tabular-nums ${p.cls}`}>{p.val}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link
          href={mode === 'duel' ? '/?view=lobby' : '/?view=tryout'}
          className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-5 py-3 font-display text-sm font-black text-white hover:bg-emerald-400"
        >
          {mode === 'duel' ? <Swords className="h-4 w-4" /> : <Target className="h-4 w-4" />}
          {mode === 'duel' ? 'Tantang Duel SKD Sekarang' : 'Coba Kalahkan Skor Ini (Tryout)'}
        </Link>
        <Link
          href="/latihan-soal"
          className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-[#18233d] px-5 py-3 font-display text-sm font-extrabold text-slate-200 hover:border-sky-400"
        >
          Jelajahi 85.000 Bank Soal
        </Link>
      </div>
    </div>
  );
}

export default function ShareScorecardPage({
  searchParams,
}: {
  searchParams: Promise<ShareSearchParams>;
}) {
  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100">
      <PublicNavbar />

      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <Suspense
          fallback={
            <div className="rounded-3xl border border-slate-800 bg-[#131c31] p-8 text-center text-sm font-bold text-slate-300">
              Menyiapkan kartu skor…
            </div>
          }
        >
          <ShareCardBody searchParams={searchParams} />
        </Suspense>
      </main>

      <PublicFooter />
    </div>
  );
}
