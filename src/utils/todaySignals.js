/**
 * Sinais do dia para "Hoje, ajustado" (puro): prontidão, corrida dura ontem, jogo ontem/amanhã e carga semanal.
 * Só usa dados que o atleta já registou; sem dados não inventa sinais.
 */
import { parseSessionTime } from './muscleFatigue.js';

const DAY = 86400000;

function dayStart(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Tipo de uma corrida registada: 'long' | 'intervals' | 'easy' (pelo id da sessão guiada ou pela distância). */
export function runKindOf(run) {
  const id = String(run?.target?.id || run?.guidedSessionId || run?.sessionId || run?.goalId || '').toLowerCase();
  if (id.includes('long')) return 'long';
  if (id.includes('interval') || id.includes('tempo')) return 'intervals';
  return Number(run?.distanceKm) >= 14 ? 'long' : 'easy';
}

/**
 * @param {{ runs?: object[], readiness?: number|null, acwr?: object|null, footballMatchDayId?: number|null, now?: number }} input
 */
export function buildTodaySignals({ runs = [], readiness = null, acwr = null, footballMatchDayId = null, now = Date.now() } = {}) {
  const today = dayStart(now);
  const yesterday = today - DAY;
  const ranYesterday = (Array.isArray(runs) ? runs : [])
    .map((r) => ({ r, t: parseSessionTime(r) }))
    .filter(({ t }) => t >= yesterday && t < today)
    .map(({ r }) => ({ distanceKm: Number(r.distanceKm) || 0, kind: runKindOf(r) }))
    .sort((a, b) => (a.kind === 'easy') - (b.kind === 'easy') || b.distanceKm - a.distanceKm)[0] || null;
  const runYesterday = ranYesterday && ranYesterday.kind !== 'easy' ? ranYesterday : null;
  const weekday = new Date(now).getDay();
  const isNumber = Number.isInteger(footballMatchDayId);
  return {
    readiness: Number.isFinite(Number(readiness)) && readiness !== null ? Math.round(Number(readiness)) : null,
    runYesterday,
    matchYesterday: isNumber && (weekday + 6) % 7 === footballMatchDayId,
    matchTomorrow: isNumber && (weekday + 1) % 7 === footballMatchDayId,
    acwrStatus: acwr?.ready ? acwr.status : null
  };
}
