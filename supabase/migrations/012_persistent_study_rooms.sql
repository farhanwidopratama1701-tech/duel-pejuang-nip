-- Durable state for Study Rooms. Unlike hosted_room_sessions (used for
-- invitations), this table intentionally has no expiry/heartbeat timeout.
-- A room is removed only by its host through close_persistent_study_room().
CREATE TABLE IF NOT EXISTS public.persistent_study_rooms (
  room_code TEXT PRIMARY KEY
    CHECK (room_code ~ '^[A-Z0-9-]{4,8}$'),
  host_guest_user_id TEXT NOT NULL
    CHECK (length(btrim(host_guest_user_id)) BETWEEN 1 AND 128),
  host_resume_token UUID NOT NULL,
  host_nickname TEXT NOT NULL DEFAULT 'Host'
    CHECK (length(btrim(host_nickname)) BETWEEN 1 AND 64),
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  room_state JSONB NOT NULL DEFAULT '{}'::JSONB
    CHECK (jsonb_typeof(room_state) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS persistent_study_rooms_public_updated
  ON public.persistent_study_rooms (updated_at DESC)
  WHERE is_public;

ALTER TABLE public.persistent_study_rooms ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.persistent_study_rooms FROM PUBLIC, anon, authenticated;

-- The room code is for joining only. Host mutations require a separate UUID
-- resume token kept in the host device storage and never returned to guests.
CREATE OR REPLACE FUNCTION public.get_persistent_study_room(p_room_code TEXT)
RETURNS TABLE (
  room_code TEXT,
  host_guest_user_id TEXT,
  host_nickname TEXT,
  is_public BOOLEAN,
  room_state JSONB,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT r.room_code, r.host_guest_user_id, r.host_nickname, r.is_public,
         r.room_state, r.created_at, r.updated_at
  FROM public.persistent_study_rooms AS r
  WHERE r.room_code = upper(btrim(COALESCE(p_room_code, '')));
$$;

CREATE OR REPLACE FUNCTION public.save_persistent_study_room(
  p_room_code TEXT,
  p_host_guest_user_id TEXT,
  p_host_resume_token UUID,
  p_host_nickname TEXT,
  p_is_public BOOLEAN,
  p_room_state JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_code TEXT := upper(btrim(COALESCE(p_room_code, '')));
  v_host TEXT := btrim(COALESCE(p_host_guest_user_id, ''));
  v_nickname TEXT := btrim(COALESCE(p_host_nickname, 'Host'));
  v_state JSONB := COALESCE(p_room_state, '{}'::JSONB);
BEGIN
  IF v_code !~ '^[A-Z0-9-]{4,8}$'
     OR length(v_host) NOT BETWEEN 1 AND 128
     OR length(v_nickname) NOT BETWEEN 1 AND 64
     OR jsonb_typeof(v_state) <> 'object'
     OR octet_length(v_state::TEXT) > 262144 THEN
    RAISE EXCEPTION 'Invalid persistent study room state' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.persistent_study_rooms (
    room_code, host_guest_user_id, host_resume_token, host_nickname, is_public, room_state
  ) VALUES (
    v_code, v_host, p_host_resume_token, v_nickname, COALESCE(p_is_public, FALSE), v_state
  )
  ON CONFLICT (room_code) DO UPDATE
    SET host_nickname = EXCLUDED.host_nickname,
        is_public = EXCLUDED.is_public,
        room_state = EXCLUDED.room_state,
        updated_at = now()
    WHERE public.persistent_study_rooms.host_guest_user_id = v_host
      AND public.persistent_study_rooms.host_resume_token = p_host_resume_token;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Room code belongs to another host' USING ERRCODE = '23505';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.close_persistent_study_room(
  p_room_code TEXT,
  p_host_resume_token UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_deleted BOOLEAN;
BEGIN
  DELETE FROM public.persistent_study_rooms
  WHERE room_code = upper(btrim(COALESCE(p_room_code, '')))
    AND host_resume_token = p_host_resume_token;
  v_deleted := FOUND;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.get_persistent_study_room(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_persistent_study_room(TEXT, TEXT, UUID, TEXT, BOOLEAN, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.close_persistent_study_room(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_persistent_study_room(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_persistent_study_room(TEXT, TEXT, UUID, TEXT, BOOLEAN, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.close_persistent_study_room(TEXT, UUID) TO anon, authenticated;

