import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Building2, House, PersonStanding } from 'lucide-react';
import { LOCATIONS } from '../profileSchema';
import { LOCATION_ENVIRONMENTS, availableCount, catalogDots } from '../stageMath';
import { triggerHaptic } from '../../../utils/audio';
import AnimatedCount from './AnimatedCount';

const ICONS = { Building2, House, PersonStanding };
const SPRING = { type: 'spring', stiffness: 320, damping: 32 };
const COLS = 28;

/**
 * Local como catálogo vivo: um ponto por exercício da base, ordenados do peso corporal ao ginásio. Escolher o local
 * acende só o que ele permite, numa onda; o número conta até ao total disponível.
 * `counts`: exercícios por ambiente do catálogo (null enquanto carrega).
 */
export default function CatalogMatrix({ counts, value, onSelect, children }) {
  const reduce = useReducedMotion();
  const dots = useMemo(() => catalogDots(counts), [counts]);
  const lit = new Set(LOCATION_ENVIRONMENTS[value] || []);
  const total = dots.length;
  const available = availableCount(counts, value);

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-white/[0.07] bg-surface-2/70 px-4 pt-4 pb-4">
        <div className="flex items-end justify-between gap-3">
          <p className="flex items-baseline gap-2">
            <AnimatedCount value={value ? available : 0} duration={0.7} format={(n) => (value ? String(n) : '-')} className="font-display text-[44px] font-bold leading-none tracking-[-0.03em] text-white" />
            <span className="text-[13px] font-semibold text-zinc-400 leading-tight">
              exercícios
              <br />
              disponíveis
            </span>
          </p>
          <span className="pb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 tabular-nums">{total ? `de ${total}` : 'a ler catálogo'}</span>
        </div>

        <div
          className="mt-3 grid gap-[3px]"
          style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}
          role="img"
          aria-label={value ? `${available} de ${total} exercícios disponíveis neste local` : `Catálogo de ${total} exercícios`}
        >
          {dots.map((env, i) => {
            const on = lit.has(env);
            return (
              <span
                key={i}
                className={`aspect-square rounded-full ${on ? 'bg-pro' : 'bg-white/[0.07]'}`}
                style={{
                  transition: reduce ? 'none' : `background-color 260ms ease ${Math.round(i * 0.9)}ms, box-shadow 260ms ease ${Math.round(i * 0.9)}ms`,
                  boxShadow: on ? '0 0 6px var(--color-pro-glow)' : 'none'
                }}
              />
            );
          })}
        </div>
      </div>

      <div role="radiogroup" aria-label="Onde vais treinar" className="grid grid-cols-3 gap-2">
        {LOCATIONS.map((l, i) => {
          const Icon = ICONS[l.icon];
          const on = value === l.id;
          return (
            <motion.button
              key={l.id}
              type="button"
              role="radio"
              aria-checked={on}
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING, delay: 0.06 + i * 0.04 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                triggerHaptic(10);
                onSelect(l.id);
              }}
              className={`min-h-[104px] rounded-2xl border px-2.5 py-3 flex flex-col items-center justify-center gap-2 text-center cursor-pointer select-none transition-colors ${
                on ? 'bg-pro/[0.10] border-pro shadow-[0_12px_30px_-14px_var(--color-pro-glow)]' : 'bg-surface-2 border-white/[0.07]'
              }`}
            >
              <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${on ? 'bg-gradient-to-b from-pro-cta to-pro-strong text-white' : 'bg-white/[0.05] text-zinc-300'}`}>
                {Icon && <Icon className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />}
              </span>
              <span className="text-[13px] font-semibold leading-tight text-white">{l.label}</span>
              <span className="text-[11px] tabular-nums text-zinc-500">{counts ? availableCount(counts, l.id) : '-'}</span>
            </motion.button>
          );
        })}
      </div>

      {children}
    </div>
  );
}
