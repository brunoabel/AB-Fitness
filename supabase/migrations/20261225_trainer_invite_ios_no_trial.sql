-- App Store 3.1.1: na app iOS o código de convite do PT liga o aluno sem conceder o teste PRO de 14 dias.
-- Mesma definição de 20261208 com o parâmetro p_grant_trial (por omissão true: a web e clientes antigos não mudam).
-- A versão de 1 argumento sai para o PostgREST não ficar com duas sobrecargas ambíguas.
BEGIN;

DROP FUNCTION IF EXISTS public.redeem_trainer_invite_code(TEXT);

CREATE FUNCTION public.redeem_trainer_invite_code(p_code TEXT, p_grant_trial BOOLEAN DEFAULT true)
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

    -- Trial PRO B2B2C de 14 dias: só na primeira vez que a conta é vinculada, e nunca a partir da app iOS
    -- (App Store 3.1.1: um código não pode desbloquear funcionalidades pagas). A app iOS envia p_grant_trial = false.
    IF p_grant_trial THEN
        PERFORM set_config('ab.trial_grant', 'on', true);
        UPDATE public.profiles
        SET trial_ends_at = now() + interval '14 days',
            trial_granted_at = now(),
            updated_at = timezone('utc'::text, now())
        WHERE id = v_uid AND trial_granted_at IS NULL;
        PERFORM set_config('ab.trial_grant', 'off', true);
    END IF;

    RETURN QUERY SELECT v_trainer_id, v_trainer_name;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.redeem_trainer_invite_code(TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_trainer_invite_code(TEXT, BOOLEAN) TO authenticated;

COMMIT;
