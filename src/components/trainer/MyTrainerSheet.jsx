import React, { useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { ChevronRight } from 'lucide-react';
import { unlinkMyTrainer } from '../../services/trainerService';
import Sheet from '../ui/Sheet';
import ConfirmSheet from '../ui/ConfirmSheet';
import { friendlyError } from '../ui/friendlyError';
import { triggerHaptic } from '../../utils/audio';
import { currentLocale, tr } from '../../i18n/tr.js';
import { formatScheduledDays } from './trainerAnalytics';
import { formatBlockBadge } from './trainerPeriodization';
import { normalizeHabitTargets } from './trainerBillingAndHabits';
import { isOverdueCharge } from './athleteTrainer';
import AnamnesisFormSheet from './AnamnesisFormSheet';
import PixChargeCard from './PixChargeCard';
import SectionError from './SectionError';
import TrainerChatSheet from './TrainerChatSheet';
import { VerifiedTrainerBadge } from './TrainerCredentialCard';

const ROW = 'w-full min-h-[52px] flex items-center gap-3 text-left text-body cursor-pointer disabled:opacity-50';

function Section({ title, failed, busy, onRetry, children }) {
  return (
    <section className="py-4 border-t border-white/[0.06]">
      <h3 className="text-[13px] text-zinc-400">{title}</h3>
      {failed ? <SectionError className="mt-1" message={tr('home:myTrainer.naoFoiPossivelCarregar')} busy={busy} onRetry={onRetry} /> : children}
    </section>
  );
}

const habitRows = (habits) => {
  const h = normalizeHabitTargets(habits || {});
  const num = (v) => v.toLocaleString(currentLocale(), { maximumFractionDigits: 1 });
  return [
    h.water_ml != null && [tr('home:myTrainer.agua'), tr('home:myTrainer.aguaValor', { value: num(h.water_ml / 1000) })],
    h.steps_daily != null && [tr('home:myTrainer.passos'), tr('home:myTrainer.passosValor', { value: num(h.steps_daily) })],
    h.runs_weekly != null && [tr('home:myTrainer.corridas'), tr('home:myTrainer.corridasValor', { value: num(h.runs_weekly) })],
    h.sleep_hours != null && [tr('home:myTrainer.sono'), tr('home:myTrainer.sonoValor', { value: num(h.sleep_hours) })]
  ].filter(Boolean);
};

/**
 * Folha "O meu treinador": mensagens, treinos, pagamentos, questionário, metas e desligar. As secções sem nada para
 * mostrar não aparecem; as que falharam dizem-no e deixam tentar outra vez. Usar dentro de <AnimatePresence>.
 */
export default function MyTrainerSheet({ userId, mine, onStartProgram, onUseOtherCode, onUnlinked, onClose }) {
  const { trainer, programs, reply, form, habits, charges, unread, errors, loading, reload } = mine;
  const [chatOpen, setChatOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formSent, setFormSent] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const [unlinkError, setUnlinkError] = useState('');
  const targets = habitRows(habits);
  const name = trainer?.full_name || tr('home:myTrainer.oTeuTreinador');

  // Abrir a folha mostra a resposta do PT: deixa de contar como novidade na home
  useEffect(() => {
    mine.markReplySeen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reply?.id, reply?.coach_replied_at]);

  const unlink = async () => {
    setConfirming(false);
    setUnlinking(true);
    setUnlinkError('');
    const { error } = await unlinkMyTrainer(userId);
    setUnlinking(false);
    if (error) {
      setUnlinkError(friendlyError(error));
      return;
    }
    triggerHaptic(12);
    onUnlinked();
  };

  const paymentsSection = (charges.length > 0 || errors.charges) && (
    <Section key="payments" title={tr('home:myTrainer.pagamentos')} failed={errors.charges} busy={loading} onRetry={reload}>
      <div className="divide-y divide-white/[0.06]">
        {charges.map((c, i) => (
          <PixChargeCard key={c.id} charge={c} primary={i === 0} onReported={mine.markChargeReported} />
        ))}
      </div>
    </Section>
  );
  const overdue = charges.some((c) => isOverdueCharge(c));

  return (
    <>
    <Sheet title={tr('home:myTrainer.oMeuTreinador')} onClose={() => !confirming && !chatOpen && !formOpen && onClose()}>
      <div className="pb-4 flex items-center gap-2 flex-wrap">
        <p className="text-body font-semibold text-white">{name}</p>
        <VerifiedTrainerBadge trainerId={trainer?.trainer_id} />
      </div>

      {overdue && paymentsSection}

      {(form || formSent || errors.form) && (
        <Section title={tr('home:myTrainer.questionario')} failed={errors.form} busy={loading} onRetry={reload}>
          {formSent ? (
            <p role="status" className="mt-1 text-body text-emerald-400">{tr('home:myTrainer.questionarioEnviado')}</p>
          ) : (
            <button type="button" onClick={() => setFormOpen(true)} className={`${ROW} text-white`}>
              <span className="min-w-0 flex-1">{tr('home:myTrainer.responderQuestionario')}</span>
              <span className="text-[13px] text-zinc-400 shrink-0">{tr('home:myTrainer.doisMinutos')}</span>
              <ChevronRight className="w-5 h-5 text-zinc-400 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </Section>
      )}

      <Section title={tr('home:myTrainer.mensagens')}>
        {(errors.unread || errors.reply) && <SectionError className="mt-1" message={tr('home:myTrainer.falhaNovidades')} busy={loading} onRetry={reload} />}
        {reply?.coach_reply && (
          <p className="mt-1 text-body text-white text-pretty">
            {reply.workout_title && <span className="block text-[13px] text-zinc-400">{tr('home:myTrainer.sobreOTreino', { title: reply.workout_title })}</span>}
            "{reply.coach_reply}"
          </p>
        )}
        <button type="button" onClick={() => setChatOpen(true)} className={`${ROW} text-white`}>
          <span className="min-w-0 flex-1">{tr('home:myTrainer.abrirConversa')}</span>
          {unread > 0 && <span className="text-[13px] font-semibold text-pro tabular-nums shrink-0">{tr('home:myTrainer.porLer', { count: unread })}</span>}
          <ChevronRight className="w-5 h-5 text-zinc-400 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </Section>

      <Section title={tr('home:myTrainer.treinos')} failed={errors.programs && programs.length === 0} busy={loading} onRetry={reload}>
        {errors.programs && programs.length > 0 && <SectionError className="mt-1" message={tr('home:myTrainer.podemEstarDesatualizados')} busy={loading} onRetry={reload} />}
        {programs.length === 0 ? (
          <p className="mt-1 text-body text-zinc-300">{tr('home:myTrainer.aindaSemTreinos')}</p>
        ) : (
          <ul className="divide-y divide-white/[0.06]">
            {programs.map((p) => (
              <li key={p.id} className="py-2 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-body font-medium text-white truncate">{p.title}</p>
                  <p className="text-[13px] text-zinc-400 tabular-nums">
                    {[formatScheduledDays(p.scheduled_days) || tr('home:myTrainer.semDiaMarcado'), formatBlockBadge(p)].filter(Boolean).join(', ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(10);
                    onStartProgram(p);
                  }}
                  aria-label={tr('home:myTrainer.comecarTreino', { title: p.title })}
                  className="min-h-[44px] px-4 rounded-full glass-btn text-white text-[14px] font-semibold cursor-pointer shrink-0"
                >
                  {tr('home:myTrainer.comecar')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {!overdue && paymentsSection}

      {(targets.length > 0 || errors.habits) && (
        <Section title={tr('home:myTrainer.metas')} failed={errors.habits} busy={loading} onRetry={reload}>
          <dl className="mt-1 space-y-1.5">
            {targets.map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-3 text-body">
                <dt className="text-zinc-300">{label}</dt>
                <dd className="text-white tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}

      <div className="pt-2 border-t border-white/[0.06] divide-y divide-white/[0.06]">
        <button type="button" onClick={onUseOtherCode} className={`${ROW} text-white`}>{tr('home:myTrainer.mudarDeTreinador')}</button>
        <button type="button" onClick={() => setConfirming(true)} disabled={unlinking} className={`${ROW} text-rose-400`}>
          {unlinking ? tr('home:myTrainer.aDesligar') : tr('home:myTrainer.desligar')}
        </button>
      </div>
      {unlinkError && <p role="alert" className="pt-1 text-[14px] text-rose-400">{unlinkError}</p>}
    </Sheet>

      <AnimatePresence>
        {confirming && (
          <ConfirmSheet
            key="unlink"
            title={tr('home:myTrainer.desligarDe', { name })}
            message={tr('home:myTrainer.desligarDetalhe')}
            confirmLabel={tr('home:myTrainer.desligar')}
            onConfirm={unlink}
            onCancel={() => setConfirming(false)}
          />
        )}
      </AnimatePresence>
      {chatOpen && (
        <TrainerChatSheet trainerId={trainer.trainer_id} athleteId={userId} currentUserId={userId} peerName={name} peerAvatarUrl={trainer?.avatar_url} onClose={() => setChatOpen(false)} onRead={mine.markRead} />
      )}
      {formOpen && (
        <AnamnesisFormSheet
          userId={userId}
          trainerName={trainer?.full_name || ''}
          extraQuestions={Array.isArray(form?.extra_questions) ? form.extra_questions : []}
          onClose={() => setFormOpen(false)}
          onSubmitted={() => {
            setFormOpen(false);
            setFormSent(true);
            mine.markFormSent();
          }}
        />
      )}
    </>
  );
}
