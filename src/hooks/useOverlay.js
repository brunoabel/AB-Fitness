import { useEffect, useRef } from 'react';
import { lockBodyScroll, unlockBodyScroll } from '../utils/scrollLock';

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
    lockBodyScroll();
    const marker = { abOverlay: `${Date.now()}-${Math.random()}` };
    let pushed = false;
    let popped = false;
    const timer = setTimeout(() => {
      window.history.pushState(marker, '');
      pushed = true;
    }, 0);
    const onPop = () => {
      if (!pushed || popped) return;
      popped = true;
      closeRef.current?.();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('popstate', onPop);
      unlockBodyScroll();
      // Fechado pela interface: retira a entrada que este overlay empurrou
      if (pushed && !popped && window.history.state?.abOverlay === marker.abOverlay) window.history.back();
    };
  }, [enabled]);
}
