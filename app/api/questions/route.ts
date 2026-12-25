import { connection, NextResponse } from 'next/server';
import { browseSkdQuestions } from '@/lib/server/skdBrowse';

export async function GET(request: Request) {
  await connection();
  const params = new URL(request.url).searchParams;
  const page = browseSkdQuestions({
    kategori: params.get('kategori') || undefined,
    page: Number(params.get('page')) || 1,
  });
  return NextResponse.json(
    { ok: true, ...page },
    {
      headers: {
        'Cache-Control': 'no-store, max-age=0, must-revalidate',
      },
    }
  );
}
