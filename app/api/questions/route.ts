import { connection, NextResponse } from 'next/server';
import { getPlayableQuestionBank } from '@/lib/server/questionBank';

export async function GET() {
  await connection();
  const questions = getPlayableQuestionBank();
  return NextResponse.json(
    { ok: true, questions },
    {
      headers: {
        'Cache-Control': 'no-store, max-age=0, must-revalidate',
      },
    }
  );
}
