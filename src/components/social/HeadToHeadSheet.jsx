import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MessageCircle } from 'lucide-react';
import { Avatar, Sheet, SPRING, fmtInt, fmtKg } from './ui';
import { Skeleton } from '../ui/Skeleton';
import { getHeadToHead, removeFriendship } from '../../services/socialService';
import { friendlyError } from '../ui/friendlyError';
import ConfirmSheet from '../ui/ConfirmSheet';
import { tr } from '../../i18n/tr.js';

const METRICS = [
  { id: 'workouts', label: tr('social:h2h.treinos'), fmt: fmtInt },
  { id: 'active_days', label: tr('social:h2h.diasAtivos'), fmt: fmtInt },
  { id: 'streak', label: tr('social:h2h.streak'), fmt: (v) => (v == null ? tr('common:time.privado') : `${fmtInt(v)} d`) },
  { id: 'volume_kg', label: tr('social:h2h.volume'), fmt: fmtKg },
  // Só corridas partilhadas com o Clube contam (get_head_to_head)
  { id: 'run_km', label: tr('social:h2h.corrida'), fmt: (v) => `${(Number(v) || 0).toLocaleString(tr('common:localeTag'), { maximumFractionDigits: 1 })} km` }
];

/** Barra horizontal animada com scaleX (GPU). */
const Bar = ({ ratio, tone }) => (
  <span className="block h-2 rounded-full bg-white/[0.06] overflow-hidden">
    <motion.span
      className={`block h-full origin-left rounded-full ${tone}`}
      initial={{ scaleX: 0 }}
      animate={{ scaleX: Math.max(0.02, ratio) }}
      transition={SPRING}
    />
  </span>
);

export default function HeadToHeadSheet({ friend, onClose, onRemoved, onOpenChat, onModerate }) {
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [days, setDays] = useState(7);
  const [reloadTick, setReloadTick] = useState(0);
  const [result, setResult] = useState({ days: null, tick: -1, data: null, error: '' });

  useEffect(() => {
    let alive = true;
    getHeadToHead(friend.friend_id, days)
      .then(({ data, error }) => {
        if (alive) {
          setResult({
            days,
            tick: reloadTick,
            data,
            error: error ? friendlyError(error, tr('social:h2h.naoFoiPossivelCarregar')) : ''
          });
        }
      })
      .catch((err) => {
        if (alive) {
          setResult({
            days,
            tick: reloadTick,
            data: null,
            error: friendlyError(err, tr('social:h2h.naoFoiPossivelCarregar'))
          });
        }
      });
    return () => {
      alive = false;
    };
  }, [friend.friend_id, days, reloadTick]);

  const loading = result.days !== days || result.tick !== reloadTick;
  const { data, error } = result;
  const name = friend.full_name || (friend.username ? `@${friend.username}` : tr('social:common.atleta'));
  const subLabel = [friend.username ? `@${friend.username}` : null, friend.athlete_tag || null].filter(Boolean).join(' · ');

  return (
    <Sheet onClose={onClose} title={tr('social:h2h.headToHead')} label={tr('social:h2h.comparativoCom', { name: name })}>
      <div className="space-y-5 pt-1">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar url={friend.avatar_url} name={name} size={52} />
            <div className="min-w-0">
              <p className="font-heading text-section font-semibold text-white truncate">{name}</p>
              {subLabel && <p className="text-[13px] text-zinc-400 truncate">{subLabel}</p>}
            </div>
          </div>
          {onOpenChat && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenChat(friend);
              }}
              className="min-h-[44px] px-3.5 rounded-xl bg-accent border border-accent-hover text-white text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all shadow-sm"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              {tr('social:h2h.conversar')}
            </button>
          )}
        </div>

        <div role="radiogroup" aria-label={tr('social:h2h.periodo')} className="flex p-1 gap-1 rounded-2xl bg-surface-2 border border-white/[0.08]">
          {[7, 30].map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={days === d}
              onClick={() => setDays(d)}
              className={`relative flex-1 min-h-[44px] rounded-xl text-[13px] font-semibold tabular-nums cursor-pointer ${days === d ? 'text-app' : 'text-zinc-300'}`}
            >
              {days === d && <motion.span layoutId="h2h-period" className="absolute inset-0 rounded-xl bg-primary" transition={SPRING} />}
              <span className="relative">{tr('social:h2h.ultimosDias', { d })}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4 text-[12px] text-zinc-400">
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-white" />{tr('social:h2h.tu')}</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-accent-hover" />{friend.full_name?.split(' ')[0] || tr('social:h2h.amigo')}</span>
        </div>

        {error ? (
          <div role="alert" className="rounded-2xl bg-surface-2 border border-white/[0.08] p-4 flex items-center justify-between gap-3">
            <p className="text-[13px] text-rose-300">{error}</p>
            <button
              type="button"
              onClick={() => setReloadTick((n) => n + 1)}
              className="min-h-[44px] px-3.5 rounded-full bg-primary text-app text-xs font-semibold shrink-0 cursor-pointer"
            >
              {tr('social:h2h.tentarDeNovo')}
            </button>
          </div>
        ) : (
          <ul className="space-y-4">
            {METRICS.map((m) => {
              const mine = data?.me?.[m.id];
              const theirs = data?.friend?.[m.id];
              const max = Math.max(Number(mine) || 0, Number(theirs) || 0, 1);
              return (
                <li key={m.id} className="rounded-2xl bg-surface-2 border border-white/[0.08] px-4 py-3.5">
                  <div className="flex items-baseline justify-between mb-2.5">
                    <span className="text-[13px] font-medium text-zinc-400">{m.label}</span>
                    {loading ? (
                      <Skeleton className="h-4 w-24 rounded-md" />
                    ) : (
                      <span className="text-body font-semibold text-white tabular-nums">
                        {m.fmt(mine)} <span className="text-zinc-400 font-normal">{tr('social:h2h.vs')}</span> {m.fmt(theirs)}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Bar ratio={loading ? 0 : (Number(mine) || 0) / max} tone="bg-white" />
                    <Bar ratio={loading || theirs == null ? 0 : (Number(theirs) || 0) / max} tone="bg-accent-hover" />
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {onModerate && (
          <button
            type="button"
            onClick={onModerate}
            className="w-full min-h-[48px] rounded-2xl text-[14px] font-semibold text-zinc-400 hover:text-white cursor-pointer"
          >
            {tr('social:h2h.denunciarOuBloquear')}
          </button>
        )}
        <button
          type="button"
          onClick={() => setConfirmRemove(true)}
          className="w-full min-h-[48px] rounded-2xl text-[14px] font-semibold text-zinc-400 hover:text-red-400 cursor-pointer"
        >
          {tr('social:h2h.removerAmigo')}
        </button>
      </div>
      <AnimatePresence>
        {confirmRemove && (
          <ConfirmSheet
            title={tr('social:h2h.removerDosTeusAmigos', { name: name })}
            confirmLabel={tr('social:h2h.remover')}
            onCancel={() => setConfirmRemove(false)}
            onConfirm={async () => {
              setConfirmRemove(false);
              const { error: e } = await removeFriendship(friend.friendship_id);
              if (!e) onRemoved(friend.friendship_id);
            }}
          />
        )}
      </AnimatePresence>
    </Sheet>
  );
}
