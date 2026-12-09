/**
 * Lembretes diários com texto livre (PRO): "Tomar creatina" às 08:00 nos dias escolhidos.
 * Ficam no aparelho; a notificação repete-se sozinha (iOS) e o widget mostra os de hoje com botão de feito.
 * Sem PRO os lembretes ficam guardados, mas não notificam nem aparecem no widget.
 */
import { localDateKey } from './dateKey.js';

export const DAILY_REMINDERS_KEY = 'ab_daily_reminders_v1';
export const DAILY_REMINDERS_DONE_KEY = 'ab_daily_reminders_done_v1';
/** Disparado quando os lembretes ou o feito de hoje mudam fora do cartão (ex.: widget do iOS). */
export const DAILY_REMINDERS_EVENT = 'ab:daily-reminders-updated';
export const MAX_REMINDERS = 6;
export const MAX_REMINDER_TEXT = 48;
export const ALL_DAYS = Object.freeze([0, 1, 2, 3, 4, 5, 6]);
/** Notificações 4000-4069: 10 por lembrete (0 = todos os dias, 1-7 = dia da semana do iOS). */
export const REMINDER_NOTIFICATION_ID_BASE = 4000;
export const ALL_REMINDER_NOTIFICATION_IDS = Array.from({ length: MAX_REMINDERS * 10 }, (_, i) => REMINDER_NOTIFICATION_ID_BASE + i);

function store(storage) {
  if (storage) return storage;
  return typeof window !== 'undefined' ? window.localStorage : null;
}

function clampInt(value, min, max, fallback) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

/** Valida e limpa um lembrete; devolve null se não tiver texto. */
export function normalizeReminder(raw = {}) {
  const text = String(raw.text ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_REMINDER_TEXT);
  if (!text) return null;
  const days = [...new Set((Array.isArray(raw.days) ? raw.days : ALL_DAYS).map(Number))]
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    .sort((a, b) => a - b);
  return {
    id: String(raw.id || `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`),
    text,
    hour: clampInt(raw.hour, 0, 23, 8),
    minute: clampInt(raw.minute, 0, 59, 0),
    days: days.length ? days : [...ALL_DAYS]
  };
}

export function getReminders({ storage } = {}) {
  const s = store(storage);
  if (!s) return [];
  try {
    const list = JSON.parse(s.getItem(DAILY_REMINDERS_KEY) || '[]');
    return (Array.isArray(list) ? list : []).map(normalizeReminder).filter(Boolean).slice(0, MAX_REMINDERS);
  } catch {
    return [];
  }
}

function writeReminders(list, { storage } = {}) {
  const s = store(storage);
  if (!s) return list;
  try {
    s.setItem(DAILY_REMINDERS_KEY, JSON.stringify(list));
  } catch {}
  return list;
}

/** Cria ou atualiza (mesmo id). Devolve a lista nova; não passa do máximo. */
export function saveReminder(raw, { storage } = {}) {
  const reminder = normalizeReminder(raw);
  const list = getReminders({ storage });
  if (!reminder) return list;
  const idx = list.findIndex((r) => r.id === reminder.id);
  if (idx >= 0) {
    list[idx] = reminder;
  } else {
    if (list.length >= MAX_REMINDERS) return list;
    list.push(reminder);
  }
  return writeReminders(list, { storage });
}

export function deleteReminder(id, { storage } = {}) {
  return writeReminders(getReminders({ storage }).filter((r) => r.id !== id), { storage });
}

export function formatReminderTime(reminder) {
  return `${String(reminder.hour).padStart(2, '0')}:${String(reminder.minute).padStart(2, '0')}`;
}

/** Lembretes de um dia, por hora. */
export function remindersForDay(list = [], date = new Date()) {
  const weekday = date.getDay();
  return list
    .filter((r) => r.days.includes(weekday))
    .sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute));
}

/** Ids feitos hoje (o registo antigo de outro dia conta como vazio). */
export function getDoneToday({ now = new Date(), storage } = {}) {
  const s = store(storage);
  const dayKey = localDateKey(now);
  if (!s) return { dayKey, ids: [] };
  try {
    const raw = JSON.parse(s.getItem(DAILY_REMINDERS_DONE_KEY) || 'null');
    if (raw?.dayKey !== dayKey || !Array.isArray(raw.ids)) return { dayKey, ids: [] };
    return { dayKey, ids: raw.ids.map(String) };
  } catch {
    return { dayKey, ids: [] };
  }
}

/** Marca ou desmarca um lembrete como feito hoje. `done` omitido alterna. */
export function setReminderDone(id, done, { now = new Date(), storage } = {}) {
  const current = getDoneToday({ now, storage });
  const has = current.ids.includes(id);
  const next = done ?? !has;
  const ids = next ? (has ? current.ids : [...current.ids, id]) : current.ids.filter((x) => x !== id);
  const value = { dayKey: current.dayKey, ids };
  const s = store(storage);
  if (s) {
    try {
      s.setItem(DAILY_REMINDERS_DONE_KEY, JSON.stringify(value));
    } catch {}
  }
  return value;
}

/**
 * Notificações recorrentes (iOS repete os gatilhos `on`): uma diária quando o lembrete é para todos os dias,
 * senão uma por dia da semana escolhido. Weekday do Capacitor: 1 = domingo.
 */
export function buildReminderNotifications(list = [], { body = '' } = {}) {
  const out = [];
  list.slice(0, MAX_REMINDERS).forEach((r, idx) => {
    const base = REMINDER_NOTIFICATION_ID_BASE + idx * 10;
    const common = { title: r.text, body, sound: 'default' };
    if (r.days.length === 7) {
      out.push({ ...common, id: base, schedule: { on: { hour: r.hour, minute: r.minute }, allowWhileIdle: true } });
      return;
    }
    for (const d of r.days) {
      out.push({ ...common, id: base + d + 1, schedule: { on: { weekday: d + 1, hour: r.hour, minute: r.minute }, allowWhileIdle: true } });
    }
  });
  return out;
}
