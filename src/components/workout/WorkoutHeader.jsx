import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { ChevronLeft, MoreHorizontal, Check, Bell } from 'lucide-react';
import { triggerHaptic } from '../../utils/audio';

export const formatElapsed = (sec) => {
  const mins = Math.floor(sec / 60);
  const secs = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const formatCompactRest = (sec) => {
  const safe = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
};

/** Relógio isolado para atualizar apenas os dígitos a cada 1s sem re-renderizar o treino inteiro. */
function WorkoutElapsedClock({ computeElapsed, isRunning }) {
  const [seconds, setSeconds] = useState(() => (computeElapsed ? computeElapsed() : 0));

  useEffect(() => {
    if (!computeElapsed) return undefined;
    const sync = () => setSeconds(computeElapsed());
    sync();
    if (!isRunning) return undefined;
    const interval = setInterval(sync, 1000);
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [computeElapsed, isRunning]);

  return (
    <span className={`font-display text-[15px] font-semibold tabular-nums tracking-tight ${isRunning ? 'text-white' : 'text-zinc-500'}`}>
      {formatElapsed(seconds)}
    </span>
  );
}

/** Barra superior fixa do treino ativo: pausar, cronómetro limpo, menu de sessão e concluir. */
export default function WorkoutHeader({
  workoutTitle,
  computeElapsed,
  isTimerRunning = true,
  completionPercentage,
  completedWorkingSetsCount,
  totalWorkingSetsCount,
  onOpenSessionMenu,
  sessionMenuDot = false,
  onPause,
  onFinish,
  isFinishing,
  restCompact = null,
  onExpandRest = null
}) {
  const reducedMotion = useReducedMotion();
  const hasCompactRest = Boolean(restCompact && (restCompact.isActive || restCompact.timeLeft > 0 || restCompact.isAlerting));
  const compactTotal = Math.max(1, Number(restCompact?.totalSeconds) || 60);
  const compactRemaining = Math.max(0, Number(restCompact?.timeLeft) || 0);
  const compactProgress = restCompact?.isAlerting
    ? 1
    : Math.min(1, Math.max(0, (compactTotal - compactRemaining) / compactTotal));
  const ringR = 6;
  const ringC = 2 * Math.PI * ringR;

  return (
    <header className="sticky top-0 z-30 bg-black/85 backdrop-blur-2xl border-b border-white/[0.06] pt-[env(safe-area-inset-top,0px)]">
      <div className="max-w-4xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
        {/* Esquerda: Pausar discreto */}
        <button
          type="button"
          onClick={onPause}
          className="flex items-center gap-0.5 text-xs font-semibold text-zinc-400 hover:text-white px-2 py-2 rounded-full active:scale-[0.97] transition-[color,transform] duration-150 ease-out cursor-pointer min-h-[44px] min-w-[44px]"
          title="Pausar e regressar ao painel"
          aria-label="Pausar treino"
        >
          <ChevronLeft className="w-5 h-5 sm:w-4 sm:h-4 stroke-[1.75]" />
          <span className="hidden sm:inline">Pausar</span>
        </button>

        {/* Centro: HUD minimalista */}
        <div className="flex flex-col items-center justify-center text-center min-w-0">
          <span className="hidden sm:block text-zinc-500 text-[11px] font-medium truncate max-w-xs tracking-tight">
            {workoutTitle || 'Sessão de Treino'}
          </span>
          <div className="flex items-center gap-2 text-zinc-500 text-xs tabular-nums">
            <WorkoutElapsedClock computeElapsed={computeElapsed} isRunning={isTimerRunning} />
            {totalWorkingSetsCount > 0 && !hasCompactRest && (
              <>
                <span aria-hidden="true" className="text-zinc-700">·</span>
                <span>
                  {completedWorkingSetsCount}/{totalWorkingSetsCount}
                </span>
              </>
            )}
            <AnimatePresence initial={false}>
              {hasCompactRest && (
                <motion.button
                  key="compact-rest-pill"
                  type="button"
                  initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
                  transition={{ duration: reducedMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                  onClick={() => {
                    triggerHaptic(8);
                    onExpandRest?.();
                  }}
                  aria-label="Abrir temporizador de descanso"
                  className="tap-44 h-8 px-2.5 rounded-full bg-surface-2 border border-accent-hover/80 text-white inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums cursor-pointer active:scale-[0.96] transition-[background-color,transform] duration-150"
                >
                  {restCompact.isAlerting ? (
                    <>
                      <Bell className="w-3 h-3 text-white shrink-0" strokeWidth={2} />
                      <span>Pronto</span>
                    </>
                  ) : (
                    <>
                      <svg width="16" height="16" viewBox="0 0 16 16" className="-rotate-90 shrink-0" aria-hidden="true">
                        <circle cx="8" cy="8" r={ringR} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="2" />
                        <circle
                          cx="8"
                          cy="8"
                          r={ringR}
                          fill="none"
                          stroke="#ffffff"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeDasharray={ringC}
                          strokeDashoffset={ringC * (1 - compactProgress)}
                        />
                      </svg>
                      <span>{formatCompactRest(compactRemaining)}</span>
                    </>
                  )}
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Direita: Opções da sessão + Concluir */}
        <div className="flex items-center gap-1.5">
          {onOpenSessionMenu && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                onOpenSessionMenu();
              }}
              className="relative p-2 rounded-full bg-white/[0.04] border border-white/[0.08] text-zinc-300 hover:text-white hover:border-white/[0.16] active:scale-[0.97] transition-[color,background-color,border-color,transform] duration-150 ease-out cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
              title="Opções e notas da sessão"
              aria-label="Opções e notas da sessão"
            >
              <MoreHorizontal className="w-4 h-4 stroke-[1.75]" />
              {sessionMenuDot && (
                <span
                  aria-hidden="true"
                  className={`absolute top-2 right-2 w-1.5 h-1.5 rounded-full ${
                    sessionMenuDot === 'live' ? 'bg-emerald-400' : 'bg-white'
                  }`}
                />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onFinish}
            disabled={isFinishing}
            aria-busy={isFinishing}
            aria-label="Concluir treino"
            className="px-4 py-2 rounded-full bg-primary text-app hover:bg-zinc-200 font-semibold text-xs active:scale-[0.97] transition-[background-color,transform] duration-150 ease-out flex items-center gap-1.5 cursor-pointer min-h-[40px] disabled:opacity-60 disabled:cursor-default"
          >
            <Check className="w-4 h-4 stroke-[2.25]" />
            <span className="hidden sm:inline">Concluir</span>
          </button>
        </div>
      </div>

      {/* Linha fina de progresso no topo sem brilho */}
      <div className="w-full bg-white/[0.04] h-[2px] overflow-hidden">
        <div
          className="bg-white h-full transition-[width] duration-300 ease-out"
          style={{ width: `${completionPercentage}%` }}
        />
      </div>
    </header>
  );
}
