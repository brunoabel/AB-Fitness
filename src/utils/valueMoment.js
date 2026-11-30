/**
 * Paywall no momento de valor: quando o plano deteta fadiga (sinais de deload ou ACWR alto) e o atleta
 * não tem o mesociclo (PRO), mostra o que o PRO faria agora. "Agora não" esconde durante 7 dias.
 */
export const VALUE_PAYWALL_KEY = 'ab_value_paywall_dismissed_v1';
const SNOOZE_MS = 7 * 86400000;

const defaultStorage = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

export function isValuePaywallSnoozed(now = Date.now(), storage = defaultStorage()) {
  const at = Number(storage?.getItem(VALUE_PAYWALL_KEY)) || 0;
  return at > 0 && now - at < SNOOZE_MS;
}

export function snoozeValuePaywall(now = Date.now(), storage = defaultStorage()) {
  try {
    storage?.setItem(VALUE_PAYWALL_KEY, String(now));
  } catch {}
}

/**
 * @returns {{ show: boolean, signals: string[] }} motivos legíveis ("o 1RM estimado caiu", "carga semanal muito acima do habitual")
 */
export function valueMomentPaywall({ hasAccount = false, canUseMesocycle = true, deloadAdvice = null, acwr = null, snoozed = false } = {}) {
  if (!hasAccount || canUseMesocycle || snoozed) return { show: false, signals: [] };
  const signals = [];
  if (deloadAdvice?.recommend) {
    for (const s of deloadAdvice.signals || []) if (s?.label) signals.push(s.label);
  }
  if (acwr?.ready && acwr.status === 'high_risk') signals.push('carga semanal muito acima do habitual');
  return { show: signals.length > 0, signals };
}
