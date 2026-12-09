import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { MINUTES, TRAINING_DAYS } from '../profileSchema';
import { sessionStats } from '../stageMath';
import { buildPlanFromProfile } from '../../../data/planFromProfile';
import { triggerHaptic } from '../../../utils/audio';
import AnimatedCount from './AnimatedCount';
import { tr } from '../../../i18n/tr.js';
import { exerciseName } from '../../../i18n/exerciseNames.js';

const SPRING = { type: 'spring', stiffness: 320, damping: 32 };
const SCALE_MAX = 75;
const pct = (m) => (m / SCALE_MAX) * 100;

/** Estatísticas reais do plano para cada duração (o gerador corre em poucos ms). */
export function useSessionPreview(profile) {
  const key = [profile.primaryGoal, profile.experienceLevel, profile.daysPerWeek, (profile.trainingDays || []).join(','), profile.trainingLocation, (profile.equipment || []).join(','), profile.splitPreference].join('|');
  return useMemo(() => {
    const days = profile.daysPerWeek || 3;
    const out = {};
    for (const m of MINUTES) {
      try {
        const { plan } = buildPlanFromProfile(
          {
            ...profile,
            daysPerWeek: days,
            trainingDays: Array.isArray(profile.trainingDays) && profile.trainingDays.length === days ? profile.trainingDays : TRAINING_DAYS[days],
            trainingLocation: profile.trainingLocation || 'gym',
            sessionMinutes: m
          },
          {}
        );
        out[m] = sessionStats(plan);
      } catch {
        out[m] = { days: 0, exercises: 0, sets: 0, blocks: [] };
      }
    }
    return out;
    // a chave resume os campos que mudam o plano
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

/**
 * Tempo por sessão como uma barra de edição de vídeo: arrastas o fim da sessão (45, 60 ou 75+ min) e os blocos de
 * exercícios do primeiro treino entram ou saem, com a largura de cada bloco proporcional às suas séries.
 */
export default function SessionTrimmer({ value, onChange, preview }) {
  const reduce = useReducedMotion();
  const trackRef = useRef(null);
  const [dragPct, setDragPct] = useState(null);
  const current = value || null;
  const stats = current ? preview[current] : null;
  const fillPct = dragPct ?? (current ? pct(current) : 0);
  const maxSets = Math.max(1, ...((preview[75]?.blocks || []).map((b) => b.sets)));

  const nearest = (p) => MINUTES.reduce((best, m) => (Math.abs(pct(m) - p) < Math.abs(pct(best) - p) ? m : best), MINUTES[0]);
  const fromPointer = (clientX) => {
    const r = trackRef.current.getBoundingClientRect();
    return Math.min(100, Math.max(pct(MINUTES[0]) - 8, ((clientX - r.left) / r.width) * 100));
  };
  const pick = (m) => {
    if (m !== current) {
      triggerHaptic(12);
      onChange(m);
    }
  };

  const blocks = stats?.blocks || [];
  const totalSets = blocks.reduce((s, b) => s + b.sets, 0) || 1;

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <p className="flex items-baseline gap-2">
          <AnimatedCount value={current || 0} format={(n) => (current ? `${n}${current === 75 ? '+' : ''}` : '-')} className="font-display text-[56px] font-bold leading-none tracking-[-0.04em] text-white" />
          <span className="text-[15px] font-semibold text-zinc-400">min</span>
        </p>
        {stats && (
          <p className="pb-1.5 text-right text-[12px] leading-tight text-zinc-400">
            <AnimatedCount value={stats.exercises} className="font-display text-[20px] font-bold text-white" /> {tr('onboarding:trimmer.exercises')}
            <br />
            <AnimatedCount value={stats.sets} className="font-bold text-pro" /> {tr('onboarding:trimmer.setsPerSession')}
          </p>
        )}
      </div>

      {/* Barra da sessão */}
      <div className="rounded-3xl border border-white/[0.07] bg-surface-2/70 px-4 pt-4 pb-3">
        <div
          ref={trackRef}
          role="slider"
          tabIndex={0}
          aria-label={tr('onboarding:trimmer.aria')}
          aria-valuemin={MINUTES[0]}
          aria-valuemax={MINUTES[MINUTES.length - 1]}
          aria-valuenow={current || MINUTES[0]}
          aria-valuetext={current ? tr('onboarding:trimmer.minutes', { count: current }) : tr('onboarding:unset')}
          data-gesture-ignore
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            const p = fromPointer(e.clientX);
            setDragPct(p);
            pick(nearest(p));
          }}
          onPointerMove={(e) => {
            if (dragPct == null) return;
            const p = fromPointer(e.clientX);
            setDragPct(p);
            pick(nearest(p));
          }}
          onPointerUp={() => setDragPct(null)}
          onPointerCancel={() => setDragPct(null)}
          onKeyDown={(e) => {
            const i = Math.max(0, MINUTES.indexOf(current));
            if (e.key === 'ArrowRight' || e.key === 'ArrowUp') pick(MINUTES[Math.min(MINUTES.length - 1, i + 1)]);
            if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') pick(MINUTES[Math.max(0, i - 1)]);
          }}
          className="relative h-[64px] touch-none select-none cursor-ew-resize outline-none"
        >
          <span className="absolute inset-0 rounded-2xl bg-white/[0.04]" />
          <motion.div
            className="absolute left-0 inset-y-0 rounded-2xl overflow-hidden bg-pro/[0.10] border border-pro/50"
            initial={false}
            animate={{ width: `${fillPct}%`, opacity: current || dragPct != null ? 1 : 0 }}
            transition={dragPct != null || reduce ? { duration: 0 } : SPRING}
          >
            {/* Blocos de exercícios do primeiro treino (largura pelas séries) */}
            <div className="absolute inset-1.5 flex gap-1">
              {blocks.map((b, i) => (
                <motion.span
                  key={`${current}-${b.id}`}
                  initial={reduce ? false : { opacity: 0, scaleY: 0.4 }}
                  animate={{ opacity: 1, scaleY: 1 }}
                  transition={{ ...SPRING, delay: i * 0.03 }}
                  className="h-full rounded-[8px] bg-gradient-to-b from-pro to-pro-strong origin-bottom"
                  style={{ flexGrow: b.sets / totalSets, flexBasis: 0, opacity: 0.55 + 0.45 * (b.sets / maxSets) }}
                />
              ))}
            </div>
          </motion.div>
          {/* Pega do fim da sessão */}
          <motion.span
            aria-hidden="true"
            className="absolute top-1/2 -mt-[26px] -ml-[7px] w-[14px] h-[52px] rounded-full bg-white border-[3px] border-pro"
            initial={false}
            animate={{ left: `${fillPct}%`, opacity: current || dragPct != null ? 1 : 0.35 }}
            transition={dragPct != null || reduce ? { duration: 0 } : SPRING}
          />
        </div>
        <div className="relative h-5 mt-1.5" aria-hidden="true">
          {[0, ...MINUTES].map((m) => (
            <span key={m} className={`absolute text-[11px] font-semibold tabular-nums -translate-x-1/2 ${m === current ? 'text-pro' : 'text-zinc-500'}`} style={{ left: `${pct(m)}%`, transform: m === 0 ? 'none' : m === 75 ? 'translateX(-100%)' : 'translateX(-50%)' }}>
              {m === 0 ? '0' : m === 75 ? '75+' : `${m}`}
            </span>
          ))}
        </div>
      </div>

      {/* O primeiro treino real para este tempo: os exercícios entram e saem com a duração */}
      {stats?.firstDay?.length > 0 && (
        <div className="rounded-3xl border border-white/[0.07] bg-surface-2/70 px-4 py-3.5">
          <p className="text-[12px] font-medium text-zinc-500">{tr('onboarding:trimmer.firstWorkout')}</p>
          <ol className="mt-2 space-y-1.5">
            <AnimatePresence initial={false}>
              {stats.firstDay.slice(0, 4).map((e, i) => (
                <motion.li
                  key={e.id}
                  layout
                  initial={reduce ? { opacity: 0 } : { opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, x: 10 }}
                  transition={{ ...SPRING, delay: i * 0.02 }}
                  className="flex items-baseline gap-3 text-[13px]"
                >
                  <span className="w-5 shrink-0 text-right text-[11px] font-bold tabular-nums text-zinc-500">{i + 1}</span>
                  <span className="flex-1 min-w-0 truncate text-zinc-200">{exerciseName(e.name)}</span>
                  <span className="shrink-0 tabular-nums text-pro font-semibold">{e.sets}×{e.reps}</span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
          {stats.firstDay.length > 4 && <p className="mt-1.5 pl-8 text-[12px] text-zinc-400">{tr('onboarding:trimmer.andMore', { count: stats.firstDay.length - 4 })}</p>}
        </div>
      )}

    </div>
  );
}
