/**
 * Notificações locais nativas (iOS / Android via @capacitor/local-notifications).
 * Na web nunca importa o plugin e devolve resultados no-op seguros.
 */
import { isNativeApp } from './native.js';
import {
  buildHydrationDailySlots,
  buildHydrationNotificationsPlan,
  HYDRATION_NOTIFICATION_ID_BASE,
  HYDRATION_NOTIFICATION_MAX_SLOTS
} from '../utils/hydrationNotifications.js';
import { STREAK_NOTIFICATION_IDS } from '../utils/streakNotifications.js';
import { ALL_REMINDER_NOTIFICATION_IDS, buildReminderNotifications } from '../utils/dailyReminders.js';

export const REST_TIMER_NOTIFICATION_ID = 1001;
export { HYDRATION_NOTIFICATION_ID_BASE, HYDRATION_NOTIFICATION_MAX_SLOTS, STREAK_NOTIFICATION_IDS };
export { buildHydrationDailySlots };

const POST_WORKOUT_PERM_REQUESTED_KEY = 'ab_notif_perm_requested_after_workout_v1';
const ALL_HYDRATION_NOTIFICATION_IDS = Array.from(
  { length: HYDRATION_NOTIFICATION_MAX_SLOTS },
  (_, idx) => HYDRATION_NOTIFICATION_ID_BASE + idx
);

let localNotifModule = null;
let restPermRequested = false;
let hydrationSyncSeq = 0;
let hydrationSyncChain = Promise.resolve(0);

function loadLocalNotifications() {
  return localNotifModule || (localNotifModule = import('@capacitor/local-notifications'));
}

function mapCapPermission(display) {
  if (display === 'granted') return 'granted';
  if (display === 'denied') return 'denied';
  return 'default';
}

export async function ensureNativeNotificationPermission() {
  if (!isNativeApp()) return 'unsupported';
  try {
    const { LocalNotifications } = await loadLocalNotifications();
    const current = mapCapPermission((await LocalNotifications.checkPermissions())?.display);
    if (current === 'granted' || current === 'denied') return current;
    const requested = await LocalNotifications.requestPermissions();
    return mapCapPermission(requested?.display);
  } catch {
    return 'denied';
  }
}

export async function scheduleRestEndNotification({ endAt, exerciseName, nextSetInfo } = {}) {
  if (!isNativeApp()) return false;
  try {
    const { LocalNotifications } = await loadLocalNotifications();
    await LocalNotifications.cancel({ notifications: [{ id: REST_TIMER_NOTIFICATION_ID }] }).catch(() => {});

    if (!endAt || endAt <= Date.now() + 1500) return false;

    let perm = mapCapPermission((await LocalNotifications.checkPermissions())?.display);
    if (perm === 'default' && !restPermRequested) {
      restPermRequested = true;
      perm = await ensureNativeNotificationPermission();
    }
    if (perm !== 'granted') return false;

    const body = nextSetInfo
      ? nextSetInfo
      : exerciseName
        ? `Próxima série: ${exerciseName}`
        : 'Hora da próxima série.';

    await LocalNotifications.schedule({
      notifications: [
        {
          id: REST_TIMER_NOTIFICATION_ID,
          title: 'Descanso concluído',
          body,
          schedule: { at: new Date(endAt), allowWhileIdle: true },
          sound: 'default',
          // Com a app aberta o RestTimer já toca o som e a voz: no iOS a notificação só aparece em segundo plano
          silent: true
        }
      ]
    });
    return true;
  } catch {
    return false;
  }
}

export const TRIAL_REMINDER_NOTIFICATION_ID = 1101;

/**
 * Aviso antes de o teste grátis da App Store acabar (2 dias antes, às 10 h). Pede permissão se ainda não houver.
 * A confiança é um diferencial: ninguém deve ser cobrado sem aviso.
 */
export async function scheduleTrialReminder({ trialDays = 0, priceString = '', now = new Date() } = {}) {
  if (!isNativeApp() || !(trialDays > 2)) return false;
  try {
    const { LocalNotifications } = await loadLocalNotifications();
    const perm = await ensureNativeNotificationPermission();
    if (perm !== 'granted') return false;
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + trialDays - 2, 10, 0, 0);
    await LocalNotifications.cancel({ notifications: [{ id: TRIAL_REMINDER_NOTIFICATION_ID }] }).catch(() => {});
    await LocalNotifications.schedule({
      notifications: [
        {
          id: TRIAL_REMINDER_NOTIFICATION_ID,
          title: 'O teu teste PRO termina daqui a 2 dias',
          body: priceString
            ? `Depois passa a ${priceString} por ano. Se não quiseres continuar, cancela nas Definições da conta Apple.`
            : 'Se não quiseres continuar, cancela nas Definições da conta Apple.',
          schedule: { at, allowWhileIdle: true },
          sound: 'default'
        }
      ]
    });
    return true;
  } catch {
    return false;
  }
}

export async function cancelRestEndNotification() {
  if (!isNativeApp()) return false;
  try {
    const { LocalNotifications } = await loadLocalNotifications();
    await LocalNotifications.cancel({ notifications: [{ id: REST_TIMER_NOTIFICATION_ID }] });
    return true;
  } catch {
    return false;
  }
}

export function syncNativeHydrationReminders(prefs, targetOrOptions = 0) {
  if (!isNativeApp()) return Promise.resolve(0);
  const seq = ++hydrationSyncSeq;
  hydrationSyncChain = hydrationSyncChain
    .catch(() => 0)
    .then(async () => {
      if (seq !== hydrationSyncSeq) return 0;
      try {
        const { LocalNotifications } = await loadLocalNotifications();
        if (seq !== hydrationSyncSeq) return 0;

        await LocalNotifications.cancel({
          notifications: ALL_HYDRATION_NOTIFICATION_IDS.map((id) => ({ id }))
        }).catch(() => {});

        const delivered = await LocalNotifications.getDeliveredNotifications().catch(() => ({ notifications: [] }));
        const maxId = HYDRATION_NOTIFICATION_ID_BASE + HYDRATION_NOTIFICATION_MAX_SLOTS - 1;
        const staleDelivered = (delivered?.notifications || []).filter((n) => {
          const id = Number(n?.id);
          return id >= HYDRATION_NOTIFICATION_ID_BASE && id <= maxId;
        });
        if (staleDelivered.length > 0) {
          await LocalNotifications.removeDeliveredNotifications({ notifications: staleDelivered }).catch(() => {});
        }

        if (!prefs?.enabled || seq !== hydrationSyncSeq) return 0;

        const perm = mapCapPermission((await LocalNotifications.checkPermissions())?.display);
        if (perm !== 'granted' || seq !== hydrationSyncSeq) return 0;

        const opts = typeof targetOrOptions === 'object' && targetOrOptions !== null
          ? targetOrOptions
          : { targetMl: Number(targetOrOptions) || 0 };

        const plan = buildHydrationNotificationsPlan({
          prefs,
          consumedMl: opts.consumedMl ?? 0,
          targetMl: opts.targetMl ?? 2500,
          fullName: opts.fullName ?? '',
          now: opts.now ?? new Date()
        });
        if (plan.length === 0 || seq !== hydrationSyncSeq) return 0;

        await LocalNotifications.schedule({
          notifications: plan.map((item) => ({
            id: item.id,
            title: item.title,
            body: item.body,
            schedule: {
              at: item.at,
              allowWhileIdle: true
            },
            sound: 'default'
          }))
        });
        return plan.length;
      } catch {
        return 0;
      }
    });
  return hydrationSyncChain;
}

export async function cancelStreakReminders() {
  if (!isNativeApp()) return false;
  try {
    const { LocalNotifications } = await loadLocalNotifications();
    await LocalNotifications.cancel({
      notifications: STREAK_NOTIFICATION_IDS.map((id) => ({ id }))
    });
    return true;
  } catch {
    return false;
  }
}

export async function syncNativeStreakReminders(plan = []) {
  if (!isNativeApp()) return 0;
  try {
    const { LocalNotifications } = await loadLocalNotifications();
    await LocalNotifications.cancel({
      notifications: STREAK_NOTIFICATION_IDS.map((id) => ({ id }))
    }).catch(() => {});

    if (!Array.isArray(plan) || plan.length === 0) return 0;

    const perm = mapCapPermission((await LocalNotifications.checkPermissions())?.display);
    if (perm !== 'granted') return 0;

    const nowMs = Date.now();
    const valid = plan.filter((item) => item?.at instanceof Date && item.at.getTime() > nowMs + 1500);
    if (valid.length === 0) return 0;

    await LocalNotifications.schedule({
      notifications: valid.map((item) => ({
        id: item.id,
        title: item.title,
        body: item.body,
        schedule: {
          at: item.at,
          allowWhileIdle: true
        },
        sound: 'default'
      }))
    });
    return valid.length;
  } catch {
    return 0;
  }
}

/**
 * Pede permissão de notificações na altura certa (ao concluir o primeiro treino), nunca no arranque.
 */
export async function requestNotificationPermissionAfterFirstWorkout() {
  if (!isNativeApp()) return 'unsupported';
  try {
    if (localStorage.getItem(POST_WORKOUT_PERM_REQUESTED_KEY) === 'true') return 'already_requested';
    localStorage.setItem(POST_WORKOUT_PERM_REQUESTED_KEY, 'true');
  } catch {}
  return ensureNativeNotificationPermission();
}

/**
 * Lembretes diários com texto livre (PRO). Cancela sempre os antigos; sem PRO ou sem permissão não agenda nada,
 * mas os lembretes continuam guardados para quando o PRO voltar.
 */
export async function syncNativeDailyReminders({ reminders = [], hasPro = false, body = '' } = {}) {
  if (!isNativeApp()) return 0;
  try {
    const { LocalNotifications } = await loadLocalNotifications();
    await LocalNotifications.cancel({
      notifications: ALL_REMINDER_NOTIFICATION_IDS.map((id) => ({ id }))
    }).catch(() => {});
    if (!hasPro || !reminders.length) return 0;
    const perm = mapCapPermission((await LocalNotifications.checkPermissions())?.display);
    if (perm !== 'granted') return 0;
    const notifications = buildReminderNotifications(reminders, { body });
    if (!notifications.length) return 0;
    await LocalNotifications.schedule({ notifications });
    return notifications.length;
  } catch {
    return 0;
  }
}
