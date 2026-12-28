import { NextResponse } from 'next/server';
import {
  dissolveRoomDirectoryServer,
  getRoomDirectoryEntryServer,
  isValidDirectoryRoomCode,
  isValidRoomKind,
  joinRoomDirectoryParticipantServer,
  leaveRoomDirectoryParticipantServer,
  listOpenRoomDirectoryServer,
  normalizeDirectoryRoomCode,
  setRoomParticipantReadyServer,
  transferRoomHostServer,
  upsertRoomDirectoryServer,
} from '@/lib/server/roomDirectoryStore';
import { dissolveTryoutRoomServer } from '@/lib/server/tryoutRoomStore';
import { clearStudyRoomServer } from '@/lib/server/studyRoomStore';

function dirHeaders() {
  const version =
    process.env.VERCEL_GIT_COMMIT_SHA ??
    process.env.VERCEL_DEPLOYMENT_ID ??
    process.env.NEXT_BUILD_ID ??
    'local';
  return {
    'Cache-Control': 'no-store',
    'x-app-version': version,
  };
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const rawKind = params.get('kind') || 'all';
  const rawCode = params.get('roomCode');

  if (rawCode) {
    const code = normalizeDirectoryRoomCode(rawCode);
    if (!isValidDirectoryRoomCode(code)) {
      return NextResponse.json({ ok: false, error: 'Kode room tidak valid.' }, { status: 400 });
    }
    const kind = isValidRoomKind(rawKind) ? rawKind : 'study';
    const data = await getRoomDirectoryEntryServer(kind, code);
    return NextResponse.json({ ok: true, ...data }, { headers: dirHeaders() });
  }

  const kindFilter = rawKind === 'all' || isValidRoomKind(rawKind) ? rawKind : 'all';
  const data = await listOpenRoomDirectoryServer(kindFilter);
  return NextResponse.json({ ok: true, ...data }, { headers: dirHeaders() });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.action !== 'string') {
    return NextResponse.json({ ok: false, error: 'Permintaan tidak valid.' }, { status: 400 });
  }

  const kind = body.kind;
  const roomCode = normalizeDirectoryRoomCode(String(body.roomCode || ''));
  if (!isValidRoomKind(kind) || !isValidDirectoryRoomCode(roomCode)) {
    return NextResponse.json({ ok: false, error: 'Jenis atau kode room tidak valid.' }, { status: 400 });
  }

  if (body.action === 'register_or_update') {
    const hostUserId = String(body.hostUserId || '').trim();
    if (!hostUserId) {
      return NextResponse.json({ ok: false, error: 'hostUserId wajib diisi.' }, { status: 400 });
    }
    const res = await upsertRoomDirectoryServer({
      kind,
      roomCode,
      hostUserId,
      hostNickname: typeof body.hostNickname === 'string' ? body.hostNickname : undefined,
      isPublic: typeof body.isPublic === 'boolean' ? body.isPublic : undefined,
      status:
        body.status === 'waiting' || body.status === 'active' || body.status === 'dissolved'
          ? body.status
          : undefined,
      maxPlayers: typeof body.maxPlayers === 'number' ? body.maxPlayers : undefined,
      battleMode: typeof body.battleMode === 'string' ? body.battleMode : undefined,
      modeLabel: typeof body.modeLabel === 'string' ? body.modeLabel : undefined,
      participants: Array.isArray(body.participants) ? body.participants : undefined,
    });
    return NextResponse.json(res, {
      status: res.ok ? 200 : 409,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  if (body.action === 'join_participant') {
    const userId = String(body.userId || '').trim();
    if (!userId) {
      return NextResponse.json({ ok: false, error: 'userId wajib diisi.' }, { status: 400 });
    }
    const res = await joinRoomDirectoryParticipantServer({
      kind,
      roomCode,
      userId,
      nickname: typeof body.nickname === 'string' ? body.nickname : 'Pejuang',
    });
    const status = res.ok ? 200 : res.code === 'ROOM_DISSOLVED' ? 410 : res.code === 'ROOM_NOT_FOUND' ? 404 : 409;
    return NextResponse.json(res, { status, headers: { 'Cache-Control': 'no-store' } });
  }

  if (body.action === 'leave_participant') {
    const userId = String(body.userId || '').trim();
    if (!userId) {
      return NextResponse.json({ ok: false, error: 'userId wajib diisi.' }, { status: 400 });
    }
    const res = await leaveRoomDirectoryParticipantServer({ kind, roomCode, userId });
    return NextResponse.json(res, {
      status: res.ok ? 200 : 409,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  if (body.action === 'set_ready') {
    const userId = String(body.userId || '').trim();
    if (!userId || typeof body.isReady !== 'boolean') {
      return NextResponse.json({ ok: false, error: 'userId dan status isReady wajib diisi.' }, { status: 400 });
    }
    const res = await setRoomParticipantReadyServer({
      kind,
      roomCode,
      userId,
      nickname: typeof body.nickname === 'string' ? body.nickname : undefined,
      isReady: body.isReady,
    });
    const status = res.ok ? 200 : res.code === 'ROOM_DISSOLVED' ? 410 : res.code === 'ROOM_NOT_FOUND' ? 404 : 400;
    return NextResponse.json(res, { status, headers: { 'Cache-Control': 'no-store' } });
  }

  if (body.action === 'transfer_host') {
    const requesterUserId = String(body.requesterUserId || '').trim();
    const newHostUserId = String(body.newHostUserId || '').trim();
    if (!requesterUserId || !newHostUserId) {
      return NextResponse.json({ ok: false, error: 'requesterUserId dan newHostUserId wajib diisi.' }, { status: 400 });
    }
    const res = await transferRoomHostServer({ kind, roomCode, requesterUserId, newHostUserId });
    const status = res.ok ? 200 : res.code === 'NOT_HOST' ? 403 : res.code === 'ROOM_DISSOLVED' ? 410 : 404;
    return NextResponse.json(res, { status, headers: { 'Cache-Control': 'no-store' } });
  }

  if (body.action === 'dissolve_room') {
    const requesterUserId = String(body.requesterUserId || '').trim();
    if (!requesterUserId) {
      return NextResponse.json({ ok: false, error: 'requesterUserId wajib diisi.' }, { status: 400 });
    }
    const res = await dissolveRoomDirectoryServer({
      kind,
      roomCode,
      requesterUserId,
      confirm: body.confirm === true,
    });
    if (res.ok) {
      if (kind === 'tryout') {
        await dissolveTryoutRoomServer(roomCode);
      } else if (kind === 'study') {
        const token = typeof body.hostResumeToken === 'string' ? body.hostResumeToken : undefined;
        await clearStudyRoomServer(roomCode, undefined, true, token);
      }
    }
    const status = res.ok ? 200 : res.code === 'NOT_HOST' ? 403 : 400;
    return NextResponse.json(res, { status, headers: { 'Cache-Control': 'no-store' } });
  }

  return NextResponse.json({ ok: false, error: 'Aksi tidak dikenal.' }, { status: 400 });
}
