-- Resumo semanal por e-mail (segunda-feira): opt-in no perfil e dados da semana para a edge function weekly-recap.
-- O agendamento (pg_cron + pg_net) é feito à parte, com o segredo guardado no Vault (ver docs/PENDENCIAS.md).

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS weekly_recap_opt_in BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS weekly_recap_last_sent_at TIMESTAMPTZ;

-- Semana anterior (segunda a domingo, no fuso do atleta): treinos, volume, minutos, km, recordes, ACWR e próximo treino.
CREATE OR REPLACE FUNCTION public.weekly_recap_payload(p_user UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tz TEXT;
  v_today DATE;
  v_week_start DATE;
  v_week_end DATE;
  v_start TIMESTAMPTZ;
  v_end TIMESTAMPTZ;
  v_sessions INT;
  v_minutes INT;
  v_volume NUMERIC;
  v_chronic NUMERIC;
  v_runs_km NUMERIC;
  v_prs INT;
  v_active_28 INT;
  v_next JSONB;
BEGIN
  SELECT COALESCE(NULLIF(trim(p.timezone), ''), 'Europe/Lisbon') INTO v_tz FROM public.profiles p WHERE p.id = p_user;
  BEGIN
    v_today := (now() AT TIME ZONE COALESCE(v_tz, 'Europe/Lisbon'))::date;
  EXCEPTION WHEN invalid_parameter_value THEN
    v_tz := 'UTC';
    v_today := (now() AT TIME ZONE 'UTC')::date;
  END;
  v_tz := COALESCE(v_tz, 'Europe/Lisbon');
  v_week_start := date_trunc('week', v_today::timestamp)::date - 7;
  v_week_end := v_week_start + 7;
  v_start := v_week_start::timestamp AT TIME ZONE v_tz;
  v_end := v_week_end::timestamp AT TIME ZONE v_tz;

  SELECT COUNT(*), COALESCE(SUM(duration_seconds), 0) / 60
    INTO v_sessions, v_minutes
  FROM public.workout_sessions
  WHERE user_id = p_user AND completed_at >= v_start AND completed_at < v_end;

  SELECT COALESCE(SUM(l.weight_kg * l.reps_completed), 0) INTO v_volume
  FROM public.exercise_logs l
  JOIN public.workout_sessions s ON s.id = l.session_id
  WHERE l.user_id = p_user AND l.completed IS TRUE AND COALESCE(l.set_type, 'N') <> 'W'
    AND s.completed_at >= v_start AND s.completed_at < v_end;

  -- Carga crónica: média semanal das 4 semanas antes da semana do resumo
  SELECT COALESCE(SUM(l.weight_kg * l.reps_completed), 0) / 4 INTO v_chronic
  FROM public.exercise_logs l
  JOIN public.workout_sessions s ON s.id = l.session_id
  WHERE l.user_id = p_user AND l.completed IS TRUE AND COALESCE(l.set_type, 'N') <> 'W'
    AND s.completed_at >= v_start - interval '28 days' AND s.completed_at < v_start;

  SELECT COALESCE(SUM(distance_km), 0) INTO v_runs_km
  FROM public.runs
  WHERE user_id = p_user AND created_at >= v_start AND created_at < v_end AND COALESCE(distance_km, 0) > 0;

  -- Recordes: exercícios cujo melhor 1RM estimado (Epley) da semana supera o melhor anterior
  WITH sets AS (
    SELECT l.exercise_code, s.completed_at,
           l.weight_kg * (1 + l.reps_completed / 30.0) AS e1rm
    FROM public.exercise_logs l
    JOIN public.workout_sessions s ON s.id = l.session_id
    WHERE l.user_id = p_user AND l.completed IS TRUE AND COALESCE(l.set_type, 'N') <> 'W'
      AND l.weight_kg > 0 AND l.reps_completed BETWEEN 1 AND 15 AND s.completed_at < v_end
  ),
  per_ex AS (
    SELECT exercise_code,
           MAX(e1rm) FILTER (WHERE completed_at >= v_start) AS week_best,
           MAX(e1rm) FILTER (WHERE completed_at < v_start) AS prev_best
    FROM sets GROUP BY exercise_code
  )
  SELECT COUNT(*) INTO v_prs FROM per_ex WHERE prev_best IS NOT NULL AND week_best > prev_best;

  SELECT COUNT(*) INTO v_active_28 FROM (
    SELECT completed_at FROM public.workout_sessions WHERE user_id = p_user AND completed_at >= now() - interval '28 days'
    UNION ALL
    SELECT created_at FROM public.runs WHERE user_id = p_user AND created_at >= now() - interval '28 days' AND COALESCE(distance_km, 0) > 0
  ) a;

  -- Próximo treino do plano: o primeiro dia de treino a partir de hoje (day_number = dia da semana, 0 = domingo)
  SELECT jsonb_build_object('title', d.title, 'day_name', d.day_name, 'day_number', d.day_number) INTO v_next
  FROM public.workout_days d
  WHERE d.user_id = p_user AND COALESCE(d.is_rest_day, false) = false
  ORDER BY ((d.day_number - EXTRACT(DOW FROM v_today)::int + 7) % 7), d.day_number
  LIMIT 1;

  RETURN jsonb_build_object(
    'week_start', v_week_start,
    'week_end', v_week_end - 1,
    'sessions', v_sessions,
    'minutes', v_minutes,
    'volume_kg', round(v_volume),
    'runs_km', round(v_runs_km, 1),
    'prs', v_prs,
    'acwr', CASE WHEN v_chronic > 0 THEN round(v_volume / v_chronic, 2) ELSE NULL END,
    'streak', public.athlete_streak(p_user),
    'active_last_28d', v_active_28,
    'next_workout', v_next
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.weekly_recap_payload(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.weekly_recap_payload(UUID) TO service_role;
