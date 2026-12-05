-- Desafios privados entre amigos (docs/PRO_EXPERIENCE_V1.md, pilar Estatuto e Clube).
-- Criar é PRO (quem cria convida, o que alimenta o crescimento); entrar com o código é grátis.
-- Membros veem só os totais do desafio (km de corridas não simuladas ou número de treinos), nunca percursos.
-- Depende de 20261221_coach_quota_v2.sql (_ab_coach_is_pro).
BEGIN;

CREATE TABLE IF NOT EXISTS public.private_challenges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (char_length(title) BETWEEN 2 AND 60),
    metric TEXT NOT NULL CHECK (metric IN ('km', 'workouts')),
    starts_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    ends_at TIMESTAMPTZ NOT NULL,
    invite_code TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE TABLE IF NOT EXISTS public.private_challenge_members (
    challenge_id UUID NOT NULL REFERENCES public.private_challenges(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    PRIMARY KEY (challenge_id, user_id)
);
CREATE INDEX IF NOT EXISTS private_challenge_members_user_idx ON public.private_challenge_members (user_id);
ALTER TABLE public.private_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.private_challenge_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.private_challenges FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.private_challenge_members FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.create_private_challenge(p_title TEXT, p_metric TEXT, p_days INT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    me UUID := (SELECT auth.uid());
    v_id UUID;
    v_code TEXT;
    v_active INT;
BEGIN
    IF me IS NULL THEN
        RAISE EXCEPTION 'Sessão necessária.' USING ERRCODE = '42501';
    END IF;
    IF NOT public._ab_coach_is_pro(me) THEN
        RAISE EXCEPTION 'Criar desafios privados faz parte do PRO.' USING ERRCODE = 'P0001', HINT = 'pro_required';
    END IF;
    IF p_metric NOT IN ('km', 'workouts') OR p_days IS NULL OR p_days < 7 OR p_days > 60 THEN
        RAISE EXCEPTION 'Desafio inválido.' USING ERRCODE = '22023';
    END IF;
    SELECT count(*) INTO v_active FROM public.private_challenges WHERE owner_id = me AND ends_at > now();
    IF v_active >= 3 THEN
        RAISE EXCEPTION 'Já tens 3 desafios ativos.' USING ERRCODE = 'P0001';
    END IF;
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    INSERT INTO public.private_challenges (owner_id, title, metric, ends_at, invite_code)
    VALUES (me, trim(p_title), p_metric, timezone('utc'::text, now()) + make_interval(days => p_days), v_code)
    RETURNING id INTO v_id;
    INSERT INTO public.private_challenge_members (challenge_id, user_id) VALUES (v_id, me);
    RETURN jsonb_build_object('id', v_id, 'invite_code', v_code);
END;
$$;
REVOKE ALL ON FUNCTION public.create_private_challenge(TEXT, TEXT, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_private_challenge(TEXT, TEXT, INT) TO authenticated;

CREATE OR REPLACE FUNCTION public.join_private_challenge(p_code TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    me UUID := (SELECT auth.uid());
    c public.private_challenges%ROWTYPE;
    v_count INT;
BEGIN
    IF me IS NULL THEN
        RAISE EXCEPTION 'Sessão necessária.' USING ERRCODE = '42501';
    END IF;
    SELECT * INTO c FROM public.private_challenges WHERE invite_code = upper(trim(p_code)) AND ends_at > now();
    IF c.id IS NULL THEN
        RAISE EXCEPTION 'Código inválido ou desafio terminado.' USING ERRCODE = 'P0002';
    END IF;
    IF public.is_blocked_pair(me, c.owner_id) THEN
        RAISE EXCEPTION 'Código inválido ou desafio terminado.' USING ERRCODE = 'P0002';
    END IF;
    SELECT count(*) INTO v_count FROM public.private_challenge_members WHERE challenge_id = c.id;
    IF v_count >= 50 THEN
        RAISE EXCEPTION 'Este desafio já está completo.' USING ERRCODE = 'P0001';
    END IF;
    INSERT INTO public.private_challenge_members (challenge_id, user_id) VALUES (c.id, me) ON CONFLICT DO NOTHING;
    RETURN c.id;
END;
$$;
REVOKE ALL ON FUNCTION public.join_private_challenge(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_private_challenge(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.leave_private_challenge(p_id UUID)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    DELETE FROM public.private_challenge_members WHERE challenge_id = p_id AND user_id = (SELECT auth.uid());
$$;
REVOKE ALL ON FUNCTION public.leave_private_challenge(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.leave_private_challenge(UUID) TO authenticated;

-- Os meus desafios (ativos e terminados há menos de 7 dias) com a classificação dos membros.
CREATE OR REPLACE FUNCTION public.get_my_private_challenges()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    me UUID := (SELECT auth.uid());
BEGIN
    IF me IS NULL THEN
        RETURN '[]'::jsonb;
    END IF;
    RETURN COALESCE((
        SELECT jsonb_agg(ch ORDER BY (ch->>'ends_at') DESC)
        FROM (
            SELECT jsonb_build_object(
                'id', c.id,
                'title', c.title,
                'metric', c.metric,
                'starts_at', c.starts_at,
                'ends_at', c.ends_at,
                'is_owner', c.owner_id = me,
                'invite_code', CASE WHEN c.owner_id = me OR c.ends_at > now() THEN c.invite_code END,
                'members', COALESCE((
                    SELECT jsonb_agg(m ORDER BY (m->>'value')::numeric DESC)
                    FROM (
                        SELECT jsonb_build_object(
                            'user_id', p.id,
                            'full_name', p.full_name,
                            'username', p.username,
                            'avatar_url', p.avatar_url,
                            'is_me', p.id = me,
                            'value', CASE WHEN c.metric = 'km' THEN (
                                SELECT COALESCE(ROUND(SUM(r.distance_km), 1), 0) FROM public.runs r
                                WHERE r.user_id = p.id AND NOT r.is_simulation
                                  AND r.created_at >= c.starts_at AND r.created_at < c.ends_at
                                  AND r.distance_km > 0 AND r.distance_km <= 100
                                  AND (r.avg_pace_seconds IS NULL OR r.avg_pace_seconds = 0 OR r.avg_pace_seconds >= 150)
                            ) ELSE (
                                SELECT count(*) FROM public.workout_sessions s
                                WHERE s.user_id = p.id AND s.completed_at >= c.starts_at AND s.completed_at < c.ends_at
                            ) END
                        ) AS m
                        FROM public.private_challenge_members pm
                        JOIN public.profiles p ON p.id = pm.user_id
                        WHERE pm.challenge_id = c.id
                          AND (p.id = me OR NOT public.is_blocked_pair(me, p.id))
                    ) mm
                ), '[]'::jsonb)
            ) AS ch
            FROM public.private_challenges c
            JOIN public.private_challenge_members mine ON mine.challenge_id = c.id AND mine.user_id = me
            WHERE c.ends_at > now() - interval '7 days'
        ) x
    ), '[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.get_my_private_challenges() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_private_challenges() TO authenticated;

COMMIT;
