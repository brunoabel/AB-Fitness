import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { BODY } from '../../recovery/bodyPaths';
import TapeRuler from './TapeRuler';

const IN = 2.54;
const MIN_CM = 120;
const MAX_CM = 230;
const SPRING = { type: 'spring', stiffness: 320, damping: 32 };

/** Silhueta anatómica da app (vista de frente), em contorno, que cresce com a altura escolhida. */
function Silhouette({ heightCm }) {
  const reduce = useReducedMotion();
  const body = BODY.front;
  const t = (Math.min(MAX_CM, Math.max(MIN_CM, heightCm)) - MIN_CM) / (MAX_CM - MIN_CM);
  return (
    <div className="relative h-[300px] flex items-end justify-center" aria-hidden="true">
      <span className="absolute inset-x-2 bottom-0 h-px bg-white/10" />
      <motion.div className="h-full flex items-end origin-bottom" initial={false} animate={{ scaleY: 0.62 + t * 0.38, scaleX: 0.62 + t * 0.38 }} transition={reduce ? { duration: 0 } : SPRING}>
        <svg viewBox={body.viewBox} className="h-full w-auto overflow-visible">
          <g fill="var(--color-surface-3)" stroke="var(--color-pro)" strokeOpacity="0.55" strokeWidth="5" strokeLinejoin="round">
            {body.neutral.map((d, i) => <path key={`n${i}`} d={d} />)}
            {Object.values(body.regions).flat().map((d, i) => <path key={`r${i}`} d={d} />)}
          </g>
          <g fill="var(--color-surface-2)">
            {body.hair.map((d, i) => <path key={`h${i}`} d={d} />)}
          </g>
        </svg>
      </motion.div>
    </div>
  );
}

/**
 * Altura numa fita vertical com inércia, ao lado da silhueta da app que cresce com o valor.
 * Trabalha em cm ou em polegadas (ft/in), sempre gravada em cm.
 */
export default function HeightStage({ profile, set, units, setUnits }) {
  const ft = units.height === 'ft';
  const heightCm = Number.isFinite(Number(profile.heightCm)) ? Number(profile.heightCm) : 175;
  const value = ft ? Math.round(heightCm / IN) : Math.round(heightCm);
  const fmtFt = (v) => `${Math.floor(v / 12)}′${v % 12}″`;

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <p className="flex items-baseline gap-2">
          <span className="font-display text-[56px] font-bold leading-none tracking-[-0.04em] tabular-nums text-white">{ft ? fmtFt(value) : value}</span>
          {!ft && <span className="text-[15px] font-semibold text-zinc-400">cm</span>}
        </p>
        <div role="radiogroup" aria-label="Unidade de altura" className="flex p-1 rounded-full bg-white/[0.04] border border-white/[0.08] mb-1">
          {[
            { id: 'cm', label: 'cm' },
            { id: 'ft', label: 'ft / in' }
          ].map((u) => (
            <button
              key={u.id}
              type="button"
              role="radio"
              aria-checked={units.height === u.id}
              onClick={() => setUnits({ ...units, height: u.id })}
              className={`min-h-[34px] px-3 rounded-full text-[12px] font-bold cursor-pointer ${units.height === u.id ? 'bg-gradient-to-b from-pro-cta to-pro-strong text-white' : 'text-zinc-400'}`}
            >
              {u.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-3 items-end rounded-3xl border border-white/[0.07] bg-surface-2/40 p-3">
        <Silhouette heightCm={heightCm} />
        <TapeRuler
          key={units.height}
          orientation="vertical"
          label="Altura"
          value={value}
          min={ft ? 47 : MIN_CM}
          max={ft ? 90 : MAX_CM}
          step={1}
          px={12}
          majorEvery={ft ? 12 : 10}
          labelEvery={ft ? 12 : 10}
          formatLabel={ft ? (v) => `${Math.floor(v / 12)}′` : (v) => String(v)}
          valueText={ft ? fmtFt(value) : `${value} cm`}
          onChange={(v) => set('heightCm', ft ? Math.round(v * IN) : v)}
        />
      </div>
    </div>
  );
}
