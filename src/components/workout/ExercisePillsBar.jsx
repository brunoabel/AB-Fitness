import React from 'react';
import { Check, Plus } from 'lucide-react';
import { triggerHaptic } from '../../utils/audio';
import { tr } from '../../i18n/tr.js';
import { exerciseName } from '../../i18n/exerciseNames.js';

/** Seleção numérica limpa entre exercícios sem repetir o nome exibido logo abaixo. */
export default function ExercisePillsBar({
  exercises,
  exercisesData,
  focusedExerciseId,
  isExpressMode,
  isFocusMode,
  onSelectExercise,
  onAddExercise
}) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar scroll-smooth">
      {exercises.map((ex, idx) => {
        const sets = exercisesData[ex.id] || [];
        const isAllDone = sets.length > 0 && sets.every((s) => s.completed || s.done);
        const isCurrent = ex.id === (isFocusMode ? focusedExerciseId : null);
        const doneCount = sets.filter((s) => s.completed || s.done).length;

        return (
          <button
            key={ex.id}
            type="button"
            onClick={() => {
              onSelectExercise(ex.id);
              triggerHaptic(8);
            }}
            aria-label={tr('workout:pills.series', { name: exerciseName(ex.name), doneCount: doneCount, length: sets.length })}
            aria-current={isCurrent ? 'step' : undefined}
            title={tr('workout:pills.series2', { name: exerciseName(ex.name), doneCount: doneCount, length: sets.length })}
            className={`tap-44 w-9 h-9 rounded-full border text-xs font-display font-semibold tabular-nums transition-[color,background-color,border-color,transform] duration-150 ease-out active:scale-[0.95] shrink-0 flex items-center justify-center cursor-pointer touch-manipulation ${
              isCurrent
                ? 'bg-accent text-white border-accent-hover'
                : isAllDone
                  ? 'bg-white/[0.04] text-emerald-400 border-emerald-500/30'
                  : 'bg-transparent text-zinc-400 border-white/[0.08] hover:text-white hover:border-white/[0.16]'
            }`}
          >
            {isAllDone ? <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" /> : idx + 1}
          </button>
        );
      })}
      {onAddExercise && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            onAddExercise();
          }}
          aria-label={tr('workout:pills.adicionarExercicioASessao')}
          title={tr('workout:pills.adicionarExercicio')}
          className="tap-44 w-9 h-9 rounded-full border border-dashed border-white/[0.16] text-zinc-400 hover:text-white hover:border-white/30 active:scale-[0.95] transition-[color,border-color,transform] duration-150 shrink-0 flex items-center justify-center cursor-pointer touch-manipulation"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}
      {isExpressMode && (
        <span className="shrink-0 ml-auto px-2.5 py-1 rounded-full bg-accent/40 border border-accent-hover text-[11px] font-medium text-zinc-200">
          {tr('workout:pills.express45s')}
        </span>
      )}
    </div>
  );
}
