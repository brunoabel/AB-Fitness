-- AB Fitness: Trainer Hub Fase 1 — avaliação física (dobras, perímetros, fotos) e anamnese.
-- Paridade com apps de gestão de PT. Idempotente e aditiva; requer 20261113 (is_active_trainer_of, trainer_rosters).
BEGIN;

-- ============================================================================
-- 1. Avaliações físicas: feitas pelo PT ativo do atleta; o atleta vê as suas.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.body_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    athlete_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    trainer_id UUID REFERENCES auth.users (id) ON DELETE SET NULL,
    assessed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    equation_sex TEXT CHECK (equation_sex IN ('male', 'female')),
    age SMALLINT CHECK (age BETWEEN 10 AND 100),
    weight_kg NUMERIC(5,1) CHECK (weight_kg BETWEEN 20 AND 300),
    height_cm NUMERIC(5,1) CHECK (height_cm BETWEEN 100 AND 250),
    protocol TEXT NOT NULL DEFAULT 'none'
        CHECK (protocol IN ('pollock7', 'pollock3', 'guedes3', 'petroski4', 'manual', 'none')),
    skinfolds JSONB NOT NULL DEFAULT '{}'::jsonb,
    circumferences JSONB NOT NULL DEFAULT '{}'::jsonb,
    body_fat_pct NUMERIC(4,1) CHECK (body_fat_pct BETWEEN 2 AND 75),
    photos JSONB NOT NULL DEFAULT '{}'::jsonb,
    notes TEXT CHECK (char_length(notes) <= 1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS body_assessments_athlete_idx ON public.body_assessments (athlete_id, assessed_at DESC);
ALTER TABLE public.body_assessments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS body_assessments_select ON public.body_assessments;
CREATE POLICY body_assessments_select ON public.body_assessments FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = athlete_id OR public.is_active_trainer_of(athlete_id));

DROP POLICY IF EXISTS body_assessments_insert_trainer ON public.body_assessments;
CREATE POLICY body_assessments_insert_trainer ON public.body_assessments FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = trainer_id AND public.is_active_trainer_of(athlete_id));

DROP POLICY IF EXISTS body_assessments_update_trainer ON public.body_assessments;
CREATE POLICY body_assessments_update_trainer ON public.body_assessments FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = trainer_id AND public.is_active_trainer_of(athlete_id))
    WITH CHECK ((SELECT auth.uid()) = trainer_id AND public.is_active_trainer_of(athlete_id));

DROP POLICY IF EXISTS body_assessments_delete_trainer ON public.body_assessments;
CREATE POLICY body_assessments_delete_trainer ON public.body_assessments FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = trainer_id AND public.is_active_trainer_of(athlete_id));

-- ============================================================================
-- 2. Anamnese: o atleta responde (histórico de versões); o PT ativo lê.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.athlete_anamnesis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    athlete_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    answers JSONB NOT NULL,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CHECK (jsonb_typeof(answers) = 'object' AND pg_column_size(answers) <= 20000)
);
CREATE INDEX IF NOT EXISTS athlete_anamnesis_athlete_idx ON public.athlete_anamnesis (athlete_id, submitted_at DESC);
ALTER TABLE public.athlete_anamnesis ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS athlete_anamnesis_select ON public.athlete_anamnesis;
CREATE POLICY athlete_anamnesis_select ON public.athlete_anamnesis FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = athlete_id OR public.is_active_trainer_of(athlete_id));

DROP POLICY IF EXISTS athlete_anamnesis_insert_own ON public.athlete_anamnesis;
CREATE POLICY athlete_anamnesis_insert_own ON public.athlete_anamnesis FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = athlete_id);

-- Perguntas extra do PT (além do questionário padrão), lidas pelos seus atletas ativos.
CREATE TABLE IF NOT EXISTS public.trainer_anamnesis_forms (
    trainer_id UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
    extra_questions JSONB NOT NULL DEFAULT '[]'::jsonb
        CHECK (jsonb_typeof(extra_questions) = 'array' AND jsonb_array_length(extra_questions) <= 10),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
ALTER TABLE public.trainer_anamnesis_forms ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_my_active_trainer(p_trainer_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.trainer_rosters
        WHERE athlete_id = (SELECT auth.uid())
          AND trainer_id = p_trainer_id
          AND status = 'active'
    );
$$;
REVOKE EXECUTE ON FUNCTION public.is_my_active_trainer(UUID) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_my_active_trainer(UUID) FROM anon;
GRANT EXECUTE ON FUNCTION public.is_my_active_trainer(UUID) TO authenticated;

DROP POLICY IF EXISTS trainer_anamnesis_forms_select ON public.trainer_anamnesis_forms;
CREATE POLICY trainer_anamnesis_forms_select ON public.trainer_anamnesis_forms FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = trainer_id OR public.is_my_active_trainer(trainer_id));

DROP POLICY IF EXISTS trainer_anamnesis_forms_write ON public.trainer_anamnesis_forms;
CREATE POLICY trainer_anamnesis_forms_write ON public.trainer_anamnesis_forms FOR ALL TO authenticated
    USING ((SELECT auth.uid()) = trainer_id)
    WITH CHECK ((SELECT auth.uid()) = trainer_id);

-- Pedido de anamnese: o PT marca no vínculo; o atleta vê o pedido enquanto não responder depois dele.
ALTER TABLE public.trainer_rosters
    ADD COLUMN IF NOT EXISTS anamnesis_requested_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.request_athlete_anamnesis(p_athlete_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT public.is_active_trainer_of(p_athlete_id) THEN
        RAISE EXCEPTION 'Sem permissão para pedir a anamnese deste atleta.' USING ERRCODE = '42501';
    END IF;
    UPDATE public.trainer_rosters
    SET anamnesis_requested_at = timezone('utc'::text, now())
    WHERE trainer_id = (SELECT auth.uid())
      AND athlete_id = p_athlete_id
      AND status = 'active';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.request_athlete_anamnesis(UUID) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.request_athlete_anamnesis(UUID) FROM anon;
GRANT EXECUTE ON FUNCTION public.request_athlete_anamnesis(UUID) TO authenticated;

-- O atleta lê o pedido pendente do seu PT ativo (sem abrir SELECT em trainer_rosters).
CREATE OR REPLACE FUNCTION public.get_my_anamnesis_request()
RETURNS TABLE (trainer_id UUID, requested_at TIMESTAMPTZ, extra_questions JSONB)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT r.trainer_id, r.anamnesis_requested_at, COALESCE(f.extra_questions, '[]'::jsonb)
    FROM public.trainer_rosters r
    LEFT JOIN public.trainer_anamnesis_forms f ON f.trainer_id = r.trainer_id
    WHERE r.athlete_id = (SELECT auth.uid())
      AND r.status = 'active'
      AND r.anamnesis_requested_at IS NOT NULL
      AND NOT EXISTS (
          SELECT 1 FROM public.athlete_anamnesis a
          WHERE a.athlete_id = r.athlete_id AND a.submitted_at >= r.anamnesis_requested_at
      )
    ORDER BY r.anamnesis_requested_at DESC
    LIMIT 1;
$$;
REVOKE EXECUTE ON FUNCTION public.get_my_anamnesis_request() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_my_anamnesis_request() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_my_anamnesis_request() TO authenticated;

-- ============================================================================
-- 3. Fotos da avaliação: bucket privado, caminho {athlete_id}/{assessment_id}/{vista}.jpg
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('assessment-photos', 'assessment-photos', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
    SET public = false,
        file_size_limit = EXCLUDED.file_size_limit,
        allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Pasta de topo = athlete_id; só aceita UUID válido (evita erro de cast em nomes arbitrários)
CREATE OR REPLACE FUNCTION public.assessment_photo_athlete(p_name TEXT)
RETURNS UUID
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
    SELECT CASE
        WHEN split_part(p_name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN split_part(p_name, '/', 1)::uuid
        ELSE NULL
    END;
$$;

DROP POLICY IF EXISTS assessment_photos_select ON storage.objects;
CREATE POLICY assessment_photos_select ON storage.objects FOR SELECT TO authenticated
    USING (
        bucket_id = 'assessment-photos'
        AND (
            public.assessment_photo_athlete(name) = (SELECT auth.uid())
            OR public.is_active_trainer_of(public.assessment_photo_athlete(name))
        )
    );

DROP POLICY IF EXISTS assessment_photos_insert_trainer ON storage.objects;
CREATE POLICY assessment_photos_insert_trainer ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'assessment-photos'
        AND public.is_active_trainer_of(public.assessment_photo_athlete(name))
    );

DROP POLICY IF EXISTS assessment_photos_update_trainer ON storage.objects;
CREATE POLICY assessment_photos_update_trainer ON storage.objects FOR UPDATE TO authenticated
    USING (bucket_id = 'assessment-photos' AND public.is_active_trainer_of(public.assessment_photo_athlete(name)))
    WITH CHECK (bucket_id = 'assessment-photos' AND public.is_active_trainer_of(public.assessment_photo_athlete(name)));

DROP POLICY IF EXISTS assessment_photos_delete_trainer ON storage.objects;
CREATE POLICY assessment_photos_delete_trainer ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'assessment-photos' AND public.is_active_trainer_of(public.assessment_photo_athlete(name)));

COMMIT;
