-- AB Fitness: desafio mensal de km do Clube.
-- Correr DEPOIS de 20261212_running_club.sql. Idempotente.
--
-- get_run_challenge(p_month_start): o cliente envia o início do mês no fuso local (validado aqui).
--   my_km / my_runs: as minhas corridas não simuladas (dados próprios).
--   friends: amigos com km no mês, só corridas partilhadas, sem bloqueados nem perfis com histórico oculto.
--   community_km / community_athletes: total anónimo de todas as corridas não simuladas do mês (só somas,
--   nenhum dado individual). Corridas com ritmo impossível (< 2:30/km) ou > 100 km ficam fora do total.
BEGIN;

CREATE INDEX IF NOT EXISTS runs_created_at_idx ON public.runs (created_at DESC) WHERE NOT is_simulation;

CREATE OR REPLACE FUNCTION public.get_run_challenge(p_month_start TIMESTAMPTZ)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    me UUID := (SELECT auth.uid());
    start_ts TIMESTAMPTZ := p_month_start;
    end_ts TIMESTAMPTZ;
    result JSONB;
BEGIN
    IF me IS NULL THEN
        RAISE EXCEPTION 'Sessão necessária.' USING ERRCODE = '42501';
    END IF;
    -- Início do mês no fuso do cliente: tem de estar no passado e a menos de 31 dias + 14 h de fuso.
    -- Fora disso usa o mês UTC (a janela só expõe dados próprios, km partilhados e totais anónimos).
    IF start_ts IS NULL OR start_ts > now() OR start_ts < now() - interval '31 days 14 hours' THEN
        start_ts := date_trunc('month', now());
    END IF;
    end_ts := start_ts + interval '1 month';

    SELECT jsonb_build_object(
        'month_start', start_ts,
        'my_km', (
            SELECT COALESCE(ROUND(SUM(r.distance_km), 1), 0)
            FROM public.runs r
            WHERE r.user_id = me AND NOT r.is_simulation
              AND r.created_at >= start_ts AND r.created_at < end_ts
        ),
        'my_runs', (
            SELECT COUNT(*)::int
            FROM public.runs r
            WHERE r.user_id = me AND NOT r.is_simulation
              AND r.created_at >= start_ts AND r.created_at < end_ts
        ),
        'friends', COALESCE((
            SELECT jsonb_agg(f ORDER BY (f->>'km')::numeric DESC)
            FROM (
                SELECT jsonb_build_object(
                    'friend_id', p.id,
                    'username', p.username,
                    'full_name', p.full_name,
                    'avatar_url', p.avatar_url,
                    'km', ROUND(SUM(r.distance_km), 1),
                    'runs', COUNT(*)::int
                ) AS f
                FROM public.runs r
                JOIN public.profiles p ON p.id = r.user_id
                WHERE r.user_id <> me
                  AND r.is_shared AND NOT r.is_simulation
                  AND r.created_at >= start_ts AND r.created_at < end_ts
                  AND public.are_friends(me, r.user_id)
                  AND NOT public.is_blocked_pair(me, r.user_id)
                  AND public.privacy_flag(p.privacy_settings, 'show_history')
                GROUP BY p.id, p.username, p.full_name, p.avatar_url
                ORDER BY SUM(r.distance_km) DESC
                LIMIT 50
            ) x
        ), '[]'::jsonb),
        'community_km', (
            SELECT COALESCE(ROUND(SUM(r.distance_km)), 0)
            FROM public.runs r
            WHERE NOT r.is_simulation
              AND r.created_at >= start_ts AND r.created_at < end_ts
              AND r.distance_km > 0 AND r.distance_km <= 100
              AND (r.avg_pace_seconds IS NULL OR r.avg_pace_seconds = 0 OR r.avg_pace_seconds >= 150)
        ),
        'community_athletes', (
            SELECT COUNT(DISTINCT r.user_id)::int
            FROM public.runs r
            WHERE NOT r.is_simulation
              AND r.created_at >= start_ts AND r.created_at < end_ts
              AND r.distance_km > 0 AND r.distance_km <= 100
        )
    ) INTO result;

    RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_run_challenge(TIMESTAMPTZ) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_run_challenge(TIMESTAMPTZ) TO authenticated;

COMMIT;
