import React, { useState } from 'react';
import {
  Play,
  Plus,
  Dumbbell,
  Pencil,
  Copy,
  Trash2,
  Search,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  MoreHorizontal
} from 'lucide-react';
import CustomWorkoutModal from './CustomWorkoutModal';
import {
  getCustomWorkouts,
  saveCustomWorkout,
  deleteCustomWorkout,
  duplicateCustomWorkout,
  DEFAULT_CUSTOM_WORKOUTS
} from '../utils/storage';
import { createFreeWorkout } from '../utils/activeWorkoutHelpers';
import { triggerHaptic } from '../utils/audio';
import { useAuth } from '../context';
import { useProPaywall } from '../hooks/useProPaywall';
import { freeLimitState } from '../utils/proFeatures';
import { trackFunnel } from '../services/funnelEvents';
import { exerciseName, planText } from '../i18n/exerciseNames.js';
import { tr } from '../i18n/tr.js';

const TEMPLATE_IDS = new Set(DEFAULT_CUSTOM_WORKOUTS.map((w) => w.id));

export default function CustomWorkoutsHub({ onStartWorkout, onViewExercise }) {
  const [workouts, setWorkouts] = useState(() => getCustomWorkouts());
  const { isPro, isTrialActive } = useAuth();
  const { openSheet } = useProPaywall();
  // Grátis: até 4 treinos criados (os modelos incluídos não contam; quem já tem mais mantém todos e pode editá-los)
  const ownCount = workouts.filter((w) => !TEMPLATE_IDS.has(w.id)).length;
  const limit = freeLimitState('customWorkouts', ownCount, { isPro, isTrialActive });
  const guardCreate = () => {
    if (limit.allowed) return true;
    triggerHaptic(10);
    trackFunnel('limit_hit', { reason: 'custom_workouts' });
    openSheet('custom_workouts');
    return false;
  };
  const [selectedLevel, setSelectedLevel] = useState('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCardIds, setExpandedCardIds] = useState({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [workoutToEdit, setWorkoutToEdit] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [confirmResetTpl, setConfirmResetTpl] = useState(false);

  const reloadWorkouts = () => {
    setWorkouts(getCustomWorkouts());
  };

  const handleOpenCreateModal = () => {
    if (!guardCreate()) return;
    triggerHaptic(15);
    setOpenMenuId(null);
    setConfirmDeleteId(null);
    setWorkoutToEdit(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (workout, e) => {
    e?.stopPropagation();
    triggerHaptic(15);
    setOpenMenuId(null);
    setConfirmDeleteId(null);
    setWorkoutToEdit(workout);
    setIsModalOpen(true);
  };

  const handleSaveWorkout = (workoutData) => {
    const { workouts: updatedList } = saveCustomWorkout(workoutData);
    setWorkouts(updatedList);
    setIsModalOpen(false);
    setWorkoutToEdit(null);
  };

  const handleDeleteWorkout = (workoutId, _workoutTitle, e) => {
    e?.stopPropagation();
    if (confirmDeleteId !== workoutId) {
      triggerHaptic(8);
      setConfirmDeleteId(workoutId);
      return;
    }
    triggerHaptic([30, 40]);
    setConfirmDeleteId(null);
    setOpenMenuId(null);
    const updated = deleteCustomWorkout(workoutId);
    setWorkouts(updated);
  };

  const handleDuplicate = (workoutId, e) => {
    e?.stopPropagation();
    if (!guardCreate()) return;
    triggerHaptic(20);
    setOpenMenuId(null);
    setConfirmDeleteId(null);
    const updated = duplicateCustomWorkout(workoutId);
    setWorkouts(updated);
  };

  const handleToggleExpand = (id) => {
    triggerHaptic(10);
    setExpandedCardIds((prev) => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const handleResetTemplates = () => {
    if (!confirmResetTpl) {
      triggerHaptic(8);
      setConfirmResetTpl(true);
      return;
    }
    triggerHaptic([20, 40]);
    setConfirmResetTpl(false);
    DEFAULT_CUSTOM_WORKOUTS.forEach((tpl) => {
      saveCustomWorkout(tpl);
    });
    reloadWorkouts();
  };

  const filteredWorkouts = workouts.filter((w) => {
    const normLevel = w.level === 'Intermediário' ? 'Intermédio' : w.level;
    const matchesLevel = selectedLevel === 'Todos' || normLevel === selectedLevel;
    const term = searchQuery.toLowerCase().trim();
    const matchesSearch = !term ||
      (w.title && (w.title.toLowerCase().includes(term) || planText(w.title).toLowerCase().includes(term))) ||
      (w.focus && (w.focus.toLowerCase().includes(term) || planText(w.focus).toLowerCase().includes(term))) ||
      (w.trainerNotes && w.trainerNotes.toLowerCase().includes(term)) ||
      (Array.isArray(w.exercises) && w.exercises.some((ex) => ex?.name && (ex.name.toLowerCase().includes(term) || exerciseName(ex.name).toLowerCase().includes(term))));

    return matchesLevel && matchesSearch;
  });

  const countIniciante = workouts.filter((w) => w.level === 'Iniciante').length;
  const countIntermedio = workouts.filter((w) => w.level === 'Intermédio' || w.level === 'Intermediário').length;
  const countAvancado = workouts.filter((w) => w.level === 'Avançado').length;
  const showControls = workouts.length > 4 || searchQuery.trim().length > 0 || selectedLevel !== 'Todos';

  return (
    <div className="max-w-5xl xl:max-w-6xl 2xl:max-w-[1360px] mx-auto px-4 sm:px-6 pt-4 pb-10 space-y-6 animate-fadeIn">
      {/* Cabeçalho editorial limpo sobre OLED preto */}
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-white tracking-[-0.025em]">
            {tr('workout:customHub.meusTreinos')}
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
            {workouts.length} {workouts.length === 1 ? tr('workout:customHub.planoGuardado') : tr('workout:customHub.planosGuardados')}
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreateModal}
          className="min-h-[44px] px-4 rounded-full bg-primary hover:bg-zinc-200 text-app text-[13px] font-semibold inline-flex items-center gap-1.5 active:scale-[0.97] transition-[background-color,transform] duration-150 ease-out cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.25]" aria-hidden="true" />
          <span>{tr('workout:customHub.novo')}</span>
        </button>
      </header>

      {/* Arranque rápido para treino livre sem competir no cabeçalho */}
      <button
        type="button"
        onClick={() => {
          triggerHaptic(12);
          onStartWorkout(createFreeWorkout());
        }}
        className="w-full py-3.5 px-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.07] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer active:scale-[0.99]"
      >
        <div className="min-w-0">
          <span className="block text-[14px] font-semibold text-white">{tr('workout:customHub.treinoLivre')}</span>
          <span className="block text-[12px] text-zinc-400 mt-0.5">{tr('workout:customHub.comecarDoZeroSem')}</span>
        </div>
        <span className="w-9 h-9 rounded-full bg-white/[0.06] flex items-center justify-center text-white shrink-0">
          <Play className="w-3.5 h-3.5 fill-current ml-0.5" aria-hidden="true" />
        </span>
      </button>

      {/* Pesquisa + Filtros progressivos (só quando há mais de 4 planos ou filtro ativo) */}
      {showControls && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 stroke-[1.75]" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tr('workout:customHub.procurarTreinoOuExercicio')}
              aria-label={tr('workout:customHub.procurarTreinoOuExercicio2')}
              className="w-full min-h-[46px] pl-10 pr-4 rounded-full bg-surface border border-white/[0.08] text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30 transition-colors"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {[
              { id: 'Todos', label: tr('workout:customHub.todos'), count: workouts.length },
              { id: 'Iniciante', label: tr('workout:customHub.iniciante'), count: countIniciante },
              { id: 'Intermédio', label: tr('workout:customHub.intermedio'), count: countIntermedio },
              { id: 'Avançado', label: tr('workout:customHub.avancado'), count: countAvancado }
            ].map((tab) => {
              const isSelected = selectedLevel === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSelectedLevel(tab.id);
                    triggerHaptic(10);
                  }}
                  className={`min-h-[44px] px-4 rounded-full border text-xs font-semibold whitespace-nowrap transition-[background-color,border-color,color] duration-150 cursor-pointer inline-flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-white border-white text-black'
                      : 'bg-transparent border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/[0.16]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={`tabular-nums ${isSelected ? 'text-black/60' : 'text-zinc-400'}`}>
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Lista aberta diretamente no preto OLED (sem caixas empilhadas) */}
      {filteredWorkouts.length === 0 ? (
        <div className="py-12 text-center border-t border-white/[0.06] space-y-4">
          <Dumbbell className="w-7 h-7 text-zinc-500 mx-auto stroke-[1.6]" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-white">
              {tr('workout:customHub.nenhumTreinoEncontrado')}
            </h3>
            <p className="text-xs text-zinc-400 max-w-sm mx-auto">
              {searchQuery || selectedLevel !== 'Todos'
                ? tr('workout:customHub.ajustaOsFiltrosOu')
                : tr('workout:customHub.criaOTeuPrimeiro')}
            </p>
          </div>

          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="min-h-[42px] px-5 rounded-full bg-primary text-app hover:bg-zinc-200 text-xs font-semibold active:scale-[0.97] transition-[background-color,transform] duration-150 ease-out cursor-pointer"
            >
              {tr('workout:customHub.criarTreino')}
            </button>
            <button
              type="button"
              onClick={handleResetTemplates}
              className={`min-h-[42px] px-4 rounded-full border text-xs font-semibold active:scale-[0.97] transition-[background-color,border-color,color,transform] duration-150 ease-out cursor-pointer inline-flex items-center gap-1.5 ${
                confirmResetTpl
                  ? 'bg-white border-white text-black'
                  : 'bg-transparent border-white/[0.1] hover:border-white/[0.2] text-zinc-300'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{confirmResetTpl ? tr('workout:customHub.confirmarReposicao') : tr('workout:customHub.reporModelos')}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
          {filteredWorkouts.map((workout) => {
            const isExpanded = !!expandedCardIds[workout.id];

            return (
              <article key={workout.id} className="py-5 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <span className="text-[11px] font-medium text-zinc-400 tabular-nums block">
                      {tr('workout:customHub.exercicios', { level: planText(workout.level), duration: workout.duration, value: workout.exercises?.length || 0 })}
                    </span>
                    <h2 className="font-heading text-lg sm:text-xl font-bold text-white tracking-tight leading-snug">
                      {planText(workout.title)}
                    </h2>
                    {workout.focus && (
                      <p className="text-xs text-zinc-400">{planText(workout.focus)}</p>
                    )}
                    {workout.trainerNotes && (
                      <p className="text-xs text-zinc-400 pt-0.5 leading-relaxed">
                        {planText(workout.trainerNotes)}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(20);
                      onStartWorkout(workout);
                    }}
                    className="shrink-0 min-h-[44px] px-4 rounded-full bg-primary hover:bg-zinc-200 text-app font-semibold text-xs flex items-center gap-1.5 active:scale-[0.97] transition-[background-color,transform] duration-150 ease-out cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    <span>{tr('workout:customHub.iniciar')}</span>
                  </button>
                </div>

                {/* Ações discretas + toggle da sequência de exercícios */}
                <div className="relative flex items-center justify-between gap-3 pt-1">
                  {workout.exercises?.length > 0 ? (
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => handleToggleExpand(workout.id)}
                      className="text-xs text-zinc-300 hover:text-white inline-flex items-center gap-1 cursor-pointer font-medium min-h-[44px]"
                    >
                      <span>{isExpanded ? tr('workout:customHub.ocultarExercicios') : tr('workout:customHub.verExercicios')}</span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" /> : <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />}
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic(8);
                      setConfirmDeleteId(null);
                      setOpenMenuId((prev) => (prev === workout.id ? null : workout.id));
                    }}
                    className="min-h-[44px] min-w-[44px] rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.07] transition-colors cursor-pointer flex items-center justify-center"
                    aria-label={tr('workout:customHub.maisOpcoesPara', { title: planText(workout.title) })}
                    aria-expanded={openMenuId === workout.id}
                    title={tr('workout:customHub.maisOpcoes')}
                  >
                    <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
                  </button>

                  {openMenuId === workout.id && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 top-11 z-20 min-w-[172px] rounded-2xl bg-surface-2 border border-white/[0.12] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.75)] space-y-0.5"
                    >
                      <button
                        type="button"
                        onClick={(e) => handleOpenEditModal(workout, e)}
                        className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.08] flex items-center gap-2 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{tr('workout:customHub.editarPlano')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDuplicate(workout.id, e)}
                        className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.08] flex items-center gap-2 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{tr('workout:customHub.duplicar')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteWorkout(workout.id, workout.title, e)}
                        className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold text-rose-400 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{confirmDeleteId === workout.id ? tr('workout:customHub.confirmarEliminacao') : tr('workout:customHub.eliminar')}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Lista de exercícios expandida sem caixas */}
                {isExpanded && workout.exercises?.length > 0 && (
                  <ul className="divide-y divide-white/[0.05] pl-3 border-l-2 border-white/[0.14]">
                    {workout.exercises.map((ex, idx) => (
                      <li
                        key={ex.id || idx}
                        onClick={() => onViewExercise && onViewExercise(ex)}
                        className="py-2 flex items-center justify-between gap-3 cursor-pointer group"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-zinc-200 group-hover:text-white truncate transition-colors">
                            <span className="text-zinc-400 mr-2 tabular-nums">{idx + 1}.</span>
                            {exerciseName(ex.name)}
                          </p>
                          {ex.suggestedWeight > 0 && (
                            <span className="text-[11px] text-zinc-400 pl-5 tabular-nums">
                              {tr('workout:customHub.sugestaoKg', { suggestedWeight: ex.suggestedWeight })}
                            </span>
                          )}
                        </div>

                        <span className="text-xs font-display font-semibold text-zinc-400 tabular-nums shrink-0">
                          {ex.defaultSets}×{planText(ex.suggestedReps)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      )}

      {isModalOpen && (
        <CustomWorkoutModal
          key={workoutToEdit?.id || 'new_custom_workout'}
          isOpen={isModalOpen}
          workoutToEdit={workoutToEdit}
          onClose={() => {
            setIsModalOpen(false);
            setWorkoutToEdit(null);
          }}
          onSave={handleSaveWorkout}
        />
      )}
    </div>
  );
}
