import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { useAuth } from '../../../context';
import { getLocalFitnessProfile } from '../../../services/fitnessProfileService';
import { canUseSocial, getMyProfile } from '../../../services/socialService';
import { generateMesocyclePlan } from '../../../data/planFromProfile';
import { defaultCurvePoints, mesocycleCurvePoints } from '../../../utils/mesocycleCurve';
import { useOverlay } from '../../../hooks/useOverlay';
import { triggerHaptic } from '../../../utils/audio';
import { trackFunnel } from '../../../services/funnelEvents';
import { firstNameOf, isAdvancedProfile, openingCopy } from '../proCopy';
import { useProOffer } from '../useProOffer';
import { DEMO_PROFILE, pickDemoSession } from './demoSession';
import { EASE, TRAVEL, UNIT } from './motionSpec';
import SceneCoachOpen from './SceneCoachOpen';
import SceneAdaptivePlan from './SceneAdaptivePlan';
import SceneAthleteCard from './SceneAthleteCard';
import ScenePlans from './ScenePlans';
import { tr } from '../../../i18n/tr.js';

const SCENES = ['Abertura', 'Plano que se ajusta', 'Estatuto', 'Planos'];
const CTA = ['pro:experience.verComoFunciona', 'pro:experience.continuar', 'pro:experience.continuar'];
const PRO_DEBUT_THEME = 'sapphire';

function focusables(root) {
  return root ? [...root.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')] : [];
}

/**
 * Apresentação cinemática do AB Fitness PRO (docs/PRO_EXPERIENCE_V1.md, Fase 2).
 * 4 cenas, sem avanço automático: deslizar, botões ou setas. Fechar sempre visível; "Ver planos" salta para a cena 4.
 * `source`: 'onboarding' | 'menu' | ... (métricas). `initialScene`: 0 a 3.
 */
export default function ProExperience({ onClose, source = 'menu', initialScene = 0 }) {
  const { user, isPro } = useAuth();
  const reduce = useReducedMotion();
  const [scene, setScene] = useState(Math.max(0, Math.min(3, initialScene)));
  const [dir, setDir] = useState(1);
  const [social, setSocial] = useState(null);
  const rootRef = useRef(null);
  const offer = useProOffer();

  const fitness = useMemo(() => getLocalFitnessProfile() || null, []);
  const meso = useMemo(() => {
    try {
      return generateMesocyclePlan(fitness || DEMO_PROFILE);
    } catch {
      return null;
    }
  }, [fitness]);
  const points = useMemo(() => (meso ? mesocycleCurvePoints(meso) : defaultCurvePoints()), [meso]);
  const session = useMemo(() => {
    const s = pickDemoSession(meso);
    if (s.exercises.length >= 2) return s;
    return pickDemoSession(generateMesocyclePlan(DEMO_PROFILE));
  }, [meso]);
  const name = firstNameOf(social?.full_name || user?.user_metadata?.full_name);
  const copy = openingCopy({ name, profile: fitness, isPro });

  useEffect(() => {
    if (!canUseSocial(user?.id)) return undefined;
    let alive = true;
    getMyProfile(user.id).then(({ data }) => alive && data && setSocial(data));
    return () => {
      alive = false;
    };
  }, [user?.id]);

  useEffect(() => {
    rootRef.current?.focus();
  }, []);
  useOverlay(onClose);

  useEffect(() => {
    trackFunnel('pro_intro_view', { scene, source });
  }, [scene, source]);

  const close = () => {
    if (!isPro) trackFunnel('paywall_dismiss', { reason: 'pro_intro', scene, source });
    onClose?.();
  };
  const go = (next) => {
    const target = Math.max(0, Math.min(SCENES.length - 1, next));
    if (target === scene) return;
    triggerHaptic(8);
    setDir(target > scene ? 1 : -1);
    setScene(target);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    } else if (e.key === 'ArrowRight' && e.target === rootRef.current) go(scene + 1);
    else if (e.key === 'ArrowLeft' && e.target === rootRef.current) go(scene - 1);
    else if (e.key === 'Tab') {
      const list = focusables(rootRef.current);
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  const cardProfile = {
    ...social,
    full_name: social?.full_name || user?.user_metadata?.full_name || tr('system:pass.athlete'),
    is_pro: true,
    cover_style: social?.cover_style || PRO_DEBUT_THEME
  };
  const metrics = [
    { id: 'meso', label: tr(isAdvancedProfile(fitness) ? 'pro:experience.mesociclo' : 'pro:experience.semana'), value: isAdvancedProfile(fitness) ? 'S1' : '1', unit: '/5' },
    { id: 'days', label: tr('pro:experience.diasSemana'), value: String(fitness?.daysPerWeek || 4), unit: '' },
    { id: 'session', label: tr('pro:experience.porSessao'), value: String(fitness?.sessionMinutes || 60), unit: 'min' }
  ];

  const variants = {
    enter: (d) => (reduce ? { opacity: 0 } : { opacity: 0, x: d * TRAVEL }),
    center: { opacity: 1, x: 0 },
    exit: (d) => (reduce ? { opacity: 0 } : { opacity: 0, x: -d * TRAVEL })
  };

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        ref={rootRef}
        role="dialog"
        aria-modal="true"
        aria-label={tr('pro:experience.apresentacaoDoAbFitness')}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className="fixed inset-0 z-[95] bg-app flex flex-col outline-none"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: UNIT / 2, ease: EASE }}
      >
        {/* Cromado: progresso, "Ver planos" e fechar (no máximo 4 pontos focais com o conteúdo e o CTA) */}
        <div className="shrink-0 px-6 pt-[calc(env(safe-area-inset-top,0px)+10px)]">
          <ol className="flex gap-1.5" aria-label={tr('pro:experience.cenaDe', { value: scene + 1, length: SCENES.length })}>
            {SCENES.map((label, i) => (
              <li key={label} className="flex-1">
                <button type="button" onClick={() => go(i)} aria-label={tr('pro:experience.irPara', { label: label })} aria-current={i === scene ? 'step' : undefined} className="w-full py-3 cursor-pointer">
                  <span className="block h-[3px] rounded-full bg-white/[0.12] overflow-hidden">
                    <motion.span className="block h-full bg-white origin-left" initial={false} animate={{ scaleX: i <= scene ? 1 : 0 }} transition={{ duration: UNIT, ease: EASE }} />
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <div className="flex items-center justify-between -mt-1">
            {scene < 3 ? (
              <button type="button" onClick={() => go(3)} className="min-h-[44px] -ml-1 px-1 text-[13px] font-semibold text-zinc-300 hover:text-white cursor-pointer">
                {tr('pro:experience.verPlanos')}
              </button>
            ) : (
              <span />
            )}
            <button type="button" onClick={close} aria-label={tr('pro:experience.fechar')} className="min-w-[44px] min-h-[44px] -mr-2 inline-flex items-center justify-center rounded-full text-zinc-300 hover:text-white cursor-pointer">
              <span className="w-8 h-8 rounded-full bg-white/[0.08] inline-flex items-center justify-center">
                <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              </span>
            </button>
          </div>
        </div>

        <p className="sr-only" aria-live="polite">{tr('pro:experience.cenaDe2', { value: scene + 1, length: SCENES.length, value2: SCENES[scene] })}</p>

        <div className="relative flex-1 min-h-0 overflow-hidden">
          <AnimatePresence initial={false} custom={dir} mode="popLayout">
            <motion.section
              key={scene}
              custom={dir}
              variants={variants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: UNIT, ease: EASE }}
              drag={reduce ? false : 'x'}
              dragDirectionLock
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.12}
              dragSnapToOrigin
              onDragEnd={(_, info) => {
                if (info.offset.x < -60 || info.velocity.x < -400) go(scene + 1);
                else if (info.offset.x > 60 || info.velocity.x > 400) go(scene - 1);
              }}
              aria-label={tr('pro:experience.cenaDe', { value: scene + 1, length: SCENES.length })}
              className="absolute inset-0 overflow-y-auto overscroll-contain px-6 pt-2 pb-8 touch-pan-y"
            >
              <div className="max-w-md mx-auto w-full">
                {scene === 0 && <SceneCoachOpen copy={copy} />}
                {scene === 1 && <SceneAdaptivePlan points={points} session={session} />}
                {scene === 2 && <SceneAthleteCard cardProfile={cardProfile} metrics={metrics} isPro={isPro} />}
                {scene === 3 && <ScenePlans offer={offer} isPro={isPro} name={name} onClose={close} onActivated={onClose} />}
              </div>
            </motion.section>
          </AnimatePresence>
        </div>

        {scene < 3 && (
          <div className="shrink-0 px-6 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+16px)]">
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={() => go(scene + 1)}
              className="w-full max-w-md mx-auto block min-h-[54px] rounded-full bg-primary text-app font-semibold text-[16px] cursor-pointer"
            >
              {tr(CTA[scene])}
            </motion.button>
          </div>
        )}
      </motion.div>
    </MotionConfig>
  );
}
