/**
 * Registo diário da prontidão medida (wearables e check-in diário, sem a trava do ACWR; um valor por dia, últimos 30 dias),
 * usado pelo deload reativo (src/engine/deload.js) para detetar vários dias seguidos de prontidão baixa.
 */
import { localDateKey } from './dateKey.js';

const KEY = 'ab_fitness_readiness_log_v1';
const MAX_DAYS = 30;

export function getReadinessLog(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  try {
    const raw = storage?.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/** Guarda a prontidão de hoje (substitui o valor do mesmo dia). */
export function recordReadiness(score, now = new Date(), storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (typeof score !== 'number' || !Number.isFinite(score)) return getReadinessLog(storage);
  const date = localDateKey(now);
  const next = [{ date, score: Math.round(score) }, ...getReadinessLog(storage).filter((r) => r.date !== date)].slice(0, MAX_DAYS);
  try {
    storage?.setItem(KEY, JSON.stringify(next));
  } catch {}
  return next;
}

/** Linha de base pessoal (PRO): média dos últimos 30 dias sem contar hoje, com pelo menos 7 registos. */
export function readinessBaseline(log = [], todayKey = localDateKey(new Date())) {
  const past = (Array.isArray(log) ? log : []).filter((r) => r?.date && r.date !== todayKey && Number.isFinite(r.score));
  if (past.length < 7) return null;
  const mean = Math.round(past.reduce((a, r) => a + r.score, 0) / past.length);
  return { mean, n: past.length };
}
