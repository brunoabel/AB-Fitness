/**
 * Consentimento explícito para enviar dados ao fornecedor de IA do AB Coach (Google, Gemini API).
 * App Store 5.1.2(i): identificar a IA de terceiros e pedir permissão antes de partilhar dados pessoais;
 * RGPD art. 9 para os dados de saúde (lesões, fadiga, check-ins). Guardado neste aparelho e no perfil (ai_consent_at).
 */
const KEY = 'ab_ai_coach_consent_v1';

export const AI_CONSENT_PROVIDER = 'Google (Gemini API)';

export function hasAiConsent() {
  try {
    return localStorage.getItem(KEY) === 'granted';
  } catch {
    return false;
  }
}

let serverSync = null;

/** Regista a decisão no perfil (public.set_ai_consent): o ab-coach recusa pedidos sem consentimento no servidor. */
function syncServerConsent(granted) {
  serverSync = import('../lib/supabase')
    .then(({ supabase }) => (supabase ? supabase.rpc('set_ai_consent', { p_granted: Boolean(granted) }) : null))
    .then((res) => {
      if (res?.error) serverSync = null;
    })
    .catch(() => {
      serverSync = null;
    });
  return serverSync;
}

export function setAiConsent(granted) {
  try {
    if (granted) localStorage.setItem(KEY, 'granted');
    else localStorage.removeItem(KEY);
  } catch { /* armazenamento indisponível */ }
  syncServerConsent(granted);
}

/**
 * Antes de cada pedido ao ab-coach: leva para o servidor um consentimento dado só neste aparelho
 * (contas anteriores à migration 20261211). Uma vez por sessão; falhas não bloqueiam o pedido.
 */
export function ensureServerAiConsent() {
  if (!hasAiConsent()) return Promise.resolve();
  return serverSync || syncServerConsent(true);
}
