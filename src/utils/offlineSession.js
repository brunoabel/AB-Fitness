/**
 * Abrir a app sem rede. A sessão do Supabase expira ao fim de 1 h; sem internet, o getSession() tenta renová-la
 * durante cerca de 30 s e devolve sessão nula (AuthRetryableFetchError), mas a sessão continua guardada no aparelho.
 * Nesse caso a conta continua a ser a deste aparelho: usamos a sessão guardada até a rede voltar
 * (o Supabase renova-a sozinho quando houver ligação).
 */

/** Tempo máximo à espera do Supabase antes de abrir com a sessão guardada. */
export const OFFLINE_AUTH_WAIT_MS = 4000;

const defaultStorage = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

/** Sessão guardada pelo Supabase neste aparelho (null se não houver ou estiver incompleta). */
export function readStoredSession(storageKey, storage = defaultStorage()) {
  try {
    const raw = storageKey ? storage?.getItem(storageKey) : null;
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' && parsed.user?.id && parsed.refresh_token ? parsed : null;
  } catch {
    return null;
  }
}

/** A falha foi de rede (sem ligação), e não uma sessão inválida ou revogada? */
export const isNetworkAuthError = (error) => error?.name === 'AuthRetryableFetchError';

/**
 * Sessão com que a app arranca: a do Supabase quando existe; a guardada quando a falha foi só de rede; senão nenhuma.
 * @returns {{ session: object|null, offline: boolean }}
 */
export function resolveInitialSession({ session = null, error = null, stored = null } = {}) {
  if (session?.user) return { session, offline: false };
  if (stored && isNetworkAuthError(error)) return { session: stored, offline: true };
  return { session: null, offline: false };
}
