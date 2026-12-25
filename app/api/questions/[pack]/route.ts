import { connection, NextResponse } from 'next/server';
import { getQuestionBankManifest, getServerQuestion } from '@/lib/server/questionBank';
import { browseSkdQuestions, findOptionalRoomQuestion, getSkdOverview, practiceSkdQuestions, selectRoomQuestions, type SkdBrowseQuery } from '@/lib/server/skdBrowse';
import type { MixSelection } from '@/lib/studyQuestionMix';

const VALID_SHARDS = new Set<string>(['twk', 'tiu', 'tkp']);

export async function GET(
  request: Request,
  context: { params: Promise<{ pack: string }> }
) {
  await connection();
  const { pack } = await context.params;
  const params = new URL(request.url).searchParams;
  if (pack === 'overview') {
    return NextResponse.json({ ok: true, ...getSkdOverview() }, { headers: { 'Cache-Control': 'no-store' } });
  }
  if (pack === 'browse' || pack === 'practice') {
    const query: SkdBrowseQuery = {
      kategori: params.get('kategori') || undefined,
      source: params.get('source') || undefined,
      model: params.get('model') || undefined,
      topic: params.get('topic') || undefined,
      material: params.get('material') || undefined,
      review: pack === 'browse' && params.get('review') === '1',
      search: params.get('q') || undefined,
      page: Number(params.get('page')) || 1,
    };
    const data = pack === 'browse'
      ? browseSkdQuestions(query)
      : { questions: practiceSkdQuestions(query, Number(params.get('limit')) || 10) };
    return NextResponse.json({ ok: true, ...data }, { headers: { 'Cache-Control': 'no-store' } });
  }
  const manifest = getQuestionBankManifest();
  const requestedVersion = new URL(request.url).searchParams.get('v');

  if (pack === 'meta') {
    return NextResponse.json(manifest, {
      headers: {
        'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
      },
    });
  }

  if (!VALID_SHARDS.has(pack)) {
    return NextResponse.json(
      { ok: false, error: `Pack soal '${pack}' tidak dikenal.` },
      { status: 404 }
    );
  }

  const page = browseSkdQuestions({
    kategori: pack.toUpperCase(),
    page: Number(params.get('page')) || 1,
  });
  return NextResponse.json(
    {
      ok: true,
      pack,
      ...page,
    },
    {
      headers: {
        'Cache-Control': requestedVersion === manifest.version
          ? 'public, max-age=31536000, s-maxage=31536000, immutable'
          : 'no-store, max-age=0, must-revalidate',
      },
    }
  );
}

export async function POST(
  request: Request,
  context: { params: Promise<{ pack: string }> }
) {
  const { pack } = await context.params;
  const body = await request.json().catch(() => null) as { ids?: unknown } | null;
  if (pack === 'room-selection') {
    const input = body as { topic?: unknown; subtopic?: unknown; selections?: MixSelection[] } | null;
    const selections = input?.selections ?? [];
    if (!Array.isArray(selections) || selections.some((s) =>
      !s || typeof s.id !== 'string' || typeof s.sourceId !== 'string' ||
      !['ALL', 'TWK', 'TIU', 'TKP'].includes(s.kategori) || typeof s.subtopic !== 'string' ||
      !Number.isInteger(s.count) || s.count < 5 || s.count > 10000 ||
      (s.sourceIds !== undefined && (!Array.isArray(s.sourceIds) || !s.sourceIds.every((v) => typeof v === 'string')))
    )) return NextResponse.json({ ok: false }, { status: 400 });
    const data = selectRoomQuestions(
      typeof input?.topic === 'string' ? input.topic : 'ALL',
      typeof input?.subtopic === 'string' ? input.subtopic : null,
      selections
    );
    return NextResponse.json({ ok: true, ...data }, { headers: { 'Cache-Control': 'no-store' } });
  }
  if (pack !== 'lookup' && pack !== 'summaries') return NextResponse.json({ ok: false }, { status: 404 });
  if (!Array.isArray(body?.ids) || body.ids.length > 160 || !body.ids.every((id) => typeof id === 'string')) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const questions = [...new Set<string>(body.ids)].flatMap((id) => {
    const q = getServerQuestion(id) ?? findOptionalRoomQuestion(id);
    return q ? [q] : [];
  });
  if (pack === 'summaries') {
    const summaries = questions.map(({ id, kategori, subkategori, source, moduleSlug }) =>
      ({ id, kategori, subkategori, source, moduleSlug })
    );
    return NextResponse.json({ ok: true, summaries }, { headers: { 'Cache-Control': 'no-store' } });
  }
  return NextResponse.json({ ok: true, questions }, { headers: { 'Cache-Control': 'no-store' } });
}
