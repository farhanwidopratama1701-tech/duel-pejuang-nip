CREATE TABLE public.friend_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at TIMESTAMPTZ,
  CHECK (sender_id <> recipient_id)
);

CREATE UNIQUE INDEX friend_requests_one_pending_per_pair
  ON public.friend_requests (LEAST(sender_id, recipient_id), GREATEST(sender_id, recipient_id))
  WHERE status = 'pending';

CREATE INDEX friend_requests_recipient_pending
  ON public.friend_requests (recipient_id, created_at DESC)
  WHERE status = 'pending';

CREATE INDEX friend_requests_sender_pending
  ON public.friend_requests (sender_id, created_at DESC)
  WHERE status = 'pending';

CREATE TABLE public.friendships (
  user_a UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_b UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_a, user_b),
  CHECK (user_a < user_b)
);

CREATE INDEX friendships_user_b ON public.friendships (user_b);

ALTER TABLE public.friend_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.friend_requests, public.friendships FROM anon, authenticated;
GRANT SELECT ON public.friend_requests, public.friendships TO authenticated;

CREATE POLICY "Users can read their own friend requests"
  ON public.friend_requests
  FOR SELECT
  TO authenticated
  USING (auth.uid() = sender_id OR auth.uid() = recipient_id);

CREATE POLICY "Users can read their own friendships"
  ON public.friendships
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_a OR auth.uid() = user_b);

CREATE OR REPLACE FUNCTION public.lookup_friend_by_email(p_email TEXT)
RETURNS TABLE(friend_user_id UUID, nickname TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_user_id UUID := auth.uid();
  v_email TEXT := lower(btrim(COALESCE(p_email, '')));
BEGIN
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required' USING ERRCODE = '28000';
  END IF;

  IF length(v_email) < 6 OR length(v_email) > 320 OR position('@' IN v_email) < 2 THEN
    RAISE EXCEPTION 'Enter a valid email address' USING ERRCODE = '22023';
  END IF;

  IF NOT public.check_api_rate_limit('friend-lookup:' || v_auth_user_id::TEXT, 12, 60) THEN
    RAISE EXCEPTION 'Too many friend lookups. Try again shortly' USING ERRCODE = 'P0001';
  END IF;

  RETURN QUERY
    SELECT
      u.id,
      left(
        COALESCE(
          NULLIF(btrim(link.progress #>> '{profile,nickname}'), ''),
          NULLIF(btrim(leaderboard.nickname), ''),
          'Pejuang'
        ),
        24
      )
    FROM auth.users AS u
    LEFT JOIN public.user_account_links AS link
      ON link.auth_user_id = u.id
    LEFT JOIN public.arena_leaderboard AS leaderboard
      ON leaderboard.user_id = link.guest_user_id
    WHERE lower(u.email) = v_email
      AND u.email_confirmed_at IS NOT NULL
      AND u.id <> v_auth_user_id
    LIMIT 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.send_friend_request(p_recipient_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_user_id UUID := auth.uid();
  v_existing_id UUID;
  v_existing_sender UUID;
  v_request_id UUID;
BEGIN
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required' USING ERRCODE = '28000';
  END IF;

  IF p_recipient_id IS NULL OR p_recipient_id = v_auth_user_id THEN
    RAISE EXCEPTION 'Invalid friend recipient' USING ERRCODE = '22023';
  END IF;

  IF NOT public.check_api_rate_limit('friend-request:' || v_auth_user_id::TEXT, 30, 3600) THEN
    RAISE EXCEPTION 'Too many friend requests. Try again later' USING ERRCODE = 'P0001';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM auth.users
    WHERE id = p_recipient_id
      AND email_confirmed_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Verified account not found' USING ERRCODE = 'P0002';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.friendships
    WHERE user_a = LEAST(v_auth_user_id, p_recipient_id)
      AND user_b = GREATEST(v_auth_user_id, p_recipient_id)
  ) THEN
    RAISE EXCEPTION 'You are already friends' USING ERRCODE = '23505';
  END IF;

  SELECT id, sender_id
    INTO v_existing_id, v_existing_sender
    FROM public.friend_requests
    WHERE status = 'pending'
      AND (
        (sender_id = v_auth_user_id AND recipient_id = p_recipient_id)
        OR (sender_id = p_recipient_id AND recipient_id = v_auth_user_id)
      )
    LIMIT 1;

  IF FOUND THEN
    IF v_existing_sender = v_auth_user_id THEN
      RETURN v_existing_id;
    END IF;
    RAISE EXCEPTION 'This user has already sent you a request. Respond to it'
      USING ERRCODE = '23505';
  END IF;

  BEGIN
    INSERT INTO public.friend_requests (sender_id, recipient_id)
    VALUES (v_auth_user_id, p_recipient_id)
    RETURNING id INTO v_request_id;
  EXCEPTION WHEN unique_violation THEN
    SELECT id, sender_id
      INTO v_existing_id, v_existing_sender
      FROM public.friend_requests
      WHERE status = 'pending'
        AND (
          (sender_id = v_auth_user_id AND recipient_id = p_recipient_id)
          OR (sender_id = p_recipient_id AND recipient_id = v_auth_user_id)
        )
      LIMIT 1;

    IF FOUND AND v_existing_sender = v_auth_user_id THEN
      RETURN v_existing_id;
    END IF;

    RAISE EXCEPTION 'This user has already sent you a request. Respond to it'
      USING ERRCODE = '23505';
  END;

  RETURN v_request_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_friend_request(
  p_request_id UUID,
  p_accept BOOLEAN
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_user_id UUID := auth.uid();
  v_sender_id UUID;
BEGIN
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required' USING ERRCODE = '28000';
  END IF;
  IF p_request_id IS NULL OR p_accept IS NULL THEN
    RAISE EXCEPTION 'Invalid friend request response' USING ERRCODE = '22023';
  END IF;

  UPDATE public.friend_requests
    SET status = CASE WHEN p_accept THEN 'accepted' ELSE 'rejected' END,
        responded_at = now()
    WHERE id = p_request_id
      AND recipient_id = v_auth_user_id
      AND status = 'pending'
    RETURNING sender_id INTO v_sender_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pending friend request not found' USING ERRCODE = 'P0002';
  END IF;

  IF p_accept THEN
    INSERT INTO public.friendships (user_a, user_b)
    VALUES (
      LEAST(v_auth_user_id, v_sender_id),
      GREATEST(v_auth_user_id, v_sender_id)
    )
    ON CONFLICT DO NOTHING;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_my_friends()
RETURNS TABLE(friend_user_id UUID, nickname TEXT, friended_at TIMESTAMPTZ)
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

  RETURN QUERY
    WITH friend_rows AS (
      SELECT
        CASE WHEN f.user_a = v_auth_user_id THEN f.user_b ELSE f.user_a END AS friend_id,
        f.created_at
      FROM public.friendships AS f
      WHERE f.user_a = v_auth_user_id OR f.user_b = v_auth_user_id
    )
    SELECT
      friend_rows.friend_id,
      left(
        COALESCE(
          NULLIF(btrim(link.progress #>> '{profile,nickname}'), ''),
          NULLIF(btrim(leaderboard.nickname), ''),
          'Pejuang'
        ),
        24
      ),
      friend_rows.created_at
    FROM friend_rows
    LEFT JOIN public.user_account_links AS link
      ON link.auth_user_id = friend_rows.friend_id
    LEFT JOIN public.arena_leaderboard AS leaderboard
      ON leaderboard.user_id = link.guest_user_id
    ORDER BY friend_rows.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_my_friend_requests()
RETURNS TABLE(
  request_id UUID,
  sender_id UUID,
  recipient_id UUID,
  peer_nickname TEXT,
  created_at TIMESTAMPTZ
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

  RETURN QUERY
    SELECT
      fr.id,
      fr.sender_id,
      fr.recipient_id,
      left(
        COALESCE(
          NULLIF(btrim(link.progress #>> '{profile,nickname}'), ''),
          NULLIF(btrim(leaderboard.nickname), ''),
          'Pejuang'
        ),
        24
      ),
      fr.created_at
    FROM public.friend_requests AS fr
    LEFT JOIN public.user_account_links AS link
      ON link.auth_user_id = CASE
        WHEN fr.sender_id = v_auth_user_id THEN fr.recipient_id
        ELSE fr.sender_id
      END
    LEFT JOIN public.arena_leaderboard AS leaderboard
      ON leaderboard.user_id = link.guest_user_id
    WHERE fr.status = 'pending'
      AND (fr.sender_id = v_auth_user_id OR fr.recipient_id = v_auth_user_id)
    ORDER BY fr.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.lookup_friend_by_email(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.send_friend_request(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.respond_friend_request(UUID, BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_my_friends() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_my_friend_requests() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.lookup_friend_by_email(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_friend_request(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_friend_request(UUID, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_my_friends() TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_my_friend_requests() TO authenticated;
