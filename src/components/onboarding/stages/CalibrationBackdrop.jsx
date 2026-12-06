import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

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
 * de passo para passo e brilho marinho fixo em baixo.
 * Só transform e opacity; estático com movimento reduzido.
 */
export default function CalibrationBackdrop({ step }) {
  const reduce = useReducedMotion();
  const p = AURA_STOPS[step % AURA_STOPS.length];

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <svg className="absolute inset-x-0 top-0 w-full h-[70%]">
        <defs>
          <pattern id="calib-dots" width="22" height="22" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill="white" fillOpacity="0.08" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#calib-dots)" />
      </svg>
      <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 95% 70% at 50% 28%, transparent 30%, var(--color-app) 80%)' }} />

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

    </div>
  );
}
