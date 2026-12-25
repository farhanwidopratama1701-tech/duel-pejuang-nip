import { Suspense } from 'react';
import StudyWorkspace from '@/components/workspace/StudyWorkspace';

export const metadata = { title: 'Pusat Belajar | Duel Pejuang NIP' };

type PageProps = { searchParams: Promise<{ bagian?: string }> };

async function StudyWorkspaceContent({ searchParams }: PageProps) {
  const params = await searchParams;
  return <StudyWorkspace key={params.bagian ?? 'progres'} initialSection={params.bagian} />;
}

export default function StudyWorkspacePage(props: PageProps) {
  return <Suspense fallback={<main className="p-6" role="status">Memuat Pusat Belajar…</main>}>
    <StudyWorkspaceContent {...props} />
  </Suspense>;
}
