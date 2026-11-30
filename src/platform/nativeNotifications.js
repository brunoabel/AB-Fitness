/**
 * Notificações locais nativas (iOS / Android via @capacitor/local-notifications).
 * Na web nunca importa o plugin e devolve resultados no-op seguros.
 */
import { isNativeApp } from './native.js';

export const REST_TIMER_NOTIFICATION_ID = 1001;
export const HYDRATION_NOTIFICATION_ID_BASE = 2001;
export const HYDRATION_NOTIFICATION_MAX_SLOTS = 20;

let localNotifModule = null;
let restPermRequested = false;

function loadLocalNotifications() {
  return localNotifModule || (localNotifModule = import('@capacitor/local-notifications'));
}

function mapCapPermission(display) {
  if (display === 'granted') return 'granted';
  if (display === 'denied') return 'denied';
  return 'default';
}

function formatLitersLabel(ml) {
  const safe = Math.max(0, Number(ml) || 0);
  return `${(safe / 1000).toFixed(2).replace('.', ',')} L`;
}

/**
 * Gera os horários diários ({ hour, minute }) para lembretes de hidratação.
 * Função pura e testável; respeita o teto de slots para ficar abaixo do limite de 64 pendentes do iOS.
 */
export function buildHydrationDailySlots(prefs) {
  if (!prefs?.enabled) return [];
  const intervalMinutes = Math.max(30, Math.round(Number(prefs.intervalMinutes) || 120));
  const startHour = Math.min(23, Math.max(0, Math.floor(Number.isFinite(prefs.startHour) ? prefs.startHour : 8)));
  const endHour = Math.min(24, Math.max(startHour + 1, Math.floor(Number.isFinite(prefs.endHour) ? prefs.endHour : 21)));

  const slots = [];
  for (let m = startHour * 60; m < endHour * 60 && slots.length < HYDRATION_NOTIFICATION_MAX_SLOTS; m += intervalMinutes) {
    slots.push({ hour: Math.floor(m / 60), minute: m % 60 });
  }
  return slots;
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

export async function syncNativeHydrationReminders(prefs, targetMl = 0) {
  if (!isNativeApp()) return 0;
  try {
    const { LocalNotifications } = await loadLocalNotifications();
    const pending = await LocalNotifications.getPending().catch(() => ({ notifications: [] }));
    const maxId = HYDRATION_NOTIFICATION_ID_BASE + HYDRATION_NOTIFICATION_MAX_SLOTS - 1;
    const toCancel = (pending?.notifications || [])
      .filter((n) => n.id >= HYDRATION_NOTIFICATION_ID_BASE && n.id <= maxId)
      .map((n) => ({ id: n.id }));

    if (toCancel.length > 0) {
      await LocalNotifications.cancel({ notifications: toCancel }).catch(() => {});
    }

    if (!prefs?.enabled) return 0;

    const perm = mapCapPermission((await LocalNotifications.checkPermissions())?.display);
    if (perm !== 'granted') return 0;

    const slots = buildHydrationDailySlots(prefs);
    if (slots.length === 0) return 0;

    const body = targetMl > 0
      ? `Mantém-te hidratado — meta diária de ${formatLitersLabel(targetMl)}.`
      : 'Hora de beber um copo de água.';

    await LocalNotifications.schedule({
      notifications: slots.map((slot, idx) => ({
        id: HYDRATION_NOTIFICATION_ID_BASE + idx,
        title: 'Hora de beber água',
        body,
        schedule: {
          on: { hour: slot.hour, minute: slot.minute },
          repeats: true,
          allowWhileIdle: true
        },
        sound: 'default'
      }))
    });
    return slots.length;
  } catch {
    return 0;
  }
}
