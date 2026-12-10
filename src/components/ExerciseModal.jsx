import React, { useState } from 'react';
import { Trans } from 'react-i18next';
import { motion } from 'motion/react';
import { ModalBackdrop, ModalPanel } from './ui/Modal';
import { 
  X, 
  AlertCircle, 
  Wind, 
  CheckCircle2, 
  Dumbbell, 
  ShieldCheck, 
  Award,
  Layers,
  ArrowRight,
  Clock,
  Heart,
  Ban
} from 'lucide-react';

import { findExerciseIn100 } from '../data/exercises100';
import { getBiomechanicsForExercise } from '../data/exerciseBiomechanics';
import { hasExerciseVideo } from '../data/exerciseMedia';
import ExerciseVideoPlayer from './video/ExerciseVideoPlayer';
import { getExerciseVisual } from '../data/exerciseVisuals';
import { exercisePreferenceOf, setExercisePreference } from '../utils/exercisePreferences';
import { useAuth } from '../context';
import { pushExercisePreferences } from '../services/athleteSyncService';

import { displayLabel } from '../utils/displayLabel.js';
import { tr } from '../i18n/tr.js';
import { useExerciseContent } from '../i18n/exerciseContent.js';
import { exerciseName, equipmentName, planText } from '../i18n/exerciseNames.js';
const prefIdOf = (exercise) => findExerciseIn100(exercise?.id || exercise?.name || exercise?.nome)?.slug || exercise?.id;

export default function ExerciseModal({ exercise, onClose }) {
  const { user } = useAuth();
  const ct = useExerciseContent();
  const [activeTab, setActiveTab] = useState('biomechanics'); // 'biomechanics' | 'steps' | 'safety'
  // Favorito / a evitar: pesos na escolha de exercícios do próximo plano (src/engine/slots.js)
  const [preference, setPreference] = useState(() => (exercise ? exercisePreferenceOf(prefIdOf(exercise)) : null));
  const togglePreference = (value) => {
    const next = preference === value ? null : value;
    const prefs = setExercisePreference(prefIdOf(exercise), next);
    setPreference(next);
    pushExercisePreferences(user?.id, prefs).catch(() => {});
  };

  if (!exercise) return null;

  // Busca vídeo oficial verificado (garantia de zero mismatch)
  const verifiedVideo = hasExerciseVideo(exercise);

  // Busca dados biomecânicos auditados e exatos do catálogo completo de exercícios
  const bio = getBiomechanicsForExercise(exercise);

  // Textos de reserva (fases, passos, equipamento) quando a ficha biomecânica não os tem.
  // A foto do Unsplash deste objeto não é renderizada.
  const visual = getExerciseVisual(exercise);


  // Busca dados complementares do banco oficial de exercícios
  const official100 = findExerciseIn100(exercise.id || exercise.name || exercise.nome);

  // Passos de execução técnica
  const steps = ct((bio?.passos && bio.passos.length > 0) 
    ? bio.passos 
    : (visual?.steps || exercise.steps || [
        tr('workout:exercise.posicioneSeComAlinhamento'),
        tr('workout:exercise.executeADescidaFase'),
        tr('workout:exercise.subaComAceleracaoE')
      ]));

  // Checkpoints anatômicos
  const checkpoints = ct((bio?.checkpoints && bio.checkpoints.length > 0)
    ? bio.checkpoints
    : (visual?.checkpoints || [
        tr('workout:exercise.colunaVertebralMantidaEm'),
        tr('workout:exercise.trajetoriaDeMovimentoControlada'),
        tr('workout:exercise.amplitudeCompletaDeMovimento')
      ]));

  // Padrão de respiração
  const breathingTip = ct(bio?.respiracao || visual?.breathing || exercise.breathingTip) || tr('workout:exercise.inspireNaFaseExcentrica');

  // Erro comum a evitar
  const commonMistake = ct(bio?.erro_comum || visual?.safetyCheck || exercise.beginnerMistake) || tr('workout:exercise.usarCargasAlemDo');

  // Benefício e para que serve
  const evidenceTip = ct(bio?.beneficio || visual?.evidenceTip || exercise.soccerBenefit) || tr('workout:exercise.aLiteraturaCientificaDemonstra');

  return (
    <ModalBackdrop className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4">
      <ModalPanel 
        onClose={onClose}
        ariaLabel={tr('workout:exercise.guiaTecnico', { value: exerciseName(bio?.nome || official100?.nome || exercise.name) })}
        className="w-full sm:max-w-lg bg-app rounded-t-3xl sm:rounded-2xl overflow-hidden border border-white/[0.08] flex flex-col max-h-[calc(100dvh-env(safe-area-inset-top,0px)-16px)] sm:max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho do Modal */}
        <div className="p-4 sm:p-5 border-b border-white/[0.06] flex items-center justify-between bg-app">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-accent/50 text-white flex items-center justify-center font-bold border border-accent-hover shrink-0">
              <Dumbbell className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs text-zinc-400">
                {tr('workout:exercise.guiaTecnico2', { displayLabel: displayLabel(bio?.grupo || official100?.grupo || exercise.target || visual?.targetGroup) })}
              </p>
              <h2 className="text-base sm:text-lg font-bold text-white leading-tight">
                {exerciseName(bio?.nome || official100?.nome || exercise.name)}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={tr('workout:exercise.fecharGuiaTecnico')}
            className="min-h-[44px] min-w-[44px] rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.06] flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
            title={tr('workout:exercise.fechar')}
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Barra de Especificações Biomecânicas (Oficial AB Fitness) — tipografia de cronógrafo */}
        {(official100 || bio) && (
          <div className="px-4 py-2.5 border-b border-white/[0.06] flex items-center justify-between gap-2 overflow-x-auto text-[11px] font-display tabular-nums">
            <div className="flex items-center gap-1.5 shrink-0 text-zinc-400">
              <span className="font-bold text-white uppercase">{displayLabel(bio?.grupo || official100?.grupo)}</span>
              <span>·</span>
              <span className="uppercase">{official100?.mecanica || tr('workout:exercise.compostoPadrao')}</span>
              {verifiedVideo && (
                <span className="flex items-center gap-1 text-white uppercase font-bold">
                  <Trans i18nKey="workout:exercise.c0C0C1Video" components={{ c0: <span />, c1: <span className="w-1.5 h-1.5 rounded-full bg-accent-hover animate-pulse" /> }} />
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0 text-zinc-300 text-[11px]">
              <span className="font-bold">{tr('workout:exercise.series', { value: official100?.series || 4 })}</span>
              <span>•</span>
              <span className="font-bold">{tr('workout:exercise.reps', { value: planText(official100?.reps) || '8-12' })}</span>
              <span>•</span>
              <span className="font-bold text-white flex items-center gap-1">
                <Clock className="w-3 h-3 text-zinc-400" aria-hidden="true" />
                {official100?.descanso_seg || exercise.restTime || 60}s
              </span>
            </div>
          </div>
        )}

        {/* Abas Superiores de Navegação — indicador desliza entre abas (fluidez nativa) */}
        <div role="tablist" aria-label={tr('workout:exercise.seccoesDoGuiaTecnico')} className="flex border-b border-white/[0.06] px-4 text-xs font-semibold">
          {[
            { id: 'biomechanics', label: tr('workout:exercise.biomecanica') },
            { id: 'steps', label: tr('workout:exercise.passoAPasso') },
            { id: 'safety', label: tr('workout:exercise.posturaRespiracao') }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex-1 min-h-[44px] py-3 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                activeTab === tab.id ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.label}
              {activeTab === tab.id && (
                <motion.span
                  layoutId="exercise-modal-tab-indicator"
                  className="absolute left-0 right-0 -bottom-px h-0.5 bg-accent-hover"
                  transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                />
              )}
            </button>
          ))}
        </div>

        {/* Conteúdo Rolável do Modal */}
        <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain space-y-4">
          
          {/* Demonstração em Vídeo de Execução Técnica Auditada (quando disponível) */}
          {/* Vídeo quando existe; caso contrário o próprio player mostra as dicas de execução */}
          <ExerciseVideoPlayer exercise={exercise} />

          {/* ABA 1: BIOMECÂNICA & FASES DE MOVIMENTO */}
          {activeTab === 'biomechanics' && (
            <div className="space-y-5 animate-fadeIn">
              
              {/* Foco Anatómico Técnico — bloco editorial aberto */}
              <div className="pb-4 border-b border-white/[0.06]">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold tracking-widest uppercase text-zinc-400">
                    {tr('workout:exercise.musculoAlvoPrincipal')}
                  </span>
                  <span className="text-[11px] font-bold uppercase text-zinc-400">
                    {official100?.mecanica || tr('workout:exercise.padraoOuro')}
                  </span>
                </div>

                <h3 className="text-lg font-bold text-white tracking-[-0.02em]">
                  {displayLabel(ct(bio?.alvo) || official100?.grupo || exercise.target)}
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {bio?.alvo ? tr('workout:exercise.ativacaoPrimaria', { alvo: ct(bio.alvo) }) : tr('workout:exercise.focoMecanicoDirecionadoPara')}
                </p>

                <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-white/[0.06] text-xs">
                  <div>
                    <span className="text-[11px] uppercase font-bold text-zinc-400 block">{tr('workout:exercise.equipamento')}</span>
                    <span className="font-bold text-zinc-200 text-xs">{equipmentName(ct(bio?.equipamento || visual?.equipment)) || tr('workout:exercise.livreMaquina')}</span>
                  </div>
                  <div>
                    <span className="text-[11px] uppercase font-bold text-zinc-400 block">{tr('workout:exercise.sinergistas')}</span>
                    <span className="font-bold text-zinc-200 text-xs">{ct(bio?.sinergistas || visual?.secondary) || tr('workout:exercise.cadeiaDeEstabilizacao')}</span>
                  </div>
                </div>
              </div>

              {/* Fases Anatómicas de Execução — lista tipográfica, sem caixas aninhadas */}
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider pb-2">
                  <Layers className="w-4 h-4 text-zinc-400" aria-hidden="true" />
                  <span>{tr('workout:exercise.fasesBiomecanicasDoExercicio')}</span>
                </div>

                <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06] text-xs">
                  {[
                    { dot: 'bg-zinc-500', title: tr('workout:exercise.t1PosicaoInicialAlinhamento'), text: ct(visual?.phaseInitial) || tr('workout:exercise.posicioneOsPesFirmemente') },
                    { dot: 'bg-accent-hover', title: tr('workout:exercise.t2PicoDeContracao'), text: ct(visual?.phaseConcentric) || tr('workout:exercise.executeAFasePositiva') },
                    { dot: 'bg-white', title: tr('workout:exercise.t3DescidaExcentricaControlada'), text: ct(visual?.phaseEccentric) || tr('workout:exercise.retorneDeFormaControlada') }
                  ].map((phase) => (
                    <div key={phase.title} className="py-2.5">
                      <div className="flex items-center gap-1.5 text-zinc-200 font-bold mb-1 text-[11px]">
                        <span className={`w-2 h-2 rounded-full ${phase.dot} shrink-0`} />
                        <span>{phase.title}:</span>
                      </div>
                      <p className="text-zinc-400 leading-relaxed pl-3.5">{phase.text}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Dica Científica Baseada em Evidências & Para Que Serve */}
              <div className="pt-1 text-xs text-zinc-300 flex items-start gap-2.5">
                <Award className="w-4 h-4 text-accent-hover shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <strong className="block text-white font-bold mb-0.5 text-[11px]">
                    {tr('workout:exercise.finalidadePropositoDoExercicio')}
                  </strong>
                  <p className="leading-relaxed text-[11px] text-zinc-400">{evidenceTip}</p>
                </div>
              </div>
            </div>
          )}

          {/* ABA 2: PASSO A PASSO TÉCNICO */}
          {activeTab === 'steps' && (
            <div className="space-y-3 animate-fadeIn">
              <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                {tr('workout:exercise.execucaoTecnicaPadraoOuro')}
              </h3>
              <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
                {steps.map((step, idx) => (
                  <div key={idx} className="flex gap-3 py-3.5 items-start">
                    <div className="w-6 h-6 rounded-full bg-accent border border-accent-hover text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 font-mono tabular-nums">
                      {idx + 1}
                    </div>
                    <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed font-medium">
                      {step}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ABA 3: POSTURA & SEGURANÇA */}
          {activeTab === 'safety' && (
            <div className="divide-y divide-white/[0.06] animate-fadeIn">
              {/* Checkpoints de Alinhamento */}
              <div className="pb-4 space-y-2">
                <div className="flex items-center gap-2 text-zinc-100 font-bold text-xs uppercase tracking-wide">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                  <span>{tr('workout:exercise.checkpointsDeAlinhamentoE')}</span>
                </div>
                <ul className="space-y-1.5 text-xs text-zinc-300">
                  {checkpoints.map((pt, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent-hover mt-1.5 shrink-0" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Padrão de Respiração */}
              <div className="py-4 space-y-1">
                <div className="flex items-center gap-2 text-zinc-100 font-bold text-xs uppercase tracking-wide">
                  <Wind className="w-4 h-4 text-accent-hover" aria-hidden="true" />
                  <span>{tr('workout:exercise.padraoDeRespiracao')}</span>
                </div>
                <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed font-medium">
                  {breathingTip}
                </p>
              </div>

              {/* Erro Crítico a Evitar */}
              <div className="py-4">
                <div className="border-l-2 border-rose-500/70 pl-3.5 space-y-1">
                  <div className="flex items-center gap-2 text-rose-400 font-bold text-xs uppercase tracking-wide">
                    <AlertCircle className="w-4 h-4 text-rose-500" aria-hidden="true" />
                    <span>{tr('workout:exercise.erroCriticoAEvitar')}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-rose-200/90 leading-relaxed font-medium">
                    {commonMistake}
                  </p>
                </div>
              </div>

              {/* Intervalo de Descanso */}
              <div className="pt-4 text-xs text-zinc-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
                <span><Trans i18nKey="workout:exercise.intervaloIdealEntreSeries" values={{ tr: tr('workout:exercise.segundos', { value: exercise.restTime || 60 }) }} components={{ c0: <strong className="text-white font-bold font-mono tabular-nums" /> }} /></span>
              </div>
            </div>
          )}
        </div>

        {/* Rodapé com Botão de Ação */}
        <div className="p-4 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] sm:pb-4 border-t border-white/[0.06] bg-app space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {[
              { value: 'favorite', label: tr('workout:exercise.favorito'), Icon: Heart },
              { value: 'avoid', label: tr('workout:exercise.evitarNoPlano'), Icon: Ban }
            ].map(({ value, label, Icon }) => (
              <button
                key={value}
                type="button"
                aria-pressed={preference === value}
                onClick={() => togglePreference(value)}
                className={`min-h-[44px] rounded-full border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  preference === value ? 'bg-accent/70 text-white border-accent-hover' : 'border-white/[0.08] text-zinc-300 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
          {preference && (
            <p className="text-[11px] text-zinc-400 text-center">
              {tr('workout:exercise.valeNaProximaAtualizacao', { value: preference === 'favorite' ? tr('workout:exercise.oPlanoPassaA') : tr('workout:exercise.oPlanoTrocaEste') })}
            </p>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[48px] py-3.5 rounded-full bg-primary text-app hover:bg-primary-hover font-bold text-sm transition-colors active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{tr('workout:exercise.executarComTecnicaPerfeita')}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </ModalPanel>
    </ModalBackdrop>
  );
}
