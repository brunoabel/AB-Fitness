import React, { useMemo, useState } from 'react';
import { Trans } from 'react-i18next';
import { useOverlay } from '../../hooks/useOverlay';
import { Dumbbell, Search, Sparkles, X } from 'lucide-react';
import { EXERCISES_100, MUSCLE_GROUPS } from '../../data/exercises100';
import { triggerHaptic } from '../../utils/audio';

import { displayLabel } from '../../utils/displayLabel.js';
import { tr } from '../../i18n/tr.js';
import { exerciseName, muscleName, planText } from '../../i18n/exerciseNames.js';
/** Sub-modal para escolher exercícios da biblioteca oficial ou registar um exercício avulso. */
export default function ExercisePickerOverlay({ createTempId, onAddExercise, onClose }) {
  useOverlay(onClose);
  const [pickerTab, setPickerTab] = useState('library');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMuscleFilter, setSelectedMuscleFilter] = useState('Todos');

  const [customExName, setCustomExName] = useState('');
  const [customExGroup, setCustomExGroup] = useState('Peito');
  const [customExEquip, setCustomExEquip] = useState(tr('workout:picker.halteresMaquina'));
  const [customExSets, setCustomExSets] = useState(3);
  const [customExReps, setCustomExReps] = useState('10-12');
  const [customExWeight, setCustomExWeight] = useState(10);
  const [customExRest, setCustomExRest] = useState(60);

  const filteredLibraryExercises = useMemo(() => {
    const query = searchTerm.toLowerCase();
    return EXERCISES_100.filter((ex) => {
      const matchesGroup = selectedMuscleFilter === 'Todos' || ex.grupo === selectedMuscleFilter;
      const matchesSearch = !query ||
        ex.nome.toLowerCase().includes(query) ||
        exerciseName(ex.nome).toLowerCase().includes(query) ||
        ex.grupo.toLowerCase().includes(query) ||
        muscleName(ex.grupo).toLowerCase().includes(query);
      return matchesGroup && matchesSearch;
    });
  }, [searchTerm, selectedMuscleFilter]);

  const handleSelectLibrary = (ex) => {
    triggerHaptic(15);
    onAddExercise({
      tempId: createTempId(),
      id: ex.slug || `slug_${ex.id}`,
      name: ex.nome,
      target: ex.grupo,
      secondary: ex.mecanica || '',
      equipment: ex.mecanica === 'Composto' ? 'Barra / Halteres livres' : tr('workout:picker.maquinaPolia'),
      suggestedWeight: 10,
      suggestedReps: ex.reps || '10-12',
      defaultSets: ex.series || 3,
      restTime: ex.descanso_seg || 60,
      badge: ex.mecanica || tr('workout:picker.personal'),
      notes: ''
    });
    setSearchTerm('');
    onClose();
  };

  const handleSubmitCustom = (e) => {
    e.preventDefault();
    if (!customExName.trim()) return;
    triggerHaptic(20);

    const slug = customExName.toLowerCase().replace(/[^a-z0-9]/g, '-');
    onAddExercise({
      tempId: createTempId(),
      id: slug,
      name: customExName.trim(),
      target: customExGroup,
      secondary: '',
      equipment: customExEquip.trim() || 'Equipamento Personalizado',
      suggestedWeight: Number(customExWeight) || 0,
      suggestedReps: customExReps || '10-12',
      defaultSets: Number(customExSets) || 3,
      restTime: Number(customExRest) || 60,
      badge: tr('workout:picker.personalizado'),
      notes: ''
    });
    setCustomExName('');
    onClose();
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={tr('workout:picker.adicionarExercicioAoTreino')} className="absolute inset-0 z-60 bg-app flex flex-col animate-slideUp">
      <div className="p-4 border-b border-white/10 flex items-center justify-between shrink-0 bg-surface">
        <div className="flex items-center gap-2">
          <Dumbbell className="w-4 h-4 text-white" aria-hidden="true" />
          <h3 className="text-sm font-bold text-white">
            {tr('workout:picker.adicionarExercicioAoTreino2')}
          </h3>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="tap-44 min-w-[44px] min-h-[44px] rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06] flex items-center justify-center cursor-pointer transition-colors"
          aria-label={tr('workout:picker.fecharSelecao')}
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Abas: Da Biblioteca vs Criar Novo */}
      <div role="tablist" aria-label={tr('workout:picker.origemDoExercicio')} className="flex border-b border-white/10 px-4 pt-2 shrink-0 gap-2 text-xs font-bold">
        <button
          type="button"
          role="tab"
          aria-selected={pickerTab === 'library'}
          onClick={() => {
            setPickerTab('library');
            triggerHaptic(10);
          }}
          className={`min-h-[44px] pb-2.5 px-3 border-b-2 transition-colors cursor-pointer ${
            pickerTab === 'library'
              ? 'border-accent text-white'
              : 'border-transparent text-zinc-400 hover:text-zinc-200'
          }`}
        >
          {tr('workout:picker.bancoOficialExercicios', { length: EXERCISES_100.length })}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={pickerTab === 'custom'}
          onClick={() => {
            setPickerTab('custom');
            triggerHaptic(10);
          }}
          className={`min-h-[44px] pb-2.5 px-3 border-b-2 transition-colors cursor-pointer ${
            pickerTab === 'custom'
              ? 'border-accent text-white'
              : 'border-transparent text-zinc-400 hover:text-zinc-200'
          }`}
        >
          {tr('workout:picker.exercicioPersonalizadoAvulso')}
        </button>
      </div>

      {pickerTab === 'library' ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="p-3 border-b border-white/10 shrink-0 space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={tr('workout:picker.pesquisarExercicioPorNome')}
                aria-label={tr('workout:picker.pesquisarExercicio')}
                className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-surface border border-white/10 text-base sm:text-xs font-medium text-white placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400"
              />
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              <button
                type="button"
                onClick={() => setSelectedMuscleFilter('Todos')}
                className={`min-h-[44px] text-[11px] font-bold px-3 py-1 rounded-lg shrink-0 cursor-pointer border ${
                  selectedMuscleFilter === 'Todos'
                    ? 'bg-accent/70 text-white border-white'
                    : 'bg-white/[0.04] text-zinc-400 border-white/[0.08] hover:text-white'
                }`}
              >
                {tr('workout:picker.todos')}
              </button>
              {MUSCLE_GROUPS.map((group) => (
                <button
                  key={group}
                  type="button"
                  onClick={() => setSelectedMuscleFilter(group)}
                  className={`min-h-[44px] text-[11px] font-bold px-3 py-1 rounded-lg shrink-0 cursor-pointer border ${
                    selectedMuscleFilter === group
                      ? 'bg-accent/70 text-white border-white'
                      : 'bg-white/[0.04] text-zinc-400 border-white/[0.08] hover:text-white'
                  }`}
                >
                  {displayLabel(group)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] space-y-2">
            {filteredLibraryExercises.length === 0 ? (
              <div className="p-8 text-center text-zinc-400 text-xs">
                {tr('workout:picker.nenhumExercicioEncontradoPara', { searchTerm })}
              </div>
            ) : (
              filteredLibraryExercises.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => handleSelectLibrary(ex)}
                  className="w-full text-left p-3 rounded-xl bg-surface hover:bg-surface-2 border border-white/10 transition-colors cursor-pointer flex items-center justify-between group active:scale-[0.99]"
                >
                  <div>
                    <h4 className="text-xs font-bold text-white transition-colors">
                      {exerciseName(ex.nome)}
                    </h4>
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 mt-0.5 tabular-nums">
                      <span className="font-semibold text-zinc-300">{displayLabel(ex.grupo)}</span>
                      <span>·</span>
                      <span>{ex.mecanica}</span>
                      <span>·</span>
                      <span>{ex.series}x {planText(ex.reps)}</span>
                    </div>
                  </div>

                  <span className="min-h-[44px] inline-flex items-center px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/[0.08] text-white text-[11px] font-bold group-hover:bg-white group-hover:text-black transition-colors shrink-0">
                    {tr('workout:picker.adicionar')}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmitCustom} className="flex-1 overflow-y-auto p-4 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] space-y-3.5">
          <div className="p-3 rounded-xl bg-surface border border-white/10 text-zinc-300 text-xs flex items-center gap-2">
            <Sparkles className="w-4 h-4 shrink-0 text-white" aria-hidden="true" />
            <span>{tr('workout:picker.registeUmExercicioExclusivo')}</span>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-300 mb-1">
              <Trans i18nKey="workout:picker.nomeDoExercicioC0" components={{ c0: <span className="text-rose-500" /> }} />
            </label>
            <input
              type="text"
              value={customExName}
              onChange={(e) => setCustomExName(e.target.value)}
              placeholder={tr('workout:picker.exSupinoHammerCom')}
              required
              className="w-full px-3 py-2 rounded-xl bg-surface border border-white/10 text-base sm:text-xs font-semibold text-white focus:outline-none focus:border-zinc-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1">
                {tr('workout:picker.grupoMuscular')}
              </label>
              <select
                value={customExGroup}
                onChange={(e) => setCustomExGroup(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-surface border border-white/10 text-base sm:text-xs font-semibold text-white focus:outline-none focus:border-zinc-400 cursor-pointer"
              >
                {MUSCLE_GROUPS.map((g) => (
                  <option key={g} value={g}>{displayLabel(g)}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1">
                {tr('workout:picker.equipamento')}
              </label>
              <input
                type="text"
                value={customExEquip}
                onChange={(e) => setCustomExEquip(e.target.value)}
                placeholder={tr('workout:picker.exMaquinaPolia')}
                className="w-full px-3 py-2 rounded-xl bg-surface border border-white/10 text-base sm:text-xs font-semibold text-white focus:outline-none focus:border-zinc-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center">
            <div>
              <label className="block text-[11px] font-bold text-zinc-400 mb-1">{tr('workout:picker.series')}</label>
              <input
                type="number"
                value={customExSets}
                min={1}
                max={10}
                onChange={(e) => setCustomExSets(e.target.value)}
                className="w-full text-center px-2 py-1.5 rounded-xl bg-surface border border-white/10 text-base sm:text-xs font-display tabular-nums font-bold text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-400 mb-1">{tr('workout:picker.reps')}</label>
              <input
                type="text"
                value={customExReps}
                onChange={(e) => setCustomExReps(e.target.value)}
                placeholder="10-12"
                className="w-full text-center px-2 py-1.5 rounded-xl bg-surface border border-white/10 text-base sm:text-xs font-display tabular-nums font-bold text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-400 mb-1">{tr('workout:picker.cargaKg')}</label>
              <input
                type="number"
                value={customExWeight}
                onChange={(e) => setCustomExWeight(e.target.value)}
                className="w-full text-center px-2 py-1.5 rounded-xl bg-surface border border-white/10 text-base sm:text-xs font-display tabular-nums font-bold text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-400 mb-1">{tr('workout:picker.descansoS')}</label>
              <input
                type="number"
                value={customExRest}
                step={15}
                onChange={(e) => setCustomExRest(e.target.value)}
                className="w-full text-center px-2 py-1.5 rounded-xl bg-surface border border-white/10 text-base sm:text-xs font-display tabular-nums font-bold text-white"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full min-h-[48px] py-3 rounded-xl bg-primary text-app font-bold text-xs shadow-md active:scale-95 transition-colors cursor-pointer"
            >
              {tr('workout:picker.adicionarExercicioAoTreino2')}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
