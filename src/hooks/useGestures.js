import { useEffect, useRef } from 'react';
import { animate } from 'motion/react';
import { decideAxis, passes, rubberband, velocityOf } from '../utils/gesturePhysics';
import { triggerHaptic } from '../utils/audio';

/**
 * Gestos 1:1 estilo Instagram/iOS com eventos de toque nativos (os únicos fiáveis no WKWebView: o pointer do
 * motion perde o gesto quando o navegador decide fazer scroll). Cada hook só "agarra" o gesto depois de decidir o
 * eixo; até lá o scroll nativo continua livre.
 *
 * Exclusões comuns: campos de texto, sliders, mapas Leaflet, elementos com [data-gesture-ignore] e, no eixo x,
 * qualquer contentor com scroll horizontal debaixo do dedo.
 */

const SPRING_BACK = { type: 'spring', stiffness: 460, damping: 38 };

function isEditable(el) {
  return Boolean(el?.closest?.('input, textarea, select, [contenteditable="true"], input[type="range"]'));
}

function isIgnored(el) {
  return Boolean(el?.closest?.('[data-gesture-ignore], .leaflet-container'));
}

/** Há um contentor com scroll horizontal entre o alvo e a raiz do gesto? */
function insideHorizontalScroller(el, root) {
  let node = el;
  while (node && node !== root && node !== document.body) {
    if (node.scrollWidth > node.clientWidth + 2) {
      const ox = getComputedStyle(node).overflowX;
      if (ox === 'auto' || ox === 'scroll') return true;
    }
    node = node.parentElement;
  }
  return false;
}

/** scrollTop do contentor com scroll vertical mais próximo do alvo (dentro da raiz). */
function verticalScrollTop(el, root) {
  let node = el;
  while (node && node !== document.body) {
    if (node.scrollHeight > node.clientHeight + 2) {
      const oy = getComputedStyle(node).overflowY;
      if (oy === 'auto' || oy === 'scroll') return node.scrollTop;
    }
    if (node === root) break;
    node = node.parentElement;
  }
  return 0;
}

const prefersReduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Puxar para baixo para fechar (folhas e modais), de qualquer ponto quando o conteúdo está no topo.
 * `y`: MotionValue aplicado ao painel. `onDismiss`: fecha (a saída animada fica a cargo do AnimatePresence).
 */
export function usePullToDismiss(ref, y, onDismiss, { enabled = true } = {}) {
  const cb = useRef(onDismiss);
  useEffect(() => {
    cb.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    const root = ref.current;
    if (!root || !enabled || !y) return undefined;
    let s = null;

    const onStart = (e) => {
      if (e.touches.length !== 1 || isEditable(e.target) || isIgnored(e.target)) {
        s = null;
        return;
      }
      const t = e.touches[0];
      s = { x: t.clientX, y: t.clientY, top: verticalScrollTop(e.target, root), axis: null, active: false, samples: [] };
    };
    const onMove = (e) => {
      if (!s) return;
      const t = e.touches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (!s.axis) {
        s.axis = decideAxis(dx, dy);
        if (!s.axis) return;
        if (s.axis !== 'y' || dy <= 0 || s.top > 0) {
          s = null;
          return;
        }
        s.active = true;
      }
      if (!s.active) return;
      e.preventDefault();
      y.set(rubberband(dy, 220));
      s.samples.push({ t: e.timeStamp, v: dy });
      if (s.samples.length > 8) s.samples.shift();
    };
    const onEnd = () => {
      if (!s?.active) {
        s = null;
        return;
      }
      const d = y.get();
      const v = velocityOf(s.samples);
      s = null;
      if (passes(d, v, { distance: 120, velocity: 0.6 })) {
        triggerHaptic(8);
        cb.current?.();
      } else {
        animate(y, 0, prefersReduced() ? { duration: 0.08 } : SPRING_BACK);
      }
    };

    root.addEventListener('touchstart', onStart, { passive: true });
    root.addEventListener('touchmove', onMove, { passive: false });
    root.addEventListener('touchend', onEnd);
    root.addEventListener('touchcancel', onEnd);
    return () => {
      root.removeEventListener('touchstart', onStart);
      root.removeEventListener('touchmove', onMove);
      root.removeEventListener('touchend', onEnd);
      root.removeEventListener('touchcancel', onEnd);
    };
  }, [ref, y, enabled]);
}

/**
 * Arrastar para a direita para voltar (ecrãs inteiros como a conversa), de qualquer ponto sem scroll horizontal.
 * `x`: MotionValue aplicado ao ecrã.
 */
export function useSwipeBack(ref, x, onBack, { enabled = true, direction = 1 } = {}) {
  const cb = useRef(onBack);
  useEffect(() => {
    cb.current = onBack;
  }, [onBack]);

  useEffect(() => {
    const root = ref.current;
    if (!root || !enabled || !x) return undefined;
    let s = null;
    const onStart = (e) => {
      if (e.touches.length !== 1 || isEditable(e.target) || isIgnored(e.target) || insideHorizontalScroller(e.target, root)) {
        s = null;
        return;
      }
      const t = e.touches[0];
      s = { x: t.clientX, y: t.clientY, axis: null, active: false, samples: [] };
    };
    const onMove = (e) => {
      if (!s) return;
      const t = e.touches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (!s.axis) {
        s.axis = decideAxis(dx, dy);
        if (!s.axis) return;
        if (s.axis !== 'x' || dx * direction <= 0) {
          s = null;
          return;
        }
        s.active = true;
      }
      if (!s.active) return;
      e.preventDefault();
      x.set(direction > 0 ? Math.max(0, dx) : Math.min(0, dx));
      s.samples.push({ t: e.timeStamp, v: dx });
      if (s.samples.length > 8) s.samples.shift();
    };
    const onEnd = () => {
      if (!s?.active) {
        s = null;
        return;
      }
      const d = x.get() * direction;
      const v = velocityOf(s.samples) * direction;
      s = null;
      if (passes(d, v, { distance: Math.min(120, window.innerWidth * 0.3), velocity: 0.5 })) {
        triggerHaptic(8);
        cb.current?.();
      } else {
        animate(x, 0, prefersReduced() ? { duration: 0.08 } : SPRING_BACK);
      }
    };
    root.addEventListener('touchstart', onStart, { passive: true });
    root.addEventListener('touchmove', onMove, { passive: false });
    root.addEventListener('touchend', onEnd);
    root.addEventListener('touchcancel', onEnd);
    return () => {
      root.removeEventListener('touchstart', onStart);
      root.removeEventListener('touchmove', onMove);
      root.removeEventListener('touchend', onEnd);
      root.removeEventListener('touchcancel', onEnd);
    };
  }, [ref, x, enabled, direction]);
}

/**
 * Deslizar na horizontal para mudar de página (abas, separadores). Segue o dedo com resistência e decide no fim.
 * `onSwipe(dir)`: dir = 1 (próxima, dedo para a esquerda) ou -1 (anterior); devolve true se mudou.
 * Um gesto tratado por um elemento interior marca o evento e o exterior ignora-o (separadores antes das abas).
 */
export function useHorizontalPager(ref, onSwipe, { enabled = true, follow = 0.35 } = {}) {
  const cb = useRef(onSwipe);
  useEffect(() => {
    cb.current = onSwipe;
  }, [onSwipe]);

  useEffect(() => {
    const root = ref.current;
    if (!root || !enabled) return undefined;
    let s = null;
    const reset = () => {
      root.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
      root.style.transform = '';
    };
    const onStart = (e) => {
      if (e.touches.length !== 1 || isEditable(e.target) || isIgnored(e.target) || insideHorizontalScroller(e.target, root) || e.__pagerClaimed) {
        s = null;
        return;
      }
      // Folhas e modais por cima: o gesto pertence-lhes, não às abas por baixo
      if (document.body.dataset.scrollLocked === '1' || (e.target.closest?.('[aria-modal="true"]') && !root.closest('[aria-modal="true"]'))) {
        s = null;
        return;
      }
      e.__pagerClaimed = true;
      const t = e.touches[0];
      s = { x: t.clientX, y: t.clientY, axis: null, active: false, samples: [], dx: 0 };
    };
    const onMove = (e) => {
      if (!s) return;
      const t = e.touches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (!s.axis) {
        s.axis = decideAxis(dx, dy, 12);
        if (!s.axis) return;
        if (s.axis !== 'x') {
          s = null;
          return;
        }
        s.active = true;
        root.style.transition = 'none';
      }
      if (!s.active) return;
      e.preventDefault();
      s.dx = dx;
      if (!prefersReduced()) root.style.transform = `translate3d(${dx * follow}px,0,0)`;
      s.samples.push({ t: e.timeStamp, v: dx });
      if (s.samples.length > 8) s.samples.shift();
    };
    const onEnd = () => {
      if (!s?.active) {
        s = null;
        return;
      }
      const { dx, samples } = s;
      s = null;
      const v = velocityOf(samples);
      const dir = dx < 0 ? 1 : -1;
      const counted = passes(Math.abs(dx), Math.abs(v) * (Math.sign(v) === Math.sign(dx) ? 1 : -1), { distance: 90, velocity: 0.45 });
      reset();
      if (counted && cb.current?.(dir)) triggerHaptic(8);
    };
    root.addEventListener('touchstart', onStart, { passive: true });
    root.addEventListener('touchmove', onMove, { passive: false });
    root.addEventListener('touchend', onEnd);
    root.addEventListener('touchcancel', onEnd);
    return () => {
      root.removeEventListener('touchstart', onStart);
      root.removeEventListener('touchmove', onMove);
      root.removeEventListener('touchend', onEnd);
      root.removeEventListener('touchcancel', onEnd);
      root.style.transform = '';
      root.style.transition = '';
    };
  }, [ref, enabled, follow]);
}

/**
 * Puxar para atualizar no topo da página ou do contentor com scroll próprio. `onRefresh` devolve uma Promise.
 * `pull`: MotionValue com a distância visível (para o indicador).
 */
export function usePullToRefresh(ref, pull, onRefresh, { enabled = true, threshold = 72 } = {}) {
  const cb = useRef(onRefresh);
  useEffect(() => {
    cb.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    const root = ref.current;
    if (!root || !enabled || !pull) return undefined;
    let s = null;
    let busy = false;
    const onStart = (e) => {
      if (busy || e.touches.length !== 1 || window.scrollY > 0 || verticalScrollTop(e.target, root) > 0 || isEditable(e.target) || isIgnored(e.target) || document.body.dataset.scrollLocked === '1' || e.target.closest?.('[aria-modal="true"]')) {
        s = null;
        return;
      }
      const t = e.touches[0];
      s = { x: t.clientX, y: t.clientY, axis: null, active: false, armed: false };
    };
    const onMove = (e) => {
      if (!s) return;
      const t = e.touches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (!s.axis) {
        s.axis = decideAxis(dx, dy);
        if (!s.axis) return;
        if (s.axis !== 'y' || dy <= 0 || window.scrollY > 0) {
          s = null;
          return;
        }
        s.active = true;
      }
      if (!s.active) return;
      e.preventDefault();
      const d = rubberband(dy * 0.6, threshold);
      pull.set(d);
      if (!s.armed && d >= threshold) {
        s.armed = true;
        triggerHaptic(10);
      } else if (s.armed && d < threshold) s.armed = false;
    };
    const onEnd = async () => {
      if (!s?.active) {
        s = null;
        return;
      }
      const armed = s.armed;
      s = null;
      if (!armed) {
        animate(pull, 0, SPRING_BACK);
        return;
      }
      busy = true;
      animate(pull, threshold * 0.75, SPRING_BACK);
      try {
        await cb.current?.();
      } finally {
        busy = false;
        animate(pull, 0, SPRING_BACK);
      }
    };
    root.addEventListener('touchstart', onStart, { passive: true });
    root.addEventListener('touchmove', onMove, { passive: false });
    root.addEventListener('touchend', onEnd);
    root.addEventListener('touchcancel', onEnd);
    return () => {
      root.removeEventListener('touchstart', onStart);
      root.removeEventListener('touchmove', onMove);
      root.removeEventListener('touchend', onEnd);
      root.removeEventListener('touchcancel', onEnd);
    };
  }, [ref, pull, enabled, threshold]);
}

/**
 * Linha de lista que desliza para a esquerda e mostra ações de `width` px, como no Mail. `x`: MotionValue da linha.
 * Os primeiros 18 px do ecrã ficam livres para o gesto de voltar.
 */
export function useRowSwipe(ref, x, { width, open, onOpenChange }) {
  const state = useRef({ width, open, onOpenChange });
  useEffect(() => {
    state.current = { width, open, onOpenChange };
  }, [width, open, onOpenChange]);

  useEffect(() => {
    const controls = animate(x, open ? -width : 0, prefersReduced() ? { duration: 0 } : SPRING_BACK);
    return () => controls.stop();
  }, [x, open, width]);

  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    let s = null;
    const onStart = (e) => {
      const t = e.touches[0];
      s = e.touches.length === 1 && t.clientX > 18 ? { x: t.clientX, y: t.clientY, from: x.get(), axis: null, samples: [] } : null;
    };
    const onMove = (e) => {
      if (!s) return;
      const t = e.touches[0];
      const dx = t.clientX - s.x;
      if (!s.axis) {
        s.axis = decideAxis(dx, t.clientY - s.y);
        if (!s.axis) return;
        if (s.axis !== 'x' || (dx > 0 && s.from >= 0)) {
          s = null;
          return;
        }
      }
      e.preventDefault();
      x.set(-rubberband(-(s.from + dx), state.current.width));
      s.samples.push({ t: e.timeStamp, v: dx });
      if (s.samples.length > 8) s.samples.shift();
    };
    const onEnd = () => {
      if (!s?.axis) {
        s = null;
        return;
      }
      const v = velocityOf(s.samples);
      const { width: w, open: wasOpen, onOpenChange: change } = state.current;
      const next = Math.abs(v) > 0.4 ? v < 0 : x.get() < -w / 2;
      s = null;
      if (next !== wasOpen) {
        if (next) triggerHaptic(8);
        change(next);
      } else animate(x, next ? -w : 0, prefersReduced() ? { duration: 0 } : SPRING_BACK);
    };
    root.addEventListener('touchstart', onStart, { passive: true });
    root.addEventListener('touchmove', onMove, { passive: false });
    root.addEventListener('touchend', onEnd);
    root.addEventListener('touchcancel', onEnd);
    return () => {
      root.removeEventListener('touchstart', onStart);
      root.removeEventListener('touchmove', onMove);
      root.removeEventListener('touchend', onEnd);
      root.removeEventListener('touchcancel', onEnd);
    };
  }, [ref, x]);
}

/**
 * Arrastar a partir da borda esquerda do ecrã (abre o menu lateral). Dispara logo que a intenção é clara
 * (12 px para a direita a partir dos primeiros 28 px), para a gaveta entrar com a mola enquanto o dedo ainda se move.
 */
export function useEdgeSwipe(onOpen, { enabled = true, edge = 28 } = {}) {
  const cb = useRef(onOpen);
  useEffect(() => {
    cb.current = onOpen;
  }, [onOpen]);
  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return undefined;
    let s = null;
    const onStart = (e) => {
      const t = e.touches[0];
      if (e.touches.length !== 1 || t.clientX > edge || document.body.dataset.scrollLocked === '1' || isIgnored(e.target) || e.target.closest?.('nav')) {
        s = null;
        return;
      }
      e.__pagerClaimed = true;
      s = { x: t.clientX, y: t.clientY };
    };
    const onMove = (e) => {
      if (!s) return;
      const t = e.touches[0];
      const axis = decideAxis(t.clientX - s.x, t.clientY - s.y, 12);
      if (!axis) return;
      if (axis === 'x' && t.clientX > s.x) {
        e.preventDefault();
        triggerHaptic(8);
        cb.current?.();
      }
      s = null;
    };
    const onEnd = () => {
      s = null;
    };
    document.addEventListener('touchstart', onStart, { passive: true, capture: true });
    document.addEventListener('touchmove', onMove, { passive: false, capture: true });
    document.addEventListener('touchend', onEnd, { capture: true });
    return () => {
      document.removeEventListener('touchstart', onStart, { capture: true });
      document.removeEventListener('touchmove', onMove, { capture: true });
      document.removeEventListener('touchend', onEnd, { capture: true });
    };
  }, [enabled, edge]);
}
