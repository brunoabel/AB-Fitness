import React, { useState } from 'react';
import { Trans } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import { listAthleteSessionLogs } from '../../services/trainerService';
import { EXERCISE_CATALOG } from '../../data/exerciseMedia.js';
import { groupSessionLogsForReview } from './trainerAnalytics';
import { triggerHaptic } from '../../utils/audio';
import { tr } from '../../i18n/tr.js';
import { exerciseName } from '../../i18n/exerciseNames.js';

const timeAgo = (iso) => {
  if (!iso) return '';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return tr('profile:dashboard.hoje');
  if (days === 1) return tr('profile:dashboard.ontem');
  return tr('trainer:feedback.haD', { days: days });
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
export default function AthleteFeedback({ sessions, athleteId = null, programs = [], onReply }) {
  const [expandedId, setExpandedId] = useState(null);
  const [logsBySession, setLogsBySession] = useState({});
  const [loadingId, setLoadingId] = useState(null);
  const [errorBySession, setErrorBySession] = useState({});

  if (!sessions.length) {
    return (
      <div className="mt-2 text-body text-zinc-400">
        {tr('trainer:feedback.aindaSemSessoesConcluidas')}
      </div>
    );
  }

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
        setErrorBySession((prev) => ({ ...prev, [session.id]: tr('trainer:feedback.naoFoiPossivelCarregar') }));
      } else {
        setLogsBySession((prev) => ({ ...prev, [session.id]: data || [] }));
      }
    } catch {
      setErrorBySession((prev) => ({ ...prev, [session.id]: tr('trainer:feedback.naoFoiPossivelCarregar') }));
    } finally {
      setLoadingId((prev) => (prev === session.id ? null : prev));
    }
  };

  return (
    <div className="mt-1 divide-y divide-white/[0.06]">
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
              className={`w-full min-h-[44px] text-left ${athleteId ? 'cursor-pointer' : 'cursor-default'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-body font-semibold text-white truncate">{s.workout_title}</p>
                <span className="inline-flex items-center gap-1.5 text-[13px] text-zinc-400 tabular-nums shrink-0">
                  <span>{timeAgo(s.completed_at)}</span>
                  {athleteId && (
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-zinc-500 transition-transform ${isExpanded ? 'rotate-180 text-white' : ''}`}
                      strokeWidth={2}
                    />
                  )}
                </span>
              </div>

              <div className="mt-1 flex items-center gap-2 flex-wrap text-[13px] tabular-nums">
                {mins && <span className="text-zinc-400">{tr('trainer:feedback.min', { mins })}</span>}
                {s.actual_rpe != null && (
                  <span className={`font-semibold ${rpeBadgeClass(s.actual_rpe)}`}>
                    {tr('trainer:feedback.esforco', { actual_rpe: s.actual_rpe })}
                  </span>
                )}
                {s.pain_flag && (
                  <span className="font-semibold text-rose-400">{tr('trainer:feedback.dorReportada')}</span>
                )}
                {s.assigned_program_id && (
                  <span className="text-zinc-300 font-medium">{tr('trainer:feedback.prescritoPorTi')}</span>
                )}
              </div>
            </button>

            {s.athlete_feedback && (
              <p className="mt-1.5 text-body text-white text-pretty">"{s.athlete_feedback}"</p>
            )}

            {s.coach_reply && (
              <p className="mt-1.5 text-[14px] text-zinc-400 text-pretty">
                {tr('trainer:feedback.tuaResposta')} <span className="text-zinc-200">{s.coach_reply}</span>
              </p>
            )}

            {onReply && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  onReply(s);
                }}
                className="-mb-2 min-h-[44px] text-[13px] font-semibold text-zinc-300 hover:text-white cursor-pointer"
              >
                {s.coach_reply ? tr('trainer:feedback.editarResposta') : tr('trainer:feedback.responder')}
              </button>
            )}

            {isExpanded && (
              <div className="mt-2.5 pt-2.5 border-t border-white/[0.06] space-y-2.5">
                {isLoading && (
                  <p className="text-[13px] text-zinc-400">{tr('trainer:feedback.aCarregarSeriesExecutadas')}</p>
                )}
                {!isLoading && sessionErr && (
                  <p className="text-[13px] text-rose-400">{sessionErr}</p>
                )}
                {!isLoading && !sessionErr && review && review.exercises.length === 0 && (
                  <p className="text-[13px] text-zinc-400">{tr('trainer:feedback.semSeriesDetalhadasRegistadas')}</p>
                )}
                {!isLoading && !sessionErr && review && review.exercises.length > 0 && (
                  <>
                    <div className="space-y-2">
                      {review.exercises.map((ex) => (
                        <div key={ex.exerciseCode} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-[14px] font-medium text-white">{exerciseName(ex.name)}</span>
                            <div className="flex items-center gap-2 text-[12px] tabular-nums">
                              {ex.prescribed && (
                                <span className="text-zinc-400">
                                  {tr('trainer:feedback.prescrito', { sets: ex.prescribed.sets, value: ex.prescribed.repsRange || 'alvo', value2: ex.prescribed.targetWeight ? tr('trainer:feedback.kg', { targetWeight: ex.prescribed.targetWeight }) : '' })}
                                </span>
                              )}
                              {ex.adherenceStatus === 'hit' && (
                                <span className="text-emerald-400 font-semibold">{tr('trainer:feedback.cumprido')}</span>
                              )}
                              {ex.adherenceStatus === 'under' && (
                                <span className="text-zinc-300 font-semibold">{tr('trainer:feedback.abaixoDoAlvo')}</span>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {ex.sets.map((set, i) => (
                              <span
                                key={`${ex.exerciseCode}-${set.setNumber}-${i}`}
                                className={`px-2 py-0.5 rounded-md border text-[12px] tabular-nums ${
                                  set.completed === false
                                    ? 'border-white/[0.05] text-zinc-500 line-through'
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
                    <p className="text-[12px] text-zinc-400 tabular-nums pt-1 border-t border-white/[0.04]">
                      <Trans i18nKey="trainer:feedback.totalC0C0Series" values={{ totalCompletedSets: review.totalCompletedSets, value: review.totalVolumeKg.toLocaleString(tr('common:localeTag')) }} components={{ c0: <strong className="text-white" />, c1: <strong className="text-white" /> }} />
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
