import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import i18n from './i18n/index.js';
import { isNativeApp } from './platform/native.js';
import { initNativeApp, hideNativeSplash } from './platform/nativeBoot.js';
import { installGlobalErrorReporting, reportClientError } from './utils/errorReporter.js';

installGlobalErrorReporting();

const LEGAL_PATHS = new Set(['/termos', '/privacidade', '/aviso-medico', '/suporte']);

// Bloqueia pinch-zoom no iOS Safari para sensação de app nativa (preservando zoom dentro do mapa Leaflet)
if (typeof document !== 'undefined') {
  const preventPinch = (e) => {
    if (e.target && typeof e.target.closest === 'function' && e.target.closest('.leaflet-container')) return;
    e.preventDefault();
  };
  document.addEventListener('gesturestart', preventPinch, { passive: false });
  document.addEventListener('gesturechange', preventPinch, { passive: false });
}

// Depois de um deploy, uma aba antiga pode pedir um chunk que já não existe: recarrega uma vez para a versão nova
window.addEventListener('vite:preloadError', (event) => {
  try {
    const key = 'ab_chunk_reload_at';
    const last = Number(sessionStorage.getItem(key)) || 0;
    if (Date.now() - last < 60000) return; // já recarregou há pouco: evita ciclo
    sessionStorage.setItem(key, String(Date.now()));
    event.preventDefault();
    window.location.reload();
  } catch {}
});

// Páginas legais públicas (/termos, /privacidade, /aviso-medico): fora da app, sem login e sem puxar os textos legais para o bundle principal
const legalPath = window.location.pathname.replace(/\/+$/, '') || '/';

// Dados fictícios do Trainer Hub (?demo=hub-15): só em `vite dev`, o build de produção não leva este ficheiro
const demo = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('demo') : null;
const demoReady = import.meta.env.DEV && demo ? import('./dev/trainerDemo.js').then((m) => m.installTrainerDemo(demo)) : null;

const page = legalPath === '/ao-vivo'
  ? import('./components/live/LiveTrackPage.jsx').then(({ default: LiveTrackPage }) => <LiveTrackPage />)
  : LEGAL_PATHS.has(legalPath)
  ? Promise.all([
      import('./legal/index.js').then(({ loadLegalDocs }) => loadLegalDocs(i18n.resolvedLanguage)),
      import('./components/legal/LegalPageLayout.jsx')
    ]).then(([LEGAL_DOCS, { default: Layout }]) => <Layout doc={LEGAL_DOCS[legalPath]} path={legalPath} />)
  : Promise.resolve(demoReady).then(() => import('./App.jsx')).then(({ default: App }) => <App />);

page
  .then((element) => {
    createRoot(document.getElementById('root')).render(<StrictMode>{element}</StrictMode>);
    requestAnimationFrame(() => {
      hideNativeSplash();
    });
  })
  .catch((err) => {
    reportClientError(err, { scope: 'boot' });
    hideNativeSplash();
    // Falha a carregar a app (chunk em falta ou erro no arranque): em vez de um ecrã preto eterno, oferece recarregar
    const root = document.getElementById('root');
    if (!root) return;
    root.innerHTML = '';
    const box = document.createElement('div');
    box.style.cssText = 'min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;background:#000;color:#e4e4e7;font-family:system-ui,sans-serif;text-align:center';
    const msg = document.createElement('p');
    msg.textContent = i18n.t('common:bootFailed');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = i18n.t('common:retry');
    btn.style.cssText = 'min-height:48px;padding:0 24px;border-radius:999px;border:0;background:#fff;color:#000;font-weight:700;font-size:15px';
    btn.addEventListener('click', () => window.location.reload());
    box.append(msg, btn);
    root.append(box);
  });

// App nativa (Capacitor): barra de estado, ecrã de arranque e Universal Links. Na web não faz nada.
initNativeApp().catch(() => {});

// Service Worker apenas em produção web; em dev limpa registos antigos para evitar cache desatualizada no localhost.
// Dentro da app nativa os ficheiros já vêm no pacote, por isso não há service worker.
if ('serviceWorker' in navigator && !isNativeApp()) {
  window.addEventListener('load', () => {
    if (!import.meta.env.PROD) {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((reg) => reg.unregister());
      }).catch(() => {});
      return;
    }
    let mediaHost = '';
    try {
      mediaHost = import.meta.env.VITE_MEDIA_BASE_URL ? new URL(import.meta.env.VITE_MEDIA_BASE_URL).host : '';
    } catch {}
    navigator.serviceWorker.register(mediaHost ? `/sw.js?media=${encodeURIComponent(mediaHost)}` : '/sw.js').catch(() => {});
  });
}
