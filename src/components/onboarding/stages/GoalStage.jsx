import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Dumbbell, Flame, HeartPulse, Weight } from 'lucide-react';
import { GOALS } from '../profileSchema';
import { REP_AXIS, REP_CLASSES, goalSignature, repBand } from '../stageMath';
import { triggerHaptic } from '../../../utils/audio';
import AnimatedCount from './AnimatedCount';

const ICONS = { Dumbbell, Weight, Flame, HeartPulse };
const SPRING = { type: 'spring', stiffness: 320, damping: 32 };
const AXIS_TICKS = [1, 5, 10, 15, 20];
const REST_MAX = 180;

/** Anel do descanso entre séries dos compostos (segundos reais da tabela de prescrição). */
function RestRing({ seconds }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const t = seconds ? seconds / REST_MAX : 0;
  return (
    <div className="relative w-[68px] h-[68px] shrink-0" role="img" aria-label={seconds ? `Descanso de ${seconds} segundos nos compostos` : 'Descanso por definir'}>
      <svg viewBox="0 0 68 68" className="w-full h-full -rotate-90">
        <circle cx="34" cy="34" r={r} fill="none" className="stroke-white/[0.08]" strokeWidth="5" />
        <motion.circle
          cx="34"
          cy="34"
          r={r}
          fill="none"
          className="stroke-pro"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - t) }}
          transition={SPRING}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center leading-none">
        <AnimatedCount value={seconds || 0} format={(n) => (seconds ? `${n}s` : '-')} className="font-display text-[15px] font-bold text-white" />
      </span>
      <span className="absolute -bottom-4 inset-x-0 text-center text-[9.5px] font-bold uppercase tracking-wider text-zinc-500">pausa</span>
    </div>
  );
}

/**
 * Objetivo como assinatura de treino: o espectro de repetições (1 a 20) redesenha-se ao vivo com as faixas de
 * pesado, composto e isolamento do objetivo, e o anel enche até ao descanso real. Os cartões ficam na zona do polegar.
 */
export default function GoalStage({ value, onSelect }) {
  const reduce = useReducedMotion();
  const sig = goalSignature(value);
  const span = REP_AXIS.max - REP_AXIS.min;

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-white/[0.07] bg-surface-2/70 px-4 pt-4 pb-3" aria-live="polite">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Espectro de repetições</p>
            <p className="mt-1 text-[13px] text-zinc-300">{sig ? 'O teu treino vai viver aqui.' : 'Toca num objetivo e vê o treino mudar.'}</p>
          </div>
          <RestRing seconds={sig?.compound.rest} />
        </div>

        <div className="mt-6 space-y-2.5">
          {REP_CLASSES.map((cls, row) => {
            const band = sig ? repBand(sig[cls.id].min, sig[cls.id].max) : { left: 0, width: 100 };
            return (
              <div key={cls.id} className="flex items-center gap-3">
                <span className="w-[74px] shrink-0 text-[12px] font-semibold text-zinc-400">{cls.label}</span>
                <span className="relative flex-1 h-[22px] rounded-full bg-white/[0.04] overflow-hidden">
                  <motion.span
                    className={`absolute inset-y-0 rounded-full ${sig ? 'bg-gradient-to-r from-pro-strong to-pro shadow-[0_0_16px_var(--color-pro-glow)]' : 'bg-white/[0.05]'}`}
                    initial={false}
                    animate={{ left: `${band.left}%`, width: `${Math.max(band.width, 4)}%` }}
                    transition={reduce ? { duration: 0 } : { ...SPRING, delay: row * 0.05 }}
                  />
                </span>
                <span className="w-[52px] shrink-0 text-right text-[12px] font-semibold tabular-nums text-white">
                  {sig ? `${sig[cls.id].min} a ${sig[cls.id].max}` : '-'}
                </span>
              </div>
            );
          })}
        </div>

        {/* Eixo das repetições, alinhado com as faixas */}
        <div className="mt-1.5 flex items-center gap-3" aria-hidden="true">
          <span className="w-[74px] shrink-0 text-[10px] font-semibold uppercase tracking-wider text-zinc-600">reps</span>
          <span className="relative flex-1 h-4">
            {AXIS_TICKS.map((n) => (
              <span key={n} className="absolute text-[10px] tabular-nums text-zinc-500 -translate-x-1/2" style={{ left: `${((n - REP_AXIS.min) / span) * 100}%` }}>
                {n}
              </span>
            ))}
          </span>
          <span className="w-[52px] shrink-0" />
        </div>
      </div>

      <div role="radiogroup" aria-label="Objetivo principal" className="grid grid-cols-2 gap-2.5">
        {GOALS.map((g, i) => {
          const Icon = ICONS[g.icon];
          const on = value === g.id;
          return (
            <motion.button
              key={g.id}
              type="button"
              role="radio"
              aria-checked={on}
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING, delay: 0.08 + i * 0.04 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                triggerHaptic(10);
                onSelect(g.id);
              }}
              className={`relative min-h-[96px] rounded-2xl border px-3.5 py-3 text-left flex flex-col justify-between cursor-pointer select-none transition-colors ${
                on ? 'bg-pro/[0.10] border-pro shadow-[0_12px_30px_-14px_var(--color-pro-glow)]' : 'bg-surface-2 border-white/[0.07]'
              }`}
            >
              <span className="flex items-center justify-between">
                <span className={`w-8 h-8 rounded-xl flex items-center justify-center ${on ? 'bg-gradient-to-b from-pro-cta to-pro-strong text-white' : 'bg-white/[0.05] text-zinc-300'}`}>
                  {Icon && <Icon className="w-[17px] h-[17px]" strokeWidth={1.9} aria-hidden="true" />}
                </span>
                <span className="flex items-end gap-[3px] h-3.5" aria-hidden="true">
                  {[1, 2, 3, 4].map((k) => (
                    <span key={k} className={`w-[3px] rounded-[1px] ${k <= g.intensity ? (on ? 'bg-pro' : 'bg-zinc-600') : 'bg-white/[0.08]'}`} style={{ height: `${3 + k * 2.5}px` }} />
                  ))}
                </span>
              </span>
              <span>
                <span className="block font-heading text-[16px] font-semibold text-white leading-tight">{g.label}</span>
                <span className="block mt-0.5 text-[11.5px] leading-snug text-zinc-400">{g.hint}</span>
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
