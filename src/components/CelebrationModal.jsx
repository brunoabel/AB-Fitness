import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { ModalBackdrop, ModalPanel } from './ui/Modal';
import confetti from 'canvas-confetti';
import { Trophy, Clock, CheckCircle, Dumbbell, Sparkles, Share2, ArrowRight } from 'lucide-react';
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
  const [cardVariant, setCardVariant] = useState('card');
  const [aspectRatio, setAspectRatio] = useState('story');
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isSharing, setIsSharing] = useState(false);
  const previewUrlRef = useRef(null);
  const blobRef = useRef(null);

  const cardParams = {
    workoutName: (workout?.title && workout?.name && workout.title !== workout.name)
      ? `${workout.title} • ${workout.name}`
      : (workout?.title || workout?.name),
    durationMinutes,
    totalSetsCompleted,
    totalVolumeKg,
    newPRs
  };

  // Pré-visualização ao vivo: regenera o Canvas sempre que a variante ou o formato muda
  useEffect(() => {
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
  }, [cardVariant, aspectRatio]);

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  useEffect(() => {
    // Tocar fanfarra e haptic
    sound.playCelebration();
    triggerHaptic([50, 100, 50, 150, 50, 200]);

    // Uma rajada curta e monocromática (respeita reduced motion)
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
      // Falha a gerar/partilhar o cartão -> texto simples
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

  return (
    <ModalBackdrop className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <ModalPanel 
        onClose={onClose}
        ariaLabel="Treino Concluído"
        className="w-full max-w-sm bg-app rounded-t-3xl sm:rounded-2xl overflow-y-auto max-h-[92dvh] border border-white/[0.08] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Banner com Troféu */}
        {/* O AB Coach celebra contigo (treino concluído ou novo PR) */}
        <div className="relative aspect-[16/9] bg-app overflow-hidden">
          <img
            src="/coach/ab-coach-celebrate.jpg"
            alt="AB Coach a celebrar o teu treino"
            width={800}
            height={447}
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover object-[50%_30%]"
          />
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-zinc-950 to-transparent" />
          {newPRs?.length > 0 && (
            <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white text-app text-[12px] font-bold">
              <Trophy className="w-3.5 h-3.5" strokeWidth={2.25} />
              {newPRs.length === 1
                ? (isSimpleMode ? 'Novo recorde' : 'Novo PR')
                : `${newPRs.length} ${isSimpleMode ? 'novos recordes' : 'novos PRs'}`}
            </span>
          )}
        </div>
        <div className="relative -mt-2 pb-5 px-6 text-center flex flex-col items-center border-b border-white/10">

          <span className="px-3 py-1 rounded-full bg-white/[0.06] text-zinc-300 text-xs font-semibold mb-1 flex items-center gap-1.5 border border-white/[0.1]">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
            <span>Sessão finalizada</span>
          </span>

          <h2 className="text-xl font-bold text-white tracking-[-0.02em]">
            Treino Concluído
          </h2>

          <p className="text-xs text-zinc-400 font-semibold mt-0.5">
            {(workout?.title && workout?.name && workout.title !== workout.name) 
              ? `${workout.title} • ${workout.name}` 
              : (workout?.title || workout?.name || 'Treino Concluído')}
          </p>
        </div>

        {/* Mensagem de Consistência, Conquistas ou Novos PRs */}
        <div className="px-5 py-3 space-y-2">
          {/* Destaque de Novos Recordes Pessoais (PR) */}
          {newPRs && newPRs.length > 0 && (
            <div className="p-3 rounded-xl bg-accent/70 border border-accent-hover text-left flex items-center gap-2.5">
              <Trophy className="w-4 h-4 text-white shrink-0" strokeWidth={1.75} />
              <div className="min-w-0 flex-1">
                <span className="text-xs font-semibold text-white block">
                  {newPRs.length === 1 ? 'Novo recorde pessoal' : `${newPRs.length} novos recordes pessoais`}
                </span>
                <p className="text-xs font-bold text-zinc-100 truncate tabular-nums">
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
            </div>
          )}

          {/* Destaque de Análise do Treinador Inteligente (AB Coach) */}
          {coachNarrative && (
            <div className="p-3.5 rounded-xl bg-accent/60 text-white border border-accent-hover text-left flex items-start gap-3">
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
              <div className="min-w-0 flex-1">
                <span className="text-xs font-bold text-white/80 block">
                  Análise AB Coach
                </span>
                <p className="text-xs font-semibold leading-relaxed mt-0.5">
                  {coachNarrative}
                </p>
              </div>
            </div>
          )}

          {/* Destaques Determinísticos (Variação de Volume / Sobrecarga) */}
          {insights?.highlights && insights.highlights.length > 0 && !coachNarrative && (
            <div className="space-y-1.5">
              {insights.highlights.slice(0, 2).map((h, i) => (
                <div key={i} className="p-2.5 rounded-xl bg-surface border border-white/10 text-left text-xs text-zinc-200 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
                  <span className="font-medium text-[11px] leading-tight">{h.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Resumo Estatístico do Treino: texto corrido, sem caixa */}
        <div className="px-5 py-2">
          <div className="flex items-center justify-center gap-6 text-center">
            <div className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-zinc-500" />
              <span className="font-display text-base font-semibold text-white tabular-nums tracking-[-0.015em]">
                {durationMinutes}<span className="text-xs font-medium text-zinc-400"> min</span>
              </span>
            </div>

            <div className="w-px h-5 bg-white/10" aria-hidden />

            <div className="flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-500" />
              <span className="font-display text-base font-semibold text-white tabular-nums tracking-[-0.015em]">
                {totalSetsCompleted}<span className="text-xs font-medium text-zinc-400"> séries</span>
              </span>
            </div>

            <div className="w-px h-5 bg-white/10" aria-hidden />

            <div className="flex items-center gap-1.5">
              <Dumbbell className="w-4 h-4 text-zinc-500" />
              <span className="font-display text-base font-semibold text-white tabular-nums tracking-[-0.015em]">
                {totalVolumeKg}<span className="text-xs font-medium text-zinc-400"> kg</span>
              </span>
            </div>
          </div>
        </div>

        {/* Pré-visualização & Escolha de Formato de Partilha */}
        <div className="px-5 pt-1">
          <div className="flex gap-3 items-start">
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

            <div className="flex-1 min-w-0 space-y-2">
              <p className="text-[11px] text-zinc-500">
                {cardVariant === 'card' ? 'Cartão com fundo, pronto a partilhar.' : 'Fundo transparente, para pôr sobre uma foto.'}
              </p>
              <div className="flex flex-col gap-1">
                {CARD_VARIANTS.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      blobRef.current = null;
                      setCardVariant(v.id);
                    }}
                    className={`text-left px-2.5 min-h-[36px] py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      cardVariant === v.id ? 'bg-white text-black' : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
              <div
                role="radiogroup"
                aria-label="Formato do cartão"
                className="grid grid-cols-2 gap-1 p-1 rounded-full bg-surface border border-white/[0.08]"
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
                        active ? 'bg-primary text-app' : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Botões de Ação */}
        <div className="p-5 pt-3 space-y-2">
          <button
            onClick={onClose}
            className="w-full min-h-[48px] py-3.5 rounded-full bg-primary text-app hover:bg-primary-hover font-bold text-sm transition-colors flex items-center justify-center gap-2 active:scale-[0.98] cursor-pointer"
          >
            <span>Concluir e Voltar ao Painel</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            onClick={handleShare}
            disabled={isSharing}
            className="w-full min-h-[48px] rounded-full bg-surface hover:bg-surface-2 text-white font-semibold text-sm border border-white/[0.08] transition-colors flex items-center justify-center gap-2 active:scale-[0.98] cursor-pointer disabled:opacity-60"
          >
            <Share2 className="w-4 h-4" />
            <span>Partilhar</span>
          </button>
        </div>
      </ModalPanel>
    </ModalBackdrop>
  );
}
