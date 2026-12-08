import React, { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { HandMetal } from 'lucide-react';
import { triggerHaptic } from '../../utils/audio';
import { tr } from '../../i18n/tr.js';

const PIECES = 64;
const EASE = [0.22, 1, 0.36, 1];

/** Confetes determinísticos (sem Math.random no render): posição, rota e atraso a partir do índice. */
function confettiOf(i) {
  const r = (n) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  return {
    left: r(1) * 100,
    drift: (r(2) - 0.5) * 160,
    rotate: (r(3) - 0.5) * 720,
    delay: r(4) * 0.5,
    duration: 1.8 + r(5) * 1.4,
    w: 6 + r(6) * 6,
    h: 10 + r(7) * 10,
    tone: i % 3
  };
}

/**
 * Celebração depois de ativar o PRO: "{Nome}, bem-vindo ao Clube PRO", Selo PRO a entrar com mola e confetes
 * safira e branco. Com movimento reduzido fica só o selo e o texto, sem confetes.
 */
export default function ProWelcome({ name, onDone }) {
  const reduce = useReducedMotion();
  const pieces = useMemo(() => Array.from({ length: PIECES }, (_, i) => confettiOf(i)), []);
  const first = String(name || '').trim().split(/\s+/)[0];

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={tr('pro:welcome.bemVindoAoClube')}
      className="fixed inset-0 z-[110] bg-app flex flex-col items-center justify-center px-8 text-center overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div aria-hidden="true" className="absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 w-[620px] h-[620px] rounded-full" style={{ background: 'radial-gradient(circle, var(--color-pro-glow) 0%, transparent 62%)' }} />

      {!reduce &&
        pieces.map((p, i) => (
          <motion.span
            key={i}
            aria-hidden="true"
            className={`absolute top-0 rounded-[2px] ${p.tone === 0 ? 'bg-pro' : p.tone === 1 ? 'bg-white' : 'bg-pro-strong'}`}
            style={{ left: `${p.left}%`, width: p.w, height: p.h }}
            initial={{ y: -40, x: 0, rotate: 0, opacity: 1 }}
            animate={{ y: '105vh', x: p.drift, rotate: p.rotate, opacity: [1, 1, 0.9, 0] }}
            transition={{ duration: p.duration, delay: p.delay, ease: 'easeIn' }}
          />
        ))}

      <motion.div
        className="relative w-28 h-28 rounded-full bg-gradient-to-b from-pro-cta to-pro-strong border border-white/20 flex items-center justify-center shadow-[0_20px_60px_-10px_var(--color-pro-glow)]"
        initial={reduce ? false : { scale: 0, rotate: -40 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.1 }}
      >
        <HandMetal className="w-14 h-14 text-white rotate-[14deg]" strokeWidth={2} aria-hidden="true" />
        {!reduce && (
          <motion.span
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-2 border-pro"
            initial={{ scale: 1, opacity: 0.8 }}
            animate={{ scale: 1.9, opacity: 0 }}
            transition={{ duration: 1.4, delay: 0.4, ease: 'easeOut' }}
          />
        )}
      </motion.div>

      <motion.p initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE, delay: 0.45 }} className="relative mt-8 text-[13px] font-bold uppercase tracking-[0.2em] text-pro">
        {tr('pro:welcome.proAtivo')}
      </motion.p>
      <motion.h1 initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: EASE, delay: 0.55 }} className="relative mt-3 font-heading text-[34px] leading-[1.08] font-bold tracking-tight text-white text-balance">
        {first ? tr('pro:welcome.bemVindoAoClube2', { first: first }) : tr('pro:welcome.bemVindoAoClube3')}
      </motion.h1>
      <motion.p initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE, delay: 0.7 }} className="relative mt-3 text-body text-zinc-300 max-w-sm">
        {tr('pro:welcome.oTeuPlanoPassa')}
      </motion.p>

      <motion.button
        type="button"
        initial={reduce ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE, delay: 0.9 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => {
          triggerHaptic(12);
          onDone?.();
          // Passo seguinte depois de pagar: o plano de 5 semanas que o PRO desbloqueou
          window.dispatchEvent(new CustomEvent('ab:navigate', { detail: { tab: 'dashboard', anchor: 'ab-mesocycle' } }));
        }}
        className="relative mt-10 w-full max-w-sm min-h-[56px] rounded-full glass-btn-pro font-bold text-[17px] cursor-pointer"
      >
        {tr('pro:welcome.verOMeuMesociclo')}
      </motion.button>
      <motion.button
        type="button"
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, delay: 1.05 }}
        onClick={() => onDone?.()}
        className="relative mt-2 w-full max-w-sm min-h-[48px] rounded-full text-[15px] font-medium text-zinc-300 cursor-pointer"
      >
        {tr('pro:welcome.agoraNao')}
      </motion.button>
    </motion.div>,
    document.body
  );
}
