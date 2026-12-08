import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Trans, useTranslation } from 'react-i18next';
import { splitSummaryOf } from './calibrationSteps';
import { GOALS, LEVELS, LOCATIONS, PRIORITY_MUSCLES, WEEK_DAYS, labelOf } from './profileSchema';
import AnimatedCount from './stages/AnimatedCount';

const EASE = [0.22, 1, 0.36, 1];

/**
 * Fim da avaliação: enquanto o plano é gerado (~2.5 s) a semana aparece vazia; depois as barras sobem
 * com os exercícios de cada dia e os números contam. `build` = { ready, plan, notes }.
 */
export default function ProtocolPassport({ profile, build, onFinish }) {
  const { t } = useTranslation('onboarding');
  const reduce = useReducedMotion();
  const ready = build.ready;
  const trainingDays = (build.plan || []).filter((d) => Array.isArray(d.exercises) && d.exercises.length > 0);
  const weeklySets = trainingDays.reduce((s, d) => s + d.exercises.reduce((a, e) => a + (Number(e.defaultSets) || 3), 0), 0);
  const exerciseCount = trainingDays.reduce((s, d) => s + d.exercises.length, 0);
  const priorityMuscles = Array.isArray(profile.priorityMuscles) ? profile.priorityMuscles : [];
  const week = WEEK_DAYS.map((w, i) => {
    const d = (build.plan || [])[i];
    return { short: w.short, count: ready && Array.isArray(d?.exercises) ? d.exercises.length : 0 };
  });
  const maxCount = Math.max(1, ...week.map((d) => d.count));
  const minutes = profile.sessionMinutes === 75 ? t('minutesOver75') : profile.sessionMinutes;
  const level = labelOf(LEVELS, profile.experienceLevel);
  const summary = t('passport.summary', { goal: labelOf(GOALS, profile.primaryGoal), level: level ? level.toLowerCase() : '', count: profile.daysPerWeek, minutes });
  const rows = [
    [t('passport.split'), splitSummaryOf(profile)],
    ...(priorityMuscles.length ? [[t('passport.focus'), priorityMuscles.map((m) => labelOf(PRIORITY_MUSCLES, m)).join(', ')]] : []),
    [t('passport.location'), labelOf(LOCATIONS, profile.trainingLocation)]
  ].filter(([, v]) => v);

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain px-6 pt-[calc(env(safe-area-inset-top,0px)+56px)] pb-[calc(env(safe-area-inset-bottom,0px)+16px)]" aria-live="polite">
      <div className="max-w-md mx-auto w-full flex flex-col min-h-full">
        <h1 className="font-heading text-[34px] leading-[1.08] font-bold tracking-tight text-white">
          {ready ? t('passport.title') : t('passport.building')}
        </h1>
        <p className="mt-2 text-body text-zinc-400">{ready ? summary : t('passport.fewSeconds')}</p>

        <div className="mt-8 grid grid-cols-7 gap-1.5 h-[120px]" role="img" aria-label={ready ? t('passport.weekAria', { count: trainingDays.length }) : t('passport.buildingWeek')}>
          {week.map((d, i) => (
            <div key={d.short} className="flex flex-col items-center justify-end gap-2 h-full">
              <motion.span
                className={`w-full rounded-[8px] ${d.count ? 'bg-pro' : 'bg-white/[0.06]'}`}
                initial={false}
                animate={{ height: d.count ? `${30 + (d.count / maxCount) * 60}%` : '10%' }}
                transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 26, delay: i * 0.05 }}
              />
              <span className={`text-[12px] font-semibold ${d.count ? 'text-white' : 'text-zinc-500'}`}>{d.short}</span>
            </div>
          ))}
        </div>

        <div className="mt-8 grid grid-cols-2 gap-6">
          {[
            { label: t('passport.weeklySets'), value: weeklySets },
            { label: t('passport.exercises'), value: exerciseCount }
          ].map((st) => (
            <div key={st.label}>
              {ready ? (
                <AnimatedCount value={st.value} from={0} duration={0.9} className="block font-display text-[44px] font-bold leading-none tracking-[-0.03em] text-white tabular-nums" />
              ) : (
                <span className="block h-[44px] w-16 rounded-lg bg-white/[0.06]" />
              )}
              <span className="mt-2 block text-[13px] text-zinc-400">{st.label}</span>
            </div>
          ))}
        </div>

        {ready && (
          <motion.div initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, ease: EASE, delay: 0.3 }}>
            <dl className="mt-8 border-t border-white/[0.08]">
              {rows.map(([k, v]) => (
                <div key={k} className="py-3 flex items-baseline justify-between gap-4 border-b border-white/[0.08]">
                  <dt className="text-[14px] text-zinc-400 shrink-0">{k}</dt>
                  <dd className="text-[14px] text-right text-zinc-100 min-w-0">{v}</dd>
                </div>
              ))}
            </dl>
            {build.notes.length > 0 && (
              <ul className="mt-4 space-y-2">
                {build.notes.map((n) => (
                  <li key={n} className="text-[13px] text-zinc-400 leading-relaxed">{n}</li>
                ))}
              </ul>
            )}
          </motion.div>
        )}

        <div className="sticky bottom-0 mt-auto -mx-6 px-6 pt-6 pb-1 bg-gradient-to-t from-app via-app to-app/0">
          <motion.button
            type="button"
            onClick={onFinish}
            disabled={!ready}
            whileTap={ready ? { scale: 0.98 } : undefined}
            className={`w-full min-h-[56px] rounded-full font-bold text-body cursor-pointer disabled:cursor-wait ${ready ? 'bg-primary text-app' : 'bg-surface-2 text-zinc-500'}`}
          >
            {ready ? t('passport.start') : t('passport.buildingShort')}
          </motion.button>
          {/* App Store 1.4.1: lembrar de consultar um profissional de saúde antes de começar */}
          <p className="mt-3 text-[12px] text-zinc-500 leading-relaxed text-center">
            <Trans t={t} i18nKey="passport.medical" components={{ link: <a href="/aviso-medico" className="underline underline-offset-2 text-zinc-300" /> }} />
          </p>
        </div>
      </div>
    </div>
  );
}
