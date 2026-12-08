import React, { useId, useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { describeCurve } from '../../utils/mesocycleCurve';
import { tr } from '../../i18n/tr.js';

const EASE = [0.22, 1, 0.36, 1];
const W = 320;
const H = 132;
const PAD_X = 18;
const TOP = 22;
const BOTTOM = 96;

/** Caminho suave (curvas cúbicas com tangentes horizontais) por pontos já em coordenadas do SVG. */
function smoothPath(pts) {
  if (!pts.length) return '';
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const mx = (a.x + b.x) / 2;
    d += ` C ${mx} ${a.y}, ${mx} ${b.y}, ${b.x} ${b.y}`;
  }
  return d;
}

/**
 * Curva do mesociclo (4 semanas a subir e deload) desenhada em SVG.
 * `points`: mesocycleCurvePoints(). `currentWeek`: semana de hoje (anel). `lockedFrom`: semana a partir da qual
 * o grátis só vê a prévia (traço tracejado e rótulos esbatidos). `animate`: desenha a linha ao entrar.
 */
export default function MesocycleCurve({ points = [], currentWeek = 1, lockedFrom = null, animate = true, className = '' }) {
  const reduce = useReducedMotion();
  const gid = useId().replace(/:/g, '');
  const draw = animate && !reduce;

  const coords = useMemo(() => {
    const n = points.length;
    if (!n) return [];
    const step = n > 1 ? (W - PAD_X * 2) / (n - 1) : 0;
    // Escala a partir de um pouco abaixo do mínimo: a subida semanal (2,5% de carga) fica legível sem a exagerar
    const accum = points.filter((p) => !p.isDeload).map((p) => p.value);
    const min = accum.length ? Math.min(...accum) : Math.min(...points.map((p) => p.value));
    const lo = Math.max(0, Math.min(min - 0.04, min - (1 - min) * 1.2));
    const span = 1 - lo || 1;
    return points.map((p, i) => ({ ...p, x: PAD_X + i * step, y: BOTTOM - 6 - (BOTTOM - TOP - 6) * Math.max(0, Math.min(1, (p.value - lo) / span)) }));
  }, [points]);

  if (!coords.length) return null;
  const line = smoothPath(coords);
  const area = `${line} L ${coords[coords.length - 1].x} ${BOTTOM} L ${coords[0].x} ${BOTTOM} Z`;
  const lockIdx = lockedFrom ? coords.findIndex((c) => c.week >= lockedFrom) : -1;
  const lockX = lockIdx > 0 ? coords[lockIdx - 1].x : null;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={`w-full h-auto ${className}`} role="img" aria-label={describeCurve(points)}>
      <defs>
        <linearGradient id={`meso-area-${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--color-accent-hover)" stopOpacity="0.55" />
          <stop offset="100%" stopColor="var(--color-accent-hover)" stopOpacity="0" />
        </linearGradient>
        {lockX !== null && (
          <clipPath id={`meso-open-${gid}`}>
            <rect x="0" y="0" width={lockX} height={H} />
          </clipPath>
        )}
      </defs>

      <line x1={PAD_X} x2={W - PAD_X} y1={BOTTOM} y2={BOTTOM} stroke="rgba(255,255,255,0.08)" strokeWidth="1" />

      <motion.path
        d={area}
        fill={`url(#meso-area-${gid})`}
        initial={draw ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, delay: draw ? 0.6 : 0, ease: EASE }}
      />

      {lockX !== null && <path d={line} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="2" strokeDasharray="3 5" strokeLinecap="round" />}
      <motion.path
        d={line}
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.25"
        strokeLinecap="round"
        clipPath={lockX !== null ? `url(#meso-open-${gid})` : undefined}
        initial={draw ? { pathLength: 0 } : false}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.8, ease: EASE }}
      />

      {coords.map((c, i) => {
        const locked = lockIdx >= 0 && i >= lockIdx;
        const isNow = c.week === currentWeek;
        return (
          <motion.g
            key={c.week}
            initial={draw ? { opacity: 0, y: 4 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: draw ? 0.5 + i * 0.06 : 0, ease: EASE }}
          >
            {isNow && !reduce && (
              <motion.circle
                cx={c.x}
                cy={c.y}
                r="9"
                fill="none"
                stroke="rgba(255,255,255,0.5)"
                strokeWidth="1"
                initial={{ scale: 0.6, opacity: 0.9 }}
                animate={{ scale: 1.5, opacity: 0 }}
                transition={{ duration: 0.8, delay: draw ? 1.1 : 0.2, ease: EASE }}
                style={{ transformOrigin: `${c.x}px ${c.y}px` }}
              />
            )}
            <circle cx={c.x} cy={c.y} r={isNow ? 4.5 : 3.25} fill={locked ? '#000000' : '#ffffff'} stroke={locked ? 'rgba(255,255,255,0.4)' : 'none'} strokeWidth="1.25" />
            <text x={c.x} y={c.y - 10} textAnchor="middle" className="tabular-nums" fontSize="9.5" fill={locked ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.62)'}>
              {c.isDeload ? tr('pro:curve.deload') : tr('pro:curve.rir', { targetRir: c.targetRir })}
            </text>
            <text x={c.x} y={BOTTOM + 20} textAnchor="middle" fontSize="10.5" fontWeight={isNow ? 700 : 500} fill={isNow ? '#ffffff' : locked ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.55)'}>
              {tr('pro:curve.semana', { week: c.week })}
            </text>
          </motion.g>
        );
      })}
    </svg>
  );
}
