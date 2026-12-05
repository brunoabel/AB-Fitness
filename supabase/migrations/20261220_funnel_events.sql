-- Eventos do funil PRO (docs/PRO_EXPERIENCE_V1.md, Lote 1). Sem SDK de terceiros.
-- O cliente só escreve pela RPC log_funnel_event (nome validado e limite por hora); ninguém lê pelo cliente.
BEGIN;

CREATE TABLE IF NOT EXISTS public.funnel_events (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    event TEXT NOT NULL,
    reason TEXT,
    props JSONB NOT NULL DEFAULT '{}'::jsonb,
    platform TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS funnel_events_event_created_idx ON public.funnel_events (event, created_at DESC);
CREATE INDEX IF NOT EXISTS funnel_events_user_idx ON public.funnel_events (user_id, created_at DESC);

ALTER TABLE public.funnel_events ENABLE ROW LEVEL SECURITY;
-- Sem políticas: só o service role e a RPC abaixo (SECURITY DEFINER) tocam na tabela.

CREATE OR REPLACE FUNCTION public.log_funnel_event(
    p_event TEXT,
    p_reason TEXT DEFAULT NULL,
    p_props JSONB DEFAULT '{}'::jsonb,
    p_platform TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_recent INT;
BEGIN
    IF v_uid IS NULL THEN
        RETURN;
    END IF;
    IF p_event NOT IN ('pro_intro_view', 'paywall_view', 'paywall_dismiss', 'trial_start', 'purchase', 'restore', 'limit_hit') THEN
        RETURN;
    END IF;
    SELECT count(*) INTO v_recent FROM public.funnel_events
    WHERE user_id = v_uid AND created_at > timezone('utc'::text, now()) - interval '1 hour';
    IF v_recent >= 120 THEN
        RETURN;
    END IF;
    INSERT INTO public.funnel_events (user_id, event, reason, props, platform)
    VALUES (
        v_uid,
        p_event,
        left(p_reason, 64),
        CASE WHEN jsonb_typeof(p_props) = 'object' AND length(p_props::text) <= 2000 THEN p_props ELSE '{}'::jsonb END,
        left(p_platform, 16)
    );
END;
$$;
REVOKE ALL ON FUNCTION public.log_funnel_event(TEXT, TEXT, JSONB, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_funnel_event(TEXT, TEXT, JSONB, TEXT) TO authenticated;

COMMIT;
