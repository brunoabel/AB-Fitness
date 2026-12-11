/**
 * Previsão bloqueada no fim do treino (momento de valor do PRO): o exercício desta sessão com a maior subida
 * prevista do 1RM a 8 semanas. O número é real (forecasts.project1RM), só o mostramos desfocado a quem não tem PRO.
 * Sem dados suficientes (3 sessões em 14 dias) ou sem subida prevista, não há previsão.
 */
import { project1RM } from './forecasts.js';
import { e1RM } from './strengthMetrics.js';
import { parseSessionTime } from './sessionTime.js';

/** Melhor 1RM estimado das séries efetivas de um exercício (0 quando não há). */
function bestE1rm(sets) {
  let best = 0;
  for (const s of Array.isArray(sets) ? sets : []) {
    if (!(s?.done || s?.completed) || s.type === 'W') continue;
    const w = Number(s.weight) || 0;
    const r = Number(s.reps) || 0;
    if (w <= 0) continue;
    best = Math.max(best, e1RM(w, r) || w);
  }
  return best;
}

/**
 * @param {object[]} history sessões anteriores (sem a de hoje)
 * @param {{ id: string, name?: string, title?: string }[]} exercises exercícios da sessão de hoje
 * @param {Record<string, object[]>} todayData séries de hoje por id
 * @returns {{ id: string, name: string, projected: number, gainPct: number, weeks: number, sessions: number }|null}
 */
export function postWorkoutForecast(history, exercises, todayData, now = Date.now()) {
  let best = null;
  for (const ex of Array.isArray(exercises) ? exercises : []) {
    const today = bestE1rm(todayData?.[ex?.id]);
    if (!today) continue;
    const points = [{ ts: now, e1rm: today }];
    for (const session of Array.isArray(history) ? history : []) {
      const v = bestE1rm(session?.exercisesData?.[ex.id]);
      const ts = parseSessionTime(session);
      if (v > 0 && ts > 0) points.push({ ts, e1rm: v });
    }
    const f = project1RM(points, { now });
    if (!f || !(f.gainPct > 0)) continue;
    if (!best || f.gainPct > best.gainPct) {
      best = { id: ex.id, name: ex.name || ex.title || '', projected: f.projected, gainPct: f.gainPct, weeks: f.weeks, sessions: points.length };
    }
  }
  return best;
}
