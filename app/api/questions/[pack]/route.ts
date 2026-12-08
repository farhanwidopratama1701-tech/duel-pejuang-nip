import { NextResponse } from 'next/server';
import { getPlayableQuestionsByPack, getQuestionBankManifest } from '@/lib/server/questionBank';
import type { QuestionPackSlug } from '@/lib/types';

const STATIC_PACKS = ['meta', 'twk', 'tiu', 'tkp'] as const;
const VALID_SHARDS = new Set<string>(['twk', 'tiu', 'tkp']);

export function generateStaticParams() {
  return STATIC_PACKS.map((pack) => ({ pack }));
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ pack: string }> }
) {
  const { pack } = await context.params;
  const manifest = getQuestionBankManifest();

  if (pack === 'meta') {
    return NextResponse.json(manifest, {
      headers: {
        'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
      },
    });
  }

  if (!VALID_SHARDS.has(pack)) {
    return NextResponse.json(
      { ok: false, error: `Pack soal '${pack}' tidak dikenal.` },
      { status: 404 }
    );
  }

  const questions = getPlayableQuestionsByPack(pack as QuestionPackSlug);
  return NextResponse.json(
    {
      ok: true,
      pack,
      version: manifest.version,
      total: questions.length,
      questions,
    },
    {
      headers: {
        'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400',
      },
    }
  );
}
