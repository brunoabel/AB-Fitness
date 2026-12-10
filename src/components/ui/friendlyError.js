import i18n from 'i18next';
import { nameKey } from '../../i18n/exerciseNames.js';

const NETWORK_RE = /failed to fetch|load failed|networkerror|network request failed|fetcherror|err_internet|offline|econnrefused|dns/i;
const TIMEOUT_RE = /timeout|timed out|aborterror|504|502|503/i;
const TECHNICAL_RE = /\b(PGRST\d*|42501|42P01|23505|22P02|23503|JWT|SQL|TypeError|ReferenceError|SyntaxError|undefined|NaN)\b|\[object Object\]|column .+ does not exist|relation .+ does not exist|violates row-level security|invalid input syntax/i;

/**
 * Mensagens do servidor, da base de dados e dos serviços vêm em PT-PT: traduzidas ao mostrar (`system:server.<chave>`).
 * Sem tradução, fica o texto original.
 */
export const serverText = (msg) => i18n.t(`system:server.${nameKey(msg)}`, { defaultValue: msg });

/**
 * Converte erros técnicos (rede, PostgREST, JS) em mensagens curtas no idioma da app.
 * Mantém intactas mensagens já escritas para humanos.
 */
export function friendlyError(err, fallback = i18n.t('common:errors.generic')) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return i18n.t('common:errors.offline');
  }
  const raw = typeof err === 'string' ? err : err?.message || '';
  const msg = String(raw || '').trim();
  if (!msg) return fallback;
  if (NETWORK_RE.test(msg)) {
    return i18n.t('common:errors.offline');
  }
  if (TIMEOUT_RE.test(msg)) {
    return i18n.t('common:errors.timeout');
  }
  if (TECHNICAL_RE.test(msg)) {
    return fallback;
  }
  return serverText(msg);
}
