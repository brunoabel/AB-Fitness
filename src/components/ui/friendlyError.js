const NETWORK_RE = /failed to fetch|load failed|networkerror|network request failed|fetcherror|err_internet|offline|econnrefused|dns/i;
const TIMEOUT_RE = /timeout|timed out|aborterror|504|502|503/i;
const TECHNICAL_RE = /\b(PGRST\d*|42501|42P01|23505|22P02|23503|JWT|SQL|TypeError|ReferenceError|SyntaxError|undefined|NaN)\b|\[object Object\]|column .+ does not exist|relation .+ does not exist|violates row-level security|invalid input syntax/i;

/**
 * Converte erros técnicos (rede, PostgREST, JS) em mensagens curtas em PT-PT.
 * Mantém intactas mensagens já escritas para humanos.
 */
export function friendlyError(err, fallback = 'Algo correu mal. Tenta de novo.') {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'Sem ligação à internet. Verifica a tua rede e tenta de novo.';
  }
  const raw = typeof err === 'string' ? err : err?.message || '';
  const msg = String(raw || '').trim();
  if (!msg) return fallback;
  if (NETWORK_RE.test(msg)) {
    return 'Sem ligação à internet. Verifica a tua rede e tenta de novo.';
  }
  if (TIMEOUT_RE.test(msg)) {
    return 'A ligação demorou demasiado. Tenta de novo.';
  }
  if (TECHNICAL_RE.test(msg)) {
    return fallback;
  }
  return msg;
}
