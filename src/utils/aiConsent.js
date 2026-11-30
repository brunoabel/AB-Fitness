/**
 * Consentimento explícito para enviar dados ao fornecedor de IA do AB Coach (Google, Gemini API).
 * App Store 5.1.2(i): identificar a IA de terceiros e pedir permissão antes de partilhar dados pessoais;
 * RGPD art. 9 para os dados de saúde (lesões, fadiga, check-ins). Guardado neste aparelho, por versão do texto.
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

export function setAiConsent(granted) {
  try {
    if (granted) localStorage.setItem(KEY, 'granted');
    else localStorage.removeItem(KEY);
  } catch { /* armazenamento indisponível */ }
}
