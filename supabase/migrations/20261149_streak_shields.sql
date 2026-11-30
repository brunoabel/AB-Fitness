-- Escudo de sequência (PRO): 1 dia de treino falhado protegido por semana (segunda a domingo).
-- A app decide quando usar (utils/streakShield.js); o servidor garante as regras e conta o dia em athlete_streak.

CREATE TABLE IF NOT EXISTS public.streak_shields (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  shield_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, shield_date)
);

-- Um escudo por semana ISO (date_trunc em timestamp sem fuso é IMMUTABLE)
CREATE UNIQUE INDEX IF NOT EXISTS streak_shields_one_per_week
  ON public.streak_shields (user_id, date_trunc('week', shield_date::timestamp));

ALTER TABLE public.streak_shields ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS streak_shields_own_read ON public.streak_shields;
CREATE POLICY streak_shields_own_read ON public.streak_shields
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Só PRO, só para si, e só falhas recentes (não deixa preencher semanas antigas)
DROP POLICY IF EXISTS streak_shields_pro_insert ON public.streak_shields;
CREATE POLICY streak_shields_pro_insert ON public.streak_shields
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND shield_date BETWEEN (current_date - 8) AND current_date
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.is_pro IS TRUE)
  );

GRANT SELECT, INSERT ON public.streak_shields TO authenticated;

-- athlete_streak (migration 20261141): os dias protegidos ligam a sequência sem somar dias
CREATE OR REPLACE FUNCTION public.athlete_streak(uid UUID)
RETURNS INT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tz TEXT := 'Europe/Lisbon';
  v_today DATE;
  v_streak INT := 0;
BEGIN
  SELECT COALESCE(NULLIF(trim(p.timezone), ''), 'Europe/Lisbon')
    INTO v_tz
  FROM public.profiles p
  WHERE p.id = uid;

  BEGIN
    v_today := (now() AT TIME ZONE v_tz)::date;
  EXCEPTION WHEN invalid_parameter_value THEN
    v_tz := 'UTC';
    v_today := (now() AT TIME ZONE 'UTC')::date;
  END;

  -- Dias com atividade (contam) e dias protegidos por escudo (ligam a sequência, mas não somam)
  WITH raw_days AS (
    SELECT (s.completed_at AT TIME ZONE v_tz)::date AS day, FALSE AS shield
    FROM public.workout_sessions s
    WHERE s.user_id = uid
      AND s.completed_at IS NOT NULL
    UNION ALL
    SELECT (r.created_at AT TIME ZONE v_tz)::date, FALSE
    FROM public.runs r
    WHERE r.user_id = uid
      AND r.created_at IS NOT NULL
      AND COALESCE(r.distance_km, 0) > 0
    UNION ALL
    SELECT sh.shield_date, TRUE
    FROM public.streak_shields sh
    WHERE sh.user_id = uid
  ),
  active_days AS (
    SELECT day, bool_and(shield) AS shield_only
    FROM raw_days
    GROUP BY day
  ),
  grouped AS (
    SELECT day, shield_only, day - (ROW_NUMBER() OVER (ORDER BY day))::int AS grp
    FROM active_days
  ),
  streaks AS (
    SELECT MAX(day) AS last_day, COUNT(*) FILTER (WHERE NOT shield_only)::int AS len
    FROM grouped
    GROUP BY grp
  )
  SELECT COALESCE(
    (SELECT len FROM streaks WHERE last_day >= v_today - 1 ORDER BY last_day DESC LIMIT 1),
    0
  )
  INTO v_streak;

  RETURN v_streak;
END;
$$;
