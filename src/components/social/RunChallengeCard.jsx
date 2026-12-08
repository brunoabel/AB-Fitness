import React, { useState } from 'react';
import { Avatar } from './ui';
import {
  COMMUNITY_MIN_ATHLETES,
  challengeProgress,
  fmtKm1,
  monthLabel
} from '../../utils/runChallenge';
import { tr } from '../../i18n/tr.js';

/**
 * Desafio mensal de km do Clube: o meu progresso até ao próximo nível, os amigos que mais correram
 * e o total anónimo da comunidade (só quando já há atletas suficientes para o número puxar).
 */
export default function RunChallengeCard({ challenge, myKm }) {
  const [now] = useState(() => new Date());
  const friends = Array.isArray(challenge?.friends) ? challenge.friends : [];
  const km = Math.max(Number(myKm) || 0, Number(challenge?.my_km) || 0);
  const showCommunity = Number(challenge?.community_athletes) >= COMMUNITY_MIN_ATHLETES && Number(challenge?.community_km) > 0;
  if (km <= 0 && friends.length === 0 && !showCommunity) return null;

  const prog = challengeProgress(km);
  const month = monthLabel(now);

  return (
    <section aria-label={tr('social:runChallenge.desafioDe', { month: month })} className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-zinc-400">{tr('social:runChallenge.desafioDe', { month })}</p>
          <p className="mt-0.5 flex items-baseline gap-1.5">
            <span className="font-display text-4xl font-bold text-white tabular-nums tracking-[-0.03em]">
              {prog.km.toLocaleString(tr('common:localeTag'), { maximumFractionDigits: 1 })}
            </span>
            <span className="text-base font-medium text-zinc-400">{tr('social:runChallenge.km')}</span>
          </p>
        </div>
        <p className="text-xs text-zinc-400 tabular-nums text-right pb-1">
          {prog.next ? tr('social:runChallenge.proximoNivelKm', { next: prog.next }) : tr('social:runChallenge.todosOsNiveis')}
        </p>
      </div>

      <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${prog.next ? 'bg-gradient-to-r from-pro-strong to-pro' : 'bg-emerald-400'}`}
          style={{ width: `${Math.max(prog.km > 0 ? 4 : 0, prog.pct)}%` }}
        />
      </div>
      <p className="text-xs text-zinc-400">
        {prog.next
          ? tr('social:runChallenge.faltamParaKm', { km1: fmtKm1(prog.remaining), next: prog.next, value: prog.tier ? tr('social:runChallenge.nivelKmFeito', { tier: prog.tier }) : '' })
          : tr('social:runChallenge.nivelKmFeitoTudo', { tier: prog.tier })}
      </p>

      {friends.length > 0 && (
        <ol className="divide-y divide-white/[0.05] border-y border-white/[0.06]">
          {friends.slice(0, 5).map((f, i) => {
            const name = f.full_name || (f.username ? `@${f.username}` : tr('social:common.atleta'));
            return (
              <li key={f.friend_id} className="flex items-center gap-3 py-2.5">
                <span className="w-5 text-center font-display text-sm font-semibold text-zinc-400 tabular-nums">{i + 1}</span>
                <Avatar url={f.avatar_url} name={name} size={32} />
                <span className="flex-1 min-w-0 truncate text-sm font-semibold text-white">{name}</span>
                <span className="font-display text-sm font-semibold text-white tabular-nums">{fmtKm1(f.km)}</span>
              </li>
            );
          })}
        </ol>
      )}

      {showCommunity && (
        <p className="text-xs text-zinc-400 tabular-nums">
          {tr('social:runChallenge.aComunidadeAbCorreu', { value: Number(challenge.community_km).toLocaleString(tr('common:localeTag')), month, value2: Number(challenge.community_athletes).toLocaleString(tr('common:localeTag')) })}
        </p>
      )}
    </section>
  );
}
