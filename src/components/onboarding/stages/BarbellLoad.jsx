import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { barbellLoad } from '../stageMath';

const SPRING = { type: 'spring', stiffness: 420, damping: 30 };
// Altura relativa (0 a 1) e espessura de cada anilha, em kg e em lb
const KG = { 25: [1, 14], 20: [1, 12], 15: [0.86, 11], 10: [0.72, 10], 5: [0.54, 9], 2.5: [0.42, 8], 1.25: [0.34, 7] };
const LB = { 45: [1, 14], 35: [0.9, 12], 25: [0.76, 11], 10: [0.58, 9], 5: [0.46, 8], 2.5: [0.36, 7] };
const fmt = (n) => String(n).replace('.', ',');

/** Um lado da barra: anilhas da maior (junto ao centro) para a menor, a entrar e sair com mola. */
function Side({ plates, dims, mirror, reduce }) {
  return (
    <div className={`h-full flex items-center gap-[2px] ${mirror ? 'flex-row-reverse' : ''}`}>
      <AnimatePresence initial={false} mode="popLayout">
        {plates.map((p, i) => {
          const [h, w] = dims[p] || [0.4, 8];
          return (
            <motion.span
              key={`${i}-${p}`}
              layout
              initial={reduce ? { opacity: 0 } : { opacity: 0, scaleY: 0.3, x: mirror ? -14 : 14 }}
              animate={{ opacity: 1, scaleY: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scaleY: 0.3, x: mirror ? -14 : 14 }}
              transition={SPRING}
              className="rounded-[3px] bg-gradient-to-b from-pro to-pro-strong border border-white/15"
              style={{ height: `${h * 100}%`, width: w, opacity: 0.55 + h * 0.45 }}
            />
          );
        })}
      </AnimatePresence>
    </div>
  );
}

/**
 * O peso do atleta carregado numa barra olímpica, com a calculadora de anilhas da própria app.
 * Muda ao vivo enquanto a fita roda.
 */
export default function BarbellLoad({ weight, unit = 'kg' }) {
  const reduce = useReducedMotion();
  const { bar, plates, remainder } = barbellLoad(weight, unit);
  const dims = unit === 'lbs' ? LB : KG;
  const u = unit === 'lbs' ? 'lb' : 'kg';
  const perSide = plates.length ? plates.map(fmt).join(' + ') : 'sem anilhas';

  return (
    <div className="rounded-3xl border border-white/[0.07] bg-surface-2/70 px-4 pt-3.5 pb-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">O teu peso numa barra olímpica</p>
      <div className="relative mt-2 h-[104px] flex items-center justify-center" role="img" aria-label={`Barra de ${bar} ${u} com ${perSide} ${u} de cada lado`}>
        {/* Barra: punhos, mangas e o centro */}
        <span aria-hidden="true" className="absolute left-1 right-1 top-1/2 -translate-y-1/2 h-[6px] rounded-full bg-gradient-to-b from-zinc-300 to-zinc-500" />
        <span aria-hidden="true" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[34%] h-[8px] rounded-full bg-gradient-to-b from-zinc-200 to-zinc-500" />
        <div className="relative flex items-center justify-between w-full h-full px-2">
          <div className="h-full flex items-center"><Side plates={plates} dims={dims} mirror reduce={reduce} /></div>
          <div className="h-full flex items-center"><Side plates={plates} dims={dims} reduce={reduce} /></div>
        </div>
      </div>
      <p className="mt-1 text-center text-[12px] tabular-nums text-zinc-400">
        Barra {bar} {u} <span className="text-zinc-600">·</span> <span className="text-white font-semibold">{perSide}</span> {plates.length ? `${u} de cada lado` : ''}
        {remainder > 0 && <span className="text-zinc-500"> · +{fmt(remainder)} {u}</span>}
      </p>
    </div>
  );
}
