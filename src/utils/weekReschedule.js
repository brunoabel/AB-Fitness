/**
 * "Reorganizar semana": quando um dia de treino desta semana ficou por fazer, passa esse treino para o próximo
 * dia livre (descanso) até domingo. Só vale para a semana corrente: o plano base não muda.
 * Não protege a sequência (isso é o escudo PRO, utils/streakShield.js).
 */
import { localDateKey } from './dateKey.js';
import { weekKeyOf } from './streakShield.js';
import { tr, localizedMap } from '../i18n/tr.js';

export const WEEK_RESCHEDULE_KEY = 'ab_week_reschedule_v1';
// Índice = Date.getDay(); o texto segue o idioma da app (common:weekdays)
export const WEEKDAY_NAMES = localizedMap('common:weekdays', ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']);

const defaultStorage = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

const isTrainingDay = (d) => Boolean(d && !d.isRestDay && Array.isArray(d.exercises) && d.exercises.length > 0);

/** Datas (YYYY-MM-DD) de segunda até domingo da semana de `today`, por dia da semana (0 = domingo). */
function weekDates(today) {
  const monday = new Date(`${weekKeyOf(today)}T12:00:00`);
  const byDay = {};
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    byDay[d.getDay()] = localDateKey(d);
  }
  return byDay;
}

/** Estado guardado desta semana: { weekKey, moves: [{ fromDayId, toDayId }], dismissed }. Semana antiga = vazio. */
export function readWeekReschedule(today = new Date(), storage = defaultStorage()) {
  const empty = { weekKey: weekKeyOf(today), moves: [], dismissed: false };
  try {
    const raw = JSON.parse(storage?.getItem(WEEK_RESCHEDULE_KEY) || 'null');
    if (!raw || raw.weekKey !== empty.weekKey) return empty;
    return { weekKey: raw.weekKey, moves: Array.isArray(raw.moves) ? raw.moves : [], dismissed: Boolean(raw.dismissed) };
  } catch {
    return empty;
  }
}

export function writeWeekReschedule(state, storage = defaultStorage()) {
  try {
    storage?.setItem(WEEK_RESCHEDULE_KEY, JSON.stringify(state));
  } catch {}
  return state;
}

/**
 * Proposta de reorganização (lógica pura): o primeiro treino falhado desta semana (antes de hoje, sem treino
 * registado nesse dia) vai para o primeiro dia livre de hoje até domingo. `null` quando não há nada a fazer.
 */
export function proposeReschedule({ schedule = [], completedDays = [], moves = [], today = new Date(), planStart = null } = {}) {
  const dates = weekDates(today);
  const done = new Set(completedDays.map((c) => c?.date).filter(Boolean));
  const todayKey = localDateKey(today);
  const movedFrom = new Set(moves.map((m) => m.fromDayId));
  const movedTo = new Set(moves.map((m) => m.toDayId));
  const order = [1, 2, 3, 4, 5, 6, 0]; // segunda a domingo

  // Dias antes de o plano existir não contam como falhados (um utilizador novo não "falhou" a segunda-feira)
  const startKey = planStart ? localDateKey(new Date(planStart)) : null;
  const missed = order.find((dayId) => {
    const date = dates[dayId];
    if (!date || date >= todayKey || movedFrom.has(dayId)) return false;
    if (startKey && date < startKey) return false;
    return isTrainingDay(schedule.find((d) => d.dayId === dayId)) && !done.has(date);
  });
  if (missed === undefined) return null;

  const target = order.find((dayId) => {
    const date = dates[dayId];
    if (!date || date < todayKey || movedTo.has(dayId) || movedFrom.has(dayId)) return false;
    const day = schedule.find((d) => d.dayId === dayId);
    return !isTrainingDay(day) && !done.has(date);
  });
  if (target === undefined) return null;

  return { fromDayId: missed, toDayId: target };
}

/** Plano desta semana com as mudanças aplicadas: o dia livre recebe o treino; o dia falhado fica como descanso. */
export function applyWeekReschedule(schedule = [], moves = []) {
  if (!moves.length) return schedule;
  return schedule.map((day) => {
    const incoming = moves.find((m) => m.toDayId === day.dayId);
    if (incoming) {
      const source = schedule.find((d) => d.dayId === incoming.fromDayId);
      if (!source) return day;
      return { ...source, dayId: day.dayId, name: day.name, shortName: day.shortName, code: day.code, movedFromDayId: source.dayId, isRestDay: false };
    }
    const outgoing = moves.find((m) => m.fromDayId === day.dayId);
    if (outgoing) {
      return { ...day, isRestDay: true, exercises: [], movedToDayId: outgoing.toDayId, title: tr('system:week.moved'), focus: tr('system:week.movedTo', { a: WEEKDAY_NAMES[outgoing.toDayId] }) };
    }
    return day;
  });
}
