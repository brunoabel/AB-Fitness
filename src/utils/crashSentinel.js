/**
 * Deteta quando a app nativa fechou sozinha em primeiro plano: crash nativo ou o iOS a matar a webview
 * (o Capacitor recarrega-a em silêncio e os ouvintes de erro do JS não chegam a ver nada).
 *
 * Funciona com uma marca em localStorage: posta ao abrir e ao voltar a primeiro plano, retirada ao ir para
 * segundo plano ou ao recarregar normalmente. Se a app arranca e a marca ainda lá está, a sessão anterior
 * acabou sem passar pelo segundo plano. Só corre na app nativa: na web, separadores partilham o localStorage.
 */
export const CRASH_SENTINEL_KEY = 'ab_fg_session_v1';

export function markForeground(storage, path, nowMs) {
  try {
    storage.setItem(CRASH_SENTINEL_KEY, JSON.stringify({ path: String(path || '/').slice(0, 120), at: nowMs }));
  } catch {
    // storage cheio ou indisponível: sem deteção, a app segue
  }
}

export function markBackground(storage) {
  try {
    storage.removeItem(CRASH_SENTINEL_KEY);
  } catch {
    // idem
  }
}

/** Lê e consome a marca deixada pela sessão anterior. Devolve { path, openForSec } ou null. */
export function takeUncleanExit(storage, nowMs) {
  let raw = null;
  try {
    raw = storage.getItem(CRASH_SENTINEL_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  markBackground(storage);
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.at !== 'number') return null;
    return {
      path: typeof parsed.path === 'string' ? parsed.path : '/',
      openForSec: Math.max(0, Math.round((nowMs - parsed.at) / 1000))
    };
  } catch {
    return null;
  }
}

let installed = false;

/**
 * Liga a sentinela. `report(error, { scope })` recebe um Error já descrito.
 * `onPauseResume(onPause, onResume)` liga os eventos nativos pause/resume (injetável para testes).
 */
export function installCrashSentinel({ storage, report, onPauseResume, now = () => Date.now() }) {
  if (installed || typeof window === 'undefined' || !storage) return;
  installed = true;

  const previous = takeUncleanExit(storage, now());
  if (previous) {
    report(new Error(`App fechou sozinha em primeiro plano (ecrã ${previous.path}, aberta há ${previous.openForSec} s)`), {
      scope: 'restart'
    });
  }

  const currentPath = () => window.location?.pathname || '/';
  const foreground = () => markForeground(storage, currentPath(), now());
  const background = () => markBackground(storage);

  foreground();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') background();
    else foreground();
  });
  window.addEventListener('pagehide', background);
  onPauseResume?.(background, foreground);
}
