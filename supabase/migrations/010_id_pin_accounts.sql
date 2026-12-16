CREATE TABLE public.account_handles (
  auth_user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL UNIQUE
    CHECK (account_id ~ '^[a-z0-9_-]{3,20}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.account_handles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.account_handles FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.create_account_handle_for_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_account_id TEXT := lower(btrim(COALESCE(NEW.raw_user_meta_data ->> 'account_id', '')));
BEGIN
  IF v_account_id = '' THEN
    IF lower(COALESCE(NEW.email, '')) LIKE '%@accounts.duel-pejuang-nip.invalid' THEN
      RAISE EXCEPTION 'Missing account ID for internal auth email' USING ERRCODE = '22023';
    END IF;
    RETURN NEW;
  END IF;

  IF v_account_id !~ '^[a-z0-9_-]{3,20}$' THEN
    RAISE EXCEPTION 'Invalid account ID' USING ERRCODE = '22023';
  END IF;

  IF lower(COALESCE(NEW.email, '')) <> (
    'player-' || v_account_id || '@accounts.duel-pejuang-nip.invalid'
  ) THEN
    RAISE EXCEPTION 'Account ID does not match auth identity' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.account_handles (auth_user_id, account_id)
  VALUES (NEW.id, v_account_id);

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.create_account_handle_for_auth_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS create_account_handle_after_auth_user_insert ON auth.users;
CREATE TRIGGER create_account_handle_after_auth_user_insert
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.create_account_handle_for_auth_user();

DROP FUNCTION IF EXISTS public.lookup_friend_by_email(TEXT);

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
    FROM public.account_handles
    WHERE auth_user_id = p_recipient_id
  ) THEN
    RAISE EXCEPTION 'Account ID not found' USING ERRCODE = 'P0002';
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

CREATE OR REPLACE FUNCTION public.lookup_friend_by_account_id(p_account_id TEXT)
RETURNS TABLE(friend_user_id UUID, nickname TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_user_id UUID := auth.uid();
  v_account_id TEXT := lower(btrim(COALESCE(p_account_id, '')));
BEGIN
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required' USING ERRCODE = '28000';
  END IF;

  IF v_account_id !~ '^[a-z0-9_-]{3,20}$' THEN
    RAISE EXCEPTION 'Invalid account ID' USING ERRCODE = '22023';
  END IF;

  IF NOT public.check_api_rate_limit('friend-lookup:' || v_auth_user_id::TEXT, 12, 60) THEN
    RAISE EXCEPTION 'Too many friend lookups. Try again shortly' USING ERRCODE = 'P0001';
  END IF;

  RETURN QUERY
    SELECT
      account.auth_user_id,
      left(
        COALESCE(
          NULLIF(btrim(link.progress #>> '{profile,nickname}'), ''),
          NULLIF(btrim(leaderboard.nickname), ''),
          account.account_id
        ),
        24
      )
    FROM public.account_handles AS account
    LEFT JOIN public.user_account_links AS link
      ON link.auth_user_id = account.auth_user_id
    LEFT JOIN public.arena_leaderboard AS leaderboard
      ON leaderboard.user_id = link.guest_user_id
    WHERE account.account_id = v_account_id
      AND account.auth_user_id <> v_auth_user_id
    LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.lookup_friend_by_account_id(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lookup_friend_by_account_id(TEXT) TO authenticated;
