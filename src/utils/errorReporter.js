/**
 * Envia erros do cliente em produção para public.client_errors (RPC log_client_error, migration 20261211).
 * Sem dependências externas: no máximo 10 envios por sessão, sem repetir a mesma mensagem, nunca lança.
 * Só corre em produção (import.meta.env.PROD); no dev os erros ficam na consola.
 */
const MAX_REPORTS_PER_SESSION = 10;
const sent = new Set();
let reports = 0;
let installed = false;

function platform() {
  try {
    return window.Capacitor?.getPlatform?.() || 'web';
  } catch {
    return 'web';
  }
}

function redactSensitive(value) {
  if (typeof value !== 'string' || !value) return value;
  return value
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [redacted]')
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[jwt-redacted]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email-redacted]');
}

export function reportClientError(error, { scope = '', extraStack = '' } = {}) {
  try {
    if (!import.meta.env?.PROD) return;
    const raw = error?.message || (typeof error === 'string' ? error : '') || 'Erro desconhecido';
    const message = redactSensitive(`${scope ? `[${scope}] ` : ''}${String(raw)}`).slice(0, 500);
    if (sent.has(message) || reports >= MAX_REPORTS_PER_SESSION) return;
    sent.add(message);
    reports += 1;
    const stackRaw = [error?.stack, extraStack].filter(Boolean).join('\n');
    const stack = stackRaw ? redactSensitive(stackRaw).slice(0, 4000) : null;
    import('../lib/supabase')
      .then(({ supabase }) =>
        supabase?.rpc('log_client_error', {
          p_message: message,
          p_stack: stack,
          p_url: `${window.location.pathname}${window.location.search ? '?…' : ''}`.slice(0, 300),
          p_platform: platform(),
          p_app_version: import.meta.env?.VITE_APP_VERSION || null,
          p_user_agent: (navigator.userAgent || '').slice(0, 300)
        })
      )
      .catch(() => {});
  } catch {
    // o envio de erros nunca pode partir a app
  }
}

/** Liga os erros globais (exceções não tratadas e promessas rejeitadas). Idempotente. */
export function installGlobalErrorReporting() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', (event) => {
    // Falhas de recursos (imagens, scripts) chegam sem `error`: só interessam exceções de código
    if (!event?.error) return;
    reportClientError(event.error, { scope: 'window' });
  });
  window.addEventListener('unhandledrejection', (event) => {
    reportClientError(event?.reason, { scope: 'promise' });
  });
  if (platform() !== 'web') {
    import('./crashSentinel.js')
      .then(({ installCrashSentinel }) =>
        installCrashSentinel({
          storage: window.localStorage,
          report: reportClientError,
          onPauseResume: (onPause, onResume) => {
            import('@capacitor/app')
              .then(({ App }) => {
                App.addListener('pause', onPause);
                App.addListener('resume', onResume);
              })
              .catch(() => {});
          }
        })
      )
      .catch(() => {});
  }
}
