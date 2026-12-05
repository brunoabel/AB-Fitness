import React, { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { EASE } from './experience/motionSpec';

// Ilustração (não são dados do utilizador): 8 semanas, mesociclo 4+1 com deload na S5 vs. progressão sem ajuste que estagna
const PRO = [100, 104, 108, 112, 106, 115, 119, 124];
const FLAT = [100, 104, 107, 108, 108, 108.5, 108, 108.5];
const W = 320;
const PAD_X = 10;
const TOP = 14;
const MIN = 96;
const MAX = 128;

/** Caminho suave (Catmull-Rom para Bézier). */
function smooth(p) {
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i += 1) {
    const p0 = p[i - 1] || p[i];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[i + 2] || p2;
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
  }
  return d;
}

/**
 * Curva de carga em 8 semanas (ilustração). `variant`: 'pro' (sobe com deload, safira) ou 'free' (estagna, cinzento).
 * `height`: altura do viewBox. Estático com movimento reduzido.
 */
export default function ProGainChart({ variant = 'pro', height = 96 }) {
  const reduce = useReducedMotion();
  const id = useId().replace(/:/g, '');
  const isPro = variant === 'pro';
  const bottom = height - 8;
  const pt = (v, i) => [PAD_X + (i * (W - PAD_X * 2)) / (PRO.length - 1), bottom - ((v - MIN) / (MAX - MIN)) * (bottom - TOP)];
  const values = isPro ? PRO : FLAT;
  const points = values.map(pt);
  const path = smooth(points);
  const end = points[points.length - 1];
  const area = `${path} L${end[0]},${bottom} L${PAD_X},${bottom} Z`;
  const draw = (delay, duration) => (reduce ? { initial: false } : { initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { delay, duration, ease: EASE } });
  const fade = (delay) => (reduce ? { initial: false } : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { delay, duration: 0.4, ease: EASE } });

  return (
    <svg
      viewBox={`0 0 ${W} ${height}`}
      className="w-full h-auto overflow-visible"
      role="img"
      aria-label={isPro ? 'Ilustração: com o PRO a carga sobe semana a semana, com um deload na semana 5.' : 'Ilustração: sem ajuste, a carga estagna a partir da semana 4.'}
    >
      <defs>
        <linearGradient id={`area-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: 'var(--color-pro)', stopOpacity: 0.35 }} />
          <stop offset="100%" style={{ stopColor: 'var(--color-pro)', stopOpacity: 0 }} />
        </linearGradient>
      </defs>
      <line x1={PAD_X} x2={W - PAD_X} y1={bottom} y2={bottom} className="stroke-white/[0.06]" strokeWidth="1" />

      {isPro ? (
        <>
          <motion.path d={area} fill={`url(#area-${id})`} {...fade(1)} />
          <motion.path d={path} fill="none" className="stroke-pro" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" {...draw(0.3, 1.1)} />
          <motion.g {...(reduce ? { initial: false } : { initial: { opacity: 0, scale: 0.4 }, animate: { opacity: 1, scale: 1 }, transition: { delay: 1.3, type: 'spring', stiffness: 300, damping: 22 } })} style={{ transformOrigin: `${end[0]}px ${end[1]}px` }}>
            <circle cx={end[0]} cy={end[1]} r="10" className="fill-pro/25" />
            <circle cx={end[0]} cy={end[1]} r="4.5" className="fill-pro" />
          </motion.g>
          <motion.text {...fade(0.9)} x={points[4][0]} y={points[4][1] + 15} textAnchor="middle" className="fill-zinc-500 text-[10px] font-medium">Deload</motion.text>
        </>
      ) : (
        <>
          <path d={path} fill="none" className="stroke-zinc-600" strokeWidth="2.5" strokeDasharray="2 6" strokeLinecap="round" />
          <circle cx={end[0]} cy={end[1]} r="4" className="fill-zinc-700" />
          <text x={end[0]} y={end[1] - 10} textAnchor="end" className="fill-zinc-500 text-[11px] font-semibold">Platô</text>
        </>
      )}
    </svg>
  );
}
