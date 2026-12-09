import React from 'react';
import { LogIn, RotateCcw } from 'lucide-react';
import CoachAvatar from './CoachAvatar';
import PrescribedWorkoutCard from './PrescribedWorkoutCard';
import { tr } from '../../i18n/tr.js';

/** Item individual de mensagem (utilizador ou AB Coach) no chat. */
export default function CoachChatMessage({
  activeSwap,
  canSchedule,
  isExpanded,
  isLoading,
  isSaved,
  isSharing,
  msg,
  msgIndex,
  onAssignToDay,
  onClose,
  onOpenAuth,
  onRetry,
  onUpgrade,
  onSaveToWorkouts,
  onShareCard,
  onStartWorkout,
  onSwapExercise,
  onToggleDayPicker,
  onToggleExpand,
  onToggleSwap,
  onViewExercise,
  scheduledDayLabel,
  showDayPicker
}) {
  const isUser = msg.role === 'user';

  return (
    <div className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && <CoachAvatar size={28} alt="" className="mt-0.5" />}

      <div className={`max-w-[85%] sm:max-w-[78%] space-y-2.5 ${isUser ? 'items-end' : 'items-start'}`}>
        <div
          className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
            isUser
              ? 'bg-accent border border-accent-hover text-white font-medium'
              : msg.isQuotaError
                ? 'bg-surface-2 text-zinc-100 border-l-2 border-accent-hover'
                : msg.isError
                ? 'bg-rose-950/40 text-rose-300 border border-rose-800/60'
                : 'bg-surface text-zinc-100 border border-white/[0.08]'
          }`}
        >
          {msg.content}

          {msg.isAuthError && (
            <div className="mt-3 pt-2 border-t border-rose-800/40">
              <button
                type="button"
                onClick={() => {
                  if (onOpenAuth) onOpenAuth();
                  onClose();
                }}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-full bg-primary hover:bg-primary-hover text-app font-bold text-xs flex items-center justify-center gap-2 active:scale-95 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4 stroke-[2]" aria-hidden="true" />
                <span>{tr('coach:coachChatMessage.iniciarSessaoNoAb')}</span>
              </button>
            </div>
          )}

          {msg.isQuotaError && !msg.quotaIsPro && onUpgrade && (
            <div className="mt-3 pt-2 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={onUpgrade}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-full bg-primary hover:bg-primary-hover text-app font-bold text-xs flex items-center justify-center gap-2 active:scale-95 transition-colors cursor-pointer"
              >
                {tr('coach:coachChatMessage.verOAbFitness')}
              </button>
            </div>
          )}

          {msg.isError && !msg.isAuthError && !msg.isQuotaError && (
            <div className="mt-3 pt-2 border-t border-rose-800/40">
              <button
                type="button"
                onClick={onRetry}
                disabled={isLoading}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-full bg-primary hover:bg-primary-hover text-app font-bold text-xs flex items-center justify-center gap-2 active:scale-95 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5 stroke-[2]" aria-hidden="true" />
                <span>{tr('coach:coachChatMessage.tentarDeNovo')}</span>
              </button>
            </div>
          )}
        </div>

        {msg.treino && (
          <PrescribedWorkoutCard
            activeSwap={activeSwap}
            canSchedule={canSchedule}
            isExpanded={isExpanded}
            isSaved={isSaved}
            isSharing={isSharing}
            msgIndex={msgIndex}
            onAssignToDay={onAssignToDay}
            onSaveToWorkouts={onSaveToWorkouts}
            onShareCard={onShareCard}
            onStartWorkout={onStartWorkout}
            onSwapExercise={onSwapExercise}
            onToggleDayPicker={onToggleDayPicker}
            onToggleExpand={onToggleExpand}
            onToggleSwap={onToggleSwap}
            onViewExercise={onViewExercise}
            scheduledDayLabel={scheduledDayLabel}
            showDayPicker={showDayPicker}
            workout={msg.treino}
          />
        )}
      </div>
    </div>
  );
}
