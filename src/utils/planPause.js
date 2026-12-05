/**
 * Pausar o plano por lesão ou doença (grátis, segurança) e o estado do regresso guiado (PRO).
 * Guardado no aparelho; o mesociclo congela durante a pausa (mesocycleState.js).
 */
import { pauseMesocycle, resumeMesocycle } from './mesocycleState.js';
import { localDateKey } from './dateKey.js';
import { buildReturnPlan, returnWeekIndex } from '../engine/returnToTraining.js';

export const PLAN_PAUSE_KEY = 'ab_plan_pause_v1';
export const PAUSE_AREAS = ['shoulder', 'knee', 'lower_back', 'wrist_elbow', 'hip'];

const defaultStorage = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

function read(storage) {
  try {
    const raw = storage?.getItem(PLAN_PAUSE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function write(state, storage) {
  try {
    storage?.setItem(PLAN_PAUSE_KEY, JSON.stringify(state));
  } catch {}
}

/** { paused, reason, area, since, returnPlan, returnStart } */
export function getPlanPause(storage = defaultStorage()) {
  return read(storage);
}

export function pausePlan({ reason = 'injury', area = null } = {}, now = new Date(), storage = defaultStorage()) {
  const safeArea = reason === 'injury' && PAUSE_AREAS.includes(area) ? area : null;
  pauseMesocycle(now, storage);
  const next = { paused: true, reason: reason === 'illness' ? 'illness' : 'injury', area: safeArea, since: localDateKey(now) };
  write(next, storage);
  return next;
}

/** Retoma. Devolve o plano de regresso calculado (aplicado só para quem tem PRO). */
export function resumePlan({ withReturn = false } = {}, now = new Date(), storage = defaultStorage()) {
  const cur = read(storage);
  resumeMesocycle(now, storage);
  if (!cur.paused) return { daysOff: 0, returnPlan: [] };
  const [y, m, d] = String(cur.since).split('-').map(Number);
  const daysOff = Math.max(0, Math.round((now - new Date(y, m - 1, d)) / 86400000));
  const returnPlan = buildReturnPlan({ daysOff, reason: cur.reason, area: cur.area });
  write(withReturn && returnPlan.length ? { paused: false, reason: cur.reason, area: cur.area, returnPlan, returnStart: localDateKey(now) } : {}, storage);
  return { daysOff, returnPlan, area: cur.area, reason: cur.reason };
}

/** Semana do regresso em curso ou null. */
export function currentReturnStep(now = new Date(), storage = defaultStorage()) {
  const s = read(storage);
  if (!Array.isArray(s.returnPlan) || !s.returnPlan.length) return null;
  const idx = returnWeekIndex(s.returnStart, s.returnPlan.length, now);
  return idx ? s.returnPlan[idx - 1] : null;
}

/** Zona a proteger hoje: durante a pausa (se a pessoa treinar o resto do corpo) e no início do regresso. */
export function protectedAreaToday(now = new Date(), storage = defaultStorage()) {
  const s = read(storage);
  if (s.paused) return s.area || null;
  return currentReturnStep(now, storage)?.protectArea || null;
}
