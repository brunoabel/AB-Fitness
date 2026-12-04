-- AB Fitness: correções pré-lançamento (auditoria de 2026-12-04).
-- Correr DEPOIS de 20261209_vip_access_passes.sql (e de 20261210 se for aplicada). Idempotente.
--
-- 1. Consentimento da IA no servidor: profiles.ai_consent_at, set_ai_consent() e has_ai_consent()
--    (o ab-coach recusa pedidos sem consentimento; App Store 5.1.2(i), RGPD art. 9).
-- 2. Origem App Store do PRO: profiles.app_store_pro_active / app_store_trainer_active, gravadas pelo
--    webhook RevenueCat, para o webhook Stripe não apagar um PRO comprado na Apple. Protegidas no trigger.
-- 3. redeem_vip_pass: um passe já resgatado deixa de voltar a aplicar PRO (a revogação passa a valer).
-- 4. client_errors + log_client_error(): erros do cliente em produção, com limite por utilizador.
BEGIN;

-- ============================================================================
-- 1. Consentimento da IA
-- ============================================================================
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS ai_consent_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.set_ai_consent(p_granted BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Sessão necessária' USING ERRCODE = '42501';
    END IF;
    UPDATE public.profiles
    SET ai_consent_at = CASE WHEN p_granted THEN coalesce(ai_consent_at, timezone('utc'::text, now())) ELSE NULL END
    WHERE id = v_uid;
END;
$$;
REVOKE ALL ON FUNCTION public.set_ai_consent(BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_ai_consent(BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.has_ai_consent()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT coalesce(
        (SELECT p.ai_consent_at IS NOT NULL FROM public.profiles p WHERE p.id = (SELECT auth.uid())),
        false
    );
$$;
REVOKE ALL ON FUNCTION public.has_ai_consent() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_ai_consent() TO authenticated;

-- ============================================================================
-- 2. Origem App Store do PRO + guarda de colunas protegidas
-- ============================================================================
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS app_store_pro_active BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS app_store_trainer_active BOOLEAN NOT NULL DEFAULT false;

-- Definição de 20261209 + app_store_pro_active / app_store_trainer_active (só service_role ou admin)
CREATE OR REPLACE FUNCTION public.prevent_profile_role_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_privileged BOOLEAN := coalesce(auth.role(), '') = 'service_role'
        OR EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = (SELECT auth.uid()) AND role IN ('admin', 'ceo')
        );
    v_free_trainer BOOLEAN := coalesce(current_setting('ab.free_trainer', true), '') = 'on'
        AND OLD.id = (SELECT auth.uid())
        AND coalesce(OLD.role, 'athlete') = 'athlete'
        AND NEW.role = 'coach'
        AND NEW.trainer_free_tier IS TRUE;
    v_vip_pass BOOLEAN := coalesce(current_setting('ab.vip_pass', true), '') = 'on'
        AND OLD.id = (SELECT auth.uid());
    v_vip_coach BOOLEAN := v_vip_pass
        AND coalesce(OLD.role, 'athlete') NOT IN ('admin', 'ceo')
        AND NEW.role = 'coach';
BEGIN
    IF v_privileged THEN
        RETURN NEW;
    END IF;

    IF (NEW.role IS DISTINCT FROM OLD.role AND NOT v_free_trainer AND NOT v_vip_coach)
       OR (NEW.trainer_free_tier IS DISTINCT FROM OLD.trainer_free_tier AND NOT v_free_trainer AND NOT (v_vip_coach AND NEW.trainer_free_tier IS FALSE))
       OR (NEW.trainer_subscription_active IS DISTINCT FROM OLD.trainer_subscription_active AND NOT (v_vip_coach AND NEW.trainer_subscription_active IS TRUE))
       OR (NEW.is_pro IS DISTINCT FROM OLD.is_pro AND NOT (v_vip_pass AND NEW.is_pro IS TRUE))
       OR (NEW.is_premium IS DISTINCT FROM OLD.is_premium AND NOT (v_vip_pass AND NEW.is_premium IS TRUE))
       OR NEW.is_verified IS DISTINCT FROM OLD.is_verified
       OR NEW.stripe_customer_id IS DISTINCT FROM OLD.stripe_customer_id
       OR NEW.trainer_role_from_stripe IS DISTINCT FROM OLD.trainer_role_from_stripe
       OR NEW.app_store_pro_active IS DISTINCT FROM OLD.app_store_pro_active
       OR NEW.app_store_trainer_active IS DISTINCT FROM OLD.app_store_trainer_active
       OR NEW.suspended_at IS DISTINCT FROM OLD.suspended_at
       OR NEW.suspended_reason IS DISTINCT FROM OLD.suspended_reason
    THEN
        RAISE EXCEPTION 'Não é permitido alterar o papel ou estatuto de verificação/subscrição/suspensão do utilizador.'
            USING ERRCODE = '42501';
    END IF;

    IF NEW.trial_ends_at IS DISTINCT FROM OLD.trial_ends_at
       OR NEW.trial_granted_at IS DISTINCT FROM OLD.trial_granted_at
    THEN
        IF coalesce(current_setting('ab.trial_grant', true), '') <> 'on'
           OR NEW.trial_ends_at > now() + interval '15 days'
        THEN
            RAISE EXCEPTION 'Não é permitido alterar o período de teste.' USING ERRCODE = '42501';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.prevent_profile_role_change() FROM PUBLIC, anon, authenticated;

-- ============================================================================
-- 3. Resgate de passe VIP: o reenvio de um passe já resgatado não reaplica nada
-- ============================================================================
CREATE OR REPLACE FUNCTION public.redeem_vip_pass(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_code TEXT := upper(regexp_replace(trim(coalesce(p_code, '')), '[^A-Z0-9-]', '', 'gi'));
    v_pass public.vip_access_passes%ROWTYPE;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Inicia sessão para ativar este passe VIP.' USING ERRCODE = '42501';
    END IF;

    IF char_length(v_code) < 4 OR char_length(v_code) > 32 THEN
        RAISE EXCEPTION 'Código VIP inválido.' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_pass
    FROM public.vip_access_passes
    WHERE code = v_code
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Código VIP inválido ou inexistente.' USING ERRCODE = '22023';
    END IF;

    -- Já resgatado por esta conta: devolve o estado sem voltar a dar PRO/coach.
    -- Antes, um admin tirava o PRO e o utilizador recuperava-o reenviando o mesmo código, mesmo revogado.
    IF EXISTS (
        SELECT 1 FROM public.vip_pass_redemptions r
        WHERE r.pass_id = v_pass.id AND r.user_id = v_uid
    ) THEN
        RETURN jsonb_build_object(
            'ok', true,
            'already_redeemed', true,
            'grants_pro', v_pass.grants_pro,
            'grants_coach', v_pass.grants_coach,
            'label', v_pass.label
        );
    END IF;

    IF v_pass.revoked_at IS NOT NULL THEN
        RAISE EXCEPTION 'Este passe VIP foi revogado.' USING ERRCODE = '42501';
    END IF;

    IF v_pass.expires_at IS NOT NULL AND v_pass.expires_at < timezone('utc'::text, now()) THEN
        RAISE EXCEPTION 'Este passe VIP expirou.' USING ERRCODE = '42501';
    END IF;

    IF v_pass.uses_count >= v_pass.max_uses THEN
        RAISE EXCEPTION 'Este passe VIP atingiu o limite de utilizações.' USING ERRCODE = '42501';
    END IF;

    PERFORM set_config('ab.vip_pass', 'on', true);

    UPDATE public.profiles
    SET is_pro = CASE WHEN v_pass.grants_pro THEN true ELSE is_pro END,
        is_premium = CASE WHEN v_pass.grants_pro THEN true ELSE is_premium END,
        role = CASE
            WHEN v_pass.grants_coach AND coalesce(role, 'athlete') NOT IN ('admin', 'ceo') THEN 'coach'
            ELSE role
        END,
        trainer_free_tier = CASE
            WHEN v_pass.grants_coach AND coalesce(role, 'athlete') NOT IN ('admin', 'ceo') THEN false
            ELSE trainer_free_tier
        END,
        trainer_subscription_active = CASE
            WHEN v_pass.grants_coach AND coalesce(role, 'athlete') NOT IN ('admin', 'ceo') THEN true
            ELSE trainer_subscription_active
        END
    WHERE id = v_uid;

    INSERT INTO public.vip_pass_redemptions (pass_id, user_id)
    VALUES (v_pass.id, v_uid)
    ON CONFLICT (pass_id, user_id) DO NOTHING;

    UPDATE public.vip_access_passes
    SET uses_count = uses_count + 1
    WHERE id = v_pass.id;

    RETURN jsonb_build_object(
        'ok', true,
        'already_redeemed', false,
        'grants_pro', v_pass.grants_pro,
        'grants_coach', v_pass.grants_coach,
        'label', v_pass.label
    );
END;
$$;
REVOKE EXECUTE ON FUNCTION public.redeem_vip_pass(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_vip_pass(TEXT) TO authenticated;

-- ============================================================================
-- 4. Erros do cliente em produção
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.client_errors (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id UUID REFERENCES auth.users (id) ON DELETE CASCADE,
    message TEXT NOT NULL CHECK (char_length(message) <= 500),
    stack TEXT CHECK (stack IS NULL OR char_length(stack) <= 4000),
    url TEXT CHECK (url IS NULL OR char_length(url) <= 300),
    platform TEXT CHECK (platform IS NULL OR char_length(platform) <= 20),
    app_version TEXT CHECK (app_version IS NULL OR char_length(app_version) <= 40),
    user_agent TEXT CHECK (user_agent IS NULL OR char_length(user_agent) <= 300),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS client_errors_created_idx ON public.client_errors (created_at DESC);
CREATE INDEX IF NOT EXISTS client_errors_user_created_idx ON public.client_errors (user_id, created_at DESC);

ALTER TABLE public.client_errors ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.client_errors FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.client_errors TO authenticated;

DROP POLICY IF EXISTS client_errors_admin_select ON public.client_errors;
CREATE POLICY client_errors_admin_select ON public.client_errors
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'ceo')
        )
    );

-- Escrita só por esta RPC: 30 erros/hora por conta, 300/hora para visitantes sem sessão (no total).
CREATE OR REPLACE FUNCTION public.log_client_error(
    p_message TEXT,
    p_stack TEXT DEFAULT NULL,
    p_url TEXT DEFAULT NULL,
    p_platform TEXT DEFAULT NULL,
    p_app_version TEXT DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL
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
    IF coalesce(trim(p_message), '') = '' THEN
        RETURN;
    END IF;

    IF v_uid IS NOT NULL THEN
        SELECT count(*) INTO v_recent FROM public.client_errors
        WHERE user_id = v_uid AND created_at > timezone('utc'::text, now()) - interval '1 hour';
        IF v_recent >= 30 THEN RETURN; END IF;
    ELSE
        SELECT count(*) INTO v_recent FROM public.client_errors
        WHERE user_id IS NULL AND created_at > timezone('utc'::text, now()) - interval '1 hour';
        IF v_recent >= 300 THEN RETURN; END IF;
    END IF;

    INSERT INTO public.client_errors (user_id, message, stack, url, platform, app_version, user_agent)
    VALUES (
        v_uid,
        left(trim(p_message), 500),
        left(p_stack, 4000),
        left(p_url, 300),
        left(p_platform, 20),
        left(p_app_version, 40),
        left(p_user_agent, 300)
    );
END;
$$;
REVOKE ALL ON FUNCTION public.log_client_error(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_client_error(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

COMMIT;
