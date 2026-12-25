'use client';

import Link from 'next/link';
import { ArrowLeft, Zap } from 'lucide-react';

export interface WorkspaceItem {
  id: string;
  label: string;
}

export default function WorkspaceFrame({
  title, description, items, active, basePath, children,
}: {
  title: string;
  description: string;
  items: WorkspaceItem[];
  active: string;
  basePath: string;
  children: React.ReactNode;
}) {
  return (
    <div className="stitch-app min-h-dvh bg-background text-ink lg:flex">
      <aside className="hidden w-[264px] shrink-0 border-r-2 border-[#172033] bg-surface p-6 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <Link href="/" className="flex items-center gap-3 rounded-md border-2 border-[#172033] bg-secondary p-2 font-display font-bold shadow-[3px_3px_0_#172033]">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-sm border-2 border-[#172033] bg-primary text-white"><Zap size={20} /></span>
          <span>Duel Pejuang NIP <small className="block font-mono-tabular text-[10px]">SIAP CASN 2026</small></span>
        </Link>
        <nav aria-label={title} className="mt-6 flex min-h-0 flex-col gap-1 overflow-y-auto">
          <p className="mb-2 px-3 text-xs font-bold uppercase text-ink-2">{title}</p>
          {items.map((item) => (
            <Link key={item.id} href={basePath + '?bagian=' + item.id} aria-current={active === item.id ? 'page' : undefined}
              className={'rounded-md border-2 px-3 py-2.5 text-sm font-bold ' + (active === item.id
                ? 'border-[#172033] bg-primary text-white shadow-[3px_3px_0_#172033]'
                : 'border-transparent hover:border-[#172033] hover:bg-surface-2')}>
              {item.label}
            </Link>
          ))}
        </nav>
        <Link href="/" className="mt-auto flex items-center gap-2 border-t border-line pt-4 text-sm font-bold"><ArrowLeft size={16} /> Beranda aplikasi</Link>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-5 sm:px-8 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-[1120px]">
          <div className="mb-5 lg:hidden">
            <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold"><ArrowLeft size={16} /> Beranda aplikasi</Link>
            <label className="mt-3 block text-xs font-bold">{title}
              <select value={active} onChange={(event) => { window.location.href = basePath + '?bagian=' + event.target.value; }}
                className="mt-1 block min-h-11 w-full rounded-md border-2 border-[#172033] bg-surface px-3 text-sm">
                {items.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
          </div>
          <header className="mb-6 border-b border-[#8890a8] pb-5">
            <p className="font-mono-tabular text-xs font-bold uppercase text-ink-2">{title}</p>
            <h1 className="mt-2 font-display text-2xl font-bold sm:text-[28px]">{items.find((item) => item.id === active)?.label}</h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-2">{description}</p>
          </header>
          {children}
        </div>
      </main>
    </div>
  );
}
