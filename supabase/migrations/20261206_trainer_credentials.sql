-- AB Fitness: selo de profissional verificado do Trainer Hub (CREF no Brasil, cédula TPTD em Portugal).
-- O PT submete o número; um admin/CEO confere no registo público (CONFEF / IPDJ) e aprova ou rejeita.
-- O selo é opcional: não bloqueia o Hub. Escritas só por RPC. Idempotente.
BEGIN;

CREATE TABLE IF NOT EXISTS public.trainer_credentials (
    trainer_id UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
    country TEXT NOT NULL CHECK (country IN ('BR', 'PT')),
    registry TEXT NOT NULL CHECK (char_length(registry) BETWEEN 3 AND 40),
    registry_name TEXT CHECK (char_length(registry_name) <= 120),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    review_note TEXT CHECK (char_length(review_note) <= 300),
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    reviewed_at TIMESTAMPTZ,
    reviewed_by UUID REFERENCES auth.users (id) ON DELETE SET NULL
);
ALTER TABLE public.trainer_credentials ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_staff_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role IN ('admin', 'ceo'));
$$;
REVOKE EXECUTE ON FUNCTION public.is_staff_admin() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_staff_admin() FROM anon;
GRANT EXECUTE ON FUNCTION public.is_staff_admin() TO authenticated;

-- Leitura: o próprio PT, qualquer utilizador com sessão para credenciais aprovadas (o selo é público), e staff.
DROP POLICY IF EXISTS trainer_credentials_select ON public.trainer_credentials;
CREATE POLICY trainer_credentials_select ON public.trainer_credentials FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = trainer_id OR status = 'approved' OR public.is_staff_admin());

-- Submissão pelo PT (volta sempre a "pendente"; limpa a revisão anterior).
CREATE OR REPLACE FUNCTION public.submit_trainer_credential(p_country TEXT, p_registry TEXT, p_registry_name TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_registry TEXT := upper(regexp_replace(trim(COALESCE(p_registry, '')), '\s+', ' ', 'g'));
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Autenticação necessária.' USING ERRCODE = '28000';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_uid AND role IN ('coach', 'admin', 'ceo')) THEN
        RAISE EXCEPTION 'Só Personal Trainers podem pedir o selo.' USING ERRCODE = '42501';
    END IF;
    IF p_country NOT IN ('BR', 'PT') THEN
        RAISE EXCEPTION 'País inválido.' USING ERRCODE = '22023';
    END IF;
    IF char_length(v_registry) < 3 OR char_length(v_registry) > 40 OR v_registry !~ '[0-9]{3,}' THEN
        RAISE EXCEPTION 'Número de registo inválido.' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.trainer_credentials (trainer_id, country, registry, registry_name, status, review_note, submitted_at, reviewed_at, reviewed_by)
    VALUES (v_uid, p_country, v_registry, NULLIF(left(trim(COALESCE(p_registry_name, '')), 120), ''), 'pending', NULL, timezone('utc'::text, now()), NULL, NULL)
    ON CONFLICT (trainer_id) DO UPDATE
        SET country = EXCLUDED.country,
            registry = EXCLUDED.registry,
            registry_name = EXCLUDED.registry_name,
            status = 'pending',
            review_note = NULL,
            submitted_at = EXCLUDED.submitted_at,
            reviewed_at = NULL,
            reviewed_by = NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.submit_trainer_credential(TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.submit_trainer_credential(TEXT, TEXT, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_trainer_credential(TEXT, TEXT, TEXT) TO authenticated;

-- Revisão por admin/CEO.
CREATE OR REPLACE FUNCTION public.review_trainer_credential(p_trainer_id UUID, p_approve BOOLEAN, p_note TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT public.is_staff_admin() THEN
        RAISE EXCEPTION 'Só administradores podem rever credenciais.' USING ERRCODE = '42501';
    END IF;
    UPDATE public.trainer_credentials
    SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
        review_note = NULLIF(left(trim(COALESCE(p_note, '')), 300), ''),
        reviewed_at = timezone('utc'::text, now()),
        reviewed_by = (SELECT auth.uid())
    WHERE trainer_id = p_trainer_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Pedido não encontrado.' USING ERRCODE = '22023';
    END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.review_trainer_credential(UUID, BOOLEAN, TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.review_trainer_credential(UUID, BOOLEAN, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.review_trainer_credential(UUID, BOOLEAN, TEXT) TO authenticated;

-- Lista para o painel de admin (com o nome do perfil).
CREATE OR REPLACE FUNCTION public.list_trainer_credentials(p_status TEXT DEFAULT 'pending')
RETURNS TABLE (trainer_id UUID, full_name TEXT, country TEXT, registry TEXT, registry_name TEXT, status TEXT, review_note TEXT, submitted_at TIMESTAMPTZ)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT public.is_staff_admin() THEN
        RAISE EXCEPTION 'Só administradores.' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY
        SELECT c.trainer_id, p.full_name, c.country, c.registry, c.registry_name, c.status, c.review_note, c.submitted_at
        FROM public.trainer_credentials c
        LEFT JOIN public.profiles p ON p.id = c.trainer_id
        WHERE p_status IS NULL OR c.status = p_status
        ORDER BY c.submitted_at ASC
        LIMIT 200;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.list_trainer_credentials(TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.list_trainer_credentials(TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.list_trainer_credentials(TEXT) TO authenticated;

COMMIT;
