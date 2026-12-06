import { NextResponse } from 'next/server';
import { getPlayableQuestionBank } from '@/lib/server/questionBank';

export async function GET() {
  const questions = getPlayableQuestionBank();
  return NextResponse.json(
    { ok: true, questions },
    {
      headers: {
        'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400',
      },
    }
  );
}
