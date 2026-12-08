-- AB Fitness: consentimento de quem entra com a Apple ou o Google.
-- Estas contas não passam pelo signUp com as caixas (o trigger record_signup_consents não as apanha),
-- por isso a app pede o consentimento depois de entrar e regista-o aqui, com a hora do servidor.
-- Correr no SQL Editor do Supabase (como postgres).

CREATE OR REPLACE FUNCTION public.record_my_consents(p_version TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    uid UUID := auth.uid();
    v TEXT := left(COALESCE(NULLIF(trim(p_version), ''), 'unknown'), 20);
BEGIN
    IF uid IS NULL THEN
        RAISE EXCEPTION 'not authenticated';
    END IF;
    INSERT INTO public.user_consents (user_id, kind, version)
    VALUES (uid, 'terms', v), (uid, 'health_data', v)
    ON CONFLICT DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.record_my_consents(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_my_consents(TEXT) TO authenticated;
