-- AB Fitness: plano grátis do Personal Trainer (até 3 alunos ativos) e limite no código de convite.
-- Correr DEPOIS de 20261156_club_moderation_and_safety.sql e de 20261155_ab_coach_quota_utc.sql.
--
-- 1. profiles.trainer_free_tier: PT que entrou pelo plano grátis (ou cuja assinatura terminou).
--    Limite de 3 alunos quando trainer_free_tier e sem assinatura Personal Trainer ativa.
--    PTs promovidos por um admin (trainer_free_tier = false) continuam sem limite.
-- 2. start_free_trainer(): o próprio atleta passa a 'coach' no plano grátis (única troca de papel permitida ao cliente).
-- 3. redeem_trainer_invite_code: recusa um aluno novo quando o PT está no limite. Alunos já vinculados nunca saem.
-- 4. O papel 'coach' do plano grátis não dá a quota PRO do AB Coach (o PRO vem só da assinatura).
-- 5. Corrige "column reference trainer_id is ambiguous" em redeem_trainer_invite_code (vinha de 20261134).
-- Idempotente.
BEGIN;

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS trainer_free_tier BOOLEAN NOT NULL DEFAULT false;

-- ============================================================================
-- 1. Guarda de colunas protegidas: definição de 20261156 + trainer_free_tier + passagem grátis a 'coach'
-- ============================================================================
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
    -- Ligado só dentro de start_free_trainer(): permite athlete -> coach com trainer_free_tier = true.
    v_free_trainer BOOLEAN := coalesce(current_setting('ab.free_trainer', true), '') = 'on'
        AND OLD.id = (SELECT auth.uid())
        AND coalesce(OLD.role, 'athlete') = 'athlete'
        AND NEW.role = 'coach'
        AND NEW.trainer_free_tier IS TRUE;
BEGIN
    IF v_privileged THEN
        RETURN NEW;
    END IF;

    IF (NEW.role IS DISTINCT FROM OLD.role AND NOT v_free_trainer)
       OR (NEW.trainer_free_tier IS DISTINCT FROM OLD.trainer_free_tier AND NOT v_free_trainer)
       OR NEW.is_verified IS DISTINCT FROM OLD.is_verified
       OR NEW.is_premium IS DISTINCT FROM OLD.is_premium
       OR NEW.is_pro IS DISTINCT FROM OLD.is_pro
       OR NEW.stripe_customer_id IS DISTINCT FROM OLD.stripe_customer_id
       OR NEW.trainer_subscription_active IS DISTINCT FROM OLD.trainer_subscription_active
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

CREATE OR REPLACE FUNCTION public.sanitize_profile_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF coalesce(auth.role(), '') IN ('authenticated', 'anon') THEN
        NEW.is_pro := false;
        NEW.is_premium := false;
        NEW.is_verified := false;
        NEW.trial_ends_at := NULL;
        NEW.trial_granted_at := NULL;
        NEW.stripe_customer_id := NULL;
        NEW.trainer_subscription_active := false;
        NEW.trainer_role_from_stripe := false;
        NEW.trainer_free_tier := false;
        NEW.suspended_at := NULL;
        NEW.suspended_reason := NULL;
    END IF;
    RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.sanitize_profile_insert() FROM PUBLIC, anon, authenticated;

-- ============================================================================
-- 2. Limite de alunos ativos (NULL = sem limite)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.trainer_athlete_limit(p_trainer_id UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT CASE
        WHEN p.role = 'coach' AND p.trainer_free_tier AND NOT p.trainer_subscription_active THEN 3
        ELSE NULL
    END
    FROM public.profiles p
    WHERE p.id = p_trainer_id;
$$;
REVOKE ALL ON FUNCTION public.trainer_athlete_limit(UUID) FROM PUBLIC, anon, authenticated;

-- Para o Hub: "Plano grátis · 2 de 3 alunos".
CREATE OR REPLACE FUNCTION public.get_my_trainer_plan()
RETURNS TABLE (free_tier BOOLEAN, athlete_limit INTEGER, active_count INTEGER)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT public.trainer_athlete_limit(p.id) IS NOT NULL,
           public.trainer_athlete_limit(p.id),
           (SELECT count(*)::int FROM public.trainer_rosters r WHERE r.trainer_id = p.id AND r.status = 'active')
    FROM public.profiles p
    WHERE p.id = (SELECT auth.uid());
$$;
REVOKE EXECUTE ON FUNCTION public.get_my_trainer_plan() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_trainer_plan() TO authenticated;

-- ============================================================================
-- 3. Começar grátis como Personal Trainer
-- ============================================================================
CREATE OR REPLACE FUNCTION public.start_free_trainer()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_role TEXT;
    v_suspended TIMESTAMPTZ;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Autenticação necessária.' USING ERRCODE = '28000';
    END IF;

    SELECT role, suspended_at INTO v_role, v_suspended FROM public.profiles WHERE id = v_uid FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Perfil não encontrado.' USING ERRCODE = 'P0002';
    END IF;
    IF v_suspended IS NOT NULL THEN
        RAISE EXCEPTION 'Conta suspensa.' USING ERRCODE = '42501';
    END IF;
    IF v_role IN ('coach', 'admin', 'ceo') THEN
        RETURN; -- já tem acesso ao Trainer Hub
    END IF;

    PERFORM set_config('ab.free_trainer', 'on', true);
    UPDATE public.profiles
    SET role = 'coach',
        trainer_free_tier = true,
        updated_at = timezone('utc'::text, now())
    WHERE id = v_uid;
    PERFORM set_config('ab.free_trainer', 'off', true);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.start_free_trainer() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_free_trainer() TO authenticated;

-- ============================================================================
-- 4. Código de convite: definição de 20261134 + limite do plano grátis
-- ============================================================================
CREATE OR REPLACE FUNCTION public.redeem_trainer_invite_code(p_code TEXT)
RETURNS TABLE (trainer_id UUID, trainer_name TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
-- As colunas de saída (trainer_id) têm o mesmo nome das colunas de trainer_rosters: sem isto o
-- UPDATE e o ON CONFLICT abaixo falham com "column reference trainer_id is ambiguous".
#variable_conflict use_column
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_trainer_id UUID;
    v_trainer_name TEXT;
    v_limit INTEGER;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Autenticação necessária.' USING ERRCODE = '28000';
    END IF;

    SELECT id, full_name INTO v_trainer_id, v_trainer_name
    FROM public.profiles
    WHERE trainer_invite_code = upper(trim(p_code)) AND role IN ('coach', 'admin', 'ceo');

    IF v_trainer_id IS NULL THEN
        RAISE EXCEPTION 'Código de convite inválido.' USING ERRCODE = '22023';
    END IF;

    IF v_trainer_id = v_uid THEN
        RAISE EXCEPTION 'Não podes vincular-te a ti próprio.' USING ERRCODE = '22023';
    END IF;

    -- Limite do plano grátis: só conta para alunos novos. Bloqueia o PT para dois convites simultâneos não passarem.
    IF NOT EXISTS (
        SELECT 1 FROM public.trainer_rosters r
        WHERE r.trainer_id = v_trainer_id AND r.athlete_id = v_uid AND r.status = 'active'
    ) THEN
        PERFORM 1 FROM public.profiles WHERE id = v_trainer_id FOR UPDATE;
        v_limit := public.trainer_athlete_limit(v_trainer_id);
        IF v_limit IS NOT NULL AND (
            SELECT count(*) FROM public.trainer_rosters r
            WHERE r.trainer_id = v_trainer_id AND r.status = 'active'
        ) >= v_limit THEN
            RAISE EXCEPTION 'Este personal já está no limite de alunos do plano grátis. Peça para ele ativar o plano ilimitado.'
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    UPDATE public.trainer_rosters
    SET status = 'archived', updated_at = timezone('utc'::text, now())
    WHERE athlete_id = v_uid AND trainer_id <> v_trainer_id AND status = 'active';

    INSERT INTO public.trainer_rosters (trainer_id, athlete_id, status)
    VALUES (v_trainer_id, v_uid, 'active')
    ON CONFLICT (trainer_id, athlete_id) DO UPDATE
        SET status = 'active', updated_at = timezone('utc'::text, now())
        WHERE public.trainer_rosters.status <> 'active';

    -- Trial PRO B2B2C de 14 dias: só na primeira vez que a conta é vinculada
    PERFORM set_config('ab.trial_grant', 'on', true);
    UPDATE public.profiles
    SET trial_ends_at = now() + interval '14 days',
        trial_granted_at = now(),
        updated_at = timezone('utc'::text, now())
    WHERE id = v_uid AND trial_granted_at IS NULL;
    PERFORM set_config('ab.trial_grant', 'off', true);

    RETURN QUERY SELECT v_trainer_id, v_trainer_name;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.redeem_trainer_invite_code(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_trainer_invite_code(TEXT) TO authenticated;

-- ============================================================================
-- 5. Quota do AB Coach: definição de 20261155, sem PRO para o 'coach' do plano grátis
-- ============================================================================
CREATE OR REPLACE FUNCTION public.consume_ab_coach_quota(p_kind TEXT DEFAULT 'chat')
RETURNS TABLE (out_allowed BOOLEAN, out_used INT, out_limit INT, out_is_pro BOOLEAN)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_kind TEXT := CASE WHEN p_kind = 'narrative' THEN 'narrative' ELSE 'chat' END;
    v_pro BOOLEAN;
    v_day DATE := (now() AT TIME ZONE 'UTC')::date;
    v_limit INT;
    v_count INT;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Autenticação necessária.' USING ERRCODE = '42501';
    END IF;

    SELECT
        COALESCE(p.is_pro, false) OR COALESCE(p.is_premium, false)
            OR p.role IN ('ceo', 'admin')
            OR (p.role = 'coach' AND NOT COALESCE(p.trainer_free_tier, false))
            OR (p.trial_ends_at IS NOT NULL AND p.trial_ends_at > now())
    INTO v_pro
    FROM public.profiles p
    WHERE p.id = v_uid;

    v_pro := COALESCE(v_pro, false);
    v_limit := CASE
        WHEN v_kind = 'chat' AND v_pro THEN 50
        WHEN v_kind = 'chat' THEN 5
        WHEN v_pro THEN 10
        ELSE 3
    END;

    INSERT INTO public.ab_coach_usage AS u (user_id, day, kind, count)
    VALUES (v_uid, v_day, v_kind, 1)
    ON CONFLICT (user_id, day, kind) DO UPDATE
        SET count = u.count + 1
        WHERE u.count < v_limit
    RETURNING u.count INTO v_count;

    IF v_count IS NULL THEN
        SELECT u.count INTO v_count FROM public.ab_coach_usage u
        WHERE u.user_id = v_uid AND u.day = v_day AND u.kind = v_kind;
        RETURN QUERY SELECT false, v_count, v_limit, v_pro;
        RETURN;
    END IF;

    RETURN QUERY SELECT true, v_count, v_limit, v_pro;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.consume_ab_coach_quota(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_ab_coach_quota(TEXT) TO authenticated;

COMMIT;
