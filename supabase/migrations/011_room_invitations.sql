CREATE TABLE public.hosted_room_sessions (
  room_kind TEXT NOT NULL
    CHECK (room_kind IN ('arena', 'tryout', 'study', 'boss-raid')),
  room_code TEXT NOT NULL
    CHECK (room_code ~ '^[A-Z0-9-]{4,8}$'),
  host_auth_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  host_guest_user_id TEXT NOT NULL,
  player_count INTEGER NOT NULL CHECK (player_count >= 0),
  max_players INTEGER NOT NULL CHECK (max_players BETWEEN 1 AND 100),
  last_heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '120 seconds'),
  PRIMARY KEY (room_kind, room_code)
);

CREATE INDEX hosted_room_sessions_expiry
  ON public.hosted_room_sessions (expires_at);

CREATE TABLE public.room_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_kind TEXT NOT NULL
    CHECK (room_kind IN ('arena', 'tryout', 'study', 'boss-raid')),
  room_code TEXT NOT NULL
    CHECK (room_code ~ '^[A-Z0-9-]{4,8}$'),
  inviter_auth_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_auth_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'declined', 'expired')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '15 minutes'),
  responded_at TIMESTAMPTZ,
  CHECK (inviter_auth_user_id <> recipient_auth_user_id)
);

CREATE UNIQUE INDEX room_invitations_one_pending_per_room_recipient
  ON public.room_invitations (room_kind, room_code, inviter_auth_user_id, recipient_auth_user_id)
  WHERE status = 'pending';

CREATE INDEX room_invitations_recipient_pending
  ON public.room_invitations (recipient_auth_user_id, created_at DESC)
  WHERE status = 'pending';

ALTER TABLE public.hosted_room_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hosted_room_sessions, public.room_invitations FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.register_hosted_room(
  p_room_kind TEXT,
  p_room_code TEXT,
  p_guest_user_id TEXT,
  p_player_count INTEGER,
  p_max_players INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_user_id UUID := auth.uid();
  v_room_kind TEXT := lower(btrim(COALESCE(p_room_kind, '')));
  v_room_code TEXT := upper(btrim(COALESCE(p_room_code, '')));
  v_host_auth_user_id UUID;
BEGIN
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required' USING ERRCODE = '28000';
  END IF;

  IF v_room_kind NOT IN ('arena', 'tryout', 'study', 'boss-raid')
     OR v_room_code !~ '^[A-Z0-9-]{4,8}$'
     OR p_guest_user_id IS NULL
     OR length(btrim(p_guest_user_id)) NOT BETWEEN 1 AND 128
     OR p_player_count IS NULL
     OR p_player_count < 0
     OR p_max_players IS NULL
     OR p_max_players NOT BETWEEN 1 AND 100
     OR p_player_count > p_max_players THEN
    RAISE EXCEPTION 'Invalid hosted room details' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.account_handles AS handle
    JOIN public.user_account_links AS account_link
      ON account_link.auth_user_id = handle.auth_user_id
    WHERE handle.auth_user_id = v_auth_user_id
      AND account_link.guest_user_id = p_guest_user_id
  ) THEN
    RAISE EXCEPTION 'Link this device to your account before inviting friends'
      USING ERRCODE = '42501';
  END IF;

  IF NOT public.check_api_rate_limit('room-host-heartbeat:' || v_auth_user_id::TEXT, 20, 60) THEN
    RAISE EXCEPTION 'Too many room heartbeat requests' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.hosted_room_sessions (
    room_kind,
    room_code,
    host_auth_user_id,
    host_guest_user_id,
    player_count,
    max_players,
    last_heartbeat_at,
    expires_at
  )
  VALUES (
    v_room_kind,
    v_room_code,
    v_auth_user_id,
    p_guest_user_id,
    p_player_count,
    p_max_players,
    now(),
    now() + INTERVAL '120 seconds'
  )
  ON CONFLICT (room_kind, room_code) DO UPDATE
    SET host_auth_user_id = EXCLUDED.host_auth_user_id,
        host_guest_user_id = EXCLUDED.host_guest_user_id,
        player_count = EXCLUDED.player_count,
        max_players = EXCLUDED.max_players,
        last_heartbeat_at = now(),
        expires_at = now() + INTERVAL '120 seconds'
    WHERE hosted_room_sessions.host_auth_user_id = EXCLUDED.host_auth_user_id
       OR hosted_room_sessions.expires_at <= now()
  RETURNING host_auth_user_id INTO v_host_auth_user_id;

  IF NOT FOUND OR v_host_auth_user_id <> v_auth_user_id THEN
    RAISE EXCEPTION 'This room code is already registered by another host'
      USING ERRCODE = '23505';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.unregister_hosted_room(
  p_room_kind TEXT,
  p_room_code TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication is required' USING ERRCODE = '28000';
  END IF;

  DELETE FROM public.hosted_room_sessions
  WHERE room_kind = lower(btrim(COALESCE(p_room_kind, '')))
    AND room_code = upper(btrim(COALESCE(p_room_code, '')))
    AND host_auth_user_id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.send_room_invitation(
  p_room_kind TEXT,
  p_room_code TEXT,
  p_recipient_auth_user_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_user_id UUID := auth.uid();
  v_room_kind TEXT := lower(btrim(COALESCE(p_room_kind, '')));
  v_room_code TEXT := upper(btrim(COALESCE(p_room_code, '')));
  v_invitation_id UUID;
BEGIN
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required' USING ERRCODE = '28000';
  END IF;

  IF v_room_kind NOT IN ('arena', 'tryout', 'study', 'boss-raid')
     OR v_room_code !~ '^[A-Z0-9-]{4,8}$'
     OR p_recipient_auth_user_id IS NULL
     OR p_recipient_auth_user_id = v_auth_user_id THEN
    RAISE EXCEPTION 'Invalid room invitation details' USING ERRCODE = '22023';
  END IF;

  IF NOT public.check_api_rate_limit('room-invite:' || v_auth_user_id::TEXT, 30, 3600) THEN
    RAISE EXCEPTION 'Too many room invitations. Try again later' USING ERRCODE = 'P0001';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.hosted_room_sessions AS hosted
    WHERE hosted.room_kind = v_room_kind
      AND hosted.room_code = v_room_code
      AND hosted.host_auth_user_id = v_auth_user_id
      AND hosted.player_count < hosted.max_players
      AND hosted.last_heartbeat_at > now() - INTERVAL '90 seconds'
      AND hosted.expires_at > now()
  ) THEN
    RAISE EXCEPTION 'You are no longer hosting this room' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.account_handles AS handle
    WHERE handle.auth_user_id = p_recipient_auth_user_id
  ) THEN
    RAISE EXCEPTION 'Friend account not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.friendships AS friendship
    WHERE friendship.user_a = LEAST(v_auth_user_id, p_recipient_auth_user_id)
      AND friendship.user_b = GREATEST(v_auth_user_id, p_recipient_auth_user_id)
  ) THEN
    RAISE EXCEPTION 'Room invitations can only be sent to friends'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.room_invitations
  SET status = 'expired',
      responded_at = now()
  WHERE room_kind = v_room_kind
    AND room_code = v_room_code
    AND recipient_auth_user_id = p_recipient_auth_user_id
    AND inviter_auth_user_id <> v_auth_user_id
    AND status = 'pending'
    AND expires_at > now();

  UPDATE public.room_invitations
  SET status = 'expired',
      responded_at = now()
  WHERE room_kind = v_room_kind
    AND room_code = v_room_code
    AND recipient_auth_user_id = p_recipient_auth_user_id
    AND status = 'pending'
    AND expires_at <= now();

  SELECT invitation.id
    INTO v_invitation_id
    FROM public.room_invitations AS invitation
    WHERE invitation.room_kind = v_room_kind
      AND invitation.room_code = v_room_code
      AND invitation.inviter_auth_user_id = v_auth_user_id
      AND invitation.recipient_auth_user_id = p_recipient_auth_user_id
      AND invitation.status = 'pending'
      AND invitation.expires_at > now()
    LIMIT 1;

  IF FOUND THEN
    RETURN v_invitation_id;
  END IF;

  BEGIN
    INSERT INTO public.room_invitations (
      room_kind,
      room_code,
      inviter_auth_user_id,
      recipient_auth_user_id
    )
    VALUES (
      v_room_kind,
      v_room_code,
      v_auth_user_id,
      p_recipient_auth_user_id
    )
    RETURNING id INTO v_invitation_id;
  EXCEPTION WHEN unique_violation THEN
    SELECT invitation.id
      INTO v_invitation_id
      FROM public.room_invitations AS invitation
      WHERE invitation.room_kind = v_room_kind
        AND invitation.room_code = v_room_code
        AND invitation.inviter_auth_user_id = v_auth_user_id
        AND invitation.recipient_auth_user_id = p_recipient_auth_user_id
        AND invitation.status = 'pending'
        AND invitation.expires_at > now()
      LIMIT 1;

    IF NOT FOUND THEN
      RAISE;
    END IF;
  END;

  RETURN v_invitation_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_my_room_invitations()
RETURNS TABLE(
  invitation_id UUID,
  room_kind TEXT,
  room_code TEXT,
  inviter_nickname TEXT,
  expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_user_id UUID := auth.uid();
BEGIN
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required' USING ERRCODE = '28000';
  END IF;

  UPDATE public.room_invitations AS invitation
    SET status = 'expired',
        responded_at = now()
    WHERE invitation.recipient_auth_user_id = v_auth_user_id
      AND invitation.status = 'pending'
      AND (
        invitation.expires_at <= now()
        OR NOT EXISTS (
          SELECT 1
          FROM public.hosted_room_sessions AS hosted
          WHERE hosted.room_kind = invitation.room_kind
            AND hosted.room_code = invitation.room_code
            AND hosted.host_auth_user_id = invitation.inviter_auth_user_id
            AND hosted.expires_at > now()
            AND hosted.last_heartbeat_at > now() - INTERVAL '90 seconds'
        )
        OR NOT EXISTS (
          SELECT 1
          FROM public.friendships AS friendship
          WHERE friendship.user_a = LEAST(v_auth_user_id, invitation.inviter_auth_user_id)
            AND friendship.user_b = GREATEST(v_auth_user_id, invitation.inviter_auth_user_id)
        )
      );

  RETURN QUERY
    SELECT
      invitation.id,
      invitation.room_kind,
      invitation.room_code,
      left(
        COALESCE(
          NULLIF(btrim(account_link.progress #>> '{profile,nickname}'), ''),
          NULLIF(btrim(leaderboard.nickname), ''),
          handle.account_id
        ),
        24
      ),
      invitation.expires_at
    FROM public.room_invitations AS invitation
    JOIN public.account_handles AS handle
      ON handle.auth_user_id = invitation.inviter_auth_user_id
    JOIN public.hosted_room_sessions AS hosted
      ON hosted.room_kind = invitation.room_kind
      AND hosted.room_code = invitation.room_code
      AND hosted.host_auth_user_id = invitation.inviter_auth_user_id
      AND hosted.expires_at > now()
      AND hosted.last_heartbeat_at > now() - INTERVAL '90 seconds'
      AND hosted.player_count < hosted.max_players
    LEFT JOIN public.user_account_links AS account_link
      ON account_link.auth_user_id = invitation.inviter_auth_user_id
    LEFT JOIN public.arena_leaderboard AS leaderboard
      ON leaderboard.user_id = account_link.guest_user_id
    WHERE invitation.recipient_auth_user_id = v_auth_user_id
      AND invitation.status = 'pending'
      AND invitation.expires_at > now()
    ORDER BY invitation.created_at DESC
    LIMIT 10;
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_to_room_invitation(
  p_invitation_id UUID,
  p_accept BOOLEAN
)
RETURNS TABLE(room_kind TEXT, room_code TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_user_id UUID := auth.uid();
  v_room_kind TEXT;
  v_room_code TEXT;
  v_inviter_auth_user_id UUID;
BEGIN
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required' USING ERRCODE = '28000';
  END IF;
  IF p_invitation_id IS NULL OR p_accept IS NULL THEN
    RAISE EXCEPTION 'Invalid room invitation response' USING ERRCODE = '22023';
  END IF;

  SELECT invitation.room_kind, invitation.room_code, invitation.inviter_auth_user_id
    INTO v_room_kind, v_room_code, v_inviter_auth_user_id
    FROM public.room_invitations AS invitation
    WHERE invitation.id = p_invitation_id
      AND invitation.recipient_auth_user_id = v_auth_user_id
      AND invitation.status = 'pending'
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pending room invitation not found' USING ERRCODE = 'P0002';
  END IF;

  IF p_accept THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.room_invitations AS invitation
      JOIN public.hosted_room_sessions AS hosted
        ON hosted.room_kind = invitation.room_kind
        AND hosted.room_code = invitation.room_code
        AND hosted.host_auth_user_id = invitation.inviter_auth_user_id
        AND hosted.expires_at > now()
        AND hosted.last_heartbeat_at > now() - INTERVAL '90 seconds'
        AND hosted.player_count < hosted.max_players
      JOIN public.friendships AS friendship
        ON friendship.user_a = LEAST(v_auth_user_id, invitation.inviter_auth_user_id)
        AND friendship.user_b = GREATEST(v_auth_user_id, invitation.inviter_auth_user_id)
      WHERE invitation.id = p_invitation_id
        AND invitation.expires_at > now()
    ) THEN
      RAISE EXCEPTION 'Room or friendship is no longer available'
        USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.room_invitations AS invitation
      SET status = 'accepted',
          responded_at = now()
      WHERE invitation.id = p_invitation_id;
    RETURN QUERY SELECT v_room_kind, v_room_code;
  ELSE
    UPDATE public.room_invitations AS invitation
      SET status = CASE WHEN invitation.expires_at <= now() THEN 'expired' ELSE 'declined' END,
          responded_at = now()
      WHERE invitation.id = p_invitation_id;
    RETURN;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.register_hosted_room(TEXT, TEXT, TEXT, INTEGER, INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.unregister_hosted_room(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.send_room_invitation(TEXT, TEXT, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_my_room_invitations() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.respond_to_room_invitation(UUID, BOOLEAN) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.register_hosted_room(TEXT, TEXT, TEXT, INTEGER, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unregister_hosted_room(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_room_invitation(TEXT, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_my_room_invitations() TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_to_room_invitation(UUID, BOOLEAN) TO authenticated;
