import React, { useEffect, useRef, useState } from 'react';
import { animate, motion, useReducedMotion } from 'motion/react';
import { radarPoints } from '../stageMath';

const SIZE = 300;
const C = SIZE / 2;
const R = 104;
const SPRING = { type: 'spring', stiffness: 120, damping: 20 };
// Rótulos laterais ancorados para fora, para nunca tocarem nos vértices
const anchorOf = (x) => (x < C - 20 ? 'end' : x > C + 20 ? 'start' : 'middle');
const toStr = (pts) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

/**
 * Assinatura do protocolo: radar de 6 eixos desenhado a partir das respostas. Os eixos acendem em sequência,
 * o polígono cresce do centro e, quando o plano real fica pronto, assenta nos valores finais (calibração visível).
 * `axes`: signatureValues(). `ready`: plano gerado.
 */
export default function SignatureRadar({ axes, ready }) {
  const reduce = useReducedMotion();
  const n = axes.length;
  const outer = radarPoints(Array(n).fill(1), C, C, R);
  const labels = radarPoints(Array(n).fill(1.22), C, C, R);

  // Recalibração: quando os valores mudam (plano pronto), o polígono desliza dos valores antigos para os novos
  const target = axes.map((a) => a.value);
  const key = target.join(',');
  const [vals, setVals] = useState(target);
  const fromRef = useRef(target);
  useEffect(() => {
    const from = fromRef.current;
    const to = key.split(',').map(Number);
    fromRef.current = to;
    if (reduce || from.join(',') === key) {
      setVals(to);
      return undefined;
    }
    const c = animate(0, 1, { type: 'spring', stiffness: 120, damping: 20, onUpdate: (t) => setVals(to.map((v, i) => from[i] + (v - from[i]) * t)) });
    return () => c.stop();
  }, [key, reduce]);
  const live = radarPoints(vals, C, C, R);

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="w-full max-w-[320px] mx-auto h-auto overflow-visible" role="img" aria-label={`Assinatura do protocolo: ${axes.map((a) => `${a.label} ${a.display}`).join(', ')}`}>
      <defs>
        <radialGradient id="sig-fill" cx="50%" cy="50%" r="50%">
          <stop offset="0%" style={{ stopColor: 'var(--color-pro)', stopOpacity: 0.55 }} />
          <stop offset="100%" style={{ stopColor: 'var(--color-pro-strong)', stopOpacity: 0.18 }} />
        </radialGradient>
      </defs>

      {/* Grelha hexagonal */}
      {[0.33, 0.66, 1].map((k) => (
        <polygon key={k} points={toStr(radarPoints(Array(n).fill(k), C, C, R))} fill="none" className="stroke-white/[0.07]" strokeWidth="1" />
      ))}

      {/* Eixos, a acender em sequência */}
      {outer.map(([x, y], i) => (
        <motion.line
          key={i}
          x1={C}
          y1={C}
          x2={x}
          y2={y}
          className="stroke-white/[0.12]"
          strokeWidth="1"
          initial={reduce ? false : { pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ delay: 0.1 + i * 0.12, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        />
      ))}

      {/* Polígono: cresce do centro e recalibra quando o plano fica pronto */}
      <motion.polygon
        points={toStr(live)}
        fill="url(#sig-fill)"
        className="stroke-pro"
        strokeWidth="2.5"
        strokeLinejoin="round"
        style={{ transformOrigin: `${C}px ${C}px`, filter: 'drop-shadow(0 0 16px var(--color-pro-glow))' }}
        initial={reduce ? false : { scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={reduce ? { duration: 0 } : { scale: { ...SPRING, delay: 0.85 }, opacity: { delay: 0.85, duration: 0.3 } }}
      />
      {live.map(([x, y], i) => (
        <motion.circle
          key={i}
          r="4.5"
          className={ready ? 'fill-white stroke-pro' : 'fill-pro stroke-pro'}
          strokeWidth="2"
          cx={x}
          cy={y}
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={reduce ? { duration: 0 } : { delay: 1.15 + i * 0.05, duration: 0.25 }}
        />
      ))}

      {/* Rótulos e percentagens */}
      {labels.map(([x, y], i) => (
        <motion.g key={axes[i].id} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 + i * 0.12 }}>
          <text x={x} y={y - 6} textAnchor={anchorOf(x)} className="fill-zinc-400 text-[11px] font-semibold">
            {axes[i].label}
          </text>
          <text x={x} y={y + 9} textAnchor={anchorOf(x)} className={`text-[12px] font-bold tabular-nums ${ready ? 'fill-white' : 'fill-zinc-600'}`}>
            {ready ? axes[i].display : '..'}
          </text>
        </motion.g>
      ))}
    </svg>
  );
}
