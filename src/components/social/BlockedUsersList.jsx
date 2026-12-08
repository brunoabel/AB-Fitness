import React, { useEffect, useState } from 'react';
import { Avatar } from './ui';
import { listMyBlocks, unblockUser } from '../../services/moderationService';
import { triggerHaptic } from '../../utils/audio';
import { friendlyError } from '../ui/friendlyError';
import { tr } from '../../i18n/tr.js';

/** "Pessoas bloqueadas" com Desbloquear (a folha de moderação promete "Podes desbloquear mais tarde"). */
export default function BlockedUsersList({ userId }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let alive = true;
    listMyBlocks()
      .then(({ data, error: err }) => {
        if (!alive) return;
        setItems(data || []);
        setError(err ? friendlyError(err, tr('social:blocked.naoFoiPossivelCarregar')) : '');
      })
      .catch((err) => {
        if (!alive) return;
        setItems([]);
        setError(friendlyError(err, tr('social:blocked.naoFoiPossivelCarregar')));
      });
    return () => {
      alive = false;
    };
  }, [userId]);

  const unblock = async (blockedId) => {
    triggerHaptic(10);
    setBusyId(blockedId);
    setError('');
    const { error: err } = await unblockUser(userId, blockedId);
    setBusyId(null);
    if (err) {
      setError(friendlyError(err, tr('social:blocked.naoFoiPossivelDesbloquear')));
      return;
    }
    setItems((list) => (list || []).filter((b) => b.blocked_id !== blockedId));
  };

  if (items === null) return null;

  return (
    <div>
      <span className="block mb-2 text-[12px] font-medium uppercase tracking-[0.1em] text-zinc-400">{tr('social:blocked.pessoasBloqueadas')}</span>
      {items.length === 0 ? (
        <p className="text-[13px] text-zinc-400">{tr('social:blocked.naoBloqueasteNinguem')}</p>
      ) : (
        <ul className="border-y border-white/[0.06] divide-y divide-white/[0.06]">
          {items.map((b) => {
            const name = b.full_name || (b.username ? `@${b.username}` : tr('social:common.atleta'));
            return (
              <li key={b.blocked_id} className="flex items-center gap-3 py-2.5">
                <Avatar url={b.avatar_url} name={name} size={36} />
                <span className="flex-1 min-w-0 text-[14px] text-white truncate">{name}</span>
                <button
                  type="button"
                  onClick={() => unblock(b.blocked_id)}
                  disabled={busyId === b.blocked_id}
                  className="min-h-[44px] px-3 rounded-full text-[13px] font-medium text-zinc-300 hover:text-white cursor-pointer disabled:opacity-50"
                >
                  {busyId === b.blocked_id ? tr('social:blocked.aDesbloquear') : tr('social:blocked.desbloquear')}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {error && <p role="alert" className="mt-2 text-[13px] text-zinc-300">{error}</p>}
    </div>
  );
}
