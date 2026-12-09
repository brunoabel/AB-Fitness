/**
 * Widgets do ecrã inicial e do ecrã bloqueado (iOS, WidgetKit).
 * A app grava um resumo já traduzido no App Group (plugin HomeWidgets) e os widgets só o leem:
 * treino da semana inteira (o widget escolhe o dia sozinho à meia-noite), km da semana, água e sequência.
 * Os botões do widget (iOS 17: água e lembretes feitos, só PRO) ficam pendentes no App Group até a app abrir.
 * Na web é um no-op.
 */
import { registerPlugin } from '@capacitor/core';
import { isNativeApp } from './native.js';
import { currentLocale } from '../i18n/tr.js';
import { localDateKey } from '../utils/dateKey.js';
import { buildWidgetSnapshot, widgetLabels } from '../utils/widgetSnapshot.js';
import { getHydrationPrefs, getHydrationToday, computeDailyWaterTargetMl, addWaterToday, HYDRATION_UPDATED_EVENT } from '../utils/hydration.js';
import { getCompletedDays, getRunsHistory } from '../utils/storage.js';
import { getLocalFitnessProfile } from '../services/fitnessProfileService.js';
import { getLocalCustomPlan } from '../services/workoutService.js';
import { WEEKLY_SCHEDULE } from '../data/workouts.js';
import { computeStreak, streakTodayState } from '../utils/streak.js';
import { hasTrainedToday } from '../utils/streakNotifications.js';
import { readWeekReschedule, applyWeekReschedule } from '../utils/weekReschedule.js';
import { WEEKLY_GOAL_PREF_KEY } from '../components/running/runPrefs.js';
import { sessionMinutes, SETUP_MIN_PER_EXERCISE } from '../engine/volume.js';
import { getReminders, getDoneToday, setReminderDone, DAILY_REMINDERS_EVENT } from '../utils/dailyReminders.js';

let widgetsPlugin = null;
function getPlugin() {
  return widgetsPlugin || (widgetsPlugin = registerPlugin('HomeWidgets'));
}

/** Mesmo cálculo de duração do cartão do treino no Início (WeeklyDashboard). */
function estimateMinutes(exercises) {
  if (!Array.isArray(exercises) || !exercises.length) return 0;
  try {
    const min = sessionMinutes(exercises) + SETUP_MIN_PER_EXERCISE * exercises.length;
    return min > 0 ? Math.max(10, Math.round(min / 5) * 5) : 0;
  } catch {
    return 0;
  }
}

function readWeeklyGoalKm() {
  try {
    const saved = Number(localStorage.getItem(WEEKLY_GOAL_PREF_KEY));
    return saved > 0 ? saved : 10;
  } catch {
    return 10;
  }
}

function readWaterTargetMl() {
  const prefs = getHydrationPrefs();
  if (Number.isFinite(prefs.customTargetMl) && prefs.customTargetMl >= 1000) return prefs.customTargetMl;
  const profile = getLocalFitnessProfile();
  return computeDailyWaterTargetMl(profile?.weightKg, profile?.primaryGoal);
}

/**
 * Aplica o que se tocou nos widgets com a app fechada: copos de água e lembretes marcados como feitos.
 * Só conta o que foi feito hoje. Devolve { waterMl, reminders }.
 */
export async function applyWidgetPending({ now = new Date() } = {}) {
  const out = { waterMl: 0, reminders: 0 };
  if (!isNativeApp()) return out;
  const today = localDateKey(now);
  try {
    const { ml = 0, dayKey } = (await getPlugin().consumePendingWater()) || {};
    if (ml > 0 && dayKey === today) {
      addWaterToday(ml, { today: now });
      out.waterMl = ml;
      window.dispatchEvent(new CustomEvent(HYDRATION_UPDATED_EVENT));
    }
  } catch {}
  try {
    const { ops = [] } = (await getPlugin().consumePendingReminders()) || {};
    for (const op of Array.isArray(ops) ? ops : []) {
      if (op?.dayKey !== today || !op.id) continue;
      setReminderDone(String(op.id), Boolean(op.done), { now });
      out.reminders += 1;
    }
    if (out.reminders) window.dispatchEvent(new CustomEvent(DAILY_REMINDERS_EVENT));
  } catch {}
  return out;
}

/** Grava o resumo atual no App Group e redesenha os widgets. */
export async function syncHomeWidgets({ now = new Date(), hasPro = false } = {}) {
  if (!isNativeApp()) return false;
  try {
    const completedDays = getCompletedDays();
    const runsHistory = getRunsHistory();
    const baseSchedule = getLocalCustomPlan() || WEEKLY_SCHEDULE;
    const week = applyWeekReschedule(baseSchedule, readWeekReschedule(now).moves);
    const snapshot = buildWidgetSnapshot({
      now,
      locale: currentLocale(),
      week,
      nextWeek: baseSchedule,
      doneToday: hasTrainedToday({ completedDays, runsHistory, now }),
      runsHistory,
      weeklyGoalKm: readWeeklyGoalKm(),
      waterConsumedMl: getHydrationToday({ today: now }).consumedMl,
      waterTargetMl: readWaterTargetMl(),
      streakDays: computeStreak(completedDays, week, runsHistory, now),
      streakSecured: streakTodayState(completedDays, week, runsHistory, now) !== 'pending',
      labels: widgetLabels(),
      minutesOf: estimateMinutes,
      isPro: hasPro,
      reminders: getReminders(),
      remindersDoneIds: getDoneToday({ now }).ids
    });
    const res = await getPlugin().update({ snapshot: JSON.stringify(snapshot) });
    return Boolean(res?.saved);
  } catch {
    return false;
  }
}
