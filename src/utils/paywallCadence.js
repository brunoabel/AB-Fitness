/**
 * Cadência dos soft paywalls (docs/PRO_EXPERIENCE_V1.md, secção 1.4).
 * - Nunca a quem já tem PRO, nem durante treino ou corrida.
 * - Nunca antes da 3.ª sessão registada (exceção: a apresentação do fim do onboarding, uma vez).
 * - No máximo um gatilho novo a cada 72 h; o gatilho em curso continua visível enquanto valer.
 * - "Agora não" silencia esse gatilho durante 7 dias.
 * Os gatilhos passivos (bater num limite) não passam por aqui: aparecem sempre que o limite é atingido.
 */
export const CADENCE_KEY = 'ab_paywall_cadence_v1';
export const SOFT_GAP_MS = 72 * 3600000;
export const SNOOZE_MS = 7 * 86400000;
export const MIN_SESSIONS = 3;

/** Prioridade dos gatilhos contextuais (o primeiro elegível ganha). */
export const SOFT_TRIGGERS = Object.freeze(['plan_adjusted', 'today_adjusted', 'streak_shield', 'forecast', 'race_plan', 'weekly_report']);

const defaultStorage = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

function readState(storage) {
  try {
    const raw = storage?.getItem(CADENCE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object') {
      return { lastTrigger: parsed.lastTrigger || null, lastShownAt: Number(parsed.lastShownAt) || 0, snoozed: parsed.snoozed || {}, once: parsed.once || {} };
    }
  } catch {}
  return { lastTrigger: null, lastShownAt: 0, snoozed: {}, once: {} };
}

function writeState(state, storage) {
  try {
    storage?.setItem(CADENCE_KEY, JSON.stringify(state));
  } catch {}
}

export function isTriggerSnoozed(trigger, now = Date.now(), storage = defaultStorage()) {
  const at = Number(readState(storage).snoozed[trigger]) || 0;
  return at > 0 && now - at < SNOOZE_MS;
}

export function snoozeTrigger(trigger, now = Date.now(), storage = defaultStorage()) {
  const state = readState(storage);
  state.snoozed = { ...state.snoozed, [trigger]: now };
  writeState(state, storage);
}

/**
 * Pode mostrar este gatilho agora?
 * @param {string} trigger
 * @param {{ now?: number, sessions?: number, busy?: boolean, hasPro?: boolean, storage?: object }} ctx
 */
export function canShowTrigger(trigger, { now = Date.now(), sessions = 0, busy = false, hasPro = false, storage = defaultStorage() } = {}) {
  if (hasPro || busy) return false;
  if ((Number(sessions) || 0) < MIN_SESSIONS) return false;
  if (isTriggerSnoozed(trigger, now, storage)) return false;
  const state = readState(storage);
  if (state.lastTrigger && state.lastTrigger !== trigger && now - state.lastShownAt < SOFT_GAP_MS) return false;
  return true;
}

/** Regista a impressão (só conta como nova se mudou de gatilho ou passou a janela de 72 h). */
export function markTriggerShown(trigger, now = Date.now(), storage = defaultStorage()) {
  const state = readState(storage);
  if (state.lastTrigger === trigger && now - state.lastShownAt < SOFT_GAP_MS) return;
  writeState({ ...state, lastTrigger: trigger, lastShownAt: now }, storage);
}

/** Primeiro gatilho elegível de uma lista de candidatos ativos (pela ordem de SOFT_TRIGGERS). */
export function pickTrigger(active, ctx = {}) {
  const set = new Set(Array.isArray(active) ? active : []);
  return SOFT_TRIGGERS.find((t) => set.has(t) && canShowTrigger(t, ctx)) || null;
}

/** Convite único no fim do 1.º treino (segunda oportunidade para quem disse não no onboarding). */
export const PRO_INTRO_KEY = 'pro_intro_v1';

/** Apresentação do PRO no fim do onboarding, com o plano pessoal no ecrã (uma única vez). */
export const PRO_ONBOARDING_KEY = 'pro_intro_onboarding_v1';

/** Momentos únicos (ex.: o convite para a apresentação do PRO). */
export function hasSeenOnce(key, storage = defaultStorage()) {
  return Boolean(readState(storage).once[key]);
}

export function markSeenOnce(key, now = Date.now(), storage = defaultStorage()) {
  const state = readState(storage);
  state.once = { ...state.once, [key]: now };
  writeState(state, storage);
}
