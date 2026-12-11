/**
 * Estatuto da conta (PRO, teste, papel de PT) guardado no aparelho. Sem rede a leitura de public.profiles falha
 * e quem paga o PRO passava a ver a app como grátis; com esta cópia mantém o que tinha na última leitura.
 * Só serve a interface: o acesso real aos dados continua garantido no servidor (RLS e funções).
 * A chave começa por "ab_", por isso sai do aparelho no logout (utils/userDataReset.js).
 */
export const ROLE_CACHE_KEY = 'ab_role_cache_v1';
export const ROLE_CACHE_MAX_AGE_MS = 14 * 86400000;

const DAY_MS = 86400000;

const defaultStorage = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

/** Campos do teste derivados da data de fim (recalculados sempre, para um teste não "durar" offline). */
export function trialFields(trialEndsAt, now = Date.now()) {
  const end = trialEndsAt ? new Date(trialEndsAt).getTime() : NaN;
  return {
    trialEndsAt: trialEndsAt || null,
    isTrialActive: Number.isFinite(end) && end > now,
    trialDaysLeft: Number.isFinite(end) ? Math.ceil((end - now) / DAY_MS) : null
  };
}

export function writeRoleCache(state, now = Date.now(), storage = defaultStorage()) {
  if (!state?.userId) return;
  try {
    storage?.setItem(ROLE_CACHE_KEY, JSON.stringify({ ...state, savedAt: now }));
  } catch {}
}

/** Última leitura desta conta (null se for de outra conta, tiver mais de 14 dias ou não existir). */
export function readRoleCache(userId, now = Date.now(), storage = defaultStorage()) {
  if (!userId) return null;
  try {
    const raw = storage?.getItem(ROLE_CACHE_KEY);
    const cached = raw ? JSON.parse(raw) : null;
    if (!cached || cached.userId !== userId) return null;
    if (!(now - Number(cached.savedAt) <= ROLE_CACHE_MAX_AGE_MS)) return null;
    const { savedAt: _savedAt, ...state } = cached;
    return { ...state, ...trialFields(state.trialEndsAt, now) };
  } catch {
    return null;
  }
}
