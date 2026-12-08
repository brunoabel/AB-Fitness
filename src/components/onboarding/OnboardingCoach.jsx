import React, { useEffect, useReducer, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ChevronLeft, X } from 'lucide-react';
import ProtocolPassport from './ProtocolPassport';
import CoachIntro from './CoachIntro';
import { CALIBRATION_STEPS, coachLineFor } from './calibrationSteps';
import { CoachLine } from './controls';
import { useHorizontalPager } from '../../hooks/useGestures';
import { fieldsFilled, normalizeProfile } from './profileSchema';
import { buildPlanFromProfile } from '../../data/planFromProfile';
import { planExtrasFromStorage } from '../../utils/planInputs';
import { getLocalFitnessProfile, saveFitnessProfile } from '../../services/fitnessProfileService';
import { useAuth } from '../../context';
import { useProPaywall } from '../../hooks/useProPaywall';
import { proPlanChanges } from '../../utils/planRegenerate';
import { getBodyEntries, saveBodyEntry, todayISO } from '../../utils/bodyPortfolio';
import { triggerHaptic } from '../../utils/audio';
import { trackFunnel } from '../../services/funnelEvents';

const MIN_BUILD_MS = 2500;
const TOTAL = CALIBRATION_STEPS.length;
// Mola tensa e interrompível (320/32): a pergunta sai para a esquerda e a próxima entra da direita
const STEP_SPRING = { type: 'spring', stiffness: 320, damping: 32 };
const STEP_VARIANTS = {
  enter: (d) => ({ x: 28 * d, scale: 0.96, opacity: 0 }),
  center: { x: 0, scale: 1, opacity: 1 },
  exit: (d) => ({ x: -28 * d, scale: 0.96, opacity: 0 })
};

function reducer(state, action) {
  switch (action.type) {
    case 'set':
      if (action.field && typeof action.field === 'object') {
        return { ...state, profile: { ...state.profile, ...action.field } };
      }
      return { ...state, profile: { ...state.profile, [action.field]: action.value } };
    case 'go':
      return { ...state, step: action.step, dir: action.step > state.step ? 1 : -1 };
    default:
      return state;
  }
}

/**
 * Calibração biométrica do AB Coach: um conceito por ecrã, controlos táteis,
 * e síntese final do protocolo antes de gravar e redirecionar.
 * O plano é aplicado logo que fica gerado (onPlanReady), para não se perder se a pessoa sair no ecrã final.
 * @param {{ userId?: string, userName?: string, onComplete: Function, onPlanReady?: Function, onClose?: Function }} props
 */
export default function OnboardingCoach({ userId, userName, onComplete, onPlanReady, onClose }) {
  const [{ step, dir, profile }, dispatch] = useReducer(reducer, undefined, () => ({
    step: 0,
    dir: 1,
    profile: normalizeProfile(getLocalFitnessProfile())
  }));
  const [units, setUnits] = useState({ weight: 'kg', height: 'cm' });
  const [build, setBuild] = useState(null); // null | { ready, plan, notes }
  const [submitError, setSubmitError] = useState(null);
  const [intro, setIntro] = useState(true); // o coach apresenta-se antes da primeira pergunta
  const { hasProAccess } = useAuth();
  const { openSheet } = useProPaywall();
  const initialProfile = useRef(getLocalFitnessProfile());

  const current = CALIBRATION_STEPS[step];
  const mainRef = useRef(null);
  // O iOS pode deixar a página deslocada depois do teclado do login, e o ecrã fixo aparecia a meio
  useEffect(() => {
    document.activeElement?.blur?.();
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);
  // Avanço automático pendente: { from, ms, nonce } (cada toque novo reinicia a contagem)
  const [pending, setPending] = useState(null);
  useEffect(() => {
    if (!pending) return undefined;
    const t = setTimeout(() => {
      dispatch({ type: 'go', step: Math.min(TOTAL - 1, pending.from + 1) });
      setPending(null);
    }, pending.ms);
    return () => clearTimeout(t);
  }, [pending]);

  const set = (field, value) => {
    setSubmitError(null);
    dispatch({ type: 'set', field, value });
    // Escolhas únicas avançam sozinhas, com tempo para ler a resposta do Coach; outro toque reinicia a contagem
    if (current.autoAdvance && typeof field === 'string' && Array.isArray(current.fields) && current.fields.includes(field) && value != null) {
      setPending((prev) => ({ from: step, ms: current.autoAdvance, nonce: (prev?.nonce || 0) + 1 }));
    }
  };
  const goTo = (target) => {
    setPending(null);
    setSubmitError(null);
    const idx = typeof target === 'number' ? target : CALIBRATION_STEPS.findIndex((s) => s.id === target);
    if (idx >= 0) dispatch({ type: 'go', step: idx });
  };
  const valid = fieldsFilled(profile, typeof current.fields === 'function' ? current.fields(profile) : current.fields);
  const isLast = step === TOTAL - 1;
  const coachLine = coachLineFor(current.id, profile);
  const progress = (step + 1) / TOTAL;

  // Deslizar: para a esquerda avança (se a resposta estiver completa), para a direita volta
  useHorizontalPager(
    mainRef,
    (d) => {
      if (d < 0) {
        if (step === 0) return false;
        goTo(step - 1);
        return true;
      }
      if (!valid || isLast) return false;
      goTo(step + 1);
      return true;
    },
    { enabled: !intro && !build, follow: 0.2 }
  );

  // Funil: cada passo visto, a saída a meio e a conclusão (para saber onde as pessoas desistem)
  useEffect(() => {
    if (!intro && !build) trackFunnel('onboarding_step', { reason: current.id, index: step + 1, total: TOTAL });
    // só quando o passo muda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, intro]);
  const close = onClose
    ? () => {
        trackFunnel('onboarding_exit', { reason: intro ? 'intro' : current.id });
        onClose();
      }
    : undefined;

  const submit = async () => {
    // Mudar objetivo, local ou equipamento refaz o plano e é PRO (lesões e dias são sempre grátis)
    if (!hasProAccess && proPlanChanges(initialProfile.current, profile).length > 0) {
      triggerHaptic(10);
      openSheet('plan_regenerate');
      return;
    }
    triggerHaptic([20, 40, 20]);
    setSubmitError(null);
    setBuild({ ready: false, plan: [], notes: [] });
    // Género é opcional: sem escolha fica "Prefiro não dizer" (a base de dados exige um valor)
    const finalProfile = profile.gender ? profile : { ...profile, gender: 'other' };
    if (!profile.gender) dispatch({ type: 'set', field: 'gender', value: 'other' });
    const started = Date.now();
    try {
      const { plan, notes } = buildPlanFromProfile(finalProfile, planExtrasFromStorage());
      if (getBodyEntries().length === 0 && Number(finalProfile.weightKg) > 0) {
        saveBodyEntry({ date: todayISO(), weight: Number(finalProfile.weightKg) });
      }
      const result = await saveFitnessProfile(userId, finalProfile);
      if (result.error) notes.push('Perfil guardado neste aparelho. A sincronização com a conta falhou e volta a ser tentada na próxima abertura.');
      await new Promise((r) => setTimeout(r, Math.max(0, MIN_BUILD_MS - (Date.now() - started))));
      setBuild({ ready: true, plan, notes });
      onPlanReady?.(plan);
      trackFunnel('onboarding_done', { reason: finalProfile.primaryGoal, days: finalProfile.daysPerWeek });
    } catch {
      setBuild(null);
      setSubmitError('Não foi possível gerar o teu plano. Tenta novamente.');
    }
  };

  const next = () => {
    if (!valid) return;
    triggerHaptic(12);
    if (isLast) submit();
    else goTo(step + 1);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="fixed inset-0 z-[70] bg-app text-zinc-100 flex flex-col overflow-hidden" role="dialog" aria-modal="true" aria-label="Avaliação inicial do AB Coach">
        {intro ? (
          <CoachIntro userName={userName} onClose={close} onStart={() => setIntro(false)} />
        ) : build ? (
          <ProtocolPassport profile={profile} build={build} onFinish={() => onComplete({ plan: build.plan, profile, notes: build.notes })} />
        ) : (
          <>
            <header className="relative z-10 shrink-0 px-4 pt-[calc(env(safe-area-inset-top,0px)+10px)] pb-2 max-w-md mx-auto w-full">
              <div className="flex items-center justify-between h-11">
                <button type="button" onClick={() => goTo(step - 1)} disabled={step === 0} aria-label="Etapa anterior" className="w-11 h-11 -ml-2.5 rounded-xl flex items-center justify-center text-zinc-400 hover:text-zinc-100 disabled:opacity-0 cursor-pointer">
                  <ChevronLeft className="w-5 h-5" strokeWidth={1.75} />
                </button>
                <span className="text-[13px] font-medium tabular-nums text-zinc-400">
                  <span className="text-zinc-100">{step + 1}</span> de {TOTAL}
                </span>
                {close ? (
                  <button type="button" onClick={close} aria-label="Fechar" className="w-11 h-11 -mr-2.5 rounded-xl flex items-center justify-center text-zinc-500 hover:text-zinc-100 cursor-pointer">
                    <X className="w-5 h-5" strokeWidth={1.75} />
                  </button>
                ) : <span className="w-11" />}
              </div>
              <div className="mt-1 h-[3px] rounded-full bg-white/[0.08] overflow-hidden" role="progressbar" aria-valuemin={1} aria-valuemax={TOTAL} aria-valuenow={step + 1}>
                <motion.span
                  className="block h-full rounded-full bg-pro origin-left"
                  initial={false}
                  animate={{ scaleX: progress }}
                  transition={{ type: 'spring', stiffness: 160, damping: 24 }}
                />
              </div>
            </header>

            <main ref={mainRef} className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain px-5">
              <AnimatePresence mode="popLayout" custom={dir} initial={false}>
                <motion.div
                  key={current.id}
                  custom={dir}
                  variants={STEP_VARIANTS}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={STEP_SPRING}
                  className="will-change-transform max-w-md mx-auto w-full min-h-full flex flex-col pt-6 pb-6"
                >
                  <div className="shrink-0">
                    <motion.h1 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={STEP_SPRING} className="font-heading text-title-xl font-bold tracking-tight text-zinc-50 text-balance">{current.title}</motion.h1>
                    <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...STEP_SPRING, delay: 0.04 }} className="mt-2 text-body text-zinc-400">{current.sub}</motion.p>
                  </div>
                  <div className="flex-1 flex flex-col justify-center pt-6 gap-4">
                    {current.render({ profile, set, goTo, units, setUnits })}
                    <CoachLine text={coachLine} />
                  </div>
                </motion.div>
              </AnimatePresence>
            </main>

            <footer className="relative z-10 shrink-0 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+14px)] bg-gradient-to-t from-app via-app/95 to-app/0">
              {submitError && (
                <p className="max-w-md mx-auto mb-2.5 text-center text-[13px] text-rose-400" role="alert">
                  {submitError}
                </p>
              )}
              <motion.button
                type="button"
                onClick={next}
                disabled={!valid}
                whileTap={valid ? { scale: 0.98 } : undefined}
                className={`max-w-md mx-auto w-full min-h-[56px] rounded-full font-bold text-body flex items-center justify-center cursor-pointer disabled:cursor-not-allowed ${valid ? 'bg-primary text-app' : 'bg-surface-2 text-zinc-500'}`}
              >
                {isLast ? 'Gerar o meu plano' : valid ? 'Continuar' : 'Escolhe uma opção'}
              </motion.button>
            </footer>
          </>
        )}
      </div>
    </MotionConfig>
  );
}
