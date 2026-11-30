-- Modo Futebol (futebol de 11): dia de jogo e posição no perfil de treino, e registo de treinos de equipa e jogos.
-- football_match_day usa o índice do onboarding (0 = segunda ... 6 = domingo), como sport_days.
-- A carga de cada sessão é RPE (1-10) x minutos (método sRPE); a app converte para as suas unidades de carga.

ALTER TABLE public.user_fitness_profiles
  ADD COLUMN IF NOT EXISTS football_match_day SMALLINT CHECK (football_match_day BETWEEN 0 AND 6),
  ADD COLUMN IF NOT EXISTS football_position TEXT CHECK (football_position IN ('gk', 'def', 'mid', 'fwd'));

CREATE TABLE IF NOT EXISTS public.football_sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_date DATE NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('team_training', 'match')),
  minutes SMALLINT NOT NULL CHECK (minutes BETWEEN 5 AND 180),
  rpe SMALLINT NOT NULL CHECK (rpe BETWEEN 1 AND 10),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_football_sessions_user_date ON public.football_sessions (user_id, session_date DESC);

ALTER TABLE public.football_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS football_sessions_own_all ON public.football_sessions;
CREATE POLICY football_sessions_own_all ON public.football_sessions
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS football_sessions_trainer_read ON public.football_sessions;
CREATE POLICY football_sessions_trainer_read ON public.football_sessions
  FOR SELECT TO authenticated
  USING (public.is_active_trainer_of(user_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.football_sessions TO authenticated;
