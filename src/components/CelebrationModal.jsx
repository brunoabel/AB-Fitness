import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Trans } from 'react-i18next';
import { AnimatePresence, motion, animate, useReducedMotion } from 'motion/react';
import { ModalBackdrop, ModalPanel } from './ui/Modal';
import { Trophy, Share2, Lock } from 'lucide-react';
import { sound, triggerHaptic } from '../utils/audio';
import { buildWorkoutResultCard, shareWorkoutResultCard } from '../utils/workoutResultCard';
import { getLocalFitnessProfile } from '../services/fitnessProfileService';
import { isBeginnerProfile } from './onboarding/profileSchema';
import { useAuth } from '../context';
import { useProPaywall } from '../hooks/useProPaywall';
import { PRO_INTRO_KEY, hasSeenOnce, markSeenOnce, canShowTrigger, markTriggerShown } from '../utils/paywallCadence';
import { tr } from '../i18n/tr.js';
import { exerciseName, planText } from '../i18n/exerciseNames.js';

const EASE_OUT = [0.23, 1, 0.32, 1];

const CARD_VARIANTS = [
  { id: 'card', label: tr('workout:celebration.cartao') },
  { id: 'sticker-white', label: tr('workout:celebration.stickerClaro') },
  { id: 'sticker-dark', label: tr('workout:celebration.stickerEscuro') }
];

const CARD_FORMATS = [
  { id: 'story', label: tr('workout:celebration.story916') },
  { id: 'feed', label: tr('workout:celebration.feed11') }
];

export default function CelebrationModal({
  workout,
  durationMinutes = 0,
  totalSetsCompleted = 0,
  totalVolumeKg = 0,
  newPRs = [],
  insights = null,
  coachNarrative = null,
  nextSession = [],
  forecast = null,
  sessionsLogged = 0,
  onClose
}) {
  const reduce = useReducedMotion();
  const isSimpleMode = isBeginnerProfile(getLocalFitnessProfile());
  const [shareStudioOpen, setShareStudioOpen] = useState(false);
  const [cardVariant, setCardVariant] = useState('card');
  const [aspectRatio, setAspectRatio] = useState('story');
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isSharing, setIsSharing] = useState(false);
  const previewUrlRef = useRef(null);
  const blobRef = useRef(null);
  const heroCounterRef = useRef(null);

  const hasPRs = Array.isArray(newPRs) && newPRs.length > 0;
  const hasNext = Array.isArray(nextSession) && nextSession.length > 0;
  const { user, isGuest, hasProAccess } = useAuth();
  const { openExperience, openSheet } = useProPaywall();
  // Convite para o PRO uma única vez, no fim de um treino (com conta e sem PRO): o valor já se sentiu
  const [proInvite] = useState(() => hasNext && Boolean(user) && !isGuest && !hasProAccess && !hasSeenOnce(PRO_INTRO_KEY));
  useEffect(() => {
    if (proInvite) markSeenOnce(PRO_INTRO_KEY);
  }, [proInvite]);
  // Previsão a 8 semanas com o número desfocado: o valor do PRO mostrado, não explicado (utils/postWorkoutForecast.js)
  const [showForecast] = useState(() => Boolean(forecast) && Boolean(user) && !isGuest && !hasProAccess && !proInvite
    && canShowTrigger('forecast', { sessions: sessionsLogged, hasPro: hasProAccess }));
  useEffect(() => {
    if (showForecast) markTriggerShown('forecast');
  }, [showForecast]);

  const workoutSubtitle = (workout?.title && workout?.name && workout.title !== workout.name)
    ? `${planText(workout.title)} · ${planText(workout.name)}`
    : (planText(workout?.title || workout?.name) || tr('workout:celebration.sessaoRegistada'));

  const heroMetric = useMemo(() => {
    if (hasPRs) {
      const pr = newPRs[0] || {};
      const val = pr.isTimed
        ? Number(pr.duration) || 0
        : isSimpleMode
          ? Number(pr.weight) || 0
          : Number(pr.e1RM) || Number(pr.weight) || 0;
      return {
        target: Math.max(0, Math.round(val)),
        unit: pr.isTimed ? 's' : 'kg',
        formatPt: !pr.isTimed,
        sublabel: `${exerciseName(pr.exerciseName) || tr('workout:celebration.exercicio')}${pr.isTimed ? '' : (isSimpleMode ? '' : ` · ${tr('workout:celebration.oneRmEst')}`)}`
      };
    }
    if (Number(totalVolumeKg) > 0) {
      return {
        target: Math.max(0, Math.round(Number(totalVolumeKg))),
        unit: 'kg',
        formatPt: true,
        sublabel: tr('system:celebration.volume')
      };
    }
    return {
      target: Math.max(0, Math.round(Number(durationMinutes) || 0)),
      unit: 'min',
      formatPt: false,
      sublabel: tr('system:celebration.time')
    };
  }, [hasPRs, newPRs, isSimpleMode, totalVolumeKg, durationMinutes]);

  const cardParams = {
    workoutName: (workout?.title && workout?.name && workout.title !== workout.name)
      ? `${planText(workout.title)} • ${planText(workout.name)}`
      : planText(workout?.title || workout?.name),
    durationMinutes,
    totalSetsCompleted,
    totalVolumeKg,
    newPRs
  };

  // Só gera a pré-visualização quando o utilizador abre o estúdio de partilha
  useEffect(() => {
    if (!shareStudioOpen) return undefined;
    let active = true;
    buildWorkoutResultCard(cardParams, cardVariant, { aspectRatio }).then((blob) => {
      if (!active || !blob) return;
      blobRef.current = blob;
      const url = URL.createObjectURL(blob);
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = url;
      setPreviewUrl(url);
    }).catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shareStudioOpen, cardVariant, aspectRatio]);

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  // Coreografia multimodal: anel desenha primeiro, som/haptic no instante em que o visto fecha + contador sem re-render
  useEffect(() => {
    const syncTimer = setTimeout(() => {
      sound.playCelebration();
      triggerHaptic([18, 50, 24]);
    }, reduce ? 0 : 240);

    let counterControls;
    if (heroCounterRef.current) {
      if (reduce) {
        heroCounterRef.current.textContent = heroMetric.formatPt
          ? heroMetric.target.toLocaleString(tr('common:localeTag'))
          : String(heroMetric.target);
      } else {
        counterControls = animate(0, heroMetric.target, {
          duration: 0.72,
          delay: 0.22,
          ease: EASE_OUT,
          onUpdate: (v) => {
            if (!heroCounterRef.current) return;
            const rounded = Math.round(v);
            heroCounterRef.current.textContent = heroMetric.formatPt
              ? rounded.toLocaleString(tr('common:localeTag'))
              : String(rounded);
          }
        });
      }
    }

    return () => {
      clearTimeout(syncTimer);
      counterControls?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleShare = async () => {
    triggerHaptic(10);
    setIsSharing(true);
    try {
      const blob = blobRef.current || (await buildWorkoutResultCard(cardParams, cardVariant, { aspectRatio }));
      await shareWorkoutResultCard(blob, { hasPRs });
    } catch {
      const textToShare = tr('workout:celebration.treinoConcluidoNoAb', { durationMinutes: durationMinutes, totalSetsCompleted: totalSetsCompleted, totalVolumeKg: totalVolumeKg });
      if (navigator.share) {
        try {
          await navigator.share({ title: tr('workout:celebration.treinoConcluidoAbFitness'), text: textToShare });
        } catch {}
      } else {
        try {
          await navigator.clipboard.writeText(textToShare);
          triggerHaptic(15);
        } catch {}
      }
    } finally {
      setIsSharing(false);
    }
  };

  const hasHighlights = Boolean(!coachNarrative && insights?.highlights && insights.highlights.length > 0);
  const hasCallouts = hasPRs || Boolean(coachNarrative) || hasHighlights || hasNext || showForecast;

  return (
    <ModalBackdrop className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-md px-4 pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-[calc(env(safe-area-inset-bottom,0px)+16px)]">
      <ModalPanel
        onClose={onClose}
        ariaLabel={tr('workout:celebration.treinoConcluido')}
        className="relative w-full max-w-sm bg-gradient-to-b from-[#0E131D] via-[#07090E] to-[#050608] rounded-t-3xl sm:rounded-3xl overflow-y-auto max-h-[calc(100dvh-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)-32px)] border border-white/[0.10] border-t-white/[0.18] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.95)] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Brilho especular arquitetónico subtil */}
        <motion.div
          aria-hidden
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduce ? 0 : 0.45, ease: EASE_OUT }}
          className="absolute inset-x-0 top-0 h-52 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse 75% 45% at 50% 0%, rgba(255,255,255,0.09), transparent 70%)' }}
        />

        {/* Ato 1: anel vetorial de conclusão + visto em spring */}
        <div className="relative pt-8 pb-4 flex items-center justify-center">
          <svg
            viewBox="0 0 76 76"
            className="w-[76px] h-[76px]"
            aria-hidden
          >
            <circle
              cx="38"
              cy="38"
              r="33"
              fill="none"
              stroke="rgba(255,255,255,0.09)"
              strokeWidth="2.5"
            />
            <motion.circle
              cx="38"
              cy="38"
              r="33"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.5"
              strokeLinecap="round"
              transform="rotate(-90 38 38)"
              initial={reduce ? false : { pathLength: 0, opacity: 0.4 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: reduce ? 0 : 0.55, ease: EASE_OUT }}
            />
            <motion.path
              d="M26 38.5 L34.5 47 L51 29.5"
              fill="none"
              stroke="#34d399"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduce ? false : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ delay: reduce ? 0 : 0.24, duration: reduce ? 0 : 0.3, ease: EASE_OUT }}
            />
          </svg>
        </div>

        {/* Ato 2: título editorial + métrica herói monumental */}
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduce ? 0 : 0.14, duration: reduce ? 0 : 0.36, ease: EASE_OUT }}
          className="relative px-6 text-center"
        >
          <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
            {hasPRs
              ? (newPRs.length === 1 ? tr('workout:celebration.novoRecordePessoal') : tr('system:celebration.records', { a: newPRs.length }))
              : tr('workout:celebration.treinoConcluido2')}
          </span>
          <h2 className="font-heading text-[18px] font-semibold text-white tracking-[-0.02em] truncate mt-1">
            {workoutSubtitle}
          </h2>
        </motion.div>

        <motion.div
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduce ? 0 : 0.22, duration: reduce ? 0 : 0.38, ease: EASE_OUT }}
          className="relative px-6 pt-4 text-center"
        >
          <div className="inline-flex items-baseline justify-center">
            <span
              ref={heroCounterRef}
              className="font-display text-[52px] font-bold text-white tracking-[-0.04em] leading-none tabular-nums"
            >
              {reduce
                ? (heroMetric.formatPt ? heroMetric.target.toLocaleString(tr('common:localeTag')) : heroMetric.target)
                : 0}
            </span>
            <span className="text-[18px] font-medium text-zinc-400 ml-1.5">
              {heroMetric.unit}
            </span>
          </div>
          <p className="text-[12px] text-zinc-400 mt-1.5 truncate">
            {heroMetric.sublabel}
          </p>
        </motion.div>

        {/* Ato 3: registo aberto de 3 métricas */}
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduce ? 0 : 0.3, duration: reduce ? 0 : 0.36, ease: EASE_OUT }}
          className="mx-6 mt-5 py-4 border-y border-white/[0.08] grid grid-cols-3 divide-x divide-white/[0.08] text-center"
        >
          <div className="px-2">
            <span className="font-display text-[20px] font-bold text-white tabular-nums tracking-[-0.025em] leading-none block">
              {durationMinutes}
            </span>
            <span className="text-[11px] text-zinc-400 mt-1 block">{tr('workout:celebration.min')}</span>
          </div>
          <div className="px-2">
            <span className="font-display text-[20px] font-bold text-white tabular-nums tracking-[-0.025em] leading-none block">
              {totalSetsCompleted}
            </span>
            <span className="text-[11px] text-zinc-400 mt-1 block">{tr('workout:celebration.series')}</span>
          </div>
          <div className="px-2">
            <span className="font-display text-[20px] font-bold text-white tabular-nums tracking-[-0.025em] leading-none block">
              {Number(totalVolumeKg || 0).toLocaleString(tr('common:localeTag'))}
            </span>
            <span className="text-[11px] text-zinc-400 mt-1 block">{tr('workout:celebration.kg')}</span>
          </div>
        </motion.div>

        {/* Destaques subtis em linha editorial aberta */}
        {hasCallouts && (
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reduce ? 0 : 0.36, duration: reduce ? 0 : 0.32, ease: EASE_OUT }}
            className="px-6 pt-4 space-y-3"
          >
            {hasPRs && (
              <div className="border-l-2 border-white/40 pl-3.5 text-left space-y-0.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-300">
                  <Trophy className="w-3 h-3 text-white" strokeWidth={2} aria-hidden="true" />
                  {newPRs.length === 1
                    ? (isSimpleMode ? tr('workout:celebration.novoRecorde') : tr('workout:celebration.novoRecordePessoal'))
                    : `${newPRs.length} ${isSimpleMode ? 'novos recordes' : 'novos recordes pessoais'}`}
                </span>
                <p className="text-[13px] font-medium text-white tabular-nums leading-snug">
                  {newPRs
                    .map((p) =>
                      p.isTimed
                        ? `${exerciseName(p.exerciseName)} (${p.duration}s)`
                        : isSimpleMode
                          ? tr('workout:celebration.kg2', { exerciseName: exerciseName(p.exerciseName), weight: p.weight, reps: p.reps })
                          : `${exerciseName(p.exerciseName)} (${p.e1RM}kg 1RM)`
                    )
                    .join(' · ')}
                </p>
              </div>
            )}

            {coachNarrative && (
              <div className="border-l-2 border-white/15 pl-3.5 text-left space-y-0.5">
                <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
                  {tr('workout:celebration.abCoach')}
                </span>
                <p className="text-[13px] text-zinc-200 leading-relaxed">
                  {coachNarrative}
                </p>
              </div>
            )}

            {hasHighlights && (
              <div className="space-y-1.5">
                {insights.highlights.slice(0, 2).map((h, i) => (
                  <div key={i} className="flex items-start gap-2 text-left text-[12px] text-zinc-300 leading-snug">
                    <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 shrink-0 mt-1.5" />
                    <span>{h.text}</span>
                  </div>
                ))}
              </div>
            )}

            {hasNext && (
              <div className="border-l-2 border-white/15 pl-3.5 text-left space-y-1">
                <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
                  {tr('workout:celebration.proximoTreino')}
                </span>
                {nextSession.map((n) => (
                  <p key={n.id} className="flex items-baseline justify-between gap-3 text-[13px] leading-snug">
                    <span className="text-zinc-200 truncate">{exerciseName(n.name)}</span>
                    <span className="shrink-0 tabular-nums text-white font-medium">
                      {n.label}
                      <span className="ml-1.5 text-zinc-400 font-normal">{n.delta}</span>
                    </span>
                  </p>
                ))}
                {proInvite && (
                  <p className="pt-1 text-[12px] text-zinc-400 leading-snug">
                    <Trans i18nKey="workout:celebration.oProAjustaIsto" values={{ tr: tr('workout:celebration.verComoFunciona') }} components={{ c0: <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(8);
                        openExperience({ source: 'post_workout' });
                      }}
                      className="tap-44 font-semibold text-white underline underline-offset-2 decoration-white/30 cursor-pointer" /> }} />
                  </p>
                )}
              </div>
            )}

            {showForecast && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  const name = exerciseName(forecast.name);
                  openSheet('forecast', { preview: <p className="text-[13px] text-zinc-300 leading-relaxed">{tr('workout:celebration.previsaoPreview', { count: forecast.sessions, name })}</p> });
                }}
                className="w-full border-l-2 border-pro/50 pl-3.5 text-left space-y-1 cursor-pointer select-none"
              >
                <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
                  {tr('workout:celebration.daquiASemanas', { weeks: forecast.weeks })}
                </span>
                <span className="flex items-baseline justify-between gap-3 text-[13px] leading-snug">
                  <span className="text-zinc-200 truncate">{exerciseName(forecast.name)}</span>
                  <span className="shrink-0 inline-flex items-center gap-1.5 tabular-nums font-medium text-white">
                    <Lock className="w-3 h-3 text-pro self-center" strokeWidth={2.2} aria-hidden="true" />
                    <span className="blur-[5px] select-none" aria-hidden="true">
                      {String(Math.round(forecast.projected)).replace(/\d/g, '8')} kg
                    </span>
                    <span className="sr-only">{tr('workout:celebration.previsaoNoPro')}</span>
                  </span>
                </span>
                <span className="flex items-baseline justify-between gap-3 text-[12px] leading-snug">
                  <span className="text-zinc-400">{tr(getLocalFitnessProfile()?.experienceLevel === 'advanced' ? 'workout:celebration.previsaoNotaAvancado' : 'workout:celebration.previsaoNotaSimples')}</span>
                  <span className="shrink-0 font-semibold text-pro">{tr('workout:celebration.verComOPro')}</span>
                </span>
              </button>
            )}
          </motion.div>
        )}

        {/* Ato 4: Ações principais / Estúdio de Partilha progressivo */}
        <motion.div
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: reduce ? 0 : 0.38, duration: reduce ? 0 : 0.3, ease: EASE_OUT }}
        >
          <AnimatePresence mode="wait" initial={false}>
            {!shareStudioOpen ? (
              <motion.div
                key="actions-default"
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reduce ? undefined : { opacity: 0 }}
                transition={{ duration: 0.16, ease: EASE_OUT }}
                className="p-6 pt-5 space-y-2.5"
              >
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full min-h-[52px] rounded-full bg-primary text-app hover:bg-primary-hover glass-btn-primary font-semibold text-[15px] flex items-center justify-center cursor-pointer select-none"
                >
                  {tr('workout:celebration.concluir')}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(10);
                    setShareStudioOpen(true);
                  }}
                  className="w-full min-h-[48px] rounded-full glass-btn text-white font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer select-none"
                >
                  <Share2 className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                  <span>{tr('workout:celebration.partilharResultado')}</span>
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="share-studio"
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: 6 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                className="px-6 pt-5 pb-6 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-zinc-300">
                    {tr('workout:celebration.partilharResultado')}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      setShareStudioOpen(false);
                    }}
                    className="min-h-[44px] px-2 -mr-2 text-[12px] font-medium text-zinc-400 hover:text-white cursor-pointer"
                  >
                    {tr('workout:celebration.fechar')}
                  </button>
                </div>

                <div className="flex gap-3.5 items-start">
                  <div
                    className="w-20 shrink-0 rounded-xl overflow-hidden border border-white/10"
                    style={cardVariant === 'card' ? undefined : {
                      backgroundImage: 'linear-gradient(45deg, #27272a 25%, transparent 25%), linear-gradient(-45deg, #27272a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #27272a 75%), linear-gradient(-45deg, transparent 75%, #27272a 75%)',
                      backgroundSize: '10px 10px',
                      backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0px',
                      backgroundColor: '#18181b'
                    }}
                  >
                    {previewUrl && (
                      <img
                        src={previewUrl}
                        alt={tr('workout:celebration.preVisualizacaoDoCartao')}
                        className={`w-full ${aspectRatio === 'feed' ? 'aspect-square' : 'aspect-[9/16]'} object-cover`}
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-2.5">
                    <p className="text-[11px] text-zinc-400 leading-snug">
                      {cardVariant === 'card'
                        ? tr('workout:celebration.cartaoSolidoProntoPara')
                        : tr('workout:celebration.stickerTransparenteParaColocar')}
                    </p>
                    <div className="flex flex-col gap-1">
                      {CARD_VARIANTS.map((v) => {
                        const active = cardVariant === v.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              triggerHaptic(8);
                              blobRef.current = null;
                              setCardVariant(v.id);
                            }}
                            className={`text-left px-3 min-h-[44px] py-1.5 rounded-xl text-[12px] font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'bg-white text-black'
                                : 'bg-white/[0.05] text-zinc-400 hover:text-white hover:bg-white/[0.09]'
                            }`}
                          >
                            {v.label}
                          </button>
                        );
                      })}
                    </div>
                    <div
                      role="radiogroup"
                      aria-label={tr('workout:celebration.formatoDoCartao')}
                      className="grid grid-cols-2 gap-1 p-1 rounded-full bg-white/[0.04] border border-white/[0.08]"
                    >
                      {CARD_FORMATS.map((f) => {
                        const active = aspectRatio === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => {
                              triggerHaptic(8);
                              blobRef.current = null;
                              setAspectRatio(f.id);
                            }}
                            className={`min-h-[44px] rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'bg-white text-black'
                                : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            {f.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={handleShare}
                    disabled={isSharing}
                    className="w-full min-h-[50px] rounded-full bg-primary text-app hover:bg-primary-hover font-semibold text-[14px] transition-[background-color,transform] duration-150 flex items-center justify-center gap-2 active:scale-[0.98] cursor-pointer disabled:opacity-60 select-none"
                  >
                    <Share2 className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                    <span>{isSharing ? tr('workout:celebration.aPreparar') : tr('workout:celebration.partilharAgora')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full min-h-[44px] text-center text-[13px] font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer select-none"
                  >
                    {tr('workout:celebration.concluir')}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </ModalPanel>
    </ModalBackdrop>
  );
}
