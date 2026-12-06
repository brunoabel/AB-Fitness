import React, { useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Minus, Plus } from 'lucide-react';
import { DIAL_SWEEP, dialAngle, dialValue } from '../stageMath';
import { triggerHaptic } from '../../../utils/audio';

const SIZE = 280;
const C = SIZE / 2;
const R_TICK = 118;
const R_KNOB = 96;
const rad = (deg) => (deg * Math.PI) / 180;
const at = (deg, r) => [C + Math.cos(rad(deg)) * r, C + Math.sin(rad(deg)) * r];

/** Arco SVG entre dois ângulos (sentido horário). */
function arc(fromDeg, toDeg, r) {
  const [x1, y1] = at(fromDeg, r);
  const [x2, y2] = at(toDeg, r);
  const large = toDeg - fromDeg > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

/**
 * Idade num mostrador rotativo (como a bezel de um relógio): o dedo roda à volta do centro, os traços acendem até
 * ao valor e cada ano dá um toque háptico, mais firme de 5 em 5. Teclado e botões −/+ para precisão.
 */
export default function AgeDial({ value, min = 14, max = 90, onChange }) {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const [dragging, setDragging] = useState(false);
  const v = Number.isFinite(Number(value)) ? Number(value) : 25;
  const start = dialAngle(min, min, max);
  const end = start + DIAL_SWEEP;
  const angle = dialAngle(v, min, max);
  const [kx, ky] = at(angle, R_KNOB);

  const ticks = useMemo(() => {
    const out = [];
    for (let a = min; a <= max; a += 1) out.push(a);
    return out;
  }, [min, max]);

  const set = (next) => {
    const n = Math.min(max, Math.max(min, next));
    if (n !== v) {
      triggerHaptic(n % 5 === 0 ? 12 : 5);
      onChange(n);
    }
  };
  const fromPointer = (e) => {
    const r = ref.current.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * SIZE - C;
    const y = ((e.clientY - r.top) / r.height) * SIZE - C;
    if (Math.hypot(x, y) < 28) return; // centro morto: evita saltos ao passar pelo meio
    set(dialValue((Math.atan2(y, x) * 180) / Math.PI, min, max));
  };

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full max-w-[300px] aspect-square">
        <svg
          ref={ref}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="slider"
          tabIndex={0}
          aria-label="Idade"
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={v}
          aria-valuetext={`${v} anos`}
          data-gesture-ignore
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            setDragging(true);
            fromPointer(e);
          }}
          onPointerMove={(e) => dragging && fromPointer(e)}
          onPointerUp={() => setDragging(false)}
          onPointerCancel={() => setDragging(false)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
              e.preventDefault();
              set(v + 1);
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
              e.preventDefault();
              set(v - 1);
            }
          }}
          className="w-full h-full touch-none select-none cursor-grab active:cursor-grabbing outline-none"
        >
          <defs>
            <radialGradient id="age-dial-core" cx="50%" cy="45%" r="60%">
              <stop offset="0%" style={{ stopColor: 'var(--color-surface-3)' }} />
              <stop offset="100%" style={{ stopColor: 'var(--color-app)' }} />
            </radialGradient>
          </defs>

          {/* Traços da bezel: acendem até à idade */}
          {ticks.map((a) => {
            const deg = dialAngle(a, min, max);
            const major = a % 5 === 0;
            const [x1, y1] = at(deg, R_TICK);
            const [x2, y2] = at(deg, R_TICK - (major ? 14 : 7));
            const lit = a <= v;
            return <line key={a} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={major ? 2.2 : 1.2} strokeLinecap="round" className={`transition-colors duration-150 ${lit ? 'stroke-pro' : major ? 'stroke-zinc-600' : 'stroke-zinc-700'}`} />;
          })}
          {[min, 30, 50, 70, max].map((a) => {
            const [x, y] = at(dialAngle(a, min, max), R_KNOB - 19);
            return (
              <text key={a} x={x} y={y} textAnchor="middle" dominantBaseline="middle" className="fill-zinc-500 text-[11px] font-semibold tabular-nums">
                {a}
              </text>
            );
          })}

          {/* Pista e arco percorrido */}
          <path d={arc(start, end, R_KNOB)} fill="none" className="stroke-white/[0.06]" strokeWidth="10" strokeLinecap="round" />
          <motion.path
            d={arc(start, Math.max(start + 0.01, angle), R_KNOB)}
            fill="none"
            className="stroke-pro"
            strokeWidth="10"
            strokeLinecap="round"
            style={{ filter: 'drop-shadow(0 0 8px var(--color-pro-glow))' }}
          />

          {/* Núcleo com o número */}
          <circle cx={C} cy={C} r={70} fill="url(#age-dial-core)" className="stroke-white/[0.06]" strokeWidth="1" />

          {/* Botão do mostrador */}
          <motion.circle
            cx={kx}
            cy={ky}
            r={dragging ? 15 : 13}
            className="fill-white stroke-pro"
            strokeWidth="4"
            transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 30 }}
            style={{ filter: 'drop-shadow(0 0 10px var(--color-pro-glow))' }}
          />
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <motion.span
            key={v}
            initial={reduce ? false : { y: 4, opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.14 }}
            className="font-display text-[64px] font-bold leading-none tracking-[-0.04em] tabular-nums text-white"
          >
            {v}
          </motion.span>
          <span className="mt-1 text-[12px] font-semibold uppercase tracking-[0.18em] text-zinc-500">anos</span>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-3">
        {[-1, 1].map((d) => (
          <motion.button
            key={d}
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => set(v + d)}
            aria-label={d > 0 ? 'Mais um ano' : 'Menos um ano'}
            className="w-12 h-12 rounded-full bg-surface-2 border border-white/[0.08] flex items-center justify-center text-zinc-200 cursor-pointer"
          >
            {d > 0 ? <Plus className="w-5 h-5" strokeWidth={2} aria-hidden="true" /> : <Minus className="w-5 h-5" strokeWidth={2} aria-hidden="true" />}
          </motion.button>
        ))}
      </div>
    </div>
  );
}
