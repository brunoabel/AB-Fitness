import React, { useState } from 'react';
import { MessageSquareText, AlertTriangle, ChevronDown, CheckCircle2, CornerDownRight, Send } from 'lucide-react';
import { listAthleteSessionLogs, replyToAthleteSession } from '../../services/trainerService';
import { EXERCISE_CATALOG } from '../../data/exerciseMedia.js';
import { groupSessionLogsForReview } from './trainerAnalytics';
import { triggerHaptic } from '../../utils/audio';
import { L } from '../../utils/hubLocale';

const timeAgo = (iso) => {
  if (!iso) return '';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return 'Hoje';
  if (days === 1) return 'Ontem';
  return `há ${days}d`;
};

const rpeBadgeClass = (rpe) => {
  if (rpe == null) return 'text-zinc-400';
  if (rpe >= 9.5) return 'text-rose-400';
  if (rpe >= 8) return 'text-white';
  return 'text-emerald-400';
};

const barColorClass = (s) => {
  if (s.pain_flag) return 'bg-rose-400';
  if (s.actual_rpe != null && Number(s.actual_rpe) >= 9.5) return 'bg-accent-hover';
  return 'bg-white/25';
};

const formatSetChip = (set) => {
  const prefix = set.setType && set.setType !== 'N' ? `${set.setType} ` : '';
  const core = set.durationSeconds && (!set.weightKg || !set.reps)
    ? `${set.durationSeconds}s`
    : `${set.weightKg}×${set.reps}`;
  const rpe = set.rpe ? ` @${set.rpe}` : '';
  return `${prefix}${core}${rpe}`;
};

/** Registo linear de sessões e feedback pós-treino do atleta com inspeção série a série e resposta direta do PT. */
export default function AthleteFeedback({ sessions, athleteId = null, programs = [], onReplySaved }) {
  const [expandedId, setExpandedId] = useState(null);
  const [logsBySession, setLogsBySession] = useState({});
  const [loadingId, setLoadingId] = useState(null);
  const [errorBySession, setErrorBySession] = useState({});
  const [replyingSessionId, setReplyingSessionId] = useState(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [savingReply, setSavingReply] = useState(false);
  const [replyError, setReplyError] = useState('');

  if (!sessions.length) {
    return (
      <div className="py-5 border-y border-white/[0.06] text-[13px] text-zinc-500">
        Ainda sem sessões concluídas por este atleta.
      </div>
    );
  }

  const openReply = (session) => {
    triggerHaptic(6);
    if (replyingSessionId === session.id) {
      setReplyingSessionId(null);
      setReplyDraft('');
      setReplyError('');
      return;
    }
    setReplyingSessionId(session.id);
    setReplyDraft(session.coach_reply || '');
    setReplyError('');
  };

  const submitReply = async (e, sessionId) => {
    e.preventDefault();
    if (savingReply) return;
    setSavingReply(true);
    setReplyError('');
    try {
      const clean = replyDraft.trim();
      const { error } = await replyToAthleteSession(sessionId, clean);
      if (error) {
        setReplyError('Não foi possível enviar a resposta.');
        return;
      }
      triggerHaptic(10);
      setReplyingSessionId(null);
      setReplyDraft('');
      onReplySaved?.(sessionId, clean);
    } catch {
      setReplyError('Não foi possível enviar a resposta.');
    } finally {
      setSavingReply(false);
    }
  };

  const toggleExpand = async (session) => {
    if (!athleteId) return;
    triggerHaptic(8);
    if (expandedId === session.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(session.id);
    if (logsBySession[session.id]) return;

    setLoadingId(session.id);
    setErrorBySession((prev) => ({ ...prev, [session.id]: null }));
    try {
      const { data, error } = await listAthleteSessionLogs(athleteId, session.id);
      if (error) {
        setErrorBySession((prev) => ({ ...prev, [session.id]: 'Não foi possível carregar as séries.' }));
      } else {
        setLogsBySession((prev) => ({ ...prev, [session.id]: data || [] }));
      }
    } catch {
      setErrorBySession((prev) => ({ ...prev, [session.id]: 'Não foi possível carregar as séries.' }));
    } finally {
      setLoadingId((prev) => (prev === session.id ? null : prev));
    }
  };

  return (
    <div className="divide-y divide-white/[0.06] border-y border-white/[0.08]">
      {sessions.map((s) => {
        const mins = s.duration_seconds ? Math.max(1, Math.round(s.duration_seconds / 60)) : null;
        const isExpanded = expandedId === s.id;
        const isLoading = loadingId === s.id;
        const sessionLogs = logsBySession[s.id];
        const sessionErr = errorBySession[s.id];
        const matchedProgram = s.assigned_program_id
          ? programs.find((p) => p.id === s.assigned_program_id) || null
          : null;
        const review = isExpanded && Array.isArray(sessionLogs)
          ? groupSessionLogsForReview(sessionLogs, matchedProgram, EXERCISE_CATALOG)
          : null;

        return (
          <div key={s.id} className="relative py-3 pl-3.5 pr-1">
            <span
              aria-hidden="true"
              className={`absolute left-0 top-3 bottom-3 w-0.5 rounded-full ${barColorClass(s)}`}
            />
            <button
              type="button"
              onClick={() => toggleExpand(s)}
              disabled={!athleteId}
              aria-expanded={athleteId ? isExpanded : undefined}
              className={`w-full text-left ${athleteId ? 'cursor-pointer' : 'cursor-default'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[14px] font-semibold text-white truncate">{s.workout_title}</p>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 tabular-nums shrink-0">
                  <span>{timeAgo(s.completed_at)}</span>
                  {athleteId && (
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-zinc-500 transition-transform ${isExpanded ? 'rotate-180 text-white' : ''}`}
                      strokeWidth={2}
                    />
                  )}
                </span>
              </div>

              <div className="mt-1 flex items-center gap-2 flex-wrap text-[12px] tabular-nums">
                {mins && <span className="text-zinc-400">{mins} min</span>}
                {s.actual_rpe != null && (
                  <span className={`font-semibold ${rpeBadgeClass(s.actual_rpe)}`}>
                    RPE {s.actual_rpe}
                  </span>
                )}
                {s.pain_flag && (
                  <span className="font-semibold text-rose-400 inline-flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" strokeWidth={2} />
                    Dor reportada
                  </span>
                )}
                {s.assigned_program_id && (
                  <span className="text-zinc-300 font-medium">Prescrito pelo PT</span>
                )}
              </div>
            </button>

            {s.athlete_feedback && (
              <p className="mt-1.5 text-[13px] text-zinc-300 leading-relaxed flex items-start gap-1.5">
                <MessageSquareText className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>"{s.athlete_feedback}"</span>
              </p>
            )}

            {s.coach_reply && (
              <p className="mt-1.5 pl-2.5 border-l-2 border-accent-hover text-[12px] text-zinc-200 leading-relaxed flex items-start gap-1.5">
                <CornerDownRight className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>
                  <strong className="text-white">Tua resposta:</strong> "{s.coach_reply}"
                </span>
              </p>
            )}

            {athleteId && (
              <div className="mt-2">
                {replyingSessionId === s.id ? (
                  <form onSubmit={(e) => submitReply(e, s.id)} className="space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={replyDraft}
                        onChange={(e) => setReplyDraft(e.target.value.slice(0, 500))}
                        placeholder={L('Escreve uma nota rápida para o próximo treino...', 'Escreva uma nota rápida para o próximo treino...')}
                        className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-white/[0.04] border border-white/[0.1] text-base sm:text-[12px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-accent-hover"
                      />
                      <button
                        type="submit"
                        disabled={savingReply}
                        className="min-h-[36px] px-3 rounded-xl bg-primary text-app text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        <Send className="w-3 h-3" strokeWidth={2.2} />
                        <span>{savingReply ? '...' : 'Enviar'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openReply(s)}
                        className="min-h-[36px] px-2 text-[11px] font-medium text-zinc-400 hover:text-white cursor-pointer shrink-0"
                      >
                        Cancelar
                      </button>
                    </div>
                    {replyError && <p className="text-[11px] text-rose-400">{replyError}</p>}
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => openReply(s)}
                    className="text-[11px] font-semibold text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <CornerDownRight className="w-3 h-3" strokeWidth={1.9} />
                    <span>{s.coach_reply ? 'Editar resposta' : 'Responder'}</span>
                  </button>
                )}
              </div>
            )}

            {isExpanded && (
              <div className="mt-2.5 pt-2.5 border-t border-white/[0.06] space-y-2.5">
                {isLoading && (
                  <p className="text-[12px] text-zinc-500">A carregar séries executadas...</p>
                )}
                {!isLoading && sessionErr && (
                  <p className="text-[12px] text-rose-400">{sessionErr}</p>
                )}
                {!isLoading && !sessionErr && review && review.exercises.length === 0 && (
                  <p className="text-[12px] text-zinc-500">Sem séries detalhadas registadas nesta sessão.</p>
                )}
                {!isLoading && !sessionErr && review && review.exercises.length > 0 && (
                  <>
                    <div className="space-y-2">
                      {review.exercises.map((ex) => (
                        <div key={ex.exerciseCode} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-[12px] font-semibold text-white">{ex.name}</span>
                            <div className="flex items-center gap-2 text-[11px] tabular-nums">
                              {ex.prescribed && (
                                <span className="text-zinc-400">
                                  Prescrito: {ex.prescribed.sets}×{ex.prescribed.repsRange || 'alvo'}
                                  {ex.prescribed.targetWeight ? ` · ${ex.prescribed.targetWeight} kg` : ''}
                                </span>
                              )}
                              {ex.adherenceStatus === 'hit' && (
                                <span className="inline-flex items-center gap-0.5 text-emerald-400 font-semibold">
                                  <CheckCircle2 className="w-3 h-3" strokeWidth={2.2} />
                                  Cumprido
                                </span>
                              )}
                              {ex.adherenceStatus === 'under' && (
                                <span className="text-zinc-300 font-semibold">Abaixo do alvo</span>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {ex.sets.map((set, i) => (
                              <span
                                key={`${ex.exerciseCode}-${set.setNumber}-${i}`}
                                className={`px-2 py-0.5 rounded-md border text-[11px] tabular-nums ${
                                  set.completed === false
                                    ? 'border-white/[0.05] text-zinc-600 line-through'
                                    : set.setType === 'W'
                                      ? 'border-white/[0.06] bg-white/[0.02] text-zinc-400'
                                      : 'border-white/[0.08] bg-white/[0.04] text-zinc-200'
                                }`}
                              >
                                {formatSetChip(set)}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] text-zinc-400 tabular-nums pt-1 border-t border-white/[0.04]">
                      Total: <strong className="text-white">{review.totalCompletedSets}</strong> séries válidas ·{' '}
                      <strong className="text-white">{review.totalVolumeKg.toLocaleString('pt-PT')} kg</strong>
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
