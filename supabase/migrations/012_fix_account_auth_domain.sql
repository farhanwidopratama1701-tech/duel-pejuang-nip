-- Fix reserved .invalid TLD rejected by Supabase Auth email validation on signUp.
-- Matches lib/accountIdentity.ts INTERNAL_AUTH_DOMAIN = 'duel-pejuang-nip.vercel.app'.

CREATE OR REPLACE FUNCTION public.create_account_handle_for_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_account_id TEXT := lower(btrim(COALESCE(NEW.raw_user_meta_data ->> 'account_id', '')));
  v_email TEXT := lower(COALESCE(NEW.email, ''));
BEGIN
  IF v_account_id = '' THEN
    IF v_email LIKE '%@duel-pejuang-nip.vercel.app'
       OR v_email LIKE '%@accounts.duel-pejuang-nip.invalid' THEN
      RAISE EXCEPTION 'Missing account ID for internal auth email' USING ERRCODE = '22023';
    END IF;
    RETURN NEW;
  END IF;

  IF v_account_id !~ '^[a-z0-9_-]{3,20}$' THEN
    RAISE EXCEPTION 'Invalid account ID' USING ERRCODE = '22023';
  END IF;

  IF v_email <> ('player-' || v_account_id || '@duel-pejuang-nip.vercel.app')
     AND v_email <> ('player-' || v_account_id || '@accounts.duel-pejuang-nip.invalid') THEN
    RAISE EXCEPTION 'Account ID does not match auth identity' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.account_handles (auth_user_id, account_id)
  VALUES (NEW.id, v_account_id);

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.create_account_handle_for_auth_user() FROM PUBLIC, anon, authenticated;
