-- Localização ao vivo por segurança (grátis, docs/PRO_EXPERIENCE_V1.md): o atleta partilha um link com até 3
-- contactos; quem tem o link vê a última posição enquanto a corrida está ativa (expira em 6 h).
-- O token é aleatório (128 bits) e é a única chave de leitura; a tabela não tem políticas para clientes.
BEGIN;

CREATE TABLE IF NOT EXISTS public.live_shares (
    token TEXT PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    display_name TEXT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ,
    lat DOUBLE PRECISION,
    lng DOUBLE PRECISION,
    distance_km NUMERIC(7, 2),
    elapsed_s INT
);
CREATE INDEX IF NOT EXISTS live_shares_user_idx ON public.live_shares (user_id, started_at DESC);
ALTER TABLE public.live_shares ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.live_shares FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.start_live_share(p_name TEXT DEFAULT NULL)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_token TEXT := replace(gen_random_uuid()::text, '-', '');
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Autenticação necessária.' USING ERRCODE = '42501';
    END IF;
    -- Uma partilha ativa de cada vez; limpa as antigas deste atleta
    UPDATE public.live_shares SET ended_at = timezone('utc'::text, now())
    WHERE user_id = v_uid AND ended_at IS NULL;
    DELETE FROM public.live_shares WHERE user_id = v_uid AND started_at < timezone('utc'::text, now()) - interval '7 days';
    INSERT INTO public.live_shares (token, user_id, display_name, expires_at)
    VALUES (v_token, v_uid, left(nullif(trim(p_name), ''), 40), timezone('utc'::text, now()) + interval '6 hours');
    RETURN v_token;
END;
$$;
REVOKE ALL ON FUNCTION public.start_live_share(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_live_share(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_live_share(p_token TEXT, p_lat DOUBLE PRECISION, p_lng DOUBLE PRECISION, p_km NUMERIC DEFAULT NULL, p_elapsed INT DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_rows INT;
BEGIN
    IF v_uid IS NULL OR p_lat IS NULL OR p_lng IS NULL OR abs(p_lat) > 90 OR abs(p_lng) > 180 THEN
        RETURN false;
    END IF;
    UPDATE public.live_shares
    SET lat = p_lat, lng = p_lng,
        distance_km = CASE WHEN p_km BETWEEN 0 AND 1000 THEN p_km ELSE distance_km END,
        elapsed_s = CASE WHEN p_elapsed BETWEEN 0 AND 172800 THEN p_elapsed ELSE elapsed_s END,
        updated_at = timezone('utc'::text, now())
    WHERE token = p_token AND user_id = v_uid AND ended_at IS NULL AND expires_at > now()
      AND (updated_at IS NULL OR updated_at < now() - interval '10 seconds');
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    RETURN v_rows > 0;
END;
$$;
REVOKE ALL ON FUNCTION public.update_live_share(TEXT, DOUBLE PRECISION, DOUBLE PRECISION, NUMERIC, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_live_share(TEXT, DOUBLE PRECISION, DOUBLE PRECISION, NUMERIC, INT) TO authenticated;

CREATE OR REPLACE FUNCTION public.stop_live_share(p_token TEXT)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    UPDATE public.live_shares SET ended_at = timezone('utc'::text, now())
    WHERE token = p_token AND user_id = (SELECT auth.uid()) AND ended_at IS NULL;
$$;
REVOKE ALL ON FUNCTION public.stop_live_share(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.stop_live_share(TEXT) TO authenticated;

-- Leitura pública pelo token (contactos sem conta). Depois do fim só diz que terminou, sem posição.
CREATE OR REPLACE FUNCTION public.get_live_share(p_token TEXT)
RETURNS TABLE (display_name TEXT, active BOOLEAN, lat DOUBLE PRECISION, lng DOUBLE PRECISION, distance_km NUMERIC, elapsed_s INT, updated_at TIMESTAMPTZ)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        s.display_name,
        (s.ended_at IS NULL AND s.expires_at > now()) AS active,
        CASE WHEN s.ended_at IS NULL AND s.expires_at > now() THEN s.lat END,
        CASE WHEN s.ended_at IS NULL AND s.expires_at > now() THEN s.lng END,
        s.distance_km,
        s.elapsed_s,
        s.updated_at
    FROM public.live_shares s
    WHERE length(p_token) = 32 AND s.token = p_token AND s.started_at > now() - interval '1 day';
$$;
REVOKE ALL ON FUNCTION public.get_live_share(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_live_share(TEXT) TO anon, authenticated;

COMMIT;
