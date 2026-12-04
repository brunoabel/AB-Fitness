import React, { useState } from 'react';
import { Loader2, Lock } from 'lucide-react';
import { ModalBackdrop, ModalPanel } from './ui/Modal';
import { friendlyError } from './ui/friendlyError';
import { useAuth } from '../context';
import { triggerHaptic } from '../utils/audio';

/**
 * Definir nova palavra-passe depois de abrir o link "Repor palavra-passe" do e-mail.
 * Montado pelo AuthProvider quando o Supabase sinaliza PASSWORD_RECOVERY (ou o link traz type=recovery).
 */
export default function PasswordRecoverySheet() {
  const { updatePassword, cancelPasswordRecovery } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('A palavra-passe precisa de pelo menos 8 caracteres.');
      return;
    }
    if (password !== confirm) {
      setError('As palavras-passe não coincidem.');
      return;
    }
    triggerHaptic(12);
    setBusy(true);
    try {
      await updatePassword(password);
      setDone(true);
    } catch (err) {
      setError(friendlyError(err, 'Não foi possível guardar a nova palavra-passe. Pede um novo link.'));
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'w-full pl-10 pr-4 py-3 bg-app text-white rounded-2xl border border-white/[0.08] focus:outline-none focus:border-accent-hover text-base sm:text-sm placeholder:text-zinc-500';

  return (
    <ModalBackdrop className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
      <ModalPanel
        className="w-full sm:max-w-md bg-surface border border-white/[0.08] rounded-t-3xl sm:rounded-3xl max-h-[calc(100dvh-env(safe-area-inset-top,0px)-16px)] overflow-y-auto p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-5"
        onClick={(e) => e.stopPropagation()}
        swipeToDismiss={false}
        ariaLabel="Definir nova palavra-passe"
      >
        {done ? (
          <div className="space-y-4">
            <h2 className="font-heading text-lg font-bold text-white">Palavra-passe atualizada</h2>
            <p className="text-sm text-zinc-400">Já podes usar a nova palavra-passe para entrar no site e na app.</p>
            <button
              type="button"
              onClick={cancelPasswordRecovery}
              className="w-full min-h-[48px] rounded-full bg-primary text-app font-bold text-sm cursor-pointer"
            >
              Continuar
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1">
              <h2 className="font-heading text-lg font-bold text-white">Nova palavra-passe</h2>
              <p className="text-sm text-zinc-400">Escolhe uma palavra-passe com pelo menos 8 caracteres.</p>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" aria-hidden="true" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nova palavra-passe"
                autoComplete="new-password"
                minLength={8}
                className={inputClass}
                aria-label="Nova palavra-passe"
              />
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" aria-hidden="true" />
              <input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Repetir palavra-passe"
                autoComplete="new-password"
                minLength={8}
                className={inputClass}
                aria-label="Repetir palavra-passe"
              />
            </div>
            {error && (
              <p role="alert" className="text-[12px] text-zinc-300 bg-surface-2 border-l-2 border-accent-hover rounded-r-lg px-3 py-2">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[48px] rounded-full bg-primary text-app font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Guardar palavra-passe
            </button>
            <button
              type="button"
              onClick={cancelPasswordRecovery}
              className="w-full min-h-[44px] text-[13px] text-zinc-400 hover:text-white cursor-pointer"
            >
              Agora não
            </button>
          </form>
        )}
      </ModalPanel>
    </ModalBackdrop>
  );
}
