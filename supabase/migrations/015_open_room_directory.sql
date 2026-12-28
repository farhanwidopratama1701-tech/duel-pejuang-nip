-- Durable server directory for open public rooms (Teman & Ruang + Tryout Bareng + Arena).
-- Distinguishes clearly between network disconnect (room stays alive) and explicit host dissolve.

CREATE TABLE IF NOT EXISTS public.open_room_directory (
  kind TEXT NOT NULL CHECK (kind IN ('study', 'tryout', 'arena', 'boss-raid')),
  room_code TEXT NOT NULL CHECK (room_code ~ '^[A-Z0-9-]{4,8}$'),
  host_user_id TEXT NOT NULL CHECK (length(btrim(host_user_id)) BETWEEN 1 AND 128),
  host_nickname TEXT NOT NULL DEFAULT 'Host' CHECK (length(btrim(host_nickname)) BETWEEN 1 AND 64),
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'active', 'dissolved')),
  max_players INTEGER NOT NULL DEFAULT 10 CHECK (max_players BETWEEN 1 AND 100),
  battle_mode TEXT,
  mode_label TEXT,
  participants JSONB NOT NULL DEFAULT '[]'::JSONB CHECK (jsonb_typeof(participants) = 'array'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  dissolved_at TIMESTAMPTZ,
  PRIMARY KEY (kind, room_code)
);

CREATE INDEX IF NOT EXISTS open_room_directory_active_idx
  ON public.open_room_directory (kind, updated_at DESC)
  WHERE is_public = TRUE AND status <> 'dissolved';

ALTER TABLE public.open_room_directory ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.open_room_directory FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.list_open_room_directory(p_kind TEXT DEFAULT 'all')
RETURNS JSONB
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(jsonb_agg(to_jsonb(r) ORDER BY r.updated_at DESC), '[]'::JSONB)
  FROM public.open_room_directory AS r
  WHERE r.is_public = TRUE
    AND r.status <> 'dissolved'
    AND (p_kind = 'all' OR r.kind = p_kind);
$$;

CREATE OR REPLACE FUNCTION public.get_open_room_directory(p_kind TEXT, p_room_code TEXT)
RETURNS JSONB
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT to_jsonb(r)
  FROM public.open_room_directory AS r
  WHERE r.kind = p_kind
    AND r.room_code = upper(btrim(COALESCE(p_room_code, '')));
$$;

CREATE OR REPLACE FUNCTION public.upsert_open_room_directory(
  p_kind TEXT,
  p_room_code TEXT,
  p_host_user_id TEXT,
  p_host_nickname TEXT,
  p_is_public BOOLEAN,
  p_status TEXT,
  p_max_players INTEGER,
  p_battle_mode TEXT,
  p_mode_label TEXT,
  p_participants JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_code TEXT := upper(btrim(COALESCE(p_room_code, '')));
  v_row JSONB;
BEGIN
  INSERT INTO public.open_room_directory (
    kind, room_code, host_user_id, host_nickname, is_public, status,
    max_players, battle_mode, mode_label, participants, updated_at
  ) VALUES (
    p_kind, v_code, btrim(p_host_user_id),
    COALESCE(NULLIF(btrim(p_host_nickname), ''), 'Host'),
    COALESCE(p_is_public, TRUE),
    CASE WHEN p_status IN ('waiting', 'active', 'dissolved') THEN p_status ELSE 'waiting' END,
    GREATEST(1, LEAST(100, COALESCE(p_max_players, 10))),
    p_battle_mode,
    p_mode_label,
    COALESCE(p_participants, '[]'::JSONB),
    now()
  )
  ON CONFLICT (kind, room_code) DO UPDATE
    SET host_user_id = CASE
          WHEN public.open_room_directory.status = 'dissolved' THEN public.open_room_directory.host_user_id
          ELSE EXCLUDED.host_user_id
        END,
        host_nickname = CASE
          WHEN public.open_room_directory.status = 'dissolved' THEN public.open_room_directory.host_nickname
          ELSE EXCLUDED.host_nickname
        END,
        is_public = CASE
          WHEN public.open_room_directory.status = 'dissolved' THEN FALSE
          ELSE EXCLUDED.is_public
        END,
        status = CASE
          WHEN public.open_room_directory.status = 'dissolved' THEN 'dissolved'
          ELSE EXCLUDED.status
        END,
        max_players = EXCLUDED.max_players,
        battle_mode = COALESCE(EXCLUDED.battle_mode, public.open_room_directory.battle_mode),
        mode_label = COALESCE(EXCLUDED.mode_label, public.open_room_directory.mode_label),
        participants = EXCLUDED.participants,
        updated_at = now()
  RETURNING to_jsonb(public.open_room_directory.*) INTO v_row;

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.dissolve_open_room_directory(
  p_kind TEXT,
  p_room_code TEXT,
  p_requester_user_id TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_code TEXT := upper(btrim(COALESCE(p_room_code, '')));
  v_row JSONB;
BEGIN
  UPDATE public.open_room_directory
  SET status = 'dissolved',
      is_public = FALSE,
      dissolved_at = now(),
      updated_at = now()
  WHERE kind = p_kind
    AND room_code = v_code
    AND host_user_id = btrim(p_requester_user_id)
  RETURNING to_jsonb(public.open_room_directory.*) INTO v_row;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.list_open_room_directory(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_open_room_directory(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_open_room_directory(TEXT, TEXT, TEXT, TEXT, BOOLEAN, TEXT, INTEGER, TEXT, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dissolve_open_room_directory(TEXT, TEXT, TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.list_open_room_directory(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_open_room_directory(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_open_room_directory(TEXT, TEXT, TEXT, TEXT, BOOLEAN, TEXT, INTEGER, TEXT, TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dissolve_open_room_directory(TEXT, TEXT, TEXT) TO anon, authenticated;
