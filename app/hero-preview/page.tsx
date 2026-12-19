import { notFound } from 'next/navigation';
import Link from 'next/link';
import HeroShowcaseScene from '@/components/HeroShowcaseScene';

export const instant = false;

const heroes = [
  { id: 'striker', name: 'Striker', formasi: 'cumlaude' },
  { id: 'tank', name: 'Tank', formasi: 'umum' },
  { id: 'support', name: 'Support', formasi: 'daerah' },
] as const;

export default async function HeroPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ hero?: string }>;
}) {
  if (process.env.NODE_ENV === 'production') notFound();
  const { hero } = await searchParams;
  const selected = heroes.find((item) => item.id === hero) ?? heroes[0];

  return (
    <main className="min-h-screen bg-slate-950 px-5 py-10 text-slate-100">
      <div className="mx-auto max-w-6xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-amber-300">Duel Pejuang NIP</p>
        <h1 className="mt-2 text-3xl font-bold">Pratinjau kostum {selected.name}</h1>
        <p className="mt-2 text-slate-400">Geser kedua model untuk membandingkan tampilannya dari berbagai sudut.</p>
        <nav className="mt-5 flex flex-wrap gap-2" aria-label="Pilih hero">
          {heroes.map((item) => (
            <Link
              key={item.id}
              href={`/hero-preview?hero=${item.id}`}
              aria-current={item.id === selected.id ? 'page' : undefined}
              className={`rounded-full border px-4 py-2 text-sm font-semibold ${
                item.id === selected.id
                  ? 'border-amber-400 bg-amber-400 text-slate-950'
                  : 'border-slate-700 text-slate-300 hover:border-slate-400'
              }`}
            >
              {item.name}
            </Link>
          ))}
        </nav>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {[false, true].map((enhanced) => (
            <section key={String(enhanced)} className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-900">
              <h2 className="border-b border-slate-700 px-5 py-3 font-semibold">
                {enhanced ? 'Kostum baru' : 'Model asli'}
              </h2>
              <HeroShowcaseScene formasi={selected.formasi} enhanceAppearance={enhanced} idleOnly className="h-[480px] w-full" />
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
