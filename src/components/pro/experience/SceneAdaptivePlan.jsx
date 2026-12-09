import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import MesocycleCurve from '../MesocycleCurve';
import { adjustTodaySession } from '../../../engine/todayAdjusted';
import { jointSafeSubstitute } from '../../../engine/jointSafeSwap';
import { triggerHaptic } from '../../../utils/audio';
import { DEMO_SCENARIOS, scenarioSignals } from './demoSession';
import { EASE } from './motionSpec';
import { tr } from '../../../i18n/tr.js';
import { exerciseName } from '../../../i18n/exerciseNames.js';

/** Cena 2: a curva do mesociclo real a desenhar-se e o treino de exemplo a mudar com o motor real. */
export default function SceneAdaptivePlan({ points, session }) {
  const reduce = useReducedMotion();
  const [active, setActive] = useState([]);
  const result = useMemo(
    () => adjustTodaySession(session, scenarioSignals(active), { substitute: (ex, joint) => jointSafeSubstitute(ex, joint, session.exercises.map((e) => e.id)) }),
    [session, active]
  );
  const byId = new Map(result.changes.map((c) => [c.exerciseId, c]));

  const toggle = (id) => {
    triggerHaptic(8);
    setActive((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="flex flex-col">
      <p className="text-micro uppercase tracking-wider text-zinc-400">{tr('pro:sceneAdaptive.planoQueSeAjusta')}</p>
      <h1 className="mt-2 font-heading text-title-xl font-bold tracking-tight text-white">{tr('pro:sceneAdaptive.quatroSemanasASubir')}</h1>
      <MesocycleCurve points={points} currentWeek={1} className="mt-5" />
      <p className="mt-1 text-[13px] text-zinc-400">{tr('pro:sceneAdaptive.aCargaSobeUm')}</p>

      <div className="mt-7 pt-5 border-t border-white/[0.06]">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[14px] text-zinc-200">{tr('pro:sceneAdaptive.tocaNumCenarioE')}</p>
          <span className="text-micro uppercase tracking-wider text-zinc-500 shrink-0">{tr('pro:sceneAdaptive.exemplo')}</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {DEMO_SCENARIOS.map((s) => {
            const on = active.includes(s.id);
            return (
              <motion.button
                key={s.id}
                type="button"
                aria-pressed={on}
                whileTap={{ scale: 0.98 }}
                onClick={() => toggle(s.id)}
                className={`min-h-[44px] px-4 rounded-full border text-[13px] font-semibold cursor-pointer transition-colors ${on ? 'bg-accent/70 text-white border-accent-hover' : 'bg-white/[0.03] text-zinc-300 border-white/[0.08]'}`}
              >
                {s.label}
              </motion.button>
            );
          })}
        </div>

        <ul className="mt-4 divide-y divide-white/[0.06] rounded-2xl bg-surface border border-white/[0.06]" aria-live="polite">
          {result.exercises.map((ex, i) => {
            const change = byId.get(session.exercises[i].id);
            return (
              <li key={session.exercises[i].id} className="px-4 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[14px] font-medium text-white truncate">{exerciseName(ex.name)}</span>
                  <span className="text-[13px] text-zinc-400 tabular-nums shrink-0">{tr('pro:sceneAdaptive.series', { defaultSets: ex.defaultSets })}</span>
                </div>
                <AnimatePresence initial={false}>
                  {change && (
                    <motion.p
                      key={`${change.detail}-${change.reason}`}
                      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2, ease: EASE }}
                      className="mt-1 text-[12px] text-zinc-300 leading-snug"
                    >
                      <span className="text-white">{change.detail.charAt(0).toUpperCase() + change.detail.slice(1)}.</span>{' '}
                      <span className="text-zinc-400">{change.reason.charAt(0).toUpperCase() + change.reason.slice(1)}.</span>
                    </motion.p>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
