-- Um deload reativo pode fechar o mesociclo antes da 4.ª semana (src/utils/mesocycleState.js guarda no
-- histórico weeks = semana do deload). A CHECK de 20261142 (4 a 6) recusava esses registos.
ALTER TABLE public.mesocycles DROP CONSTRAINT IF EXISTS mesocycles_weeks_check;
ALTER TABLE public.mesocycles ADD CONSTRAINT mesocycles_weeks_check CHECK (weeks BETWEEN 1 AND 6);
