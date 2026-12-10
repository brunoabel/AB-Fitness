import { localDateKey, toLocalDateKey } from './dateKey.js';
import { footballSessionDates } from './football.js';
import { tr } from '../i18n/tr.js';

export const STREAK_REMINDERS_PREF_KEY = 'ab_streak_reminders_v1';
export const STREAK_NOTIFICATION_IDS = [3001, 3002];

const MIN_LEAD_MS = 60_000;

function resolveStorage(storage) {
  if (storage) return storage;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function getStreakReminderPrefs({ storage } = {}) {
  const store = resolveStorage(storage);
  if (!store) return { enabled: true };
  try {
    const raw = store.getItem(STREAK_REMINDERS_PREF_KEY);
    if (!raw) return { enabled: true };
    const parsed = JSON.parse(raw);
    return {
      enabled: parsed?.enabled !== false
    };
  } catch {
    return { enabled: true };
  }
}

export function saveStreakReminderPrefs(patch = {}, { storage } = {}) {
  const store = resolveStorage(storage);
  const next = { ...getStreakReminderPrefs({ storage }), ...patch };
  if (store) {
    try {
      store.setItem(STREAK_REMINDERS_PREF_KEY, JSON.stringify(next));
    } catch {}
  }
  return next;
}

/** Verifica se o atleta já registou um treino, corrida ou jogo hoje (dia local). */
export function hasTrainedToday({
  completedDays = [],
  runsHistory = [],
  footballDates = null,
  now = new Date()
} = {}) {
  const todayKey = localDateKey(now);
  const football = footballDates ?? footballSessionDates();
  for (const c of completedDays || []) {
    if (c?.date === todayKey) return true;
  }
  for (const r of runsHistory || []) {
    if (toLocalDateKey(r?.date) === todayKey) return true;
  }
  for (const fd of football || []) {
    if (fd === todayKey) return true;
  }
  return false;
}

/** Verdadeiro quando o dia atual no plano semanal tem treino agendado (não é descanso). */
export function isPlannedTrainingDay(schedule = [], now = new Date()) {
  const day = (Array.isArray(schedule) ? schedule : []).find((d) => d?.dayId === now.getDay());
  if (!day) return false;
  return !day.isRestDay && Array.isArray(day.exercises) && day.exercises.length > 0;
}

export function getNextMidnightMs(now = new Date()) {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return midnight.getTime();
}

/**
 * Gera os lembretes locais da sequência de treino para hoje (19:00 e 21:30).
 * Só devolve notificações quando: interruptor ativo, sequência > 0, hoje é dia de treino no plano
 * e ainda não há treino nem corrida concluídos hoje. Com escudo ativo, adapta a mensagem.
 * @returns {Array<{ id: number, at: Date, title: string, body: string }>}
 */
export function buildStreakNotificationsPlan({
  now = new Date(),
  enabled = true,
  streak = 0,
  schedule = [],
  completedDays = [],
  runsHistory = [],
  footballDates = null,
  shieldAvailable = false
} = {}) {
  if (!enabled) return [];
  const safeStreak = Math.max(0, Math.floor(Number(streak) || 0));
  if (safeStreak <= 0) return [];
  if (!isPlannedTrainingDay(schedule, now)) return [];
  if (hasTrainedToday({ completedDays, runsHistory, footballDates, now })) return [];

  const dayWord = safeStreak === 1 ? tr('system:streak.day') : tr('system:streak.days', { a: safeStreak });
  const nowMs = now.getTime();

  const slots = shieldAvailable
    ? [
        {
          id: 3001,
          hour: 19,
          minute: 0,
          title: tr('system:streak.plannedTitle'),
          body: tr('system:streak.plannedBody', { a: dayWord })
        },
        {
          id: 3002,
          hour: 21,
          minute: 30,
          title: tr('system:streak.lastHoursTitle'),
          body: tr('system:streak.lastHoursBody', { a: dayWord })
        }
      ]
    : [
        {
          id: 3001,
          hour: 19,
          minute: 0,
          title: tr('system:streak.protectTitle'),
          body: tr('system:streak.protectBody', { a: dayWord })
        },
        {
          id: 3002,
          hour: 21,
          minute: 30,
          title: tr('system:streak.midnightTitle'),
          body: tr('system:streak.midnightBody', { a: dayWord })
        }
      ];

  return slots
    .map((slot) => ({
      id: slot.id,
      at: new Date(now.getFullYear(), now.getMonth(), now.getDate(), slot.hour, slot.minute, 0, 0),
      title: slot.title,
      body: slot.body
    }))
    .filter((item) => item.at.getTime() > nowMs + MIN_LEAD_MS);
}

/**
 * Decide se a Live Activity da sequência na Dynamic Island deve iniciar/ficar ativa:
 * depois das 18:00, num dia com treino planeado ainda por fazer e sequência > 0.
 */
export function shouldShowStreakLiveActivity({
  now = new Date(),
  enabled = true,
  streak = 0,
  schedule = [],
  completedDays = [],
  runsHistory = [],
  footballDates = null
} = {}) {
  if (!enabled) return false;
  if (!(streak > 0)) return false;
  if (now.getHours() < 18) return false;
  if (!isPlannedTrainingDay(schedule, now)) return false;
  if (hasTrainedToday({ completedDays, runsHistory, footballDates, now })) return false;
  return true;
}
