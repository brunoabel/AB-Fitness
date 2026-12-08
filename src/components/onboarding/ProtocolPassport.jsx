import React, { useEffect, useState } from 'react';
import { Skeleton } from '../ui/Skeleton';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Check } from 'lucide-react';
import { MicroLabel } from './controls';
import CoachAvatar from '../coach/CoachAvatar';
import { splitSummaryOf } from './calibrationSteps';
import { GOALS, LEVELS, LOCATIONS, PRIORITY_MUSCLES, WEEK_DAYS, formatTrainingDays, labelOf } from './profileSchema';
import { signatureValues } from './stageMath';
import SignatureRadar from './stages/SignatureRadar';
import AnimatedCount from './stages/AnimatedCount';

const EASE = [0.22, 1, 0.36, 1];
const PHASES = ['Biometria', 'Local', 'Volume', 'Divisão'];
const PHASE_MS = 520;

const SkeletonLine = ({ w = 'w-24' }) => <Skeleton className={`h-5 ${w} rounded-md bg-surface-3 ml-auto`} />;

/**
 * Geração do protocolo: a assinatura do atleta (radar de 6 eixos) desenha-se enquanto o plano é gerado (~2.5 s),
 * recalibra com o plano real e resolve-se na semana verdadeira, com os números a contar.
 * `build` = { ready, plan, notes }.
 */
export default function ProtocolPassport({ profile, build, onFinish }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? PHASES.length : 0);

  useEffect(() => {
    if (shown >= PHASES.length) return undefined;
    const t = setTimeout(() => setShown((s) => s + 1), PHASE_MS);
    return () => clearTimeout(t);
  }, [shown]);

  const ready = build.ready && shown >= PHASES.length;
  const trainingDays = (build.plan || []).filter((d) => Array.isArray(d.exercises) && d.exercises.length > 0);
  const weeklySets = trainingDays.reduce((s, d) => s + d.exercises.reduce((a, e) => a + (Number(e.defaultSets) || 3), 0), 0);
  const exerciseCount = trainingDays.reduce((s, d) => s + d.exercises.length, 0);
  const priorityMuscles = Array.isArray(profile.priorityMuscles) ? profile.priorityMuscles : [];
  const weightKg = Number.isFinite(Number(profile.weightKg)) ? Number(profile.weightKg) : 75;
  const age = profile.age ?? 25;
  const heightCm = profile.heightCm ?? 175;
  const focus = priorityMuscles.length
    ? priorityMuscles.map((m) => labelOf(PRIORITY_MUSCLES, m)).join(' · ')
    : 'Equilibrado';

  const axes = signatureValues(profile, ready ? build.plan : []);
  const week = (build.plan || []).slice(0, 7).map((d, i) => ({ short: WEEK_DAYS[i]?.short, count: Array.isArray(d.exercises) ? d.exercises.length : 0 }));
  const maxCount = Math.max(1, ...week.map((d) => d.count));
  const formattedDays = formatTrainingDays(profile.trainingDays);
  const rows = [
    ['Divisão', splitSummaryOf(profile)],
    ['Frequência', `${profile.daysPerWeek} dias · ${profile.sessionMinutes === 75 ? '75+' : profile.sessionMinutes} min`],
    ...(formattedDays ? [['Dias de treino', formattedDays]] : []),
    ['Volume semanal', `${weeklySets} séries · ${exerciseCount} exercícios`],
    ['Foco', focus],
    ['Local', labelOf(LOCATIONS, profile.trainingLocation)]
  ];

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain px-5 pt-[calc(env(safe-area-inset-top,0px)+28px)] pb-[calc(env(safe-area-inset-bottom,0px)+20px)]" aria-live="polite">
      <div className="max-w-md mx-auto w-full flex flex-col min-h-full">
        <div className="flex items-center gap-3">
          <CoachAvatar size={40} alt="AB Coach" />
          <motion.p key={ready ? 'r' : 'b'} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE }} className="text-body text-zinc-300">
            {ready ? 'O teu plano está pronto. Bora começar.' : 'Estou a ler as tuas respostas e a montar a semana.'}
          </motion.p>
        </div>
        <MicroLabel className="mt-6">{ready ? 'Assinatura do teu plano' : 'A calibrar'}</MicroLabel>
        <h2 className="mt-2 font-heading text-title-xl font-bold tracking-tight text-zinc-50">
          {ready ? `${labelOf(GOALS, profile.primaryGoal)} · ${labelOf(LEVELS, profile.experienceLevel)}` : 'A tua assinatura de atleta'}
        </h2>

        <div className="mt-4">
          <SignatureRadar axes={axes} ready={ready} />
        </div>

        <ol className="mt-6 grid grid-cols-4 gap-1.5" aria-label="Fases da síntese">
          {PHASES.map((p, i) => {
            const done = i < shown;
            return (
              <li key={p} className="space-y-2">
                <span className="block h-[3px] rounded-full bg-white/[0.08] overflow-hidden">
                  <motion.span className="block h-full bg-gradient-to-r from-pro-strong to-pro origin-left" initial={{ scaleX: reduce ? 1 : 0 }} animate={{ scaleX: done ? 1 : 0 }} transition={{ duration: PHASE_MS / 1000, ease: EASE }} />
                </span>
                <span className={`flex items-center gap-1 text-[11px] uppercase tracking-wide leading-tight truncate ${done ? 'text-zinc-300' : 'text-zinc-500'}`}>
                  {done && <Check className="w-3 h-3 text-pro shrink-0" strokeWidth={2.5} />}
                  {p}
                </span>
              </li>
            );
          })}
        </ol>

        {ready && (
          <motion.section initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE }} className="mt-6" aria-label="A tua semana">
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'dias por semana', value: trainingDays.length },
                { label: 'séries por semana', value: weeklySets },
                { label: 'exercícios', value: exerciseCount }
              ].map((st) => (
                <div key={st.label} className="rounded-2xl bg-surface-2 border border-white/[0.07] px-3 py-3">
                  <AnimatedCount value={st.value} from={0} duration={0.9} className="block font-display text-[30px] font-bold leading-none tracking-[-0.03em] text-white" />
                  <span className="mt-1 block text-[11px] leading-tight text-zinc-400">{st.label}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-7 gap-1.5 h-[92px] rounded-2xl bg-surface-2/70 border border-white/[0.07] px-2 pt-2 pb-1.5">
              {week.map((d, i) => (
                <div key={i} className="flex flex-col items-center justify-end gap-1 h-full">
                  <motion.span
                    className={`w-full rounded-[8px] ${d.count ? 'bg-gradient-to-t from-pro-strong to-pro' : 'bg-white/[0.05]'}`}
                    initial={reduce ? false : { height: 0 }}
                    animate={{ height: d.count ? `${30 + (d.count / maxCount) * 70}%` : '14%' }}
                    transition={{ type: 'spring', stiffness: 260, damping: 26, delay: 0.15 + i * 0.05 }}
                  />
                  <span className={`text-[11px] font-bold ${d.count ? 'text-white' : 'text-zinc-500'}`}>{d.short}</span>
                </div>
              ))}
            </div>
          </motion.section>
        )}

        <section className="mt-6 rounded-2xl bg-surface-2 border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] overflow-hidden">
          <div className="px-4 py-4 border-b border-white/[0.06]">
            <MicroLabel>Biometria</MicroLabel>
            <p className="mt-1 text-body text-zinc-100 tabular-nums">{age} anos · {weightKg.toLocaleString('pt-PT')} kg · {heightCm} cm</p>
          </div>
          <dl className="divide-y divide-white/[0.06]">
            {rows.map(([k, v], i) => (
              <div key={k} className="px-4 py-3 flex items-baseline justify-between gap-4">
                <dt className="text-micro uppercase tracking-wider text-zinc-400 shrink-0">{k}</dt>
                <dd className="text-body text-right text-zinc-100 tabular-nums min-w-0">
                  {ready ? (
                    <motion.span className="block" initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06, duration: 0.35, ease: EASE }}>
                      {v}
                    </motion.span>
                  ) : (
                    <SkeletonLine w={i % 2 ? 'w-20' : 'w-32'} />
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {ready && build.notes.length > 0 && (
          <ul className="mt-4 space-y-2">
            {build.notes.map((n) => (
              <li key={n} className="text-[13px] text-zinc-400 leading-relaxed flex gap-2.5">
                <span className="mt-[7px] w-1 h-1 rounded-full bg-zinc-500 shrink-0" />
                {n}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto pt-8">
          <motion.button
            type="button"
            onClick={onFinish}
            disabled={!ready}
            whileTap={{ scale: 0.98 }}
            className={`w-full min-h-[56px] rounded-full font-bold text-body flex items-center justify-center gap-2 cursor-pointer disabled:cursor-wait ${ready ? 'glass-btn-pro' : 'bg-surface-2 text-zinc-500'}`}
          >
            {ready ? 'Começar o plano' : 'A sintetizar'}
            {ready && <ArrowRight className="w-5 h-5" strokeWidth={2} />}
          </motion.button>
          {/* App Store 1.4.1: lembrar de consultar um profissional de saúde antes de começar */}
          <p className="mt-3 text-[12px] text-zinc-400 leading-relaxed text-center">
            A AB Fitness não substitui um médico. Se tens uma lesão, doença ou dúvidas, fala com um profissional de saúde antes de começar.{' '}
            <a href="/aviso-medico" className="underline underline-offset-2 text-zinc-300">Ler o aviso médico</a>
          </p>
        </div>
      </div>
    </div>
  );
}
