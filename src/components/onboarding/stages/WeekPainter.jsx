import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { DAYS, TRAINING_DAYS, WEEK_DAYS } from '../profileSchema';
import { paintDay } from '../stageMath';
import { buildPlanFromProfile } from '../../../data/planFromProfile';
import { triggerHaptic } from '../../../utils/audio';
import AnimatedCount from './AnimatedCount';
import { tr } from '../../../i18n/tr.js';
import { planText } from '../../../i18n/exerciseNames.js';

const SPRING = { type: 'spring', stiffness: 320, damping: 32 };
const MIN = Math.min(...DAYS);
const MAX = Math.max(...DAYS);

/**
 * Frequência como semana viva: arrastas o dedo pelos dias para os pintar (ou tocas), os pilares sobem e, por baixo,
 * aparece o foco real de cada sessão, calculado pelo gerador de planos com o que já respondeste.
 * `summary(profile)`: texto da divisão (splitSummaryOf).
 */
export default function WeekPainter({ profile, set, summary }) {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const paint = useRef(null);
  const [lastTouched, setLastTouched] = useState(null);
  const days = Array.isArray(profile.trainingDays) ? profile.trainingDays : [];
  const count = days.length;

  const commit = (next) => {
    set({ trainingDays: next, daysPerWeek: next.length >= MIN ? next.length : null, splitPreference: next.length === 6 ? profile.splitPreference : 'auto' });
  };
  const columnAt = (clientX) => {
    const r = ref.current.getBoundingClientRect();
    return Math.min(6, Math.max(0, Math.floor(((clientX - r.left) / r.width) * 7)));
  };
  const paintAt = (idx) => {
    const p = paint.current;
    if (!p || p.visited.has(idx)) return;
    p.visited.add(idx);
    const next = paintDay(p.days, idx, p.on, { min: p.on ? 0 : MIN, max: MAX });
    if (next === p.days || next.length === p.days.length) {
      triggerHaptic(20); // regra do mínimo ou do máximo
      return;
    }
    p.days = next;
    triggerHaptic(p.on ? 10 : 6);
    setLastTouched(idx);
    commit(next);
  };

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const idx = columnAt(e.clientX);
    paint.current = { on: !days.includes(idx), days, visited: new Set() };
    paintAt(idx);
  };
  const onPointerMove = (e) => {
    if (paint.current) paintAt(columnAt(e.clientX));
  };
  const onPointerUp = () => {
    paint.current = null;
  };

  // Sessões reais da semana pintada (o gerador corre em ~5 ms)
  const sessions = useMemo(() => {
    if (count < MIN) return [];
    try {
      const { plan } = buildPlanFromProfile(
        {
          ...profile,
          daysPerWeek: count,
          trainingDays: days,
          trainingLocation: profile.trainingLocation || 'gym',
          sessionMinutes: profile.sessionMinutes || 60
        },
        {}
      );
      return plan
        .map((d, i) => ({ idx: i, short: WEEK_DAYS[i]?.short, focus: !d.isRestDay && d.exercises?.length ? planText(d.focus || d.title) : null }))
        .filter((d) => d.focus);
    } catch {
      return [];
    }
    // o plano só depende destes campos
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days.join(','), count, profile.primaryGoal, profile.experienceLevel, profile.splitPreference]);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <p className="flex items-baseline gap-2">
          <AnimatedCount value={count} className="font-display text-[56px] font-bold leading-none tracking-[-0.04em] text-white" />
          <span className="text-[15px] font-semibold text-zinc-400">{tr('onboarding:weekPainter.daysPerWeek', { count })}</span>
        </p>
        {count >= MIN && <span className="pb-1.5 text-[12px] font-semibold text-pro text-right max-w-[48%] leading-tight">{summary({ ...profile, daysPerWeek: count })}</span>}
      </div>

      {/* Pilares: arrastar pinta, tocar alterna */}
      <div
        ref={ref}
        role="group"
        aria-label={tr('onboarding:weekPainter.aria')}
        data-gesture-ignore
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="relative grid grid-cols-7 gap-2 h-[168px] rounded-3xl border border-white/[0.07] bg-surface-2/70 px-2.5 pt-3 pb-2 touch-none select-none cursor-pointer"
      >
        {WEEK_DAYS.map((w) => {
          const on = days.includes(w.index);
          const order = on ? days.indexOf(w.index) + 1 : null;
          return (
            <div key={w.index} className="flex flex-col items-center justify-end gap-2 h-full">
              <div className="relative w-full flex-1 flex items-end">
                <motion.span
                  className={`w-full rounded-[12px] ${on ? 'bg-gradient-to-t from-pro-strong to-pro' : 'bg-white/[0.05]'}`}
                  initial={false}
                  animate={{ height: on ? '100%' : '22%' }}
                  transition={reduce ? { duration: 0 } : SPRING}
                />
                <AnimatePresence>
                  {on && (
                    <motion.span
                      key="n"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="absolute top-2 inset-x-0 text-center text-[11px] font-bold tabular-nums text-white/90"
                    >
                      {order}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
              <span className={`text-[11px] font-bold ${on ? 'text-white' : 'text-zinc-500'}`} aria-label={`${w.name}: ${on ? tr('onboarding:weekPainter.train') : tr('onboarding:weekPainter.rest')}`}>
                {w.short}
              </span>
            </div>
          );
        })}
      </div>

      {/* Atalhos de frequência */}
      <div className="flex items-center gap-1.5" role="radiogroup" aria-label={tr('onboarding:weekPainter.shortcutAria')}>
        <span className="text-[12px] font-medium text-zinc-500 mr-1">{tr('onboarding:weekPainter.orPick')}</span>
        {DAYS.map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={count === d}
            onClick={() => {
              triggerHaptic(8);
              commit(TRAINING_DAYS[d]);
              setLastTouched(null);
            }}
            className={`flex-1 min-h-[40px] rounded-xl text-[14px] font-bold tabular-nums cursor-pointer transition-colors ${count === d ? 'bg-pro/15 text-white ring-1 ring-pro' : 'bg-surface-2 text-zinc-400'}`}
          >
            {d}
          </button>
        ))}
      </div>

      {/* Foco real de cada sessão */}
      <div className="min-h-[24px]" aria-live="polite">
        {sessions.length > 0 ? (
          <ul className="space-y-1">
            <AnimatePresence initial={false}>
              {sessions.map((s) => (
                <motion.li
                  key={`${s.idx}-${s.focus}`}
                  layout
                  initial={reduce ? { opacity: 0 } : { opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  transition={SPRING}
                  className={`flex items-baseline gap-2.5 text-[13px] ${lastTouched === s.idx ? 'text-white' : 'text-zinc-300'}`}
                >
                  <span className="w-8 shrink-0 font-bold text-pro">{s.short}</span>
                  <span className="truncate">{s.focus}</span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        ) : (
          <p className="text-[13px] text-zinc-400">{count === 1 ? tr('onboarding:weekPainter.minTwo') : ''}</p>
        )}
      </div>
    </div>
  );
}
