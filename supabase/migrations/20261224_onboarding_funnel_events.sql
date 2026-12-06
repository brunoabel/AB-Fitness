-- Funil do onboarding: aceita onboarding_step, onboarding_exit e onboarding_done em log_funnel_event.
-- Mesmo comportamento da 20261220 (só o próprio utilizador, nome validado, limite de 120 por hora); só a lista cresce.
BEGIN;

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
    IF p_event NOT IN (
        'pro_intro_view', 'paywall_view', 'paywall_dismiss', 'trial_start', 'purchase', 'restore', 'limit_hit',
        'onboarding_step', 'onboarding_exit', 'onboarding_done'
    ) THEN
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
