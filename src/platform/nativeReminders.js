import { isNativeApp } from './native.js';
import {
  getHydrationPrefs,
  getHydrationToday,
  computeDailyWaterTargetMl,
  syncHydrationReminders
} from '../utils/hydration.js';
import {
  getStreakReminderPrefs,
  buildStreakNotificationsPlan,
  shouldShowStreakLiveActivity,
  getNextMidnightMs
} from '../utils/streakNotifications.js';
import { syncNativeStreakReminders, cancelStreakReminders, syncNativeDailyReminders } from './nativeNotifications.js';
import { getReminders } from '../utils/dailyReminders.js';
import { tr } from '../i18n/tr.js';
import { syncStreakLiveActivity, endStreakLiveActivity } from './nativeLiveActivity.js';
import { getLocalFitnessProfile } from '../services/fitnessProfileService.js';
import { getCompletedDays, getRunsHistory } from '../utils/storage.js';
import { getLocalCustomPlan } from '../services/workoutService.js';
import { WEEKLY_SCHEDULE } from '../data/workouts.js';
import { computeStreak } from '../utils/streak.js';
import { getShieldedDays, shieldStatus } from '../utils/streakShield.js';
import { readWeekReschedule, applyWeekReschedule } from '../utils/weekReschedule.js';

export async function syncAppHydrationReminders({ fullName = '', now = new Date() } = {}) {
  if (!isNativeApp()) return 0;
  const prefs = getHydrationPrefs();
  if (!prefs.enabled) return 0;
  const profile = getLocalFitnessProfile();
  const targetMl = Number.isFinite(prefs.customTargetMl) && prefs.customTargetMl >= 1000
    ? prefs.customTargetMl
    : computeDailyWaterTargetMl(profile?.weightKg, profile?.primaryGoal);
  const log = getHydrationToday({ today: now });
  return syncHydrationReminders(prefs, {
    consumedMl: log.consumedMl,
    targetMl,
    fullName,
    now
  });
}

export async function syncAppStreakState({ isPro = false, now = new Date() } = {}) {
  if (!isNativeApp()) return { scheduled: 0, liveActivity: false };
  const streakPrefs = getStreakReminderPrefs();
  if (!streakPrefs.enabled) {
    await cancelStreakReminders();
    endStreakLiveActivity({ immediate: true });
    return { scheduled: 0, liveActivity: false };
  }

  const completedDays = getCompletedDays();
  const runsHistory = getRunsHistory();
  const baseSchedule = getLocalCustomPlan() || WEEKLY_SCHEDULE;
  const schedule = applyWeekReschedule(baseSchedule, readWeekReschedule(now).moves);
  const streak = computeStreak(completedDays, schedule, runsHistory, now);
  const shield = shieldStatus({
    shieldedDays: getShieldedDays(),
    canShield: Boolean(isPro),
    today: now
  });

  const plan = buildStreakNotificationsPlan({
    now,
    enabled: streakPrefs.enabled,
    streak,
    schedule,
    completedDays,
    runsHistory,
    shieldAvailable: shield.availableThisWeek
  });
  const scheduled = await syncNativeStreakReminders(plan);

  const showLive = shouldShowStreakLiveActivity({
    now,
    enabled: streakPrefs.enabled,
    streak,
    schedule,
    completedDays,
    runsHistory
  });
  let liveActivity = false;
  if (showLive) {
    liveActivity = syncStreakLiveActivity({
      midnightAt: getNextMidnightMs(now),
      streakDays: streak
    });
  } else {
    endStreakLiveActivity({ immediate: true });
  }

  return { scheduled, liveActivity };
}

/** Lembretes diários com texto livre (PRO): reagenda as notificações recorrentes. */
export async function syncAppDailyReminders({ hasPro = false } = {}) {
  if (!isNativeApp()) return 0;
  return syncNativeDailyReminders({
    reminders: getReminders(),
    hasPro,
    body: tr('reminders:notificationBody')
  });
}
