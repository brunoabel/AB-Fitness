/**
 * Modo Futebol (futebol de 11), lógica pura.
 * - Semana organizada à volta do jogo: MD (dia de jogo), MD-1, MD+1, ...
 * - Treinos de equipa e jogos registados como minutos x RPE (sRPE), convertidos para as unidades de carga
 *   da app (utils/workloadAcwr.js): 60 min a RPE 4-5 (~10 km leves) ≈ 120 AU.
 * - Pernas pesadas fora de MD-1, MD e MD+1.
 */
import { localDateKey } from './dateKey.js';
import { localized } from '../i18n/tr.js';

export const FOOTBALL_SPORT_ID = 'futebol_futsal';
export const FOOTBALL_SESSIONS_KEY = 'ab_football_sessions_v1';
/** sRPE (RPE x min) para as unidades de carga da app */
export const SRPE_TO_AU = 0.45;
/** sRPE para estímulo muscular local (utils/muscleFatigue.js): jogo de 90 min a RPE 8 ≈ 7,5 */
export const SRPE_TO_STIMULUS = 1 / 96;

export const FOOTBALL_POSITIONS = localized('onboarding:footballPositions', [
  { id: 'gk', label: 'Guarda-redes' },
  { id: 'def', label: 'Defesa' },
  { id: 'mid', label: 'Médio' },
  { id: 'fwd', label: 'Avançado' }
]);

export const SESSION_KINDS = localized('football:kinds', [
  { id: 'team_training', label: 'Treino de equipa', defaultMinutes: 75, defaultRpe: 6 },
  { id: 'match', label: 'Jogo', defaultMinutes: 90, defaultRpe: 8 }
]);

/** Regiões musculares carregadas pelo futebol (sprints, mudanças de direção, remates). */
export const FOOTBALL_FATIGUE_TARGETS = [
  { region: 'posteriores', weight: 0.8 },
  { region: 'adutores', weight: 0.8 },
  { region: 'quadriceps', weight: 0.7 },
  { region: 'gemeos', weight: 0.7 },
  { region: 'gluteos', weight: 0.5 }
];

const defaultStorage = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

export function isFootballer(profile) {
  return Boolean(profile?.hasSport && Array.isArray(profile.sports) && profile.sports.includes(FOOTBALL_SPORT_ID));
}

/** Dia de jogo no índice do onboarding (0 = segunda ... 6 = domingo, como sportDays) ou null. */
export function matchDayOf(profile) {
  const d = Number(profile?.footballMatchDay);
  return isFootballer(profile) && Number.isInteger(d) && d >= 0 && d <= 6 ? d : null;
}

/** Dia de jogo como dia da semana JavaScript (0 = domingo), o `dayId` do plano semanal. */
export function matchDayIdOf(profile) {
  const idx = matchDayOf(profile);
  return idx === null ? null : (idx + 1) % 7;
}

/** Etiqueta do dia relativa ao jogo (dayId e matchDay na mesma convenção): MD, MD+1..MD+3, MD-3..MD-1. */
export function mdLabel(dayId, matchDay) {
  if (matchDay === null || matchDay === undefined) return null;
  const offset = (Number(dayId) - Number(matchDay) + 7) % 7;
  if (offset === 0) return 'MD';
  return offset <= 3 ? `MD+${offset}` : `MD-${7 - offset}`;
}

/** Dias sem pernas pesadas (véspera, dia do jogo e dia seguinte), na mesma convenção de `matchDay`. */
export function legBlockedDays(matchDay) {
  if (matchDay === null || matchDay === undefined) return [];
  return [(matchDay + 6) % 7, matchDay, (matchDay + 1) % 7];
}

/** Carga sRPE de uma sessão (RPE x minutos). */
export function sessionRpeLoad(session) {
  const minutes = Math.max(0, Math.min(180, Number(session?.minutes) || 0));
  const rpe = Math.max(0, Math.min(10, Number(session?.rpe) || 0));
  return minutes * rpe;
}

/** Carga nas unidades da app (para o ACWR). */
export function footballLoadAU(session) {
  return Math.round(sessionRpeLoad(session) * SRPE_TO_AU);
}

export function getFootballSessions(storage = defaultStorage()) {
  try {
    const raw = JSON.parse(storage?.getItem(FOOTBALL_SESSIONS_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((s) => s && s.id && s.date) : [];
  } catch {
    return [];
  }
}

function writeSessions(list, storage) {
  const next = [...list].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 400);
  try {
    storage?.setItem(FOOTBALL_SESSIONS_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

const newId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));

/** Regista uma sessão. `date` (YYYY-MM-DD) por omissão é hoje. Devolve a sessão gravada. */
export function addFootballSession({ kind, minutes, rpe, date } = {}, storage = defaultStorage()) {
  const meta = SESSION_KINDS.find((k) => k.id === kind) || SESSION_KINDS[0];
  const session = {
    id: newId(),
    kind: meta.id,
    minutes: Math.round(Math.max(5, Math.min(180, Number(minutes) || meta.defaultMinutes))),
    rpe: Math.round(Math.max(1, Math.min(10, Number(rpe) || meta.defaultRpe))),
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(date || '')) ? date : localDateKey(new Date()),
    createdAt: Date.now()
  };
  writeSessions([session, ...getFootballSessions(storage)], storage);
  return session;
}

export function removeFootballSession(id, storage = defaultStorage()) {
  return writeSessions(getFootballSessions(storage).filter((s) => s.id !== id), storage);
}

/** Junta sessões vindas da nuvem às do aparelho (por id). */
export function mergeFootballSessions(remote = [], storage = defaultStorage()) {
  const local = getFootballSessions(storage);
  const ids = new Set(local.map((s) => s.id));
  const extra = remote.filter((s) => s?.id && !ids.has(s.id));
  return extra.length ? writeSessions([...local, ...extra], storage) : local;
}

/** Datas com sessão de futebol (contam para a sequência). */
export function footballSessionDates(storage = defaultStorage()) {
  return [...new Set(getFootballSessions(storage).map((s) => s.date))];
}

/** Hora de referência de uma sessão (meio-dia local do dia registado) para ACWR e fadiga. */
export function footballSessionTime(session) {
  const t = new Date(`${session?.date}T12:00:00`).getTime();
  return Number.isFinite(t) ? t : 0;
}
