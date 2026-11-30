-- Prontidão (check-in subjetivo diário) e preferências de exercício sincronizadas com a conta.
-- O atleta lê e escreve as suas; o treinador com vínculo ativo só lê (is_active_trainer_of, migration 20261113).

-- 1. Check-in diário de prontidão (sono, energia, corpo: 1..5; score 0..100)
CREATE TABLE IF NOT EXISTS public.athlete_readiness_checkins (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  checkin_date DATE NOT NULL,
  score SMALLINT NOT NULL CHECK (score BETWEEN 0 AND 100),
  status TEXT NOT NULL CHECK (status IN ('peak', 'moderate', 'recovery')),
  sleep SMALLINT NOT NULL CHECK (sleep BETWEEN 1 AND 5),
  energy SMALLINT NOT NULL CHECK (energy BETWEEN 1 AND 5),
  soreness SMALLINT NOT NULL CHECK (soreness BETWEEN 1 AND 5),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, checkin_date)
);

ALTER TABLE public.athlete_readiness_checkins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS readiness_own_all ON public.athlete_readiness_checkins;
CREATE POLICY readiness_own_all ON public.athlete_readiness_checkins
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS readiness_trainer_read ON public.athlete_readiness_checkins;
CREATE POLICY readiness_trainer_read ON public.athlete_readiness_checkins
  FOR SELECT TO authenticated
  USING (public.is_active_trainer_of(user_id));

CREATE INDEX IF NOT EXISTS idx_readiness_user_date ON public.athlete_readiness_checkins (user_id, checkin_date DESC);

-- 2. Preferências de exercício (favoritos e a evitar), uma linha por atleta
CREATE TABLE IF NOT EXISTS public.athlete_exercise_preferences (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  favorite TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(favorite) <= 60),
  avoid TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(avoid) <= 60),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.athlete_exercise_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS exercise_prefs_own_all ON public.athlete_exercise_preferences;
CREATE POLICY exercise_prefs_own_all ON public.athlete_exercise_preferences
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS exercise_prefs_trainer_read ON public.athlete_exercise_preferences;
CREATE POLICY exercise_prefs_trainer_read ON public.athlete_exercise_preferences
  FOR SELECT TO authenticated
  USING (public.is_active_trainer_of(user_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.athlete_readiness_checkins TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.athlete_exercise_preferences TO authenticated;
