/**
 * Escudo de sequência (PRO): protege 1 dia de treino falhado por semana (segunda a domingo).
 * Aplica-se sozinho a falhas dos últimos 7 dias, e só quando há uma sequência para proteger.
 * Os dias protegidos ficam guardados (aparelho + conta) e contam como "não quebra" em computeStreak.
 */
import { localDateKey, toLocalDateKey } from './dateKey.js';
import { footballSessionDates } from './football.js';

export const STREAK_SHIELDS_KEY = 'ab_streak_shields_v1';
export const SHIELD_LOOKBACK_DAYS = 7;

const defaultStorage = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

/** Segunda-feira (YYYY-MM-DD) da semana de uma data local. */
export function weekKeyOf(date) {
  const d = new Date(date);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return localDateKey(d);
}

/** Dias já protegidos (YYYY-MM-DD). */
export function getShieldedDays(storage = defaultStorage()) {
  try {
    const raw = JSON.parse(storage?.getItem(STREAK_SHIELDS_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) : [];
  } catch {
    return [];
  }
}

export function addShieldedDays(days, storage = defaultStorage()) {
  const next = [...new Set([...getShieldedDays(storage), ...days])].sort().slice(-200);
  try {
    storage?.setItem(STREAK_SHIELDS_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

/**
 * Decide que falhas recentes devem ser protegidas agora (lógica pura).
 * Percorre os dias para trás como computeStreak; numa falha de dia de treino dentro da janela, usa o escudo
 * dessa semana se ainda estiver livre. O escudo só fica se, para trás, houver de facto treino (sequência real).
 * @returns {string[]} datas a proteger agora
 */
export function planStreakShields({
  completedDays = [],
  schedule = [],
  runsHistory = [],
  shieldedDays = [],
  canShield = false,
  today = new Date(),
  footballDates = footballSessionDates()
} = {}) {
  if (!canShield) return [];
  const trained = new Set([
    ...completedDays.map((c) => c?.date),
    ...runsHistory.map((r) => toLocalDateKey(r?.date)),
    ...footballDates
  ].filter(Boolean));
  const restDays = new Set(schedule.filter((d) => d?.isRestDay).map((d) => d.dayId));
  const shielded = new Set(shieldedDays);
  const weeksUsed = new Set(shieldedDays.map((d) => weekKeyOf(`${d}T12:00:00`)));

  const committed = [];
  let pending = [];
  const cursor = new Date(today);
  for (let i = 0; i < 366; i += 1) {
    const key = localDateKey(cursor);
    if (trained.has(key)) {
      committed.push(...pending);
      pending = [];
    } else if (i === 0 || restDays.has(cursor.getDay()) || shielded.has(key)) {
      // hoje em aberto, descanso agendado ou dia já protegido: não quebra
    } else {
      const week = weekKeyOf(cursor);
      if (i > SHIELD_LOOKBACK_DAYS || weeksUsed.has(week)) break;
      pending.push(key);
      weeksUsed.add(week);
      shielded.add(key);
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return committed;
}

/** Estado para o ecrã: escudo livre esta semana e último dia protegido. */
export function shieldStatus({ shieldedDays = [], canShield = false, today = new Date() } = {}) {
  const week = weekKeyOf(today);
  const usedThisWeek = shieldedDays.some((d) => weekKeyOf(`${d}T12:00:00`) === week);
  const lastUsed = [...shieldedDays].sort().pop() || null;
  return { canShield, availableThisWeek: canShield && !usedThisWeek, lastUsed };
}
