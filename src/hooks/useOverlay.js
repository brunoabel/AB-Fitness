import { useEffect, useRef } from 'react';
import { lockBodyScroll, unlockBodyScroll } from '../utils/scrollLock';
import { isNativeApp } from '../platform/native.js';

// Overlays abertos, do mais antigo para o mais recente: só o de cima responde ao "voltar"
const stack = [];
// Retrocessos que nós próprios pedimos ao fechar pela interface: o popstate respetivo não fecha mais nada
let selfPops = 0;

// O WKWebView da app não tem o gesto de voltar do iOS ligado: deslizar da margem esquerda para a direita com um
// overlay aberto faz history.back(), que fecha só o de cima. No browser não se liga (o Safari já tem o seu gesto).
// Zonas com gesto próprio (ecrã empurrado do Perfil) marcam-se com data-own-back.
const EDGE_PX = 18;
let edgeBound = false;
function bindEdgeBack() {
  if (edgeBound || typeof document === 'undefined' || !isNativeApp()) return;
  edgeBound = true;
  let start = null;
  document.addEventListener(
    'touchstart',
    (e) => {
      const t = e.touches[0];
      start =
        stack.length && e.touches.length === 1 && t.clientX <= EDGE_PX && !e.target.closest?.('[data-own-back]')
          ? { x: t.clientX, y: t.clientY }
          : null;
    },
    { passive: true }
  );
  document.addEventListener(
    'touchmove',
    (e) => {
      if (!start) return;
      const t = e.touches[0];
      const dx = t.clientX - start.x;
      const dy = Math.abs(t.clientY - start.y);
      if (dy > 40 && dy > dx) start = null;
      else if (dx > 72 && dy < dx * 0.5) {
        start = null;
        window.history.back();
      }
    },
    { passive: true }
  );
  document.addEventListener('touchend', () => (start = null), { passive: true });
}

/**
 * Base comum dos ecrãs e folhas sobrepostos: bloqueia o scroll do fundo e liga o gesto/botão "voltar" ao fecho.
 * Ao abrir empurra uma entrada no histórico; voltar (gesto do iOS, botão do browser) fecha só o overlay de cima,
 * sem sair da app. Fechar pela interface retira a entrada. Com vários overlays, cada um fecha na sua vez.
 * O push é adiado um tick para o StrictMode (monta, desmonta, monta) não deixar entradas a mais.
 */
export function useOverlay(onClose, { enabled = true } = {}) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return undefined;
    bindEdgeBack();
    lockBodyScroll();
    const marker = { abOverlay: `${Date.now()}-${Math.random()}` };
    let pushed = false;
    let popped = false;
    const timer = setTimeout(() => {
      window.history.pushState(marker, '');
      stack.push(marker);
      pushed = true;
    }, 0);
    const onPop = () => {
      if (selfPops > 0) {
        selfPops -= 1;
        return;
      }
      if (!pushed || popped || stack[stack.length - 1] !== marker) return;
      popped = true;
      closeRef.current?.();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('popstate', onPop);
      unlockBodyScroll();
      const at = stack.indexOf(marker);
      if (at >= 0) stack.splice(at, 1);
      // Fechado pela interface: retira a entrada que este overlay empurrou
      if (pushed && !popped && window.history.state?.abOverlay === marker.abOverlay) {
        selfPops += 1;
        window.history.back();
      }
    };
  }, [enabled]);
}
