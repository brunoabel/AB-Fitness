import React, { useState, useRef, useEffect } from 'react';
import { useOverlay } from '../hooks/useOverlay';
import {
  X,
  Zap,
  Dumbbell,
  Flame,
  Activity,
  Droplets,
  Moon,
  Calculator,
  CheckCircle2,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Layers,
  HeartPulse,
  ListFilter,
  ArrowLeft
} from 'lucide-react';
import { ATHLETE_MANUALS } from '../data/athleteManuals';
import { getLocalFitnessProfile } from '../services/fitnessProfileService';
import { sound, triggerHaptic } from '../utils/audio';
import { goalSignature, levelGrid } from './onboarding/stageMath';
import { LEVELS, labelOf } from './onboarding/profileSchema';
import { tr } from '../i18n/tr.js';

export default function AthleteManualModal({ onClose }) {
  useOverlay(onClose);
  // Carregar perfil inicial do atleta
  // Objetivo e nível vêm da avaliação inicial (perfil de treino), a mesma fonte do gerador de planos
  const [fitness] = useState(() => getLocalFitnessProfile() || {});
  const currentSavedGoal = fitness?.primaryGoal || 'hypertrophy';
  
  const [activeManualKey, setActiveManualKey] = useState(currentSavedGoal);
  const [calcWeight, setCalcWeight] = useState(() => {
    const w = Number(getLocalFitnessProfile()?.weightKg);
    return Number.isFinite(w) && w >= 35 && w <= 220 ? w : 70;
  });
  const [showIndexSheet, setShowIndexSheet] = useState(false);

  const contentScrollRef = useRef(null);
  const tabsContainerRef = useRef(null);
  const tabButtonRefs = useRef({});

  // Lista ordenada de manuais
  const tabOptions = [
    { key: 'hypertrophy', label: tr('manual:modal.hipertrofia'), shortLabel: tr('manual:modal.hipertrofia'), icon: Dumbbell, tag: tr('manual:modal.massaMuscular') },
    { key: 'strength', label: tr('manual:modal.forca'), shortLabel: tr('manual:modal.forca'), icon: Activity, tag: tr('manual:modal.cargasMaximas') },
    { key: 'fat_loss', label: tr('manual:modal.recomposicao'), shortLabel: tr('manual:modal.recomposicao'), icon: Flame, tag: tr('manual:modal.perderGorduraManterMusculo') },
    { key: 'conditioning', label: tr('manual:modal.condicionamento'), shortLabel: tr('manual:modal.condicionamento'), icon: HeartPulse, tag: tr('manual:modal.folegoEResistencia') },
    { key: 'athlete', label: tr('manual:modal.modoFutebol'), shortLabel: tr('manual:modal.futebol'), icon: Zap, tag: tr('manual:modal.futebolEAltaPerformance') }
  ];


  const currentIndex = tabOptions.findIndex((t) => t.key === activeManualKey);
  const manual = ATHLETE_MANUALS[activeManualKey] || ATHLETE_MANUALS.athlete;
  const isCurrentGoal = currentSavedGoal === activeManualKey;
  // Números do plano para este objetivo (no Futebol usa o objetivo do perfil) e o nível da pessoa
  const planGoal = activeManualKey === 'athlete' ? currentSavedGoal : activeManualKey;
  const sig = goalSignature(planGoal) || goalSignature('hypertrophy');
  const level = fitness?.experienceLevel || 'intermediate';
  const grid = levelGrid(level);

  // Auto-scroll da barra de abas para manter a aba ativa no centro
  useEffect(() => {
    const activeTabEl = tabButtonRefs.current[activeManualKey];
    if (activeTabEl && tabsContainerRef.current) {
      activeTabEl.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center'
      });
    }
    // Reposiciona scroll do conteúdo para o topo
    if (contentScrollRef.current) {
      contentScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activeManualKey]);

  // Gestos de toque (Touch Swipe) para navegar entre manuais
  const touchStartRef = useRef(null);
  const touchEndRef = useRef(null);

  const handleTouchStart = (e) => {
    touchEndRef.current = null;
    touchStartRef.current = {
      x: e.targetTouches[0].clientX,
      y: e.targetTouches[0].clientY
    };
  };

  const handleTouchMove = (e) => {
    touchEndRef.current = {
      x: e.targetTouches[0].clientX,
      y: e.targetTouches[0].clientY
    };
  };

  const handleTouchEnd = () => {
    if (!touchStartRef.current || !touchEndRef.current) return;
    const deltaX = touchStartRef.current.x - touchEndRef.current.x;
    const deltaY = touchStartRef.current.y - touchEndRef.current.y;
    // Só processa se o movimento for predominantemente horizontal
    if (Math.abs(deltaX) > Math.abs(deltaY) * 1.5 && Math.abs(deltaX) > 60) {
      if (deltaX > 0) {
        goToNextManual();
      } else {
        goToPrevManual();
      }
    }
  };

  const switchManual = (key) => {
    setActiveManualKey(key);
    triggerHaptic(10);
    sound.playTick();
  };

  const goToPrevManual = () => {
    if (currentIndex > 0) {
      switchManual(tabOptions[currentIndex - 1].key);
    }
  };

  const goToNextManual = () => {
    if (currentIndex < tabOptions.length - 1) {
      switchManual(tabOptions[currentIndex + 1].key);
    }
  };

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      triggerHaptic(8);
    }
  };


  // Cálculos dinâmicos
  const getProteinTarget = () => {
    switch (activeManualKey) {
      case 'fat_loss':
        return Math.round(calcWeight * 2.3);
      case 'hypertrophy':
        return Math.round(calcWeight * 2.1);
      case 'athlete':
        return Math.round(calcWeight * 1.9);
      case 'strength':
        return Math.round(calcWeight * 2.0);
      case 'conditioning':
      default:
        return Math.round(calcWeight * 1.7);
    }
  };

  const getWaterTarget = () => {
    const mlPerKg = activeManualKey === 'fat_loss' ? 45 : activeManualKey === 'athlete' ? 45 : 38;
    return ((calcWeight * mlPerKg) / 1000).toFixed(1);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-0 sm:p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tr('manual:modal.manuaisDoAtleta')}
        className="w-full h-full sm:h-auto sm:max-h-[94dvh] sm:max-w-2xl bg-app text-zinc-100 sm:rounded-2xl flex flex-col overflow-hidden border border-white/[0.08] animate-slideUp select-none"
        onClick={(e) => e.stopPropagation()}
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)'
        }}
      >
        {/* ========================================================= */}
        {/* CABEÇALHO SUPERIOR FIXO: Voltar, Paginação & Todos os Manuais */}
        {/* ========================================================= */}
        <div className="p-3.5 sm:p-4 border-b border-white/[0.06] bg-app flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] px-3 rounded-full bg-surface hover:bg-surface-2 text-zinc-300 hover:text-white flex items-center justify-center gap-1.5 text-xs font-semibold active:scale-95 transition-colors cursor-pointer border border-white/[0.08]"
              title={tr('manual:modal.voltar')}
              aria-label={tr('manual:modal.voltarParaAAplicacao')}
            >
              <ArrowLeft className="w-4 h-4 stroke-[2]" aria-hidden="true" />
              <span className="hidden xs:inline">{tr('manual:modal.voltar')}</span>
            </button>

            <div className="flex items-center gap-2 pl-1">
              <span className="px-2.5 py-0.5 rounded-full bg-accent/70 text-white text-[11px] font-bold uppercase tracking-wider border border-accent-hover">
                {tr('manual:modal.de', { value: currentIndex + 1, length: tabOptions.length })}
              </span>
              <span className="font-bold text-xs text-zinc-200 hidden sm:inline truncate max-w-[200px]">
                {manual.tag}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Botão de Índice Geral dos 5 Manuais */}
            <button
              type="button"
              onClick={() => {
                setShowIndexSheet(true);
                triggerHaptic(10);
              }}
              className="min-h-[44px] px-3.5 rounded-full bg-surface hover:bg-surface-2 text-zinc-200 hover:text-white flex items-center gap-1.5 text-xs font-bold active:scale-95 transition-colors cursor-pointer border border-white/[0.08]"
              title={tr('manual:modal.verTodosOsManuais')}
            >
              <ListFilter className="w-3.5 h-3.5 text-white" aria-hidden="true" />
              <span>{tr('manual:modal.indice', { length: tabOptions.length })}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] rounded-full bg-surface hover:bg-surface-2 text-zinc-400 hover:text-white flex items-center justify-center active:scale-95 transition-colors cursor-pointer border border-white/[0.08]"
              title={tr('manual:modal.fechar')}
              aria-label={tr('manual:modal.fechar')}
            >
              <X className="w-4 h-4 stroke-[2.2]" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* ========================================================= */}
        {/* CARROSSEL DE SELEÇÃO RÁPIDA DE MANUAIS (Setas + Tabs) */}
        {/* ========================================================= */}
        <div className="px-2 py-2 bg-app border-b border-white/[0.06] flex items-center gap-1.5 shrink-0">
          <button
            onClick={goToPrevManual}
            disabled={currentIndex === 0}
            className="tap-44 w-8 h-8 rounded-full bg-surface hover:bg-surface-2 text-zinc-300 disabled:opacity-20 disabled:pointer-events-none flex items-center justify-center shrink-0 active:scale-95 transition-colors cursor-pointer"
            title={tr('manual:modal.manualAnterior')}
            aria-label={tr('manual:modal.manualAnterior')}
          >
            <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
          </button>

          {/* Lista de Abas Horizontais com Auto-Centralização */}
          <div 
            ref={tabsContainerRef}
            className="flex-1 flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5 px-0.5 scroll-smooth"
          >
            {tabOptions.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeManualKey === tab.key;
              const isUserCurrentGoal = currentSavedGoal === tab.key;

              return (
                <button
                  key={tab.key}
                  ref={(el) => (tabButtonRefs.current[tab.key] = el)}
                  onClick={() => switchManual(tab.key)}
                  className={`min-h-[40px] py-1.5 px-3.5 rounded-full text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors shrink-0 active:scale-95 cursor-pointer border ${
                    isSelected
                      ? 'bg-accent text-white border-accent-hover'
                      : 'bg-surface hover:bg-surface-2 text-zinc-400 hover:text-zinc-200 border-white/[0.08]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-zinc-400'}`} />
                  <span>{tab.shortLabel}</span>
                  {isUserCurrentGoal && (
                    <span 
                      className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-emerald-400'}`} 
                      title={tr('manual:modal.oTeuObjetivo')}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <button
            onClick={goToNextManual}
            disabled={currentIndex === tabOptions.length - 1}
            className="tap-44 w-8 h-8 rounded-full bg-surface hover:bg-surface-2 text-zinc-300 disabled:opacity-20 disabled:pointer-events-none flex items-center justify-center shrink-0 active:scale-95 transition-colors cursor-pointer"
            title={tr('manual:modal.proximoManual')}
            aria-label={tr('manual:modal.proximoManual')}
          >
            <ChevronRight className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>

        {/* ========================================================= */}
        {/* PÍLULAS DE NAVEGAÇÃO INTERNA RÁPIDA (Saltar Secções) */}
        {/* ========================================================= */}
        <div className="px-3 py-1.5 bg-app border-b border-white/[0.06] overflow-x-auto flex gap-1.5 scrollbar-none text-[11px] font-semibold text-zinc-400 shrink-0">
          <button 
            onClick={() => scrollToSection('sec-philosophy')}
            className="px-2 py-0.5 rounded-md hover:bg-white/[0.08] hover:text-zinc-200 shrink-0 transition-colors cursor-pointer"
          >
            {tr('manual:modal.filosofia')}
          </button>
          <span className="text-zinc-700">•</span>
          <button 
            onClick={() => scrollToSection('sec-calc')}
            className="px-2 py-0.5 rounded-md hover:bg-white/[0.08] hover:text-zinc-200 shrink-0 transition-colors cursor-pointer"
          >
            {tr('manual:modal.calculadora')}
          </button>
          <span className="text-zinc-700">•</span>
          <button 
            onClick={() => scrollToSection('sec-split')}
            className="px-2 py-0.5 rounded-md hover:bg-white/[0.08] hover:text-zinc-200 shrink-0 transition-colors cursor-pointer"
          >
            {tr('manual:modal.volumeDivisao')}
          </button>
          <span className="text-zinc-700">•</span>
          <button 
            onClick={() => scrollToSection('sec-nutrition')}
            className="px-2 py-0.5 rounded-md hover:bg-white/[0.08] hover:text-zinc-200 shrink-0 transition-colors cursor-pointer"
          >
            {tr('manual:modal.nutricao')}
          </button>
          <span className="text-zinc-700">•</span>
          <button 
            onClick={() => scrollToSection('sec-injuries')}
            className="px-2 py-0.5 rounded-md hover:bg-white/[0.08] hover:text-zinc-200 shrink-0 transition-colors cursor-pointer"
          >
            {tr('manual:modal.prevencaoDeLesoes')}
          </button>
        </div>

        {/* ========================================================= */}
        {/* CONTEÚDO ROLÁVEL COM GESTOS DE SWIPE */}
        {/* ========================================================= */}
        <div 
          ref={contentScrollRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="flex-1 p-4 sm:p-6 overflow-y-auto divide-y divide-white/[0.06] text-zinc-200"
        >
          {/* Banner do Manual Atual */}
          <div id="sec-philosophy" className="pb-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-surface text-zinc-200 border border-white/[0.08]">
                {manual.tag}
              </span>
              {isCurrentGoal && (
                <span className="text-[11px] text-emerald-400 font-bold flex items-center gap-1 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                  <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5]" />
                  {tr('manual:modal.oTeuObjetivo')}
                </span>
              )}
            </div>

            <h3 className="text-lg sm:text-xl font-bold text-white leading-tight tracking-[-0.02em]">
              {manual.title}
            </h3>

            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed font-normal">
              {manual.philosophy}
            </p>

            <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-1">
              <span>{tr('manual:modal.dicaDeslizeParaA')}</span>
              <span className="font-mono">{currentIndex + 1}/{tabOptions.length}</span>
            </div>
          </div>

          {/* Calculadora Interativa de Proteína & Hidratação */}
          <div id="sec-calc" className="py-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
                <Calculator className="w-4 h-4 text-white" aria-hidden="true" />
                <span>{tr('manual:modal.calculadoraPersonalizadaDeMetas')}</span>
              </div>
              <div className="flex items-center gap-1.5 font-mono tabular-nums">
                <label htmlFor="manual-calc-weight" className="text-[11px] text-zinc-400 font-sans font-medium">{tr('manual:modal.peso')}</label>
                <input
                  id="manual-calc-weight"
                  type="number"
                  min="40"
                  max="160"
                  value={calcWeight}
                  onChange={(e) => setCalcWeight(Number(e.target.value) || 60)}
                  className="w-16 text-center font-bold text-base sm:text-xs py-1.5 px-2 rounded-xl bg-surface border border-white/[0.08] text-white font-mono tabular-nums focus:border-accent-hover focus:outline-none"
                />
                <span className="text-xs text-zinc-400 font-semibold font-sans">{tr('manual:modal.kg')}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 divide-x divide-white/[0.08] border-y border-white/[0.08] py-3 text-center text-xs">
              <div className="px-3">
                <span className="text-[11px] text-zinc-400 font-semibold uppercase block">
                  {tr('manual:modal.proteinaRecomendada')}
                </span>
                <span className="font-display text-lg font-semibold text-white block mt-0.5 tabular-nums tracking-[-0.02em]">
                  {getProteinTarget()} <span className="text-xs font-medium text-zinc-400">{tr('manual:modal.gDia')}</span>
                </span>
                <span className="text-[11px] text-zinc-400 mt-0.5 block">
                  {tr('manual:modal.paraReconstrucaoMuscular')}
                </span>
              </div>

              <div className="px-3">
                <span className="text-[11px] text-zinc-400 font-semibold uppercase block">
                  {tr('manual:modal.hidratacaoMinima')}
                </span>
                <span className="font-display text-lg font-semibold text-accent-hover block mt-0.5 tabular-nums tracking-[-0.02em]">
                  {getWaterTarget()} <span className="text-xs font-medium text-zinc-400">{tr('manual:modal.lDia')}</span>
                </span>
                <span className="text-[11px] text-zinc-400 mt-0.5 block">
                  {tr('manual:modal.aguaParaCelulasE')}
                </span>
              </div>
            </div>
          </div>

          {/* Números reais do plano (src/engine/prescription.js): nunca ficam desatualizados */}
          <div id="sec-plan" className="py-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
              <Dumbbell className="w-4 h-4 text-pro" aria-hidden="true" />
              <span>{tr('manual:modal.comoOTeuPlano')}</span>
            </div>
            <div className="divide-y divide-white/[0.06] text-xs">
              {[
                [tr('manual:modal.pesados'), sig.heavy],
                [tr('manual:modal.principais'), sig.compound],
                [tr('manual:modal.detalhe'), sig.isolation]
              ].map(([label, r]) => (
                <div key={label} className="py-2.5 first:pt-0 flex items-baseline justify-between gap-3">
                  <strong className="text-white font-bold">{label}</strong>
                  <span className="text-zinc-300 tabular-nums">{tr('manual:modal.aRepeticoesPausaS', { min: r.min, max: r.max, rest: r.rest })}</span>
                </div>
              ))}
              {grid && (
                <div className="py-2.5 flex items-baseline justify-between gap-3">
                  <strong className="text-white font-bold">{tr('manual:modal.reservaESeries')}</strong>
                  <span className="text-zinc-300 tabular-nums">{tr('manual:modal.repsDeReservaSeries', { value: grid.compoundRir === grid.rir ? grid.rir : tr('manual:modal.intervalo', { min: Math.min(grid.compoundRir, grid.rir), max: Math.max(grid.compoundRir, grid.rir) }), sets: grid.sets })}</span>
                </div>
              )}
              <div className="py-2.5 flex items-baseline justify-between gap-3">
                <strong className="text-white font-bold">{tr('manual:modal.mesociclo')}</strong>
                <span className="text-zinc-300">{tr('manual:modal.t4SemanasASubir')}</span>
              </div>
            </div>
            <p className="text-[11px] text-zinc-400">{tr('manual:modal.valoresParaONivel', { value: labelOf(LEVELS, level).toLowerCase() })}</p>
          </div>

          {/* Estrutura & Divisão do Treino */}
          <div id="sec-split" className="py-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
              <Layers className="w-4 h-4 text-white" />
              <span>{tr('manual:modal.diretrizesDeVolumeCarga')}</span>
            </div>

            <div className="divide-y divide-white/[0.06] text-xs">
              {manual.weeklySplit.map((split, i) => (
                <div key={i} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between mb-1">
                    <strong className="text-white font-bold">{split.day}</strong>
                    <span className="text-[11px] font-bold text-zinc-300">{split.focus}</span>
                  </div>
                  <p className="text-zinc-400 leading-relaxed text-[11px]">
                    {split.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Estratégia Nutricional */}
          <div id="sec-nutrition" className="py-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
              <Droplets className="w-4 h-4 text-accent-hover" />
              <span>{tr('manual:modal.planoNutricionalHidratacao')}</span>
            </div>

            <div className="divide-y divide-white/[0.06] text-xs text-zinc-300">
              <div className="py-2.5 first:pt-0">
                <strong className="text-white block font-semibold mb-0.5">{tr('manual:modal.energiaCalorias')}</strong>
                <span className="text-zinc-400">{manual.nutritionStrategy.calories}</span>
              </div>
              <div className="py-2.5">
                <strong className="text-white block font-semibold mb-0.5">{tr('manual:modal.proteinasAminoacidos')}</strong>
                <span className="text-zinc-400">{manual.nutritionStrategy.protein}</span>
              </div>
              {manual.nutritionStrategy.carbs && (
                <div className="py-2.5">
                  <strong className="text-white block font-semibold mb-0.5">{tr('manual:modal.hidratosDeCarbonoGlicogenio')}</strong>
                  <span className="text-zinc-400">{manual.nutritionStrategy.carbs}</span>
                </div>
              )}
              {manual.nutritionStrategy.matchMeal && (
                <div className="py-2.5 last:pb-0">
                  <strong className="text-white block font-semibold mb-0.5">{tr('manual:modal.refeicaoPrePartidaMatchday')}</strong>
                  <span className="text-zinc-400">{manual.nutritionStrategy.matchMeal}</span>
                </div>
              )}
            </div>
          </div>

          {/* Prevenção de Lesões & Saúde Articular */}
          <div id="sec-injuries" className="py-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
              <HeartPulse className="w-4 h-4 text-rose-500" />
              <span>{tr('manual:modal.prevencaoDeLesoesBlindagem')}</span>
            </div>

            <div className="divide-y divide-white/[0.06] text-xs">
              {manual.injuryPrevention.map((item, idx) => (
                <div key={idx} className="py-2.5 first:pt-0 last:pb-0">
                  <strong className="text-white font-bold block mb-0.5">{item.name}</strong>
                  <span className="text-zinc-400 leading-relaxed block">{item.solution}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Rotina de Recuperação & Sono */}
          <div className="pt-5 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
              <Moon className="w-4 h-4 text-zinc-300" />
              <span>{tr('manual:modal.regeneracaoSono')}</span>
            </div>

            <ul className="space-y-1.5 text-xs text-zinc-300">
              {manual.recoveryRoutine.map((rec, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-accent-hover mt-1.5 shrink-0" />
                  <span className="text-zinc-400">{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* ========================================================= */}
        {/* RODAPÉ DOCK FIXO: Anterior, Adotar Objetivo & Próximo */}
        {/* ========================================================= */}
        <div className="p-3 sm:p-4 border-t border-white/[0.06] bg-app flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={goToPrevManual}
            disabled={currentIndex === 0}
            aria-label={tr('manual:modal.manualAnterior2')}
            className="min-h-[44px] py-2.5 px-3.5 rounded-full bg-surface hover:bg-surface-2 text-zinc-300 disabled:opacity-20 disabled:pointer-events-none flex items-center gap-1.5 text-xs font-semibold cursor-pointer active:scale-95 transition-colors border border-white/[0.08] shrink-0"
            title={tr('manual:modal.manualAnterior')}
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            <span className="hidden xs:inline">{tr('manual:modal.anterior')}</span>
          </button>

          <p className="flex-1 min-h-[44px] px-2 flex items-center justify-center gap-1.5 text-center text-[12px] font-semibold text-zinc-400">
            {isCurrentGoal ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-pro shrink-0" strokeWidth={2.5} aria-hidden="true" />
                <span className="text-white">{tr('manual:modal.oTeuObjetivo')}</span>
              </>
            ) : (
              <span>{tr('manual:modal.mudasOObjetivoEm')}</span>
            )}
          </p>

          <button
            type="button"
            onClick={goToNextManual}
            disabled={currentIndex === tabOptions.length - 1}
            aria-label={tr('manual:modal.proximoManual2')}
            className="min-h-[44px] py-2.5 px-3.5 rounded-full bg-surface hover:bg-surface-2 text-zinc-300 disabled:opacity-20 disabled:pointer-events-none flex items-center gap-1.5 text-xs font-semibold cursor-pointer active:scale-95 transition-colors border border-white/[0.08] shrink-0"
            title={tr('manual:modal.proximoManual')}
          >
            <span className="hidden xs:inline">{tr('manual:modal.proximo')}</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* ========================================================= */}
        {/* MODAL / SHEET DO ÍNDICE GERAL DE TODOS OS 5 MANUAIS */}
        {/* ========================================================= */}
        {showIndexSheet && (
          <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col justify-end sm:justify-center p-0 sm:p-6 animate-fadeIn" onClick={() => setShowIndexSheet(false)}>
            <div
              role="dialog"
              aria-modal="true"
              aria-label={tr('manual:modal.indiceDeManuaisDo')}
              className="bg-app text-zinc-100 rounded-t-3xl sm:rounded-2xl border border-white/[0.08] max-h-[calc(100dvh-env(safe-area-inset-top,0px)-16px)] sm:max-h-[85dvh] flex flex-col overflow-hidden animate-slideUp"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-4 border-b border-white/[0.06] flex items-center justify-between bg-app">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-white" aria-hidden="true" />
                  <h4 className="font-bold text-sm text-white">
                    {tr('manual:modal.indiceDeManuaisDo2', { length: tabOptions.length })}
                  </h4>
                </div>
                <button
                  type="button"
                  aria-label={tr('manual:modal.fecharIndice')}
                  onClick={() => setShowIndexSheet(false)}
                  className="tap-44 min-w-[44px] min-h-[44px] rounded-full bg-surface hover:bg-surface-2 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="p-4 overflow-y-auto space-y-2.5">
                {tabOptions.map((opt, idx) => {
                  const Icon = opt.icon;
                  const manualData = ATHLETE_MANUALS[opt.key];
                  const isSelected = activeManualKey === opt.key;
                  const isUserCurrent = currentSavedGoal === opt.key;

                  return (
                    <button
                      key={opt.key}
                      onClick={() => {
                        switchManual(opt.key);
                        setShowIndexSheet(false);
                      }}
                      className={`w-full p-3 rounded-2xl border text-left flex items-start gap-3 transition-colors cursor-pointer active:scale-[0.99] ${
                        isSelected
                          ? 'bg-accent/70 border-accent-hover text-white'
                          : 'bg-surface hover:bg-surface-2 border-white/[0.08] text-zinc-300'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-accent text-white' : 'bg-white/[0.04] text-zinc-400'
                      }`}>
                        <Icon className="w-4 h-4 stroke-[2]" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className="text-[11px] font-mono text-zinc-500 font-bold">
                            #{idx + 1}
                          </span>
                          <span className="font-bold text-xs text-white truncate">
                            {manualData.title}
                          </span>
                          {isUserCurrent && (
                            <span className="px-1.5 py-0.2 rounded text-[8px] font-bold uppercase bg-emerald-500/20 text-emerald-400">
                              {tr('manual:modal.meuPerfil')}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-400 line-clamp-2">
                          {manualData.subtitle || manualData.philosophy}
                        </p>
                      </div>

                      <ChevronRight className={`w-4 h-4 shrink-0 mt-2.5 ${isSelected ? 'text-white' : 'text-zinc-600'}`} />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
