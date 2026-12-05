/**
 * Deteção de platô (PRO): 3 sessões seguidas sem melhorar o 1RM estimado de um exercício (pelo menos 1%)
 * face ao melhor valor anterior. Sugere mudar a faixa de repetições ou a variação. Pura.
 * `history`: mais recente primeiro (como getWorkoutHistory()).
 */
import { e1RM } from './strengthMetrics.js';

const MIN_GAIN = 0.01;
const WINDOW = 3;

function bestOf(sets) {
  let best = 0;
  let reps = 0;
  for (const s of Array.isArray(sets) ? sets : []) {
    if (!(s?.done || s?.completed) || s.type === 'W') continue;
    const est = e1RM(s.weight, s.reps, s.rpe ? 10 - s.rpe : 0);
    if (est && est > best) {
      best = est;
      reps = Number(s.reps) || 0;
    }
  }
  return best > 0 ? { e1rm: best, reps } : null;
}

/** Séries (mais recente primeiro) do melhor 1RM estimado de um exercício por sessão. */
export function exerciseSeries(exerciseId, history = []) {
  const out = [];
  for (const session of Array.isArray(history) ? history : []) {
    const sets = session?.exercisesData?.[exerciseId] || (Array.isArray(session?.exercises) ? session.exercises.find((e) => e.id === exerciseId)?.sets : null);
    const b = bestOf(sets);
    if (b) out.push(b);
  }
  return out;
}

/** @returns {{ sessions: number, best: number, suggestion: string }|null} */
export function detectPlateau(exerciseId, history = []) {
  const series = exerciseSeries(exerciseId, history);
  if (series.length < WINDOW + 1) return null;
  const recent = series.slice(0, WINDOW);
  const before = series.slice(WINDOW);
  const bestBefore = Math.max(...before.map((s) => s.e1rm));
  const bestRecent = Math.max(...recent.map((s) => s.e1rm));
  if (bestRecent > bestBefore * (1 + MIN_GAIN)) return null;
  const typicalReps = recent[0].reps;
  const suggestion = typicalReps >= 8
    ? 'Muda para 5 a 6 repetições com mais carga durante 2 semanas.'
    : 'Muda para 10 a 12 repetições com menos carga durante 2 semanas, ou troca por uma variação.';
  return { sessions: WINDOW, best: bestBefore, suggestion };
}

/** Junta o aviso de platô à sugestão de progressão do treino ativo (só PRO). */
export function applyPlateauToHint(hint, plateau) {
  if (!hint || !plateau) return hint;
  return { ...hint, plateau: true, rationale: `${hint.rationale || ''} ${plateau.sessions} sessões sem progresso: ${plateau.suggestion}`.trim() };
}
