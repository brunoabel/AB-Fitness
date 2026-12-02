-- AB Fitness: Trainer Hub v2 — Dias da semana na prescrição, validade da ficha e resposta do PT ao check-in.
-- Idempotente e aditiva; compatível com RLS existente.
BEGIN;

ALTER TABLE public.assigned_programs
    ADD COLUMN IF NOT EXISTS scheduled_days SMALLINT[] NOT NULL DEFAULT '{}';

ALTER TABLE public.assigned_programs
    ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'assigned_programs_scheduled_days_check'
    ) THEN
        ALTER TABLE public.assigned_programs
            ADD CONSTRAINT assigned_programs_scheduled_days_check
            CHECK (scheduled_days <@ ARRAY[0,1,2,3,4,5,6]::SMALLINT[]);
    END IF;
END $$;

ALTER TABLE public.workout_sessions
    ADD COLUMN IF NOT EXISTS coach_reply TEXT;

ALTER TABLE public.workout_sessions
    ADD COLUMN IF NOT EXISTS coach_replied_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.reply_to_athlete_session(p_session_id UUID, p_reply TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_athlete_id UUID;
    v_clean TEXT;
BEGIN
    SELECT user_id INTO v_athlete_id
    FROM public.workout_sessions
    WHERE id = p_session_id;

    IF v_athlete_id IS NULL THEN
        RAISE EXCEPTION 'Sessão não encontrada.' USING ERRCODE = '22023';
    END IF;

    IF NOT public.is_active_trainer_of(v_athlete_id) THEN
        RAISE EXCEPTION 'Sem permissão para responder a esta sessão.' USING ERRCODE = '42501';
    END IF;

    v_clean := left(trim(COALESCE(p_reply, '')), 500);

    IF v_clean = '' THEN
        UPDATE public.workout_sessions
        SET coach_reply = NULL,
            coach_replied_at = NULL
        WHERE id = p_session_id;
    ELSE
        UPDATE public.workout_sessions
        SET coach_reply = v_clean,
            coach_replied_at = timezone('utc'::text, now())
        WHERE id = p_session_id;
    END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.reply_to_athlete_session(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reply_to_athlete_session(UUID, TEXT) TO authenticated;

COMMIT;
