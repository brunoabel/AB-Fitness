import { useEffect, useRef } from 'react';

/**
 * Ecrãs inteiros com role="dialog": o foco entra no ecrã ao abrir e volta ao botão que o abriu ao fechar.
 * Com `onClose`, Escape fecha só este ecrã (o evento não chega às folhas que estão por baixo).
 * Devolve o ref a pôr no elemento do diálogo, que precisa de tabIndex={-1}.
 */
export function useScreenDialog(onClose) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const opener = document.activeElement;
    if (!node.contains(opener)) node.focus({ preventScroll: true });
    const onKeyDown = (e) => {
      if (e.key !== 'Escape' || !closeRef.current) return;
      e.stopPropagation();
      closeRef.current();
    };
    node.addEventListener('keydown', onKeyDown);
    return () => {
      node.removeEventListener('keydown', onKeyDown);
      if (opener?.isConnected && opener !== document.body) opener.focus?.({ preventScroll: true });
    };
  }, []);

  return ref;
}
