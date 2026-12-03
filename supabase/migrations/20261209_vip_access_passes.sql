-- AB Fitness: Passes VIP de Acesso Privado e Liberacao PRO / Personal Trainer
-- Idempotente e protegido com RLS + trigger prevent_profile_role_change.

CREATE TABLE IF NOT EXISTS public.vip_access_passes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9-]{4,32}$'),
    label TEXT CHECK (label IS NULL OR char_length(label) <= 80),
    grants_pro BOOLEAN NOT NULL DEFAULT true,
    grants_coach BOOLEAN NOT NULL DEFAULT false,
    max_uses INTEGER NOT NULL DEFAULT 1 CHECK (max_uses BETWEEN 1 AND 500),
    uses_count INTEGER NOT NULL DEFAULT 0 CHECK (uses_count >= 0),
    expires_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    created_by UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.vip_pass_redemptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pass_id UUID NOT NULL REFERENCES public.vip_access_passes (id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    redeemed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    UNIQUE (pass_id, user_id)
);

CREATE INDEX IF NOT EXISTS vip_access_passes_created_idx
    ON public.vip_access_passes (created_at DESC);

CREATE INDEX IF NOT EXISTS vip_pass_redemptions_pass_idx
    ON public.vip_pass_redemptions (pass_id, redeemed_at DESC);

ALTER TABLE public.vip_access_passes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vip_pass_redemptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS vip_access_passes_admin_all ON public.vip_access_passes;
CREATE POLICY vip_access_passes_admin_all ON public.vip_access_passes
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'ceo')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'ceo')
        )
    );

DROP POLICY IF EXISTS vip_pass_redemptions_admin_all ON public.vip_pass_redemptions;
CREATE POLICY vip_pass_redemptions_admin_all ON public.vip_pass_redemptions
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'ceo')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'ceo')
        )
    );

-- Atualiza guarda de colunas protegidas preservando regras de 20261208 + GUC ab.vip_pass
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

-- 1. Pre-validacao publica de um passe VIP sem consumir utilizacoes
CREATE OR REPLACE FUNCTION public.preview_vip_pass(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_code TEXT := upper(regexp_replace(trim(coalesce(p_code, '')), '[^A-Z0-9-]', '', 'gi'));
    v_pass public.vip_access_passes%ROWTYPE;
BEGIN
    IF char_length(v_code) < 4 OR char_length(v_code) > 32 THEN
        RETURN jsonb_build_object('valid', false);
    END IF;

    SELECT * INTO v_pass
    FROM public.vip_access_passes
    WHERE code = v_code
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('valid', false);
    END IF;

    IF v_pass.revoked_at IS NOT NULL THEN
        RETURN jsonb_build_object('valid', false);
    END IF;

    IF v_pass.expires_at IS NOT NULL AND v_pass.expires_at < timezone('utc'::text, now()) THEN
        RETURN jsonb_build_object('valid', false);
    END IF;

    IF v_pass.uses_count >= v_pass.max_uses THEN
        RETURN jsonb_build_object('valid', false);
    END IF;

    RETURN jsonb_build_object(
        'valid', true,
        'grants_pro', v_pass.grants_pro,
        'grants_coach', v_pass.grants_coach,
        'label', v_pass.label
    );
END;
$$;
REVOKE EXECUTE ON FUNCTION public.preview_vip_pass(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.preview_vip_pass(TEXT) TO anon, authenticated;

-- 2. Resgate atomico de passe VIP (atribui PRO e/ou Personal Trainer na conta autenticada)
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
    v_already BOOLEAN := false;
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

    SELECT EXISTS (
        SELECT 1 FROM public.vip_pass_redemptions r
        WHERE r.pass_id = v_pass.id AND r.user_id = v_uid
    ) INTO v_already;

    IF NOT v_already THEN
        IF v_pass.revoked_at IS NOT NULL THEN
            RAISE EXCEPTION 'Este passe VIP foi revogado.' USING ERRCODE = '42501';
        END IF;

        IF v_pass.expires_at IS NOT NULL AND v_pass.expires_at < timezone('utc'::text, now()) THEN
            RAISE EXCEPTION 'Este passe VIP expirou.' USING ERRCODE = '42501';
        END IF;

        IF v_pass.uses_count >= v_pass.max_uses THEN
            RAISE EXCEPTION 'Este passe VIP atingiu o limite de utilizações.' USING ERRCODE = '42501';
        END IF;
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

    IF NOT v_already THEN
        INSERT INTO public.vip_pass_redemptions (pass_id, user_id)
        VALUES (v_pass.id, v_uid)
        ON CONFLICT (pass_id, user_id) DO NOTHING;

        UPDATE public.vip_access_passes
        SET uses_count = uses_count + 1
        WHERE id = v_pass.id;
    END IF;

    RETURN jsonb_build_object(
        'ok', true,
        'already_redeemed', v_already,
        'grants_pro', v_pass.grants_pro,
        'grants_coach', v_pass.grants_coach,
        'label', v_pass.label
    );
END;
$$;
REVOKE EXECUTE ON FUNCTION public.redeem_vip_pass(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_vip_pass(TEXT) TO authenticated;

-- 3. Criacao de passes VIP pelo Admin/CEO
CREATE OR REPLACE FUNCTION public.create_vip_pass(
    p_code TEXT DEFAULT NULL,
    p_label TEXT DEFAULT NULL,
    p_grants_pro BOOLEAN DEFAULT true,
    p_grants_coach BOOLEAN DEFAULT false,
    p_max_uses INTEGER DEFAULT 1,
    p_expires_days INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_is_admin BOOLEAN;
    v_code TEXT := upper(regexp_replace(trim(coalesce(p_code, '')), '[^A-Z0-9-]', '', 'gi'));
    v_alphabet CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    v_part1 TEXT := '';
    v_part2 TEXT := '';
    v_i INTEGER;
    v_max_uses INTEGER := greatest(1, least(coalesce(p_max_uses, 1), 500));
    v_expires_at TIMESTAMPTZ := CASE
        WHEN p_expires_days IS NOT NULL AND p_expires_days > 0
            THEN timezone('utc'::text, now()) + make_interval(days => least(p_expires_days, 365))
        ELSE NULL
    END;
    v_row public.vip_access_passes%ROWTYPE;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = v_uid AND p.role IN ('admin', 'ceo')
    ) INTO v_is_admin;

    IF NOT v_is_admin THEN
        RAISE EXCEPTION 'Sem permissão para criar passes VIP.' USING ERRCODE = '42501';
    END IF;

    IF v_code = '' THEN
        FOR v_i IN 1..4 LOOP
            v_part1 := v_part1 || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
            v_part2 := v_part2 || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
        END LOOP;
        v_code := 'AB-' || v_part1 || '-' || v_part2;
    END IF;

    IF v_code !~ '^[A-Z0-9-]{4,32}$' THEN
        RAISE EXCEPTION 'Código deve ter entre 4 e 32 caracteres (A-Z, 0-9 ou hifen).' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.vip_access_passes (
        code,
        label,
        grants_pro,
        grants_coach,
        max_uses,
        expires_at,
        created_by
    )
    VALUES (
        v_code,
        NULLIF(left(trim(coalesce(p_label, '')), 80), ''),
        coalesce(p_grants_pro, true),
        coalesce(p_grants_coach, false),
        v_max_uses,
        v_expires_at,
        v_uid
    )
    RETURNING * INTO v_row;

    RETURN to_jsonb(v_row);
EXCEPTION
    WHEN unique_violation THEN
        RAISE EXCEPTION 'Já existe um passe com o código %.', v_code USING ERRCODE = '23505';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.create_vip_pass(TEXT, TEXT, BOOLEAN, BOOLEAN, INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_vip_pass(TEXT, TEXT, BOOLEAN, BOOLEAN, INTEGER, INTEGER) TO authenticated;

-- 4. Listagem de passes VIP e resgates para o painel Admin
CREATE OR REPLACE FUNCTION public.list_vip_passes()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_is_admin BOOLEAN;
    v_result JSONB;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = v_uid AND p.role IN ('admin', 'ceo')
    ) INTO v_is_admin;

    IF NOT v_is_admin THEN
        RAISE EXCEPTION 'Sem permissão para consultar passes VIP.' USING ERRCODE = '42501';
    END IF;

    SELECT coalesce(jsonb_agg(item ORDER BY (item->>'created_at') DESC), '[]'::jsonb)
    INTO v_result
    FROM (
        SELECT jsonb_build_object(
            'id', vp.id,
            'code', vp.code,
            'label', vp.label,
            'grants_pro', vp.grants_pro,
            'grants_coach', vp.grants_coach,
            'max_uses', vp.max_uses,
            'uses_count', vp.uses_count,
            'expires_at', vp.expires_at,
            'revoked_at', vp.revoked_at,
            'created_at', vp.created_at,
            'redemptions', coalesce((
                SELECT jsonb_agg(
                    jsonb_build_object(
                        'user_id', r.user_id,
                        'email', pr.email,
                        'full_name', pr.full_name,
                        'redeemed_at', r.redeemed_at
                    )
                    ORDER BY r.redeemed_at DESC
                )
                FROM public.vip_pass_redemptions r
                LEFT JOIN public.profiles pr ON pr.id = r.user_id
                WHERE r.pass_id = vp.id
            ), '[]'::jsonb)
        ) AS item
        FROM public.vip_access_passes vp
    ) sub;

    RETURN v_result;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.list_vip_passes() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_vip_passes() TO authenticated;

-- 5. Revogar ou reativar um passe VIP
CREATE OR REPLACE FUNCTION public.set_vip_pass_revoked(p_pass_id UUID, p_revoked BOOLEAN)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_is_admin BOOLEAN;
    v_row public.vip_access_passes%ROWTYPE;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = v_uid AND p.role IN ('admin', 'ceo')
    ) INTO v_is_admin;

    IF NOT v_is_admin THEN
        RAISE EXCEPTION 'Sem permissão para atualizar passes VIP.' USING ERRCODE = '42501';
    END IF;

    UPDATE public.vip_access_passes
    SET revoked_at = CASE WHEN coalesce(p_revoked, true) THEN timezone('utc'::text, now()) ELSE NULL END
    WHERE id = p_pass_id
    RETURNING * INTO v_row;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Passe VIP não encontrado.' USING ERRCODE = '22023';
    END IF;

    RETURN to_jsonb(v_row);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.set_vip_pass_revoked(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_vip_pass_revoked(UUID, BOOLEAN) TO authenticated;
