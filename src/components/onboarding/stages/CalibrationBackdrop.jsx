import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

// Para onde a aura safira viaja em cada passo (centro da aura, em unidades do ecrã)
const AURA_STOPS = [
  { x: '78vw', y: '12vh' },
  { x: '22vw', y: '26vh' },
  { x: '72vw', y: '40vh' },
  { x: '30vw', y: '16vh' },
  { x: '80vw', y: '30vh' },
  { x: '18vw', y: '44vh' },
  { x: '64vw', y: '18vh' },
  { x: '26vw', y: '36vh' }
];

/**
 * Atmosfera da calibração, atrás de cada pergunta: grelha de laboratório que se dissolve, aura safira que viaja
 * de passo para passo, brilho marinho fixo em baixo e o número do passo gigante em contorno (estilo editorial).
 * Só transform e opacity; estático com movimento reduzido.
 */
export default function CalibrationBackdrop({ step, numeral }) {
  const reduce = useReducedMotion();
  const p = AURA_STOPS[step % AURA_STOPS.length];
  const mask = 'radial-gradient(ellipse 95% 70% at 50% 28%, black 18%, transparent 78%)';

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <svg className="absolute inset-0 w-full h-full" style={{ maskImage: mask, WebkitMaskImage: mask }}>
        <defs>
          <pattern id="calib-dots" width="22" height="22" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill="white" fillOpacity="0.08" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#calib-dots)" />
      </svg>

      <motion.div
        className="absolute -left-[270px] -top-[270px] w-[540px] h-[540px] rounded-full will-change-transform"
        style={{ background: 'radial-gradient(circle, var(--color-pro-glow) 0%, transparent 62%)', opacity: 0.55 }}
        initial={false}
        animate={{ x: p.x, y: p.y }}
        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 38, damping: 16 }}
      />
      <div
        className="absolute -bottom-48 -left-40 w-[460px] h-[460px] rounded-full"
        style={{ background: 'radial-gradient(circle, var(--color-accent) 0%, transparent 64%)', opacity: 0.4 }}
      />

      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={numeral}
          className="absolute -right-2 top-[calc(env(safe-area-inset-top,0px)+64px)] font-display font-bold leading-none tracking-[-0.06em] tabular-nums text-transparent select-none"
          style={{ fontSize: 'min(54vw, 236px)', WebkitTextStroke: '1.5px var(--color-pro)' }}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 48 }}
          animate={{ opacity: 0.17, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -48 }}
          transition={{ type: 'spring', stiffness: 220, damping: 28 }}
        >
          {numeral}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}
