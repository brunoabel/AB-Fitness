/**
 * Resumo para os widgets do iOS (lógica pura, testável em node). A ponte nativa está em platform/nativeWidgets.js
 * e o formato espelha HomeWidgetSnapshot em ios/App/Shared/HomeWidgetSnapshot.swift.
 */
import { tr } from '../i18n/tr.js';
import { localDateKey } from './dateKey.js';
import { computeWeeklyRunProgress, getWeekStartTimestamp } from './runGoals.js';

/** Copo registado pelo botão de água do widget. */
export const WIDGET_GLASS_ML = 250;

/** Dias do plano no formato curto do widget (lógica pura). */
export function toWidgetDays(schedule = [], { minutesOf = () => 0 } = {}) {
  return (Array.isArray(schedule) ? schedule : [])
    .filter((d) => Number.isInteger(d?.dayId))
    .map((d) => {
      const exercises = Array.isArray(d.exercises) ? d.exercises : [];
      const rest = Boolean(d.isRestDay) || exercises.length === 0;
      return {
        dayId: d.dayId,
        title: String(d.title || d.name || '').slice(0, 60),
        subtitle: String(d.focus || d.badge || d.description || '').slice(0, 80),
        exercises: rest ? 0 : exercises.length,
        minutes: rest ? 0 : minutesOf(exercises),
        rest
      };
    });
}

/** Textos do widget no idioma atual da app. */
export function widgetLabels() {
  return {
    workoutToday: tr('widgets:workoutToday'),
    rest: tr('widgets:rest'),
    tomorrow: tr('widgets:tomorrow'),
    done: tr('widgets:done'),
    pending: tr('widgets:pending'),
    exercises: tr('widgets:exercises'),
    weekRun: tr('widgets:weekRun'),
    kmLeft: tr('widgets:kmLeft', { km: '{km}' }),
    goalReached: tr('widgets:goalReached'),
    water: tr('widgets:water'),
    streak: tr('widgets:streak'),
    day: tr('widgets:day'),
    days: tr('widgets:days'),
    goals: tr('widgets:goals'),
    workout: tr('widgets:workout'),
    reminders: tr('widgets:reminders'),
    remindersEmpty: tr('widgets:remindersEmpty'),
    remindersLocked: tr('widgets:remindersLocked'),
    remindersLockedHint: tr('widgets:remindersLockedHint')
  };
}

/**
 * Resumo completo para o App Group (lógica pura: recebe os dados já lidos).
 * O formato espelha HomeWidgetSnapshot em ios/App/Shared/HomeWidgetSnapshot.swift.
 */
export function buildWidgetSnapshot({
  now = new Date(),
  locale = 'pt-PT',
  week = [],
  nextWeek = [],
  doneToday = false,
  runsHistory = [],
  weeklyGoalKm = 10,
  waterConsumedMl = 0,
  waterTargetMl = 2500,
  streakDays = 0,
  streakSecured = false,
  labels = {},
  minutesOf,
  isPro = false,
  reminders = [],
  remindersDoneIds = []
} = {}) {
  const run = computeWeeklyRunProgress(runsHistory, weeklyGoalKm, now);
  const dayKey = localDateKey(now);
  return {
    v: 1,
    locale,
    dayKey,
    weekStart: localDateKey(new Date(getWeekStartTimestamp(now))),
    glassMl: WIDGET_GLASS_ML,
    week: toWidgetDays(week, { minutesOf }),
    nextWeek: toWidgetDays(nextWeek, { minutesOf }),
    doneToday: Boolean(doneToday),
    run: { weekKm: run.weekKm, goalKm: run.goalKm, runs: run.weekRuns },
    water: { consumedMl: Math.max(0, Math.round(waterConsumedMl)), targetMl: Math.max(1, Math.round(waterTargetMl)) },
    waterDayKey: dayKey,
    streak: { days: Math.max(0, Math.round(streakDays) || 0), secured: Boolean(streakSecured) },
    isPro: Boolean(isPro),
    // Sem PRO o widget só mostra o convite: os textos dos lembretes não saem da app
    reminders: isPro
      ? reminders.map((r) => ({ id: r.id, text: r.text, hour: r.hour, minute: r.minute, days: r.days }))
      : [],
    remindersDone: { dayKey, ids: isPro ? remindersDoneIds.map(String) : [] },
    labels
  };
}
