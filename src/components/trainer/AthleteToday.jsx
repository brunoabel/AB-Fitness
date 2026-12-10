import React from 'react';
import { localDateKey } from '../../utils/dateKey';
import SectionError from './SectionError';
import { getAthletePriority } from './trainerAnalytics';
import { tr } from '../../i18n/tr.js';

const TONE = { danger: 'text-rose-400', warning: 'text-amber-300' };
const readinessLabel = (status) => {
  if (status === 'peak') return tr('trainer:workspace.prontoParaCarga');
  if (status === 'recovery') return tr('trainer:workspace.precisaDeRecuperar');
  return tr('trainer:workspace.moderado');
};

/** Bloco "Hoje" da ficha: porque é que este atleta está aqui, como se sente e a próxima ação (o único CTA branco). */
export default function AthleteToday({ athlete, feedback, readiness, injuries, injuriesFailed, onRetry, activeProgram, onPrescribe, onEdit, onReply, onMessage, onOpenPayments }) {
  const priority = getAthletePriority(athlete);
  const painSession = athlete?.last_pain_flag ? feedback.find((s) => s.pain_flag) : null;
  const checkin = readiness.find((r) => r.checkin_date === localDateKey(new Date()));

  let secondary = null;
  if (painSession) secondary = { label: painSession.coach_reply ? tr('trainer:feedback.editarResposta') : tr('trainer:feedback.responder'), run: () => onReply(painSession) };
  else if (priority.kind === 'billing') secondary = { label: tr('trainer:workspace.verPagamentos'), run: onOpenPayments };
  else if (priority.kind === 'inactive') secondary = { label: tr('trainer:roster.mensagem'), run: onMessage };

  return (
    <section aria-label={tr('trainer:workspace.hoje')} className="px-4 sm:px-6 pt-5 pb-5">
      <h2 className={`font-heading text-title-xl font-bold text-balance ${TONE[priority.tone] || 'text-white'}`}>{priority.reason}</h2>
      {painSession?.athlete_feedback && <p className="mt-2 text-body text-white text-pretty">"{painSession.athlete_feedback}"</p>}
      <dl className="mt-3 space-y-1 text-[13px]">
        {injuries.length > 0 && (
          <div className="flex gap-1.5">
            <dt className="text-zinc-400 shrink-0">{tr('trainer:workspace.lesoes')}</dt>
            <dd className="text-white">{injuries.join(', ')}</dd>
          </div>
        )}
        <div className="flex gap-1.5">
          <dt className="text-zinc-400 shrink-0">{tr('trainer:workspace.checkInDeHoje')}</dt>
          <dd className="text-white">{checkin ? readinessLabel(checkin.status) : tr('trainer:workspace.aindaSemCheckIn')}</dd>
        </div>
      </dl>
      {injuriesFailed && <SectionError message={tr('trainer:common.falhaFicha')} onRetry={onRetry} className="mt-2" />}
      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={activeProgram ? onEdit : onPrescribe}
          className="flex-1 min-h-[54px] px-4 rounded-full bg-primary hover:bg-primary-hover glass-btn-primary text-app font-semibold text-body cursor-pointer"
        >
          {activeProgram ? tr('trainer:workspace.editarTreino') : tr('trainer:workspace.prescreverTreino')}
        </button>
        {secondary && (
          <button type="button" onClick={secondary.run} className="min-h-[54px] px-5 rounded-full glass-btn text-white font-semibold text-body cursor-pointer shrink-0">
            {secondary.label}
          </button>
        )}
      </div>
    </section>
  );
}
