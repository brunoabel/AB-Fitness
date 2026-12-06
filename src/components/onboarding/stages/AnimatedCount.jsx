import React, { useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'motion/react';

/**
 * Número que conta até ao valor novo (contadores dos instrumentos e do final). Em repouso mostra o valor exato.
 * `format(n)`: texto a partir do número arredondado. `from`: valor inicial na primeira montagem (conta desde aí).
 */
export default function AnimatedCount({ value, from: initialFrom, format = (n) => String(n), duration = 0.5, className = '' }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(initialFrom ?? value);
  const from = useRef(initialFrom ?? value);

  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (reduce || !Number.isFinite(start) || !Number.isFinite(value) || start === value) {
      setShown(value);
      return undefined;
    }
    const c = animate(start, value, { duration, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setShown(v) });
    return () => c.stop();
  }, [value, reduce, duration]);

  const n = Number.isFinite(shown) ? Math.round(shown) : shown;
  return (
    <span className={`tabular-nums ${className}`}>
      <span aria-hidden="true">{Number.isFinite(n) ? format(n) : '-'}</span>
      <span className="sr-only">{Number.isFinite(value) ? format(value) : ''}</span>
    </span>
  );
}
