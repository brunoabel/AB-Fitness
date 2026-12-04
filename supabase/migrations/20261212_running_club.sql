-- AB Fitness: Corrida no Clube.
-- Correr DEPOIS de 20261211_prelaunch_launch_fixes.sql. Idempotente.
--
-- 1. As corridas partilhadas (runs.is_shared, não simuladas) entram no feed dos amigos por get_friend_runs().
--    Os amigos nunca leem a tabela runs: recebem só o percurso cortado (200 m no início e no fim, que
--    normalmente revelam a morada) e reduzido a 120 pontos. A policy antiga de leitura direta sai.
-- 2. run_respects + toggle_run_respect(): o mesmo "Respect" dos treinos, aplicado às corridas.
-- 3. get_friends_weekly_summary e get_head_to_head ganham km de corrida (só corridas partilhadas).
BEGIN;

-- ============================================================================
-- 1. Leitura das corridas dos amigos só por RPC
-- ============================================================================
DROP POLICY IF EXISTS runs_select_shared_friends ON public.runs;

CREATE INDEX IF NOT EXISTS runs_shared_user_created_idx
    ON public.runs (user_id, created_at DESC)
    WHERE is_shared AND NOT is_simulation;

-- Percurso para o feed: corta cut_m metros em cada ponta e devolve no máximo max_points pares [lat, lng].
-- Percursos com menos de 3 x cut_m não mostram mapa (sobraria pouco além da zona de casa).
CREATE OR REPLACE FUNCTION public.run_route_preview(coords JSONB, cut_m NUMERIC DEFAULT 200, max_points INT DEFAULT 120)
RETURNS JSONB
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
    WITH pts AS (
        SELECT t.ord, (t.e ->> 'lat')::float8 AS lat, (t.e ->> 'lng')::float8 AS lng
        FROM jsonb_array_elements(CASE WHEN jsonb_typeof(coords) = 'array' THEN coords ELSE '[]'::jsonb END)
             WITH ORDINALITY AS t(e, ord)
        WHERE jsonb_typeof(t.e -> 'lat') = 'number' AND jsonb_typeof(t.e -> 'lng') = 'number'
    ),
    prev AS (
        SELECT ord, lat, lng,
               lag(lat) OVER (ORDER BY ord) AS plat,
               lag(lng) OVER (ORDER BY ord) AS plng
        FROM pts
    ),
    seg AS (
        SELECT ord, lat, lng,
               CASE WHEN plat IS NULL THEN 0 ELSE
                   2 * 6371000 * asin(LEAST(1, sqrt(
                       power(sin(radians(lat - plat) / 2), 2)
                       + cos(radians(plat)) * cos(radians(lat)) * power(sin(radians(lng - plng) / 2), 2)
                   )))
               END AS d
        FROM prev
    ),
    cum AS (
        SELECT ord, lat, lng, sum(d) OVER (ORDER BY ord) AS c, sum(d) OVER () AS total
        FROM seg
    ),
    kept AS (
        SELECT ord, lat, lng,
               row_number() OVER (ORDER BY ord) AS rn,
               count(*) OVER () AS n
        FROM cum
        WHERE total >= cut_m * 3 AND c >= cut_m AND c <= total - cut_m
    )
    SELECT COALESCE(
        jsonb_agg(jsonb_build_array(round(lat::numeric, 5), round(lng::numeric, 5)) ORDER BY ord),
        '[]'::jsonb
    )
    FROM kept
    WHERE (rn - 1) % GREATEST(1, ceil(n::numeric / GREATEST(max_points, 2))::int) = 0 OR rn = n;
$$;

REVOKE ALL ON FUNCTION public.run_route_preview(JSONB, NUMERIC, INT) FROM PUBLIC, anon, authenticated;

-- ============================================================================
-- 2. Respect nas corridas
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.run_respects (
    run_id TEXT NOT NULL REFERENCES public.runs(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (run_id, user_id)
);
CREATE INDEX IF NOT EXISTS run_respects_user_id_idx ON public.run_respects (user_id);

ALTER TABLE public.run_respects ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS run_respects_select_own ON public.run_respects;
CREATE POLICY run_respects_select_own ON public.run_respects FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS run_respects_delete_own ON public.run_respects;
CREATE POLICY run_respects_delete_own ON public.run_respects FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = user_id);
-- INSERT só via toggle_run_respect() (valida amizade, partilha e bloqueio)
REVOKE ALL ON public.run_respects FROM anon;

CREATE OR REPLACE FUNCTION public.toggle_run_respect(target_run TEXT)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    me UUID := (SELECT auth.uid());
    owner UUID;
BEGIN
    SELECT r.user_id INTO owner
    FROM public.runs r
    WHERE r.id = target_run AND r.is_shared AND NOT r.is_simulation;

    IF me IS NULL OR owner IS NULL OR NOT public.are_friends(me, owner) OR public.is_blocked_pair(me, owner) THEN
        RAISE EXCEPTION 'Só podes dar respect a corridas partilhadas por amigos.' USING ERRCODE = '42501';
    END IF;

    IF EXISTS (SELECT 1 FROM public.run_respects WHERE run_id = target_run AND user_id = me) THEN
        DELETE FROM public.run_respects WHERE run_id = target_run AND user_id = me;
    ELSE
        INSERT INTO public.run_respects (run_id, user_id) VALUES (target_run, me);
    END IF;

    RETURN (SELECT COUNT(*)::int FROM public.run_respects WHERE run_id = target_run);
END;
$$;

REVOKE ALL ON FUNCTION public.toggle_run_respect(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toggle_run_respect(TEXT) TO authenticated;

-- ============================================================================
-- 3. Feed de corridas dos amigos (últimos 30 dias)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_friend_runs(max_items INT DEFAULT 30)
RETURNS TABLE (
    run_id TEXT,
    friend_id UUID,
    username TEXT,
    full_name TEXT,
    avatar_url TEXT,
    distance_km NUMERIC,
    duration_seconds INT,
    avg_pace_seconds INT,
    elevation_gain_m INT,
    completed_at TIMESTAMPTZ,
    route JSONB,
    respect_count INT,
    respected_by_me BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT r.id, p.id, p.username, p.full_name, p.avatar_url,
           r.distance_km, r.duration_seconds, r.avg_pace_seconds, r.elevation_gain_m, r.created_at,
           public.run_route_preview(r.coordinates, 200, 120),
           (SELECT COUNT(*)::int FROM public.run_respects x WHERE x.run_id = r.id),
           EXISTS (SELECT 1 FROM public.run_respects x WHERE x.run_id = r.id AND x.user_id = (SELECT auth.uid()))
    FROM public.runs r
    JOIN public.profiles p ON p.id = r.user_id
    WHERE r.is_shared
      AND NOT r.is_simulation
      AND r.distance_km >= 0.2
      AND r.created_at >= now() - interval '30 days'
      AND public.are_friends((SELECT auth.uid()), r.user_id)
      AND NOT public.is_blocked_pair((SELECT auth.uid()), r.user_id)
      AND public.privacy_flag(p.privacy_settings, 'show_history')
    ORDER BY r.created_at DESC
    LIMIT LEAST(GREATEST(max_items, 1), 100);
$$;

REVOKE ALL ON FUNCTION public.get_friend_runs(INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_friend_runs(INT) TO authenticated;

-- ============================================================================
-- 4. Km de corrida no ranking semanal e no head-to-head
-- ============================================================================
CREATE OR REPLACE FUNCTION public.athlete_run_window_stats(uid UUID, days INT)
RETURNS TABLE (runs INT, run_km NUMERIC)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT COUNT(*)::int, COALESCE(ROUND(SUM(r.distance_km), 1), 0)
    FROM public.runs r
    WHERE r.user_id = uid
      AND r.is_shared
      AND NOT r.is_simulation
      AND r.created_at >= now() - make_interval(days => days);
$$;

REVOKE ALL ON FUNCTION public.athlete_run_window_stats(UUID, INT) FROM PUBLIC, anon, authenticated;

-- O tipo de retorno muda: DROP antes de recriar
DROP FUNCTION IF EXISTS public.get_friends_weekly_summary();
CREATE FUNCTION public.get_friends_weekly_summary()
RETURNS TABLE (friend_id UUID, username TEXT, full_name TEXT, avatar_url TEXT, athlete_tag TEXT,
               workouts_week INT, streak INT, volume_week_kg NUMERIC, last_exercises TEXT[],
               last_workout_at TIMESTAMPTZ, runs_week INT, run_km_week NUMERIC)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.username, p.full_name, p.avatar_url, p.athlete_tag,
         st.workouts,
         CASE WHEN privacy_flag(p.privacy_settings, 'show_streak') THEN athlete_streak(p.id) END,
         CASE WHEN privacy_flag(p.privacy_settings, 'show_weights') THEN st.volume_kg END,
         CASE WHEN privacy_flag(p.privacy_settings, 'show_history') THEN (
           SELECT ARRAY(SELECT DISTINCT l.exercise_code FROM exercise_logs l
                        WHERE l.session_id = (SELECT s.id FROM workout_sessions s WHERE s.user_id = p.id ORDER BY s.completed_at DESC LIMIT 1)
                        LIMIT 4)
         ) END,
         (SELECT MAX(s.completed_at) FROM workout_sessions s WHERE s.user_id = p.id),
         rs.runs,
         rs.run_km
  FROM friendships f
  JOIN profiles p ON p.id = CASE WHEN f.requester_id = auth.uid() THEN f.addressee_id ELSE f.requester_id END
  CROSS JOIN LATERAL athlete_window_stats(p.id, 7) st
  CROSS JOIN LATERAL athlete_run_window_stats(p.id, 7) rs
  WHERE f.status = 'accepted' AND auth.uid() IN (f.requester_id, f.addressee_id)
  ORDER BY st.workouts DESC;
$$;

REVOKE ALL ON FUNCTION public.get_friends_weekly_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_friends_weekly_summary() TO authenticated;

DROP FUNCTION IF EXISTS public.get_head_to_head(UUID, INT);
CREATE FUNCTION public.get_head_to_head(friend UUID, days INT DEFAULT 7)
RETURNS TABLE (who TEXT, workouts INT, active_days INT, streak INT, volume_kg NUMERIC, run_km NUMERIC)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE priv JSONB;
BEGIN
  IF NOT are_friends(auth.uid(), friend) THEN
    RAISE EXCEPTION 'Comparativo disponível só entre amigos.' USING ERRCODE = '42501';
  END IF;
  days := CASE WHEN days >= 30 THEN 30 ELSE 7 END;
  SELECT privacy_settings INTO priv FROM profiles WHERE id = friend;

  RETURN QUERY SELECT 'me'::text, st.workouts, st.active_days, athlete_streak(auth.uid()), st.volume_kg, rs.run_km
    FROM athlete_window_stats(auth.uid(), days) st
    CROSS JOIN athlete_run_window_stats(auth.uid(), days) rs;
  RETURN QUERY SELECT 'friend'::text, st.workouts, st.active_days,
      CASE WHEN privacy_flag(priv, 'show_streak') THEN athlete_streak(friend) END,
      CASE WHEN privacy_flag(priv, 'show_weights') THEN st.volume_kg END,
      rs.run_km
    FROM athlete_window_stats(friend, days) st
    CROSS JOIN athlete_run_window_stats(friend, days) rs;
END;
$$;

REVOKE ALL ON FUNCTION public.get_head_to_head(UUID, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_head_to_head(UUID, INT) TO authenticated;

COMMIT;
