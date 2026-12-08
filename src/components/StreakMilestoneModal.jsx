import React, { useEffect, useRef, useState } from 'react';
import { useOverlay } from '../hooks/useOverlay';
import { AnimatePresence, motion, animate, useMotionValue, useTransform, useReducedMotion } from 'motion/react';
import { Flame, Share2 } from 'lucide-react';
import { buildStreakResultCard, shareStreakResultCard } from '../utils/streakResultCard';
import { sound, triggerHaptic } from '../utils/audio';
import { tr } from '../i18n/tr.js';

const EASE_OUT = [0.23, 1, 0.32, 1];
const RULER_MILESTONES = [3, 7, 10, 30, 60, 100];
const RING_R = 90;
const RING_CIRC = 2 * Math.PI * RING_R;

/**
 * Celebração de sequência de dias no padrão Apple Studio OLED:
 * brilho especular monocromático, anel + chama vetorial branca, contador em rolagem e régua de marcos.
 */
export default function StreakMilestoneModal({ streakInfo, onClose }) {
  useOverlay(onClose, { enabled: Boolean(streakInfo) });
  const reduce = useReducedMotion();
  const [isSharing, setIsSharing] = useState(false);
  const counterRef = useRef(null);
  const ringProgress = useMotionValue(streakInfo?.previousProgress ?? 0);
  const ringOffset = useTransform(ringProgress, (p) => RING_CIRC * (1 - p));

  const { streakDays, previousStreakDays, isMilestone, title, tier, nextMilestone, progressToNext } = streakInfo || {};

  useEffect(() => {
    if (!streakInfo) return undefined;

    const ringControls = animate(ringProgress, progressToNext, {
      duration: reduce ? 0 : 0.9,
      delay: reduce ? 0 : 0.18,
      ease: EASE_OUT
    });

    let counterControls;
    const counterTimer = setTimeout(() => {
      triggerHaptic(isMilestone ? [18, 45, 24, 60, 30] : [18, 45, 24]);
      if (isMilestone) sound.playVictory();
      else sound.playSuccess();

      if (counterRef.current) {
        if (reduce) {
          counterRef.current.textContent = String(streakDays);
        } else {
          counterControls = animate(previousStreakDays, streakDays, {
            duration: 0.72,
            ease: EASE_OUT,
            onUpdate: (v) => {
              if (counterRef.current) counterRef.current.textContent = Math.round(v);
            }
          });
        }
      }
    }, reduce ? 0 : 320);

    return () => {
      ringControls.stop();
      counterControls?.stop();
      clearTimeout(counterTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleShare = async () => {
    triggerHaptic(10);
    setIsSharing(true);
    try {
      const blob = await buildStreakResultCard({ streakDays, title, tier });
      await shareStreakResultCard(blob, { streakDays });
    } catch {}
    setIsSharing(false);
  };

  if (!streakInfo) return null;
  const highestReached = [...RULER_MILESTONES].reverse().find((m) => m <= streakDays) ?? null;

  return (
    <AnimatePresence>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={tr('home:streakMilestone.marcoDeSequencia')}
        className="fixed inset-0 z-[95] flex items-center justify-center px-5 pt-[calc(env(safe-area-inset-top,0px)+20px)] pb-[calc(env(safe-area-inset-bottom,0px)+20px)] overflow-y-auto"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25, ease: EASE_OUT }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Palco OLED com brilho especular monocromático */}
        <div className="absolute inset-0 bg-black/95" aria-hidden />
        <motion.div
          aria-hidden
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(circle at 50% 34%, rgba(255,255,255,0.08), transparent 60%)' }}
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduce ? 0 : 0.45, ease: EASE_OUT }}
        />

        <motion.div
          className="relative w-full max-w-sm flex flex-col items-center text-center"
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0 : 0.36, delay: reduce ? 0 : 0.08, ease: EASE_OUT }}
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-300">
            {isMilestone ? tr('home:streakMilestone.marcoAtingido', { title: title }) : tr('home:streakMilestone.sequenciaEmCurso')}
          </p>

          {/* Anel de progresso + chama branca */}
          <div className="relative w-52 h-52 mt-5 flex items-center justify-center">
            <svg viewBox="0 0 220 220" className="absolute inset-0 -rotate-90" aria-hidden>
              <circle cx="110" cy="110" r={RING_R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="6" />
              <motion.circle
                cx="110"
                cy="110"
                r={RING_R}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={RING_CIRC}
                style={{ strokeDashoffset: ringOffset }}
              />
            </svg>

            <motion.div
              initial={reduce ? false : { scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={reduce ? { duration: 0.16 } : { type: 'spring', duration: 0.5, bounce: 0.14, delay: 0.14 }}
              className="w-24 h-24 rounded-full flex items-center justify-center bg-white/[0.04] border border-white/[0.14]"
            >
              <Flame className="w-9 h-9 text-white fill-white" strokeWidth={1.6} aria-hidden="true" />
            </motion.div>
          </div>

          {/* Contador monumental em rolagem */}
          <div className="mt-4 flex items-baseline gap-2">
            <span ref={counterRef} className="font-display font-bold text-white text-[72px] tracking-[-0.04em] leading-none tabular-nums">
              {reduce ? streakDays : previousStreakDays}
            </span>
            <span className="text-sm font-medium text-zinc-400">
              {streakDays === 1 ? tr('home:streakMilestone.diaSeguido') : tr('home:streakMilestone.diasSeguidos')}
            </span>
          </div>

          {title && (
            <h2 className="mt-1.5 font-heading font-bold text-2xl text-white tracking-[-0.025em]">{title}</h2>
          )}

          <p className="mt-1.5 text-xs text-zinc-400">
            {nextMilestone
              ? tr('home:streakMilestone.faltamParaOProximo', { value: nextMilestone - streakDays, value2: nextMilestone - streakDays === 1 ? tr('common:words.dia') : tr('common:words.dias'), nextMilestone: nextMilestone })
              : tr('home:streakMilestone.jaUltrapassasteTodosOs')}
          </p>

          {/* Régua de marcos */}
          <motion.div
            className="mt-6 flex items-center gap-2"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reduce ? 0 : 0.32, delay: reduce ? 0 : 0.45, ease: EASE_OUT }}
          >
            {RULER_MILESTONES.map((m) => (
              <span
                key={m}
                className={`text-[11px] font-bold tabular-nums ${
                  m === highestReached ? 'text-white' : m <= streakDays ? 'text-zinc-400' : 'text-zinc-500'
                }`}
              >
                {m}
              </span>
            )).reduce((acc, el, i) => (i === 0 ? [el] : [...acc, <span key={`dot-${i}`} className="text-zinc-600" aria-hidden="true">·</span>, el]), [])}
          </motion.div>

          {/* Ações */}
          <motion.div
            className="mt-7 w-full space-y-2.5"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reduce ? 0 : 0.3, delay: reduce ? 0 : 0.52, ease: EASE_OUT }}
          >
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[52px] rounded-full bg-primary text-app hover:bg-primary-hover glass-btn-primary font-semibold text-[15px] flex items-center justify-center cursor-pointer select-none"
            >
              {tr('home:streakMilestone.continuar')}
            </button>

            <button
              type="button"
              onClick={handleShare}
              disabled={isSharing}
              className="w-full min-h-[48px] rounded-full glass-btn text-white font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 select-none"
            >
              <Share2 className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
              <span>{isSharing ? tr('home:streakMilestone.aGerar') : tr('home:streakMilestone.partilhar')}</span>
            </button>
          </motion.div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
