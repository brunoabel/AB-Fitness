import React, { useState } from 'react';
import { Trans } from 'react-i18next';
import { useOverlay } from '../../hooks/useOverlay';
import { Users, Copy, Check, LogOut, X, Radio } from 'lucide-react';
import { triggerHaptic } from '../../utils/audio';
import { ROOM_CODE_LENGTH, cleanRoomCodeInput, isValidRoomCode, randomRoomCode } from '../../utils/roomCode.js';
import { tr } from '../../i18n/tr.js';
import { exerciseName } from '../../i18n/exerciseNames.js';

/**
 * Sheet de Sessão Partilhada em Tempo Real (Supabase Realtime Presence + Broadcast).
 * Permite criar ou entrar numa sala por código de 8 caracteres e ver séries concluídas em dupla ao vivo.
 */
export default function LiveBuddySheet({
  isOpen,
  onClose,
  roomCode,
  members = [],
  events = [],
  canUseRealtime = false,
  onJoinRoom,
  onLeaveRoom
}) {
  useOverlay(onClose, { enabled: Boolean(isOpen) });
  const [inputCode, setInputCode] = useState('');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCreate = () => {
    triggerHaptic(12);
    onJoinRoom?.(randomRoomCode());
  };

  const handleJoin = (e) => {
    e.preventDefault();
    const cleaned = cleanRoomCodeInput(inputCode);
    if (!isValidRoomCode(cleaned)) return;
    triggerHaptic(12);
    onJoinRoom?.(cleaned);
    setInputCode('');
  };

  const handleCopy = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      triggerHaptic(8);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tr('workout:buddy.treinarEmDuplaAo')}
        onClick={(e) => e.stopPropagation()}
        className="bg-surface border-t sm:border border-white/[0.1] rounded-t-3xl sm:rounded-3xl w-full max-w-md max-h-[calc(100dvh-env(safe-area-inset-top,0px)-16px)] overflow-y-auto overscroll-contain p-5 pb-[calc(env(safe-area-inset-bottom,0px)+20px)] space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-white" strokeWidth={1.75} aria-hidden="true" />
            <h3 className="text-base font-bold text-white">{tr('workout:buddy.treinoEmDupla')}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('workout:buddy.fechar')}
            className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {!canUseRealtime ? (
          <p className="text-xs text-zinc-400 leading-relaxed">
            {tr('workout:buddy.iniciaSessaoParaTreinar')}
          </p>
        ) : !roomCode ? (
          <div className="space-y-4">
            <p className="text-xs text-zinc-400 leading-relaxed">
              {tr('workout:buddy.partilhaOCodigoAs')}
            </p>

            <button
              type="button"
              onClick={handleCreate}
              className="w-full min-h-[48px] rounded-full bg-primary text-app font-semibold text-sm hover:bg-zinc-200 active:scale-[0.98] transition-[background-color,transform] duration-150 cursor-pointer"
            >
              {tr('workout:buddy.criarSalaAoVivo')}
            </button>

            <form onSubmit={handleJoin} className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={inputCode}
                onChange={(e) => setInputCode(cleanRoomCodeInput(e.target.value))}
                placeholder={tr('workout:buddy.codigoExK7p2qx9m')}
                maxLength={ROOM_CODE_LENGTH}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                className="flex-1 min-h-[44px] px-4 rounded-full bg-black border border-white/[0.12] text-base sm:text-sm font-mono uppercase tracking-wider text-white placeholder:text-zinc-500 focus:outline-none focus:border-accent-hover"
              />
              <button
                type="submit"
                disabled={!isValidRoomCode(inputCode)}
                className="min-h-[44px] px-4 rounded-full bg-accent border border-accent-hover text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
              >
                {tr('workout:buddy.entrar')}
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 p-3.5 rounded-2xl bg-black/60 border border-accent-hover/80">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
                  <Radio className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                  {tr('workout:buddy.salaAtiva')}
                </span>
                <p className="font-mono text-lg font-bold tracking-widest text-white mt-0.5">{roomCode}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="min-h-[44px] px-3.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span>{copied ? tr('workout:buddy.copiado') : tr('workout:buddy.copiar')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(10);
                    onLeaveRoom?.();
                  }}
                  aria-label={tr('workout:buddy.sairDaSala')}
                  title={tr('workout:buddy.sairDaSala')}
                  className="min-h-[44px] min-w-[44px] rounded-full bg-white/[0.04] hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 flex items-center justify-center cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                {tr('workout:buddy.naSala', { value: members.length || 1 })}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {members.map((m, i) => (
                  <span
                    key={`${m.userId}_${i}`}
                    className="px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/[0.1] text-xs font-medium text-zinc-200"
                  >
                    {m.displayName}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                {tr('workout:buddy.feedAoVivo')}
              </p>
              {events.length === 0 ? (
                <p className="text-xs text-zinc-400 py-2">
                  {tr('workout:buddy.aEsperaDaPrimeira')}
                </p>
              ) : (
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                  {events.slice(0, 12).map((ev, i) => (
                    <div
                      key={`${ev.sentAt}_${i}`}
                      className="text-xs text-zinc-200 py-2 border-b border-white/[0.06] last:border-b-0 tabular-nums"
                    >
                      <Trans i18nKey="workout:buddy.c0C0ConcluiuC1" values={{ displayName: ev.displayName, exerciseName: exerciseName(ev.exerciseName), value: ev.weight > 0 ? tr('workout:buddy.kg', { weight: ev.weight, reps: ev.reps }) : ev.reps ? tr('workout:buddy.reps', { reps: ev.reps }) : '' }} components={{ c0: <strong className="text-white font-semibold" />, c1: <span className="text-zinc-300" /> }} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
