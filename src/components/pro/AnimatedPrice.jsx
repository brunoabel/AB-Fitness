import React, { useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'motion/react';
import { formatMoney } from '../../utils/priceDisplay';

/**
 * Preço faturado com transição numérica ao trocar de plano. Em repouso mostra sempre o `priceString` exato da loja
 * (StoreKit ou Stripe, regra 3.1.2); só os quadros intermédios usam formatMoney. Sem animação com movimento reduzido.
 * `plan`: { priceString, price, currencyCode }.
 */
export default function AnimatedPrice({ plan, className = '' }) {
  const reduce = useReducedMotion();
  const [frame, setFrame] = useState(null);
  const fromRef = useRef(null);
  const target = Number(plan?.price);

  useEffect(() => {
    const from = fromRef.current;
    fromRef.current = Number.isFinite(target) ? target : null;
    if (reduce || from === null || !Number.isFinite(target) || from === target) {
      setFrame(null);
      return undefined;
    }
    const controls = animate(from, target, {
      duration: 0.45,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setFrame(v),
      onComplete: () => setFrame(null)
    });
    return () => controls.stop();
  }, [target, reduce]);

  const text = frame === null ? plan?.priceString || '' : formatMoney(frame, plan?.currencyCode || 'EUR');
  return (
    <span className={`tabular-nums ${className}`}>
      <span aria-hidden="true">{text}</span>
      <span className="sr-only">{plan?.priceString || ''}</span>
    </span>
  );
}
