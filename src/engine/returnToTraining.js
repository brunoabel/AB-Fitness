/**
 * Regresso guiado depois de lesão ou doença (PRO). Conservador por desenho: 2 a 4 semanas, carga e volume a subir
 * aos poucos, RIR alto e a zona lesionada poupada nas primeiras semanas. Não substitui avaliação médica.
 */
import { tr } from '../i18n/tr.js';


/** Semanas de regresso pela duração da paragem e pelo motivo. */
export function returnWeeksFor({ daysOff = 0, reason = 'injury' } = {}) {
  const d = Math.max(0, Number(daysOff) || 0);
  if (reason === 'illness') return d >= 14 ? 2 : d >= 5 ? 1 : 0;
  if (d >= 28) return 4;
  if (d >= 14) return 3;
  if (d >= 5) return 2;
  return 0;
}

const RAMP = {
  1: [{ load: 0.8, sets: 0.75, rir: 3 }],
  2: [{ load: 0.7, sets: 0.6, rir: 4 }, { load: 0.85, sets: 0.8, rir: 3 }],
  3: [{ load: 0.65, sets: 0.6, rir: 4 }, { load: 0.75, sets: 0.75, rir: 3 }, { load: 0.9, sets: 0.9, rir: 2 }],
  4: [{ load: 0.6, sets: 0.5, rir: 4 }, { load: 0.7, sets: 0.65, rir: 4 }, { load: 0.8, sets: 0.8, rir: 3 }, { load: 0.9, sets: 0.9, rir: 2 }]
};

/** Plano de regresso: [{ week, loadFactor, setFactor, rirFloor, protectArea }]. Vazio quando não é preciso. */
export function buildReturnPlan({ daysOff = 0, reason = 'injury', area = null } = {}) {
  const weeks = returnWeeksFor({ daysOff, reason });
  if (!weeks) return [];
  return RAMP[weeks].map((r, i) => ({
    week: i + 1,
    loadFactor: r.load,
    setFactor: r.sets,
    rirFloor: r.rir,
    // A zona lesionada fica poupada na primeira metade do regresso
    protectArea: reason === 'injury' && area && i < Math.ceil(weeks / 2) ? area : null
  }));
}

/** Semana do regresso em que se está (1..n) ou null quando terminou. `startKey` = 'AAAA-MM-DD'. */
export function returnWeekIndex(startKey, total, now = new Date()) {
  if (!startKey || !total) return null;
  const [y, m, d] = String(startKey).split('-').map(Number);
  const start = new Date(y, m - 1, d);
  const days = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - start) / 86400000);
  const week = Math.floor(days / 7) + 1;
  return week >= 1 && week <= total ? week : null;
}

/**
 * Aplica a semana de regresso à sessão: séries reduzidas, carga sugerida reduzida e troca na zona protegida.
 * `substitute(exercise, joint)` vem de jointSafeSwap.js. Devolve { exercises, note }.
 */
export function applyReturnWeek(session, step, { substitute, contraOf } = {}) {
  const list = Array.isArray(session?.exercises) ? session.exercises : [];
  if (!step) return { exercises: list, note: '' };
  const exercises = list.map((ex) => {
    let next = { ...ex };
    const contra = typeof contraOf === 'function' ? contraOf(ex) : null;
    if (step.protectArea && contra?.[step.protectArea]) {
      const sub = typeof substitute === 'function' ? substitute(ex, step.protectArea) : null;
      if (sub) next = { ...next, id: sub.id, name: sub.name, swappedFrom: ex.id };
    }
    const sets = Number(ex.defaultSets) || 3;
    next.defaultSets = Math.max(1, Math.round(sets * step.setFactor));
    next.todayLoadFactor = step.loadFactor;
    next.targetRir = Math.max(Number(ex.targetRir) || 0, step.rirFloor);
    next.adjustment = { detail: tr('system:comeback.less', { a: Math.round((1 - step.loadFactor) * 100) }), reason: tr('system:comeback.reason', { a: step.week }) };
    return next;
  });
  return {
    exercises,
    note: tr('system:comeback.note', { a: step.week, b: Math.round(step.loadFactor * 100), c: step.rirFloor, d: step.protectArea ? tr('system:comeback.spared') : '' })
  };
}
