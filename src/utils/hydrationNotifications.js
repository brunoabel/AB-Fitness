export function formatLiters(ml) {
  const safe = Math.max(0, Number(ml) || 0);
  return `${(safe / 1000).toFixed(2).replace('.', ',')} L`;
}

export const HYDRATION_NOTIFICATION_ID_BASE = 2001;
export const HYDRATION_NOTIFICATION_MAX_SLOTS = 20;
export const HYDRATION_TOMORROW_NOTIFICATION_ID = 2020;

const MIN_LEAD_MS = 60_000;

/**
 * Extrai o primeiro nome legível a partir do nome completo da conta/perfil.
 * Devolve string vazia para valores vazios, emails ou o rótulo genérico de convidado.
 */
export function extractFirstName(fullName) {
  if (typeof fullName !== 'string') return '';
  const trimmed = fullName.trim();
  if (!trimmed || trimmed.includes('@')) return '';
  if (trimmed.toLowerCase() === 'atleta convidado') return '';
  const first = trimmed.split(/\s+/)[0] || '';
  return first.replace(/[^\p{L}\p{N}-]/gu, '').slice(0, 24);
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

function formatRemainingAmount(ml) {
  const safe = Math.max(0, Math.round(Number(ml) || 0));
  if (safe < 1000) return `${safe} ml`;
  return formatLiters(safe);
}

/** Constrói o texto personalizado de hidratação em pt-PT (sem travessões nem emojis). */
export function buildHydrationReminderBody({ firstName = '', remainingMl = 0, targetMl = 2500 } = {}) {
  const namePrefix = firstName ? `${firstName}, ` : '';
  const safeRemaining = Math.max(0, Math.round(Number(remainingMl) || 0));

  if (safeRemaining > 0 && safeRemaining < 300) {
    return namePrefix
      ? `${namePrefix}só mais um copo para fechares a meta de hoje.`
      : 'Só mais um copo para fechares a meta de hoje.';
  }

  const remainingLabel = formatRemainingAmount(safeRemaining);
  const targetLabel = formatLiters(targetMl);
  return namePrefix
    ? `${namePrefix}faltam ${remainingLabel} para a tua meta de ${targetLabel}. Um copo agora e ficas quase lá.`
    : `Faltam ${remainingLabel} para a tua meta de ${targetLabel}. Um copo agora e ficas quase lá.`;
}

/**
 * Gera a lista de notificações únicas (schedule.at, sem repeats) para hoje e o primeiro
 * horário da manhã seguinte. Se a meta de hoje já foi cumprida, agenda apenas a manhã seguinte.
 * @returns {Array<{ id: number, at: Date, title: string, body: string }>}
 */
export function buildHydrationNotificationsPlan({
  prefs,
  consumedMl = 0,
  targetMl = 2500,
  fullName = '',
  now = new Date()
} = {}) {
  const slots = buildHydrationDailySlots(prefs);
  if (slots.length === 0) return [];

  const firstName = extractFirstName(fullName);
  const safeTarget = Math.max(1000, Math.round(Number(targetMl) || 2500));
  const safeConsumed = Math.max(0, Math.round(Number(consumedMl) || 0));
  const remainingMl = Math.max(0, safeTarget - safeConsumed);
  const nowMs = now.getTime();
  const list = [];

  if (remainingMl > 0) {
    const bodyToday = buildHydrationReminderBody({
      firstName,
      remainingMl,
      targetMl: safeTarget
    });
    const maxTodaySlots = Math.min(slots.length, HYDRATION_NOTIFICATION_MAX_SLOTS - 1);
    for (let i = 0; i < maxTodaySlots; i += 1) {
      const slot = slots[i];
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), slot.hour, slot.minute, 0, 0);
      if (at.getTime() > nowMs + MIN_LEAD_MS) {
        list.push({
          id: HYDRATION_NOTIFICATION_ID_BASE + i,
          at,
          title: 'Hora de beber água',
          body: bodyToday
        });
      }
    }
  }

  // Primeiro horário de amanhã de manhã para quem não abre a app no dia seguinte
  const firstTomorrowSlot = slots[0];
  const tomorrowAt = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    firstTomorrowSlot.hour,
    firstTomorrowSlot.minute,
    0,
    0
  );
  list.push({
    id: HYDRATION_TOMORROW_NOTIFICATION_ID,
    at: tomorrowAt,
    title: 'Bom dia, hidratação',
    body: buildHydrationReminderBody({
      firstName,
      remainingMl: safeTarget,
      targetMl: safeTarget
    })
  });

  return list;
}
