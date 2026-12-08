import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { LEVELS, labelOf } from '../profileSchema';
import { LEVEL_ZONES, TIMELINE_MARKS, levelAt, levelGrid, positionForLevel } from '../stageMath';
import { triggerHaptic } from '../../../utils/audio';
import { tr } from '../../../i18n/tr.js';
import { Trans } from 'react-i18next';

const SPRING = { type: 'spring', stiffness: 320, damping: 32 };
const REPS_PER_SET = 8;

/**
 * Experiência como linha do tempo: arrastas o marcador pelo tempo que treinas e a grelha por baixo mostra o que
 * isso muda no treino real (séries iniciais nos básicos e repetições de reserva, vazadas, de RIR_TABLE/START_SETS).
 */
export default function LevelStage({ value, onSelect }) {
  const reduce = useReducedMotion();
  const trackRef = useRef(null);
  const [pos, setPos] = useState(() => positionForLevel(value));
  const [dragging, setDragging] = useState(false);
  const level = value;
  const grid = levelGrid(level);

  useEffect(() => {
    if (!dragging && value && levelAt(pos ?? -1) !== value) setPos(positionForLevel(value));
    // só reposiciona quando o nível muda por fora (por exemplo, voltar a este passo)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const fromPointer = (clientX) => {
    const r = trackRef.current.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width));
  };
  const apply = (p) => {
    setPos(p);
    const next = levelAt(p);
    if (next !== value) {
      triggerHaptic(12);
      onSelect(next);
    }
  };

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
    apply(fromPointer(e.clientX));
  };
  const onPointerMove = (e) => {
    if (!dragging) return;
    apply(fromPointer(e.clientX));
  };
  const onPointerUp = () => {
    setDragging(false);
  };
  const onKeyDown = (e) => {
    const idx = LEVEL_ZONES.findIndex((z) => z.id === value);
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      const z = LEVEL_ZONES[Math.min(LEVEL_ZONES.length - 1, idx + 1)];
      apply((z.from + z.to) / 2);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      const z = LEVEL_ZONES[Math.max(0, idx - 1)];
      apply((z.from + z.to) / 2);
    }
  };

  const shown = pos ?? 0;

  return (
    <div className="space-y-5">
      {/* Linha do tempo */}
      <div className="rounded-3xl border border-white/[0.07] bg-surface-2/70 px-4 pt-4 pb-3">
        <div className="flex justify-between gap-2 -mt-2" role="radiogroup" aria-label={tr('onboarding:levelStage.level')}>
          {LEVEL_ZONES.map((z) => (
            <button
              key={z.id}
              type="button"
              role="radio"
              aria-checked={value === z.id}
              onClick={() => apply((z.from + z.to) / 2)}
              className={`min-h-[44px] text-[13px] font-semibold transition-colors cursor-pointer ${value === z.id ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
              style={{ width: `${(z.to - z.from) * 100}%`, textAlign: z.id === 'beginner' ? 'left' : z.id === 'advanced' ? 'right' : 'center' }}
            >
              {labelOf(LEVELS, z.id)}
            </button>
          ))}
        </div>

        <div
          ref={trackRef}
          role="slider"
          tabIndex={0}
          aria-label={tr('onboarding:steps.level.title')}
          aria-valuemin={0}
          aria-valuemax={2}
          aria-valuenow={Math.max(0, LEVEL_ZONES.findIndex((z) => z.id === value))}
          aria-valuetext={value ? labelOf(LEVELS, value) : tr('onboarding:unset')}
          data-gesture-ignore
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
          className="relative mt-1 h-12 touch-none select-none cursor-pointer outline-none"
        >
          <span className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[6px] rounded-full bg-white/[0.06]" />
          {LEVEL_ZONES.slice(1).map((z) => (
            <span key={z.id} aria-hidden="true" className="absolute top-1/2 -translate-y-1/2 w-px h-4 bg-white/20" style={{ left: `${z.from * 100}%` }} />
          ))}
          <motion.span
            aria-hidden="true"
            className="absolute left-0 top-1/2 -translate-y-1/2 h-[6px] rounded-full bg-gradient-to-r from-pro-strong to-pro"
            initial={false}
            animate={{ width: `${shown * 100}%`, opacity: pos == null ? 0 : 1 }}
            transition={dragging || reduce ? { duration: 0 } : SPRING}
          />
          <motion.span
            aria-hidden="true"
            className="absolute top-1/2 w-7 h-7 -ml-3.5 -mt-3.5 rounded-full bg-white border-[3px] border-pro"
            initial={false}
            animate={{ left: `${shown * 100}%`, scale: dragging ? 1.18 : 1 }}
            transition={dragging || reduce ? { scale: SPRING, left: { duration: 0 } } : SPRING}
          >
          </motion.span>
        </div>

        <div className="relative h-4" aria-hidden="true">
          {TIMELINE_MARKS.map((m) => (
            <span
              key={m.id}
              className="absolute text-[11px] tabular-nums text-zinc-500 whitespace-nowrap"
              style={{ left: `${m.at * 100}%`, transform: m.at === 0 ? 'none' : m.at === 1 ? 'translateX(-100%)' : 'translateX(-50%)' }}
            >
              {m.label}
            </span>
          ))}
        </div>
      </div>

      {/* Grelha: séries iniciais nos básicos pesados, com as repetições de reserva vazadas */}
      <div className="rounded-3xl border border-white/[0.07] bg-surface-2/70 px-4 py-4" aria-live="polite">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[12px] font-medium text-zinc-500">{tr('onboarding:levelStage.example')}</p>
          {grid && (
            <p className="text-[12px] tabular-nums text-zinc-300">
              <Trans i18nKey="onboarding:levelStage.setsReserve" values={{ sets: grid.sets, rir: grid.rir }} components={{ sets: <span className="font-bold text-white" />, rir: <span className="font-bold text-pro" /> }} />
            </p>
          )}
        </div>
        {grid ? (
          <div className="mt-3 space-y-1.5" role="img" aria-label={tr('onboarding:levelStage.gridAria', { sets: grid.sets, rir: grid.rir })}>
            <AnimatePresence initial={false}>
              {Array.from({ length: grid.sets }, (_, s) => (
                <motion.div
                  key={s}
                  layout
                  initial={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  transition={SPRING}
                  className="flex items-center gap-1.5"
                >
                  <span className="w-12 shrink-0 text-[12px] font-medium text-zinc-500">{tr('onboarding:levelStage.set', { n: s + 1 })}</span>
                  {Array.from({ length: REPS_PER_SET }, (_, r) => {
                    const reserve = r >= REPS_PER_SET - grid.rir;
                    return (
                      <motion.span
                        key={r}
                        initial={false}
                        animate={{ opacity: 1 }}
                        className={`flex-1 h-3.5 rounded-[4px] transition-colors duration-300 ${reserve ? 'border border-dashed border-white/25 bg-transparent' : 'bg-gradient-to-b from-pro to-pro-strong'}`}
                      />
                    );
                  })}
                </motion.div>
              ))}
            </AnimatePresence>
            <p className="pt-1 text-[11px] text-zinc-500">{tr('onboarding:levelStage.legend')}</p>
          </div>
        ) : (
          <p className="mt-2 text-[13px] text-zinc-400">{tr('onboarding:levelStage.hint')}</p>
        )}
      </div>
    </div>
  );
}
