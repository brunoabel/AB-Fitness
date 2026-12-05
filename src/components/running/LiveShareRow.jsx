import React, { useState } from 'react';
import { Loader2, Radio } from 'lucide-react';
import { useAuth } from '../../context';
import { triggerHaptic } from '../../utils/audio';
import { readLiveShare, startLiveShare, stopLiveShare, liveShareUrl } from '../../services/liveShareService';

/**
 * Localização ao vivo por segurança (grátis). Cria um link para enviar a até 3 contactos; quem o recebe vê a
 * última posição enquanto a corrida está ativa. O link fecha sozinho no fim da corrida ou ao fim de 6 h.
 */
export default function LiveShareRow() {
  const { user, isGuest } = useAuth();
  const [share, setShare] = useState(() => readLiveShare());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  if (!user || isGuest) return null;

  const send = async (url) => {
    const text = 'Estou a correr. Segue a minha localização ao vivo durante a corrida:';
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: 'AB Fitness ao vivo', text, url });
        return 'Link partilhado.';
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      return 'Link copiado. Envia-o a quem quiseres, até 3 contactos.';
    } catch {
      return 'Link pronto. Toca em Enviar link para o partilhar.';
    }
  };

  const start = async () => {
    triggerHaptic(10);
    setBusy(true);
    setMessage('');
    const res = await startLiveShare((user.user_metadata?.full_name || '').split(' ')[0]);
    setBusy(false);
    if (res.error) {
      setMessage('Não foi possível criar o link agora. A corrida funciona na mesma.');
      return;
    }
    setShare(res.share);
    setMessage(await send(res.url));
  };

  const stop = async () => {
    triggerHaptic(8);
    await stopLiveShare();
    setShare(null);
    setMessage('Partilha terminada.');
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-xs font-semibold text-zinc-300 min-w-0">
          <Radio className={`w-4 h-4 shrink-0 ${share ? 'text-emerald-400' : 'text-zinc-400'}`} strokeWidth={1.75} aria-hidden="true" />
          {share ? 'Localização ao vivo ativa' : 'Localização ao vivo por segurança'}
        </span>
        {share ? (
          <span className="flex items-center shrink-0">
            <button type="button" onClick={async () => setMessage(await send(liveShareUrl(share.token)))} className="min-h-[44px] px-2 text-xs font-semibold text-white cursor-pointer">
              Enviar link
            </button>
            <button type="button" onClick={stop} className="min-h-[44px] px-2 text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer">
              Parar
            </button>
          </span>
        ) : (
          <button type="button" onClick={start} disabled={busy} className="min-h-[44px] px-3 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0">
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
            Partilhar
          </button>
        )}
      </div>
      {message && <p role="status" className="text-[11px] text-zinc-400">{message}</p>}
    </div>
  );
}
