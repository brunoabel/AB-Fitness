import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { GENDERS } from '../profileSchema';
import { triggerHaptic } from '../../../utils/audio';
import TapeRuler from './TapeRuler';
import { tr } from '../../../i18n/tr.js';

const LB = 2.20462;
const IN = 2.54;
const SPRING = { type: 'spring', stiffness: 320, damping: 32 };
const fmtFt = (v) => `${Math.floor(v / 12)}′${v % 12}″`;

/**
 * Biometria num só ecrã, com um só gesto: escolhes a medida (idade, peso ou altura) e ajustas na mesma fita
 * horizontal. O género é opcional e serve só como referência no perfil (o gerador de planos não o usa).
 */
export default function BodyStatsStage({ profile, set, units, setUnits }) {
  const reduce = useReducedMotion();
  const [metric, setMetric] = useState('weight');
  const lbs = units.weight === 'lbs';
  const ft = units.height === 'ft';
  const age = Number.isFinite(Number(profile.age)) ? Number(profile.age) : 25;
  const weightKg = Number.isFinite(Number(profile.weightKg)) ? Number(profile.weightKg) : 75;
  const heightCm = Number.isFinite(Number(profile.heightCm)) ? Number(profile.heightCm) : 175;
  const weightShown = lbs ? Math.round(weightKg * LB) : Math.round(weightKg * 2) / 2;
  const heightShown = ft ? Math.round(heightCm / IN) : Math.round(heightCm);

  const metrics = [
    { id: 'age', label: tr('onboarding:body.age'), value: String(age), unit: tr('onboarding:body.years') },
    { id: 'weight', label: tr('onboarding:body.weight'), value: lbs ? String(weightShown) : weightShown.toLocaleString(tr('common:localeTag'), { minimumFractionDigits: 1, maximumFractionDigits: 1 }), unit: units.weight },
    { id: 'height', label: tr('onboarding:body.height'), value: ft ? fmtFt(heightShown) : String(heightShown), unit: ft ? '' : 'cm' }
  ];

  const tape = {
    age: { label: tr('onboarding:body.age'), value: age, min: 14, max: 90, step: 1, px: 16, majorEvery: 5, labelEvery: 5, fmt: (v) => String(v), text: tr('onboarding:body.ageText', { age }), onChange: (v) => set('age', v) },
    weight: {
      label: tr('onboarding:body.bodyWeight'),
      value: weightShown,
      min: lbs ? 77 : 35,
      max: lbs ? 507 : 230,
      step: lbs ? 1 : 0.5,
      px: lbs ? 9 : 10,
      majorEvery: 10,
      labelEvery: 10,
      fmt: (v) => String(Math.round(v)),
      text: `${weightShown} ${units.weight}`,
      onChange: (v) => set('weightKg', lbs ? Math.round((v / LB) * 10) / 10 : v)
    },
    height: {
      label: tr('onboarding:body.height'),
      value: heightShown,
      min: ft ? 47 : 120,
      max: ft ? 90 : 230,
      step: 1,
      px: 12,
      majorEvery: ft ? 12 : 10,
      labelEvery: ft ? 12 : 10,
      fmt: ft ? (v) => `${Math.floor(v / 12)}′` : (v) => String(v),
      text: ft ? fmtFt(heightShown) : `${heightShown} cm`,
      onChange: (v) => set('heightCm', ft ? Math.round(v * IN) : v)
    }
  }[metric];

  const unitOptions = metric === 'weight'
    ? { key: 'weight', items: [{ id: 'kg', label: 'kg' }, { id: 'lbs', label: 'lbs' }] }
    : metric === 'height'
      ? { key: 'height', items: [{ id: 'cm', label: 'cm' }, { id: 'ft', label: 'ft / in' }] }
      : null;

  return (
    <div className="space-y-5">
      {/* Três medidas: tocar escolhe qual a fita ajusta */}
      <div role="tablist" aria-label={tr('onboarding:body.metricAria')} className="grid grid-cols-3 gap-2">
        {metrics.map((m) => {
          const on = metric === m.id;
          return (
            <motion.button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={on}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                triggerHaptic(8);
                setMetric(m.id);
              }}
              className={`relative min-h-[92px] rounded-2xl border px-3 py-3 text-left flex flex-col justify-between cursor-pointer transition-colors ${
                on ? 'bg-pro/[0.10] border-pro' : 'bg-surface-2 border-white/[0.07]'
              }`}
            >
              <span className={`text-[12px] font-medium ${on ? 'text-pro' : 'text-zinc-400'}`}>{m.label}</span>
              <span className="flex items-baseline gap-1">
                <span className="font-display text-[28px] font-bold leading-none tracking-[-0.03em] tabular-nums text-white">{m.value}</span>
                {m.unit && <span className="text-[12px] font-semibold text-zinc-400">{m.unit}</span>}
              </span>
            </motion.button>
          );
        })}
      </div>

      <motion.div key={`${metric}-${units.weight}-${units.height}`} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={SPRING} className="space-y-2.5">
        <TapeRuler
          label={tape.label}
          value={tape.value}
          min={tape.min}
          max={tape.max}
          step={tape.step}
          px={tape.px}
          majorEvery={tape.majorEvery}
          labelEvery={tape.labelEvery}
          formatLabel={tape.fmt}
          valueText={tape.text}
          onChange={tape.onChange}
        />
        <div className="flex items-center justify-between gap-3 min-h-[36px]">
          <span className="text-[12px] text-zinc-400">{tr('onboarding:body.tapeHint')}</span>
          {unitOptions && (
            <div role="radiogroup" aria-label={tr('onboarding:body.unit')} className="flex p-1 rounded-full bg-white/[0.04] border border-white/[0.08]">
              {unitOptions.items.map((u) => {
                const on = units[unitOptions.key] === u.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setUnits({ ...units, [unitOptions.key]: u.id })}
                    className={`min-h-[30px] px-3 rounded-full text-[12px] font-bold cursor-pointer ${on ? 'bg-pro/20 text-white' : 'text-zinc-400'}`}
                  >
                    {u.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </motion.div>

      {/* Género: opcional, só referência */}
      <div className="space-y-2">
        <p className="text-[12px] font-medium text-zinc-400">
          {tr('onboarding:body.gender')} <span className="normal-case tracking-normal font-medium text-zinc-500">{tr('onboarding:body.genderHint')}</span>
        </p>
        <div role="radiogroup" aria-label={tr('onboarding:body.genderAria')} className="grid grid-cols-3 gap-2">
          {GENDERS.map((g) => {
            const on = profile.gender === g.id;
            return (
              <button
                key={g.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  triggerHaptic(8);
                  set('gender', on ? null : g.id);
                }}
                className={`min-h-[44px] px-2 rounded-xl border text-[13px] font-semibold cursor-pointer transition-colors ${on ? 'bg-pro/[0.10] border-pro text-white' : 'bg-surface-2 border-white/[0.07] text-zinc-300'}`}
              >
                {g.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
