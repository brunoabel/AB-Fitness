import { useEffect, useState } from 'react';
import { isNativeApp } from '../platform/native.js';

const INPUT_SELECTOR = 'input, textarea, select';

function isEditableElement(el) {
  return Boolean(el && typeof el.matches === 'function' && el.matches(INPUT_SELECTOR));
}

/**
 * Deteta se o teclado virtual está aberto e devolve a sua altura útil e deslocamento inferior.
 * Em app nativa (iOS com Keyboard.resize = 'native') o WebView já reduz a altura acima do teclado,
 * pelo que `bottomOffset` é 0 mesmo quando `height` traz a altura do teclado.
 */
export default function useKeyboardOpen() {
  const [state, setState] = useState({ open: false, height: 0, bottomOffset: 0 });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return undefined;

    if (isNativeApp()) {
      let cancelled = false;
      const handles = [];

      import('@capacitor/keyboard')
        .then(async ({ Keyboard }) => {
          if (cancelled) return;
          const onShow = (info) => {
            const kbHeight = Math.max(0, Math.round(Number(info?.keyboardHeight) || 0));
            setState({ open: true, height: kbHeight, bottomOffset: 0 });
          };
          const onHide = () => {
            setState({ open: false, height: 0, bottomOffset: 0 });
          };
          const listeners = await Promise.all([
            Keyboard.addListener('keyboardWillShow', onShow),
            Keyboard.addListener('keyboardDidShow', onShow),
            Keyboard.addListener('keyboardWillHide', onHide),
            Keyboard.addListener('keyboardDidHide', onHide)
          ]);
          if (cancelled) {
            listeners.forEach((h) => h?.remove?.().catch?.(() => {}));
            return;
          }
          handles.push(...listeners);
        })
        .catch(() => {});

      return () => {
        cancelled = true;
        handles.forEach((h) => h?.remove?.().catch?.(() => {}));
      };
    }

    let blurTimer = null;

    const readViewportKeyboardHeight = () => {
      const vv = window.visualViewport;
      if (!vv) return 0;
      const diff = Math.round(window.innerHeight - vv.height - (vv.offsetTop || 0));
      return diff > 80 ? diff : 0;
    };

    const syncWebState = () => {
      const active = isEditableElement(document.activeElement);
      const vpHeight = readViewportKeyboardHeight();
      const open = active || vpHeight > 80;
      setState({
        open,
        height: vpHeight,
        bottomOffset: vpHeight
      });
    };

    const onFocusIn = (e) => {
      if (!isEditableElement(e.target)) return;
      if (blurTimer) {
        clearTimeout(blurTimer);
        blurTimer = null;
      }
      syncWebState();
    };

    const onFocusOut = () => {
      if (blurTimer) clearTimeout(blurTimer);
      blurTimer = setTimeout(() => {
        blurTimer = null;
        if (!isEditableElement(document.activeElement)) {
          const vpHeight = readViewportKeyboardHeight();
          setState({
            open: vpHeight > 80,
            height: vpHeight,
            bottomOffset: vpHeight
          });
        }
      }, 120);
    };

    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    window.visualViewport?.addEventListener('resize', syncWebState);
    window.visualViewport?.addEventListener('scroll', syncWebState);

    return () => {
      if (blurTimer) clearTimeout(blurTimer);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      window.visualViewport?.removeEventListener('resize', syncWebState);
      window.visualViewport?.removeEventListener('scroll', syncWebState);
    };
  }, []);

  return state;
}
