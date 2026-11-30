import { useCallback, useEffect, useRef, useState } from 'react';

/** Acima disto, o tempo entre a última gravação do rascunho e a retoma não conta como treino. */
export const STALE_DRAFT_MS = 15 * 60 * 1000;

/**
 * Cronómetro do treino baseado no relógio: base acumulada + (agora - início da contagem).
 * Não mantém estado de tick a cada segundo aqui para não re-renderizar todo o ActiveWorkout:
 * quem precisa do relógio ao vivo (WorkoutElapsedClock no WorkoutHeader) subscreve isoladamente.
 * @param {{ timerBaseSeconds?: number, elapsedSeconds?: number, timerRunningSince?: number|null } | null} draft
 */
export default function useWorkoutTimer(draft) {
  const timerRef = useRef(null);
  if (timerRef.current === null) {
    // Rascunho gravado há muito com o relógio a correr (o iOS matou a app e só voltou horas depois):
    // retoma do tempo gravado em vez de somar o tempo em que a app esteve fechada.
    const staleRunning = Boolean(
      draft?.timerRunningSince && Number.isFinite(draft?.savedAt) && Date.now() - draft.savedAt > STALE_DRAFT_MS
    );
    timerRef.current = staleRunning
      ? { base: draft.elapsedSeconds ?? draft.timerBaseSeconds ?? 0, since: null }
      : {
          base: draft ? (draft.timerBaseSeconds ?? draft.elapsedSeconds ?? 0) : 0,
          since: draft?.timerRunningSince ?? null
        };
  }

  const computeElapsed = useCallback(() => {
    const { base, since } = timerRef.current;
    return since ? base + Math.max(0, Math.floor((Date.now() - since) / 1000)) : base;
  }, []);

  const [isTimerRunning, setIsTimerRunning] = useState(true);

  useEffect(() => {
    if (!isTimerRunning) {
      timerRef.current = { base: computeElapsed(), since: null };
      return undefined;
    }
    if (!timerRef.current.since) {
      timerRef.current = { ...timerRef.current, since: Date.now() };
    }
    return undefined;
  }, [isTimerRunning, computeElapsed]);

  return { isTimerRunning, setIsTimerRunning, computeElapsed, timerRef };
}
