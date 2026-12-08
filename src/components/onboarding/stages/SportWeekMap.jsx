import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ShieldCheck } from 'lucide-react';
import { WEEK_DAYS, overlapSportDays } from '../profileSchema';
import { FOOTBALL_SPORT_ID } from '../../../utils/football';
import { tr } from '../../../i18n/tr.js';

const SPRING = { type: 'spring', stiffness: 320, damping: 32 };
const INTENSITY_OPACITY = { recreational: 0.45, moderate: 0.7, competitive: 1 };

/**
 * Mapa da semana do atleta híbrido: uma faixa de ginásio (dias de treino) e outra de desporto, com os dias
 * partilhados marcados e, no Modo Futebol, o dia de jogo e os dias protegidos à volta (sem pernas pesadas).
 */
export default function SportWeekMap({ profile }) {
  const reduce = useReducedMotion();
  const gym = new Set(profile.trainingDays || []);
  const sport = new Set(profile.hasSport ? profile.sportDays || [] : []);
  const overlap = new Set(overlapSportDays(profile));
  const md = profile.hasSport && (profile.sports || []).includes(FOOTBALL_SPORT_ID) && Number.isInteger(profile.footballMatchDay) ? profile.footballMatchDay : null;
  const protectedDays = md == null ? new Set() : new Set([(md + 6) % 7, md, (md + 1) % 7]);
  const sportOpacity = INTENSITY_OPACITY[profile.sportIntensity] ?? 0.6;

  const lane = (label, has, kind) => (
    <div className="flex items-center gap-2">
      <span className="w-[58px] shrink-0 text-[12px] font-medium text-zinc-500">{label}</span>
      <div className="flex-1 grid grid-cols-7 gap-1.5">
        {WEEK_DAYS.map((w) => {
          const on = has(w.index);
          const both = overlap.has(w.index);
          return (
            <motion.span
              key={w.index}
              initial={false}
              animate={{ opacity: on ? (kind === 'sport' ? sportOpacity : 1) : 1, scale: on ? 1 : 0.9 }}
              transition={reduce ? { duration: 0 } : SPRING}
              className={`relative h-7 rounded-[9px] flex items-center justify-center ${
                on ? (kind === 'gym' ? 'bg-gradient-to-b from-pro to-pro-strong' : 'bg-white') : 'bg-white/[0.05]'
              } ${on && both ? 'ring-2 ring-white/70 ring-offset-2 ring-offset-surface-2' : ''}`}
            >
              {kind === 'sport' && md === w.index && <span className="text-[11px] font-black text-app">J</span>}
              {kind === 'gym' && on && protectedDays.has(w.index) && <ShieldCheck className="w-3.5 h-3.5 text-white" strokeWidth={2.4} aria-label={tr('onboarding:weekMap.noHeavyLegs')} />}
            </motion.span>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="rounded-3xl border border-white/[0.07] bg-surface-2/70 px-3.5 pt-3.5 pb-3 space-y-2" role="img" aria-label={tr('onboarding:weekMap.aria')}>
      <div className="flex items-center gap-2">
        <span className="w-[58px] shrink-0" />
        <div className="flex-1 grid grid-cols-7 gap-1.5">
          {WEEK_DAYS.map((w) => (
            <span key={w.index} className="text-center text-[11px] font-bold text-zinc-500">{w.letter}</span>
          ))}
        </div>
      </div>
      {lane(tr('onboarding:weekMap.gym'), (i) => gym.has(i), 'gym')}
      {lane(tr('onboarding:weekMap.sport'), (i) => sport.has(i), 'sport')}
      <p className="pt-1 text-[11px] text-zinc-500">
        {overlap.size > 0 ? tr('onboarding:weekMap.shared', { count: overlap.size }) : profile.hasSport ? tr('onboarding:weekMap.noShared') : tr('onboarding:weekMap.gymOnly')}
        {md != null && ` ${tr('onboarding:weekMap.legend')}`}
      </p>
    </div>
  );
}
