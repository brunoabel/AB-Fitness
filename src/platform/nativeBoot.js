/**
 * Arranque da app nativa (Capacitor). Só corre dentro da app iOS/Android; na web não faz nada.
 * - Barra de estado clara sobre fundo preto, por cima da webview (as áreas seguras já estão no CSS).
 * - Esconde o ecrã de arranque nativo assim que a webview pinta (a abertura animada continua em React).
 * - Universal Links: um link https://www.abfitness.app/... que abre a app é recarregado na webview no mesmo
 *   caminho, com a mesma query e o mesmo hash. Assim a lógica que já existe para a web trata tudo
 *   (sessão vinda do e-mail de confirmação, repor palavra-passe, ?u= perfil, ?trainer= convite, callback de wearables).
 */
import { isNativeApp, PUBLIC_ORIGIN } from './native.js';
import { getActiveDraft } from '../utils/storage.js';
import { endRestLiveActivity } from './nativeLiveActivity.js';
import { widgetTargetForLink, openWidgetTarget } from './widgetLinks.js';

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

const LEGAL_PATHS = new Set(['/termos', '/privacidade', '/aviso-medico', '/suporte']);

/**
 * URL pública para abrir no Safari quando a app tenta sair da webview para uma página nossa, ou null.
 * Na app, target="_blank" e window.open entregam o URL ao iOS (UIApplication.open), que não sabe abrir
 * capacitor://localhost/termos; e um link normal para /termos recarregava a app e perdia o estado.
 * Lógica pura, testável: `href` já resolvido, `appOrigin` = origem da webview.
 */
export function externalUrlForInternalLink(href, appOrigin, { newWindow = false } = {}) {
  try {
    // Compara protocolo + host: para esquemas não especiais (capacitor:) URL.origin é "null"
    const base = new URL(appOrigin);
    const url = new URL(href, base);
    if (url.protocol !== base.protocol || url.host !== base.host) return null;
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (!newWindow && !LEGAL_PATHS.has(path)) return null;
    return `${PUBLIC_ORIGIN}${path === '/' ? '/' : path}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

function routeInternalLinksToSafari() {
  // href e não origin: em esquemas próprios (capacitor:) a origem pode vir como "null"
  const appOrigin = window.location.href;
  const nativeOpen = window.open.bind(window);
  window.open = (target, name, features) => {
    if (typeof target === 'string' && target) {
      const external = externalUrlForInternalLink(target, appOrigin, { newWindow: true });
      if (external) return nativeOpen(external, '_blank');
    }
    return nativeOpen(target, name, features);
  };

  document.addEventListener(
    'click',
    (e) => {
      if (e.defaultPrevented || e.button !== 0) return;
      const anchor = e.target?.closest?.('a[href]');
      if (!anchor || anchor.hasAttribute('download')) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#')) return;
      const external = externalUrlForInternalLink(href, appOrigin, { newWindow: anchor.target === '_blank' });
      if (!external) return;
      e.preventDefault();
      nativeOpen(external, '_blank');
    },
    true
  );
}

const HANDLED_LINK_KEY = 'ab_native_last_link_v1';

function wasLinkHandled(url) {
  try {
    return sessionStorage.getItem(HANDLED_LINK_KEY) === url;
  } catch {
    return false;
  }
}

function rememberHandledLink(url) {
  try {
    sessionStorage.setItem(HANDLED_LINK_KEY, url);
  } catch {}
}

function openInternal(path) {
  if (!path) return;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (current === path) return;
  // replace recarrega a app no novo caminho (o hash sozinho não recarrega, por isso força-se uma query de arranque)
  const url = new URL(path, window.location.href);
  if (url.hash && url.pathname === window.location.pathname && url.search === window.location.search) {
    url.searchParams.set('from', 'link');
  }
  window.location.replace(`${url.pathname}${url.search}${url.hash}`);
}

export async function hideNativeSplash() {
  if (!isNativeApp()) return;
  try {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide({ fadeOutDuration: 150 });
  } catch {}
}

/**
 * Comportamento de app nativa dentro do WKWebView: o iOS ignora user-scalable=no desde o iOS 10, por isso a pinça
 * (gesturestart) e o zoom com dois dedos ficam bloqueados aqui; a acessibilidade faz-se pelo tamanho de texto do sistema.
 * A classe native-app tira também a seleção de texto e o menu de toque longo fora dos campos (CSS em index.css).
 */
function lockNativeGestures() {
  document.documentElement.classList.add('native-app');
  const stop = (e) => e.preventDefault();
  document.addEventListener('gesturestart', stop, { passive: false });
  document.addEventListener('gesturechange', stop, { passive: false });
  document.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 1) e.preventDefault();
    },
    { passive: false }
  );
}

export async function initNativeApp() {
  if (!isNativeApp()) return;
  const draftEndAt = getActiveDraft()?.restTimerState?.endAt;
  if (!(Number.isFinite(draftEndAt) && draftEndAt > Date.now())) {
    endRestLiveActivity({ immediate: true });
  }
  routeInternalLinksToSafari();
  lockNativeGestures();
  const [{ App }, { StatusBar, Style }, { Keyboard }] = await Promise.all([
    import('@capacitor/app'),
    import('@capacitor/status-bar'),
    import('@capacitor/keyboard')
  ]);

  StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
  Keyboard.setAccessoryBarVisible({ isVisible: false }).catch(() => {});
  // Ao fechar o teclado o WKWebView às vezes deixa os elementos fixos desalinhados até ao próximo scroll
  Keyboard.addListener('keyboardDidHide', () => {
    window.scrollTo(window.scrollX, window.scrollY);
  }).catch(() => {});

  App.addListener('appUrlOpen', ({ url }) => {
    rememberHandledLink(url);
    const widgetTarget = widgetTargetForLink(url);
    if (widgetTarget) openWidgetTarget(widgetTarget);
    else openInternal(internalPathForLink(url));
  });
  try {
    // getLaunchUrl devolve sempre o último link (o Capacitor nunca o limpa). Depois do replace() que o trata,
    // a app recarrega e voltava a navegar para ele em ciclo; só se trata uma vez por link.
    const launch = await App.getLaunchUrl();
    if (launch?.url && !wasLinkHandled(launch.url)) {
      rememberHandledLink(launch.url);
      const widgetTarget = widgetTargetForLink(launch.url);
      if (widgetTarget) openWidgetTarget(widgetTarget);
      else openInternal(internalPathForLink(launch.url));
    }
  } catch {}
}

export { PUBLIC_ORIGIN };
