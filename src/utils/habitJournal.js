/**
 * Diário de hábitos (registo grátis; leitura do efeito no treino é PRO): etiquetas do dia (álcool, stress, sono curto,
 * viagem) cruzadas com a prontidão do mesmo dia. O efeito só aparece com 4 semanas de diário e dias suficientes
 * com e sem cada etiqueta. Correlação, não causa: o texto diz "nos dias com", nunca "por causa de".
 */
import { localDateKey } from './dateKey.js';
import { tr } from '../i18n/tr.js';

export const HABIT_KEY = 'ab_habit_journal_v1';
export const HABIT_TAGS = [
  { id: 'alcohol', label: tr('system:habits.alcohol') },
  { id: 'stress', label: tr('system:habits.stress') },
  { id: 'short_sleep', label: tr('system:habits.sleep') },
  { id: 'travel', label: tr('system:habits.travel') }
];
const MAX_DAYS = 120;

const defaultStorage = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

export function getHabitJournal(storage = defaultStorage()) {
  try {
    const raw = storage?.getItem(HABIT_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/** Guarda as etiquetas de hoje (lista vazia = dia sem etiquetas, também conta como registo). */
export function saveHabitsToday(tags, now = new Date(), storage = defaultStorage()) {
  const valid = (Array.isArray(tags) ? tags : []).filter((t) => HABIT_TAGS.some((h) => h.id === t));
  const journal = { ...getHabitJournal(storage), [localDateKey(now)]: valid };
  const keys = Object.keys(journal).sort().slice(-MAX_DAYS);
  const trimmed = Object.fromEntries(keys.map((k) => [k, journal[k]]));
  try {
    storage?.setItem(HABIT_KEY, JSON.stringify(trimmed));
  } catch {}
  return trimmed;
}

export function habitsToday(now = new Date(), storage = defaultStorage()) {
  return getHabitJournal(storage)[localDateKey(now)] || null;
}

/**
 * Efeito de cada etiqueta na prontidão: [{ tag, label, delta, withDays, withoutDays }] por |delta| decrescente.
 * `readinessLog`: [{ date, score }]. Exige 28 dias de diário, 3 dias com e 3 sem a etiqueta e |delta| >= 5.
 */
export function habitImpact(journal = {}, readinessLog = []) {
  const days = Object.keys(journal || {}).sort();
  if (days.length < 28) return [];
  const score = new Map((Array.isArray(readinessLog) ? readinessLog : []).map((r) => [r.date, r.score]));
  const out = [];
  for (const tag of HABIT_TAGS) {
    const withS = [];
    const withoutS = [];
    for (const d of days) {
      const s = score.get(d);
      if (!Number.isFinite(s)) continue;
      (journal[d].includes(tag.id) ? withS : withoutS).push(s);
    }
    if (withS.length < 3 || withoutS.length < 3) continue;
    const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    const delta = Math.round(avg(withS) - avg(withoutS));
    if (Math.abs(delta) >= 5) out.push({ tag: tag.id, label: tag.label, delta, withDays: withS.length, withoutDays: withoutS.length });
  }
  return out.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}

export function habitInsightLine(impact) {
  if (!impact) return '';
  const label = impact.label.toLowerCase();
  return impact.delta < 0
    ? tr('system:habits.below', { a: label, b: Math.abs(impact.delta) })
    : tr('system:habits.above', { a: label, b: impact.delta });
}
