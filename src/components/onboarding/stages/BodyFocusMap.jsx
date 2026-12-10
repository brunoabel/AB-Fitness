import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';
import { BODY } from '../../recovery/bodyPaths';
import { INJURIES, MAX_PRIORITY, PRIORITY_MUSCLES, labelOf } from '../profileSchema';
import { INJURY_REGIONS, PRIORITY_REGIONS, regionTarget, regionsFor } from '../stageMath';
import { triggerHaptic } from '../../../utils/audio';
import { tr } from '../../../i18n/tr.js';

const SPRING = { type: 'spring', stiffness: 320, damping: 32 };
const MODES = [
  { id: 'focus', get label() { return tr('onboarding:focusMap.focus'); } },
  { id: 'pain', get label() { return tr('onboarding:focusMap.pain'); } }
];

function Figure({ view, focusSet, painSet, mode, onRegion, reduce }) {
  const body = BODY[view];
  const regions = useMemo(() => Object.entries(body.regions), [body]);
  const usable = new Set(Object.values(mode === 'pain' ? INJURY_REGIONS : PRIORITY_REGIONS).flat());
  return (
    <svg viewBox={body.viewBox} className="w-full h-auto select-none" role="group" aria-label={view === 'front' ? tr('onboarding:focusMap.frontAria') : tr('onboarding:focusMap.backAria')}>
      <g fill="var(--color-surface-3)" stroke="var(--color-app)" strokeWidth="3" strokeLinejoin="round">
        {body.neutral.map((d, i) => <path key={i} d={d} />)}
      </g>
      <g fill="var(--color-surface-2)" aria-hidden="true">
        {body.hair.map((d, i) => <path key={i} d={d} />)}
      </g>
      {regions.map(([id, paths]) => {
        const focus = focusSet.has(id);
        const pain = painSet.has(id);
        const tappable = usable.has(id);
        const fill = pain ? 'var(--color-pain)' : focus ? 'var(--color-pro)' : tappable ? 'var(--color-surface-3)' : 'var(--color-surface-2)';
        return (
          <g
            key={id}
            onClick={tappable ? () => onRegion(id) : undefined}
            className={tappable ? 'cursor-pointer' : undefined}
          >
            {paths.map((d, i) => (
              <motion.path
                key={i}
                d={d}
                stroke="var(--color-app)"
                strokeWidth="3"
                strokeLinejoin="round"
                initial={false}
                animate={{ fill, opacity: pain && !reduce ? [1, 0.55, 1] : 1 }}
                transition={pain && !reduce ? { opacity: { duration: 1.6, repeat: Infinity, ease: 'easeInOut' }, fill: { duration: 0.25 } } : { duration: 0.25 }}
              />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Restrições e foco em cima do próprio corpo: no modo Foco tocas nos músculos a priorizar (até 2, safira),
 * no modo Dores tocas nas zonas a proteger (halo rosa a pulsar). Os chips por baixo fazem o mesmo, com o nome exato.
 */
export default function BodyFocusMap({ profile, set }) {
  const reduce = useReducedMotion();
  const [mode, setMode] = useState('focus');
  const injuries = Array.isArray(profile.injuries) ? profile.injuries : [];
  const priority = Array.isArray(profile.priorityMuscles) ? profile.priorityMuscles : [];
  const focusSet = regionsFor(priority, 'focus');
  const painSet = regionsFor(injuries, 'pain');

  const toggleInjury = (id) => {
    if (id === 'none') return set('injuries', []);
    set('injuries', injuries.includes(id) ? injuries.filter((x) => x !== id) : [...injuries, id]);
  };
  const togglePriority = (id) => {
    set('priorityMuscles', priority.includes(id) ? priority.filter((x) => x !== id) : [...priority, id].slice(-MAX_PRIORITY));
  };
  const onRegion = (region) => {
    const target = regionTarget(region, mode);
    if (!target) return;
    triggerHaptic(10);
    if (mode === 'pain') toggleInjury(target);
    else togglePriority(target);
  };

  const chips = mode === 'pain' ? [{ id: 'none', label: tr('system:onboarding.none') }, ...INJURIES] : PRIORITY_MUSCLES;
  const isOn = (id) => (mode === 'pain' ? (id === 'none' ? injuries.length === 0 : injuries.includes(id)) : priority.includes(id));

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label={tr('onboarding:focusMap.modeAria')} className="grid grid-cols-2 p-1 rounded-full bg-white/[0.04] border border-white/[0.08]">
        {MODES.map((m) => {
          const on = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => {
                triggerHaptic(8);
                setMode(m.id);
              }}
              className="relative min-h-[40px] rounded-full text-[13px] font-bold cursor-pointer"
            >
              {on && (
                <motion.span
                  layoutId="body-mode"
                  transition={reduce ? { duration: 0 } : SPRING}
                  className={`absolute inset-0 rounded-full ${m.id === 'pain' ? 'bg-pain/85' : 'bg-gradient-to-b from-pro-cta to-pro-strong'}`}
                />
              )}
              <span className={`relative ${on ? 'text-white' : 'text-zinc-400'}`}>
                {m.label}
                {m.id === 'focus' && <span className="ml-1 tabular-nums opacity-80">{priority.length}/{MAX_PRIORITY}</span>}
                {m.id === 'pain' && injuries.length > 0 && <span className="ml-1 tabular-nums opacity-80">{injuries.length}</span>}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-3xl border border-white/[0.07] bg-surface-2/70 px-3 pt-3 pb-2">
        <div className="grid grid-cols-2 gap-1" data-gesture-ignore>
          {['front', 'back'].map((view) => (
            <div key={view} className="flex flex-col items-center">
              <Figure view={view} focusSet={focusSet} painSet={painSet} mode={mode} onRegion={onRegion} reduce={reduce} />
              <span className="mt-1 text-[12px] font-medium text-zinc-500">{view === 'front' ? tr('onboarding:focusMap.front') : tr('onboarding:focusMap.back')}</span>
            </div>
          ))}
        </div>
        <p className="mt-1 text-center text-[12px] text-zinc-400">{mode === 'pain' ? tr('onboarding:focusMap.painHint') : tr('onboarding:focusMap.focusHint', { max: MAX_PRIORITY })}</p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label={mode === 'pain' ? tr('onboarding:focusMap.painAria') : tr('onboarding:focusMap.focusAria')}>
        {chips.map((c) => {
          const on = isOn(c.id);
          return (
            <motion.button
              key={c.id}
              type="button"
              role="checkbox"
              aria-checked={on}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                triggerHaptic(8);
                if (mode === 'pain') toggleInjury(c.id);
                else togglePriority(c.id);
              }}
              className={`min-h-[40px] px-3.5 rounded-full border text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                on ? (mode === 'pain' && c.id !== 'none' ? 'bg-pain/15 border-pain/70 text-white' : 'bg-pro/[0.12] border-pro text-white') : 'bg-surface-2 border-white/[0.07] text-zinc-300'
              }`}
            >
              {on && <Check className="w-3.5 h-3.5" strokeWidth={2.6} aria-hidden="true" />}
              {c.label}
            </motion.button>
          );
        })}
      </div>
      <span className="sr-only" aria-live="polite">
        {mode === 'pain'
          ? injuries.length ? tr('onboarding:focusMap.painList', { list: injuries.map((id) => labelOf(INJURIES, id)).join(', ') }) : tr('onboarding:focusMap.noPain')
          : priority.length ? tr('onboarding:focusMap.focusList', { list: priority.map((id) => labelOf(PRIORITY_MUSCLES, id)).join(', ') }) : tr('onboarding:focusMap.noFocus')}
      </span>
    </div>
  );
}
