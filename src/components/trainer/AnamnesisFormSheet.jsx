import React, { useState } from 'react';
import { useOverlay } from '../../hooks/useOverlay';
import { useScreenDialog } from '../../hooks/useScreenDialog';
import { X, ShieldAlert, Check } from 'lucide-react';
import { PARQ_QUESTIONS, HISTORY_QUESTIONS, parqNeedsClearance } from '../../data/anamnesisQuestions';
import { submitAnamnesis } from '../../services/assessmentService';
import { triggerHaptic } from '../../utils/audio';
import { tr } from '../../i18n/tr.js';
import { friendlyError } from '../ui/friendlyError';

const inputClass =
  'w-full min-h-[44px] px-3 rounded-xl bg-black/40 border border-white/[0.08] text-base text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35';

function YesNo({ value, onChange, label }) {
  return (
    <div className="flex gap-2 shrink-0" role="radiogroup" aria-label={label}>
      {[
        { v: true, t: tr('common:words.sim') },
        { v: false, t: tr('common:words.nao') }
      ].map((opt) => (
        <button
          key={opt.t}
          type="button"
          role="radio"
          aria-checked={value === opt.v}
          onClick={() => { triggerHaptic(6); onChange(opt.v); }}
          className={`min-w-[64px] min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold cursor-pointer transition-colors ${
            value === opt.v
              ? 'bg-accent/70 text-white border-accent-hover'
              : 'bg-black/30 text-zinc-400 border-white/[0.08] hover:text-white'
          }`}
        >
          {opt.t}
        </button>
      ))}
    </div>
  );
}

/** Formulário de anamnese que o atleta preenche a pedido do PT (questionário padrão + perguntas extra do PT). */
export default function AnamnesisFormSheet({ userId, trainerName = '', extraQuestions = [], onClose, onSubmitted }) {
  useOverlay(onClose);
  const dialogRef = useScreenDialog(onClose);
  const [answers, setAnswers] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (id, v) => setAnswers((prev) => ({ ...prev, [id]: v }));
  const parqDone = PARQ_QUESTIONS.every((q) => answers[q.id] === true || answers[q.id] === false);
  const needsClearance = parqNeedsClearance(answers);

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!parqDone) {
      setError(tr('trainer:anamnesis.respondaATodasAs'));
      return;
    }
    setSaving(true);
    setError('');
    const res = await submitAnamnesis(userId, answers, extraQuestions);
    setSaving(false);
    if (res.error) {
      setError(friendlyError(res.error));
      return;
    }
    triggerHaptic([12, 40, 12]);
    onSubmitted?.(res.data);
  };

  return (
    <div ref={dialogRef} tabIndex={-1} className="fixed inset-0 z-[100] bg-app flex flex-col outline-none" role="dialog" aria-modal="true" aria-label={tr('trainer:anamnesis.anamnese')}>
      <header className="shrink-0 border-b border-white/[0.08] pt-[max(env(safe-area-inset-top,0px),12px)] bg-surface/95 backdrop-blur-md">
        <div className="max-w-xl mx-auto px-5 pt-2 pb-3 flex items-center justify-between">
          <div className="min-w-0">
            <h2 className="font-heading text-section font-semibold text-white">{tr('trainer:anamnesis.anamnese')}</h2>
            <p className="text-[13px] leading-[18px] text-zinc-400 text-pretty">
              {tr('trainer:anamnesis.soOTreinadorVe', { value: trainerName ? tr('trainer:anamnesis.pedidaPor', { trainerName: trainerName }) : tr('trainer:anamnesis.pedidaPeloSeuTreinador') })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('trainer:anamnesis.fecharAnamnese')}
            className="w-11 h-11 -mr-2 shrink-0 rounded-xl flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>
      </header>

      <form onSubmit={submit} className="flex-1 overflow-y-auto">
        <div className="max-w-xl mx-auto px-5 py-5 space-y-7 pb-[max(env(safe-area-inset-bottom,0px),24px)]">
          <section className="space-y-3">
            <h3 className="text-[13px] font-semibold text-zinc-300">{tr('trainer:anamnesis.prontidaoParaAtividadeFisica')}</h3>
            {PARQ_QUESTIONS.map((q) => (
              <div key={q.id} className="flex items-start justify-between gap-3 py-2 border-b border-white/[0.06]">
                <p className="text-[14px] text-zinc-200 leading-snug">{q.text}</p>
                <YesNo label={q.text} value={answers[q.id]} onChange={(v) => set(q.id, v)} />
              </div>
            ))}
            {needsClearance && (
              <p className="border-l-2 border-white/40 pl-3.5 py-1 text-[12px] text-zinc-200 flex gap-2">
                <ShieldAlert className="w-4 h-4 text-white shrink-0 mt-0.5" strokeWidth={1.75} />
                {tr('trainer:anamnesis.respondeuSimAUma')}
              </p>
            )}
          </section>

          <section className="space-y-4">
            <h3 className="text-[13px] font-semibold text-zinc-300">{tr('trainer:anamnesis.historicoERotina')}</h3>
            {HISTORY_QUESTIONS.map((q) => (
              <label key={q.id} className="block space-y-1.5">
                <span className="text-[13px] text-zinc-300">{q.text}</span>
                {q.type === 'yesno' ? (
                  <YesNo label={q.text} value={answers[q.id]} onChange={(v) => set(q.id, v)} />
                ) : q.type === 'scale' ? (
                  <div className="flex gap-2">
                    {Array.from({ length: q.max - q.min + 1 }, (_, i) => q.min + i).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => set(q.id, n)}
                        aria-pressed={answers[q.id] === n}
                        className={`w-11 h-11 rounded-xl border text-[14px] font-semibold tabular-nums cursor-pointer ${
                          answers[q.id] === n ? 'bg-accent/70 text-white border-accent-hover' : 'bg-black/30 text-zinc-400 border-white/[0.08]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                ) : q.type === 'number' ? (
                  <input
                    type="text"
                    inputMode="decimal"
                    value={answers[q.id] ?? ''}
                    onChange={(e) => set(q.id, e.target.value)}
                    className={`${inputClass} max-w-[120px] tabular-nums`}
                  />
                ) : (
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={answers[q.id] ?? ''}
                    onChange={(e) => set(q.id, e.target.value)}
                    className={`${inputClass} py-2.5 resize-none`}
                  />
                )}
              </label>
            ))}
          </section>

          {extraQuestions.length > 0 && (
            <section className="space-y-4">
              <h3 className="text-[13px] font-semibold text-zinc-300">{tr('trainer:anamnesis.perguntasDoTreinador')}</h3>
              {extraQuestions.map((q, i) => (
                <label key={`${i}-${q}`} className="block space-y-1.5">
                  <span className="text-[13px] text-zinc-300">{q}</span>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={answers[`extra_${i}`] ?? ''}
                    onChange={(e) => set(`extra_${i}`, e.target.value)}
                    className={`${inputClass} py-2.5 resize-none`}
                  />
                </label>
              ))}
            </section>
          )}

          {error && <p className="text-[13px] text-rose-300" role="alert">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[54px] rounded-full bg-primary text-app font-semibold text-[15px] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Check className="w-4 h-4" strokeWidth={2.25} />
            {saving ? tr('trainer:anamnesis.aEnviar') : tr('trainer:anamnesis.enviarAoTreinador')}
          </button>
        </div>
      </form>
    </div>
  );
}
