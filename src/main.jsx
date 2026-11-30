import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { isNativeApp } from './platform/native.js';
import { initNativeApp } from './platform/nativeBoot.js';

const LEGAL_PATHS = new Set(['/termos', '/privacidade', '/aviso-medico']);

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

const page = LEGAL_PATHS.has(legalPath)
  ? Promise.all([
      import('./legal/index.js'),
      import('./components/legal/LegalPageLayout.jsx')
    ]).then(([{ LEGAL_DOCS }, { default: Layout }]) => <Layout doc={LEGAL_DOCS[legalPath]} path={legalPath} />)
  : import('./App.jsx').then(({ default: App }) => <App />);

page.then((element) => {
  createRoot(document.getElementById('root')).render(<StrictMode>{element}</StrictMode>);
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
