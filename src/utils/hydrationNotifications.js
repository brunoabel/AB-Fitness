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

function formatAmount(ml) {
  const safe = Math.max(0, Math.round(Number(ml) || 0));
  if (safe < 1000) return `${safe} ml`;
  return formatLiters(safe);
}

function withNamePrefix(firstName, sentence) {
  if (firstName) {
    return `${firstName}, ${sentence.charAt(0).toLowerCase()}${sentence.slice(1)}`;
  }
  return `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}`;
}

/** Constrói o texto personalizado de hidratação em pt-PT (sem travessões nem emojis). */
export function buildHydrationReminderBody({
  firstName = '',
  remainingMl = 0,
  targetMl = 2500,
  consumedMl = null,
  slotIndex = 0,
  isTomorrow = false
} = {}) {
  const safeTarget = Math.max(1000, Math.round(Number(targetMl) || 2500));
  const safeRemaining = Math.max(0, Math.round(Number(remainingMl) || 0));
  const safeConsumed = consumedMl != null && Number.isFinite(Number(consumedMl))
    ? Math.max(0, Math.round(Number(consumedMl)))
    : Math.max(0, safeTarget - safeRemaining);

  const targetLabel = formatLiters(safeTarget);
  const remainingLabel = formatAmount(safeRemaining);
  const consumedLabel = formatAmount(safeConsumed);
  const variant = Math.abs(Math.floor(Number(slotIndex) || 0)) % 2;

  if (isTomorrow) {
    return withNamePrefix(
      firstName,
      `Bom dia. Nova meta de ${targetLabel} hoje, começa com um copo de água.`
    );
  }

  if (safeRemaining > 0 && safeRemaining < 300) {
    return withNamePrefix(
      firstName,
      `Só mais um copo (${remainingLabel}) para fechares a meta de hoje.`
    );
  }

  if (safeConsumed === 0) {
    return variant === 0
      ? withNamePrefix(firstName, `Ainda não registaste água hoje. Começa com um copo rumo aos ${targetLabel}.`)
      : withNamePrefix(firstName, `A tua meta de hoje é ${targetLabel}. Bebe um copo agora para arrancar.`);
  }

  const progress = safeConsumed / safeTarget;
  if (progress < 0.45) {
    return variant === 0
      ? withNamePrefix(firstName, `Já levas ${consumedLabel} de ${targetLabel}. Bebe mais um copo para manter o ritmo.`)
      : withNamePrefix(firstName, `Já vais em ${consumedLabel} hoje. Mais um copo para avançar rumo aos ${targetLabel}.`);
  }

  if (progress < 0.75) {
    return variant === 0
      ? withNamePrefix(firstName, `Já vais a meio caminho (${consumedLabel} de ${targetLabel}). Faltam ${remainingLabel} para a meta.`)
      : withNamePrefix(firstName, `Bom ritmo: ${consumedLabel} bebidos hoje. Mais um copo para aproximar os ${targetLabel}.`);
  }

  return variant === 0
    ? withNamePrefix(firstName, `Estás na reta final: faltam ${remainingLabel} para fechares os ${targetLabel}.`)
    : withNamePrefix(firstName, `Quase lá: já levas ${consumedLabel} e faltam apenas ${remainingLabel} para a meta.`);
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
    const maxTodaySlots = Math.min(slots.length, HYDRATION_NOTIFICATION_MAX_SLOTS - 1);
    let futureIdx = 0;
    for (let i = 0; i < maxTodaySlots; i += 1) {
      const slot = slots[i];
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), slot.hour, slot.minute, 0, 0);
      if (at.getTime() > nowMs + MIN_LEAD_MS) {
        list.push({
          id: HYDRATION_NOTIFICATION_ID_BASE + i,
          at,
          title: 'Hora de beber água',
          body: buildHydrationReminderBody({
            firstName,
            remainingMl,
            consumedMl: safeConsumed,
            targetMl: safeTarget,
            slotIndex: futureIdx
          })
        });
        futureIdx += 1;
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
      consumedMl: 0,
      targetMl: safeTarget,
      isTomorrow: true
    })
  });

  return list;
}
