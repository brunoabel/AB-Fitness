/**
 * Paywall no momento de valor: quando o plano deteta fadiga (sinais de deload ou ACWR alto) e o atleta
 * não tem o mesociclo (PRO), mostra o que o PRO faria agora. "Agora não" esconde durante 7 dias.
 */
import { isTriggerSnoozed, snoozeTrigger } from './paywallCadence.js';
import { tr } from '../i18n/tr.js';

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
  // Compatível com a chave antiga: quem disse "Agora não" antes da cadência nova continua em silêncio
  const legacy = Number(storage?.getItem(VALUE_PAYWALL_KEY)) || 0;
  if (legacy > 0 && now - legacy < SNOOZE_MS) return true;
  return isTriggerSnoozed('plan_adjusted', now, storage);
}

export function snoozeValuePaywall(now = Date.now(), storage = defaultStorage()) {
  snoozeTrigger('plan_adjusted', now, storage);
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
  if (acwr?.ready && acwr.status === 'high_risk') signals.push(tr('system:valueMoment.load'));
  return { show: signals.length > 0, signals };
}
