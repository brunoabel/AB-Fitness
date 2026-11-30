/**
 * Arranque da app nativa (Capacitor). Só corre dentro da app iOS/Android; na web não faz nada.
 * - Barra de estado clara sobre fundo preto, por cima da webview (as áreas seguras já estão no CSS).
 * - Esconde o ecrã de arranque nativo assim que a webview pinta (a abertura animada continua em React).
 * - Universal Links: um link https://www.abfitness.app/... que abre a app é recarregado na webview no mesmo
 *   caminho, com a mesma query e o mesmo hash. Assim a lógica que já existe para a web trata tudo
 *   (sessão vinda do e-mail de confirmação, repor palavra-passe, ?u= perfil, ?trainer= convite, callback de wearables).
 */
import { isNativeApp, PUBLIC_ORIGIN } from './native.js';

const PUBLIC_HOSTS = new Set(['www.abfitness.app', 'abfitness.app']);

/** Caminho interno para um link público, ou null se o link não é nosso (lógica pura, testável). */
export function internalPathForLink(rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (!(url.protocol === 'https:' && PUBLIC_HOSTS.has(url.hostname))) return null;
    return `${url.pathname || '/'}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

function openInternal(path) {
  if (!path) return;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (current === path) return;
  // replace recarrega a app no novo caminho (o hash sozinho não recarrega, por isso força-se uma query de arranque)
  const url = new URL(path, window.location.origin);
  if (url.hash && url.pathname === window.location.pathname && url.search === window.location.search) {
    url.searchParams.set('from', 'link');
  }
  window.location.replace(`${url.pathname}${url.search}${url.hash}`);
}

export async function initNativeApp() {
  if (!isNativeApp()) return;
  const [{ App }, { StatusBar, Style }, { SplashScreen }, { Keyboard }] = await Promise.all([
    import('@capacitor/app'),
    import('@capacitor/status-bar'),
    import('@capacitor/splash-screen'),
    import('@capacitor/keyboard')
  ]);

  StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
  Keyboard.setAccessoryBarVisible({ isVisible: false }).catch(() => {});
  requestAnimationFrame(() => SplashScreen.hide({ fadeOutDuration: 150 }).catch(() => {}));

  App.addListener('appUrlOpen', ({ url }) => openInternal(internalPathForLink(url)));
  try {
    const launch = await App.getLaunchUrl();
    if (launch?.url) openInternal(internalPathForLink(launch.url));
  } catch {}
}

export { PUBLIC_ORIGIN };
