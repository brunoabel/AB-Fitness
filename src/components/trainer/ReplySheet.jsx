import React, { useState } from 'react';
import Sheet from '../ui/Sheet';
import { replyToAthleteSession } from '../../services/trainerService';
import { triggerHaptic } from '../../utils/audio';
import { tr } from '../../i18n/tr.js';

/** Resposta do PT ao check-in de uma sessão. O atleta vê-a no próximo treino. Usar dentro de <AnimatePresence>. */
export default function ReplySheet({ session, onClose, onSaved }) {
  const [draft, setDraft] = useState(session.coach_reply || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const clean = draft.trim();

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    const res = await replyToAthleteSession(session.id, clean).catch((err) => ({ error: err }));
    setSaving(false);
    if (res.error) {
      setError(tr('trainer:feedback.naoFoiPossivelEnviar'));
      return;
    }
    triggerHaptic(10);
    onSaved(session.id, clean);
    onClose();
  };

  return (
    <Sheet title={session.coach_reply ? tr('trainer:feedback.editarResposta') : tr('trainer:feedback.responder')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        {session.athlete_feedback && <p className="text-body text-zinc-300 text-pretty">"{session.athlete_feedback}"</p>}
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value.slice(0, 500))}
          rows={3}
          aria-label={tr('trainer:feedback.aTuaResposta')}
          placeholder={tr('trainer:feedback.escreveUmaNotaRapida')}
          className="w-full px-3.5 py-3 rounded-2xl bg-surface-2 border border-white/[0.08] text-base text-white placeholder:text-zinc-400 resize-none focus:outline-none focus:border-accent-hover"
        />
        {error && <p className="text-[13px] text-rose-400" role="alert">{error}</p>}
        <button
          type="submit"
          disabled={saving || (!clean && !session.coach_reply)}
          className="w-full min-h-[54px] rounded-full bg-primary glass-btn-primary text-app font-semibold text-body cursor-pointer disabled:opacity-50"
        >
          {saving ? tr('trainer:feedback.aEnviar') : tr('trainer:feedback.enviarResposta')}
        </button>
      </form>
    </Sheet>
  );
}
