import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ModalBackdrop, ModalPanel } from './ui/Modal';
import confetti from 'canvas-confetti';
import { Trophy, Share2 } from 'lucide-react';
import { sound, triggerHaptic } from '../utils/audio';
import { buildWorkoutResultCard, shareWorkoutResultCard } from '../utils/workoutResultCard';
import { getLocalFitnessProfile } from '../services/fitnessProfileService';
import { isBeginnerProfile } from './onboarding/profileSchema';

const CARD_VARIANTS = [
  { id: 'card', label: 'Cartão' },
  { id: 'sticker-white', label: 'Sticker claro' },
  { id: 'sticker-dark', label: 'Sticker escuro' }
];

const CARD_FORMATS = [
  { id: 'story', label: 'Story 9:16' },
  { id: 'feed', label: 'Feed 1:1' }
];

export default function CelebrationModal({
  workout,
  durationMinutes = 0,
  totalSetsCompleted = 0,
  totalVolumeKg = 0,
  newPRs = [],
  insights = null,
  coachNarrative = null,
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

  const workoutSubtitle = (workout?.title && workout?.name && workout.title !== workout.name)
    ? `${workout.title} · ${workout.name}`
    : (workout?.title || workout?.name || 'Sessão registada');

  const cardParams = {
    workoutName: (workout?.title && workout?.name && workout.title !== workout.name)
      ? `${workout.title} • ${workout.name}`
      : (workout?.title || workout?.name),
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

  useEffect(() => {
    sound.playCelebration();
    triggerHaptic([50, 100, 50, 150, 50, 200]);

    if (reduce) return;
    const colors = ['#ffffff', '#c9d3e6'];
    try {
      confetti({ particleCount: 40, angle: 60, spread: 55, origin: { x: 0, y: 0.7 }, ticks: 110, colors, disableForReducedMotion: true });
      confetti({ particleCount: 40, angle: 120, spread: 55, origin: { x: 1, y: 0.7 }, ticks: 110, colors, disableForReducedMotion: true });
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleShare = async () => {
    triggerHaptic(10);
    setIsSharing(true);
    try {
      const blob = blobRef.current || (await buildWorkoutResultCard(cardParams, cardVariant, { aspectRatio }));
      await shareWorkoutResultCard(blob, { hasPRs: newPRs?.length > 0 });
    } catch {
      const textToShare = `Treino concluído no AB Fitness!\n"Consistência gera evolução permanente."\nTempo: ${durationMinutes} min • ${totalSetsCompleted} séries • ${totalVolumeKg} kg levantados.\nFoco e evolução contínua!`;
      if (navigator.share) {
        try {
          await navigator.share({ title: 'Treino Concluído · AB Fitness', text: textToShare });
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

  const hasPRs = Array.isArray(newPRs) && newPRs.length > 0;
  const hasHighlights = Boolean(!coachNarrative && insights?.highlights && insights.highlights.length > 0);
  const hasCallouts = hasPRs || Boolean(coachNarrative) || hasHighlights;

  return (
    <ModalBackdrop className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <ModalPanel
        onClose={onClose}
        ariaLabel="Treino Concluído"
        className="w-full max-w-sm bg-[#050608] rounded-t-3xl sm:rounded-3xl overflow-y-auto max-h-[92dvh] border border-white/[0.09] border-t-white/[0.16] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Foto editorial com transição suave para o preto */}
        <div className="relative aspect-[16/9] bg-black overflow-hidden shrink-0">
          <img
            src="/coach/ab-coach-celebrate.jpg"
            alt="AB Coach a celebrar o teu treino"
            width={800}
            height={447}
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover object-[50%_30%]"
          />
          <div
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#050608] via-[#050608]/55 to-transparent"
          />
        </div>

        {/* Cabeçalho editorial */}
        <div className="relative -mt-4 pb-5 px-6 text-center space-y-1">
          <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-400">
            Sessão concluída
          </span>
          <h2 className="font-heading text-[26px] font-bold text-white tracking-[-0.03em] leading-tight">
            Treino Concluído
          </h2>
          <p className="text-[13px] text-zinc-400 truncate">
            {workoutSubtitle}
          </p>
        </div>

        {/* Registo aberto de 3 métricas */}
        <div className="mx-6 py-4 border-y border-white/[0.07] grid grid-cols-3 divide-x divide-white/[0.08] text-center">
          <div className="px-2">
            <span className="font-display text-[22px] font-bold text-white tabular-nums tracking-[-0.025em] leading-none block">
              {durationMinutes}
            </span>
            <span className="text-[11px] text-zinc-500 mt-1 block">min</span>
          </div>
          <div className="px-2">
            <span className="font-display text-[22px] font-bold text-white tabular-nums tracking-[-0.025em] leading-none block">
              {totalSetsCompleted}
            </span>
            <span className="text-[11px] text-zinc-500 mt-1 block">séries</span>
          </div>
          <div className="px-2">
            <span className="font-display text-[22px] font-bold text-white tabular-nums tracking-[-0.025em] leading-none block">
              {totalVolumeKg}
            </span>
            <span className="text-[11px] text-zinc-500 mt-1 block">kg</span>
          </div>
        </div>

        {/* Destaques subtis sem caixas pesadas */}
        {hasCallouts && (
          <div className="px-6 pt-4 space-y-3">
            {hasPRs && (
              <div className="border-l-2 border-white/40 pl-3.5 text-left space-y-0.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-300">
                  <Trophy className="w-3 h-3 text-white" strokeWidth={2} />
                  {newPRs.length === 1
                    ? (isSimpleMode ? 'Novo recorde' : 'Novo recorde pessoal')
                    : `${newPRs.length} ${isSimpleMode ? 'novos recordes' : 'novos recordes pessoais'}`}
                </span>
                <p className="text-[13px] font-medium text-white tabular-nums leading-snug">
                  {newPRs
                    .map((p) =>
                      p.isTimed
                        ? `${p.exerciseName} (${p.duration}s)`
                        : isSimpleMode
                          ? `${p.exerciseName} (${p.weight}kg × ${p.reps})`
                          : `${p.exerciseName} (${p.e1RM}kg 1RM)`
                    )
                    .join(' · ')}
                </p>
              </div>
            )}

            {coachNarrative && (
              <div className="border-l-2 border-white/15 pl-3.5 text-left space-y-0.5">
                <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
                  AB Coach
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
          </div>
        )}

        {/* Ações principais / Estúdio de Partilha progressivo */}
        <AnimatePresence mode="wait" initial={false}>
          {!shareStudioOpen ? (
            <motion.div
              key="actions-default"
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reduce ? undefined : { opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="p-6 pt-5 space-y-2.5"
            >
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[52px] rounded-full bg-primary text-app hover:bg-primary-hover font-semibold text-[15px] transition-[background-color,transform] flex items-center justify-center active:scale-[0.98] cursor-pointer select-none"
              >
                Concluir
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(10);
                  setShareStudioOpen(true);
                }}
                className="w-full min-h-[48px] rounded-full bg-white/[0.06] hover:bg-white/[0.11] text-white font-semibold text-[14px] border border-white/[0.09] transition-[background-color,transform] flex items-center justify-center gap-2 active:scale-[0.98] cursor-pointer select-none"
              >
                <Share2 className="w-4 h-4" strokeWidth={1.9} />
                <span>Partilhar resultado</span>
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="share-studio"
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: 6 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="px-6 pt-5 pb-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-zinc-300">
                  Partilhar resultado
                </span>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    setShareStudioOpen(false);
                  }}
                  className="min-h-[36px] px-2 -mr-2 text-[12px] font-medium text-zinc-400 hover:text-white cursor-pointer"
                >
                  Fechar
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
                      alt="Pré-visualização do cartão de partilha"
                      className={`w-full ${aspectRatio === 'feed' ? 'aspect-square' : 'aspect-[9/16]'} object-cover`}
                    />
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-2.5">
                  <p className="text-[11px] text-zinc-400 leading-snug">
                    {cardVariant === 'card'
                      ? 'Cartão sólido pronto para publicar.'
                      : 'Sticker transparente para colocar sobre uma foto.'}
                  </p>
                  <div className="flex flex-col gap-1">
                    {CARD_VARIANTS.map((v) => {
                      const active = cardVariant === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic(8);
                            blobRef.current = null;
                            setCardVariant(v.id);
                          }}
                          className={`text-left px-3 min-h-[36px] py-1.5 rounded-xl text-[12px] font-semibold transition-colors cursor-pointer ${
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
                    aria-label="Formato do cartão"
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
                          className={`min-h-[36px] rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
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
                  className="w-full min-h-[50px] rounded-full bg-primary text-app hover:bg-primary-hover font-semibold text-[14px] transition-[background-color,transform] flex items-center justify-center gap-2 active:scale-[0.98] cursor-pointer disabled:opacity-60 select-none"
                >
                  <Share2 className="w-4 h-4" strokeWidth={1.9} />
                  <span>{isSharing ? 'A preparar...' : 'Partilhar agora'}</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full min-h-[40px] text-center text-[13px] font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer select-none"
                >
                  Concluir
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </ModalPanel>
    </ModalBackdrop>
  );
}
