CREATE TABLE public.user_account_links (
  auth_user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  guest_user_id TEXT NOT NULL UNIQUE CHECK (length(btrim(guest_user_id)) BETWEEN 1 AND 128),
  progress JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(progress) = 'object' AND pg_column_size(progress) <= 524288),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.user_account_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own account link"
  ON public.user_account_links
  FOR SELECT
  TO authenticated
  USING (auth.uid() = auth_user_id);

REVOKE ALL ON public.user_account_links FROM anon, authenticated;
GRANT SELECT ON public.user_account_links TO authenticated;

CREATE OR REPLACE FUNCTION public.link_guest_account(p_guest_user_id TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_user_id UUID := auth.uid();
  v_guest_user_id TEXT;
BEGIN
  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required' USING ERRCODE = '28000';
  END IF;

  IF p_guest_user_id IS NULL OR length(btrim(p_guest_user_id)) NOT BETWEEN 1 AND 128 THEN
    RAISE EXCEPTION 'Invalid guest identity' USING ERRCODE = '22023';
  END IF;

  SELECT guest_user_id
    INTO v_guest_user_id
    FROM public.user_account_links
    WHERE auth_user_id = v_auth_user_id;

  IF FOUND THEN
    RETURN v_guest_user_id;
  END IF;

  BEGIN
    INSERT INTO public.user_account_links (auth_user_id, guest_user_id)
    VALUES (v_auth_user_id, p_guest_user_id);
    RETURN p_guest_user_id;
  EXCEPTION WHEN unique_violation THEN
    SELECT guest_user_id
      INTO v_guest_user_id
      FROM public.user_account_links
      WHERE auth_user_id = v_auth_user_id;

    IF FOUND THEN
      RETURN v_guest_user_id;
    END IF;

    RAISE EXCEPTION 'This guest identity is already linked to another account'
      USING ERRCODE = '23505';
  END;
END;
$$;

REVOKE ALL ON FUNCTION public.link_guest_account(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.link_guest_account(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.save_linked_account_progress(p_progress JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication is required' USING ERRCODE = '28000';
  END IF;

  IF p_progress IS NULL
     OR jsonb_typeof(p_progress) <> 'object'
     OR pg_column_size(p_progress) > 524288 THEN
    RAISE EXCEPTION 'Invalid or oversized progress payload' USING ERRCODE = '22023';
  END IF;

  UPDATE public.user_account_links
    SET progress = p_progress,
        updated_at = now()
    WHERE auth_user_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Account identity is not linked' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.save_linked_account_progress(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_linked_account_progress(JSONB) TO authenticated;
