import React, { useState } from 'react';
import { Check, Flag, ShieldOff } from 'lucide-react';
import { Sheet } from './ui';
import { REPORT_REASONS, blockUser, reportContent } from '../../services/moderationService';
import { triggerHaptic } from '../../utils/audio';
import { friendlyError } from '../ui/friendlyError';
import { tr } from '../../i18n/tr.js';

/**
 * Denunciar conteúdo ou bloquear uma pessoa (App Store Review Guideline 1.2). Usar dentro de <AnimatePresence>.
 * `target`: { type: 'post'|'profile'|'message', id, userId, name, friendshipId? }
 * `onBlocked(userId)`: depois de bloquear (o chamador recarrega o feed e fecha o que for preciso).
 */
export default function ModerationSheet({ currentUserId, target, onClose, onBlocked }) {
  const [mode, setMode] = useState('menu'); // 'menu' | 'report' | 'block' | 'reported'
  const [reason, setReason] = useState(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const name = target?.name || tr('social:moderation.esteAtleta');
  const what = target?.type === 'post' ? tr('social:moderation.publicacao') : target?.type === 'message' ? tr('social:moderation.mensagem') : tr('social:moderation.perfil');

  const sendReport = async () => {
    if (!reason || busy) return;
    triggerHaptic(12);
    setBusy(true);
    setError('');
    try {
      const { error: err } = await reportContent(currentUserId, target, reason, details);
      if (err) setError(friendlyError(err, tr('social:moderation.naoFoiPossivelEnviar')));
      else setMode('reported');
    } catch (err) {
      setError(friendlyError(err, tr('social:moderation.naoFoiPossivelEnviar')));
    } finally {
      setBusy(false);
    }
  };

  const confirmBlock = async () => {
    if (busy) return;
    triggerHaptic([12, 40, 12]);
    setBusy(true);
    setError('');
    try {
      const { error: err } = await blockUser(currentUserId, target.userId, { friendshipId: target.friendshipId || null });
      if (err) {
        setError(friendlyError(err, tr('social:moderation.naoFoiPossivelBloquear')));
        return;
      }
      onBlocked?.(target.userId);
      onClose();
    } catch (err) {
      setError(friendlyError(err, tr('social:moderation.naoFoiPossivelBloquear')));
    } finally {
      setBusy(false);
    }
  };

  const title = mode === 'report' ? tr('social:moderation.denunciarTitulo', { what }) : mode === 'block' ? tr('social:moderation.bloquearTitulo', { name }) : mode === 'reported' ? tr('social:moderation.denunciaEnviada') : name;

  return (
    <Sheet title={title} onClose={onClose}>
      <div className="space-y-4 pt-1 pb-2">
        {mode === 'menu' && (
          <ul className="rounded-2xl bg-surface-2 border border-white/[0.08] overflow-hidden divide-y divide-white/[0.06]">
            <li>
              <button type="button" onClick={() => setMode('report')} className="w-full min-h-[52px] px-4 flex items-center gap-3 text-left cursor-pointer active:bg-white/[0.05]">
                <Flag className="w-[18px] h-[18px] text-zinc-300" strokeWidth={1.75} aria-hidden="true" />
                <span className="text-[15px] text-white">{tr('social:moderation.denunciar', { what })}</span>
              </button>
            </li>
            <li>
              <button type="button" onClick={() => setMode('block')} className="w-full min-h-[52px] px-4 flex items-center gap-3 text-left cursor-pointer active:bg-white/[0.05]">
                <ShieldOff className="w-[18px] h-[18px] text-rose-400" strokeWidth={1.75} aria-hidden="true" />
                <span className="text-[15px] text-rose-400">{tr('social:moderation.bloquear', { name })}</span>
              </button>
            </li>
          </ul>
        )}

        {mode === 'report' && (
          <>
            <p className="text-sm text-zinc-400">{tr('social:moderation.aDenunciaEAnonima', { name })}</p>
            <div role="radiogroup" aria-label={tr('social:moderation.motivo')} className="rounded-2xl bg-surface-2 border border-white/[0.08] overflow-hidden divide-y divide-white/[0.06]">
              {REPORT_REASONS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="radio"
                  aria-checked={reason === r.id}
                  onClick={() => setReason(r.id)}
                  className="w-full min-h-[48px] px-4 flex items-center justify-between gap-3 text-left cursor-pointer active:bg-white/[0.05]"
                >
                  <span className="text-[15px] text-white">{r.label}</span>
                  {reason === r.id && <Check className="w-4 h-4 text-white" strokeWidth={2.2} aria-hidden="true" />}
                </button>
              ))}
            </div>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value.slice(0, 500))}
              rows={3}
              placeholder={tr('social:moderation.detalhesOpcional')}
              className="w-full rounded-2xl bg-surface-2 border border-white/[0.08] px-4 py-3 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-accent-hover"
            />
            <button
              type="button"
              disabled={!reason || busy}
              onClick={sendReport}
              className="w-full min-h-[50px] rounded-full bg-primary text-app font-semibold text-sm cursor-pointer disabled:opacity-40"
            >
              {busy ? tr('social:moderation.aEnviar') : tr('social:moderation.enviarDenuncia')}
            </button>
          </>
        )}

        {mode === 'block' && (
          <>
            <p className="text-sm text-zinc-300 leading-relaxed">
              {tr('social:moderation.deixaDeSerTeu', { name })}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={confirmBlock}
              className="w-full min-h-[50px] rounded-full bg-rose-500/20 border border-rose-400/35 text-rose-300 font-semibold text-sm cursor-pointer disabled:opacity-40"
            >
              {busy ? tr('social:moderation.aBloquear') : tr('social:moderation.bloquear', { name: name })}
            </button>
          </>
        )}

        {mode === 'reported' && (
          <>
            <p className="text-sm text-zinc-300 leading-relaxed">{tr('social:moderation.obrigadoVamosReverEsta', { name })}</p>
            <button type="button" onClick={() => setMode('block')} className="w-full min-h-[48px] rounded-full border border-white/[0.12] text-white text-sm font-semibold cursor-pointer">
              {tr('social:moderation.bloquear', { name })}
            </button>
          </>
        )}

        {error && <p role="alert" className="text-[13px] text-rose-300">{error}</p>}
      </div>
    </Sheet>
  );
}
