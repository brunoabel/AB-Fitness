import React, { useState } from 'react';
import { Trans } from 'react-i18next';
import { motion } from 'motion/react';
import { TriangleAlert } from 'lucide-react';
import { Sheet } from '../social/ui';
import { useAuth } from '../../context';
import { deleteMyAccount } from '../../services/accountService';
import { appleAuthorizationCode, isAuthCanceled, usesAppleSignIn } from '../../platform/socialAuth';
import { triggerHaptic } from '../../utils/audio';
import { isNativeApp } from '../../platform/native.js';
import { friendlyError } from '../ui/friendlyError';
import { tr } from '../../i18n/tr.js';

// Palavra de confirmação no idioma da app (ELIMINAR, EXCLUIR, DELETE)
const confirmWord = () => tr('profile:deleteAccount.word');
const ERASED_BASE = [
  tr('profile:deleteAccount.contaPerfilDeAtleta'),
  'Treinos, cargas, recordes e planos',
  tr('profile:deleteAccount.dadosDeSaudePeso'),
  'Corridas e percursos GPS',
  'Amizades e atividade partilhada'
];

/** Direito ao apagamento: confirmação por palavra, eliminação imediata e irreversível no servidor e no aparelho. */
export default function DeleteAccountSheet({ onClose }) {
  const { user, signOut } = useAuth();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ready = typed.trim().toUpperCase() === confirmWord() && !busy;
  const erasedItems = [
    ...ERASED_BASE,
    ...(isNativeApp() ? [] : [tr('profile:deleteAccount.subscricaoPagaNoSite')]),
    ...(isNativeApp() && usesAppleSignIn(user) ? [tr('profile:deleteAccount.ligacaoATuaConta')] : []),
    'Dados guardados neste aparelho'
  ];

  const confirm = async () => {
    if (!ready) return;
    triggerHaptic(20);
    setBusy(true);
    setError('');
    try {
      // Conta da Apple na app iOS: a Apple confirma uma vez e o servidor revoga o acesso antes de apagar
      let appleCode = '';
      if (isNativeApp() && usesAppleSignIn(user)) {
        try {
          appleCode = await appleAuthorizationCode();
        } catch (err) {
          setBusy(false);
          if (!isAuthCanceled(err)) setError(tr('profile:deleteAccount.naoFoiPossivelConfirmar'));
          return;
        }
      }
      const res = await deleteMyAccount(user?.id, { appleAuthorizationCode: appleCode });
      if (!res.ok) {
        setBusy(false);
        setError(friendlyError(res.error, tr('profile:deleteAccount.naoFoiPossivelEliminar')));
        return;
      }
      try {
        await signOut({ accountDeleted: true });
      } catch { /* a conta já não existe; a sessão local é limpa abaixo */ }
      window.location.replace('/');
    } catch (err) {
      setBusy(false);
      setError(friendlyError(err, tr('profile:deleteAccount.naoFoiPossivelEliminar')));
    }
  };

  return (
    <Sheet
      title={tr('profile:deleteAccount.eliminarConta')}
      onClose={busy ? () => {} : onClose}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="min-h-[48px] rounded-2xl bg-surface-2 border border-white/[0.1] text-[14px] font-bold text-white cursor-pointer disabled:opacity-50">
            {tr('profile:deleteAccount.cancelar')}
          </button>
          <motion.button
            type="button"
            whileTap={ready ? { scale: 0.96 } : undefined}
            onClick={confirm}
            disabled={!ready}
            className="min-h-[48px] rounded-2xl bg-red-400 text-app text-[14px] font-bold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
          >
            {busy ? tr('profile:deleteAccount.aEliminar') : tr('profile:deleteAccount.eliminarParaSempre')}
          </motion.button>
        </div>
      }
    >
      <div className="flex items-start gap-3 rounded-2xl border border-red-400/25 bg-red-400/[0.06] p-4">
        <TriangleAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden />
        <p className="text-[14px] leading-relaxed text-zinc-200">
          <Trans i18nKey="profile:deleteAccount.estaAcaoEC0" components={{ c0: <strong className="text-white" /> }} />
        </p>
      </div>

      <p className="mt-5 text-[13px] text-zinc-400">{tr('profile:deleteAccount.vaiSerEliminado')}</p>
      <ul className="mt-2 space-y-2">
        {erasedItems.map((t) => (
          <li key={t} className="relative pl-5 text-[14px] text-zinc-200 before:absolute before:left-0 before:top-[0.6em] before:w-1.5 before:h-1.5 before:rounded-full before:bg-white/40">{t}</li>
        ))}
      </ul>

      <p className="mt-4 rounded-xl border border-white/[0.08] bg-surface-2 p-3 text-[13px] leading-relaxed text-zinc-300">
        {tr('profile:deleteAccount.seSubscrevestePelaApp')}
      </p>

      <label htmlFor="delete-confirm" className="mt-6 block text-[14px] text-zinc-200">
        <Trans i18nKey="profile:deleteAccount.paraConfirmarEscreveC0" values={{ wORD: confirmWord() }} components={{ c0: <strong className="text-white tracking-wide" /> }} />
      </label>
      <input
        id="delete-confirm"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        disabled={busy}
        className="mt-2 w-full min-h-[48px] px-4 rounded-xl bg-app border border-white/[0.15] text-white text-[16px] tracking-wide focus:outline-none focus:border-white"
      />
      {error && <p role="alert" className="mt-3 text-[13px] text-red-400">{error}</p>}
    </Sheet>
  );
}
