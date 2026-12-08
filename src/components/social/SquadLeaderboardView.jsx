import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ChevronRight, Flame, MessageCircle, Share2, Users } from 'lucide-react';
import { Avatar, SPRING, fmtInt, fmtKg } from './ui';
import VerifiedBadge from '../ui/VerifiedBadge';
import { SkeletonList } from '../ui/Skeleton';
import { isAthleteVerified } from '../../utils/userVerification';
import { sortWeeklySquad, sortWeeklySquadByKm, squadHasRunKm } from '../../utils/clubHelpers';

const fmtKm = (v) => `${(Number(v) || 0).toLocaleString(tr('common:localeTag'), { maximumFractionDigits: 1 })} km`;
import { triggerHaptic } from '../../utils/audio';
import { tr } from '../../i18n/tr.js';

function rankColor(index) {
  if (index === 0) return 'text-pro font-black';
  if (index === 1) return 'text-zinc-300 font-bold';
  if (index === 2) return 'text-zinc-400 font-bold';
  return 'text-zinc-400';
}

/** Classificação semanal do Squad: linhas abertas com divisores finos, H2H e chat direto. */
export default function SquadLeaderboardView({
  loaded,
  summary,
  friendships,
  onOpenH2H,
  onOpenChat,
  onShareInvite
}) {
  const reducedMotion = useReducedMotion();
  const [metric, setMetric] = useState('workouts');
  // A vista de km só aparece quando há corridas partilhadas na semana (revelação progressiva)
  const hasRunKm = useMemo(() => squadHasRunKm(summary), [summary]);
  const byKm = hasRunKm && metric === 'run_km';
  const ranked = useMemo(
    () => (byKm ? sortWeeklySquadByKm(summary) : sortWeeklySquad(summary)),
    [byKm, summary]
  );

  if (!loaded) {
    return (
      <div className="pt-4">
        <SkeletonList rows={3} label={tr('social:leaderboard.aCarregarClassificacaoDo')} />
      </div>
    );
  }

  if (ranked.length === 0) {
    return (
      <div className="py-14 px-4 text-center">
        <span className="mx-auto w-12 h-12 rounded-full bg-white/[0.05] flex items-center justify-center text-zinc-400">
          <Users className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <h3 className="mt-4 font-heading text-[18px] font-bold text-white">
          {tr('social:leaderboard.constroiOTeuCirculo')}
        </h3>
        <p className="mt-1.5 text-[14px] text-zinc-400 max-w-xs mx-auto">
          {tr('social:leaderboard.procuraAtletasPorUsername')}
        </p>
        {onShareInvite && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10);
              onShareInvite();
            }}
            className="mt-5 min-h-[44px] px-5 rounded-full glass-btn-pro text-[13px] font-bold inline-flex items-center gap-2 cursor-pointer touch-manipulation"
          >
            <Share2 className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            {tr('social:leaderboard.convidarAmigos')}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="pt-1">
      {hasRunKm && (
        <div role="radiogroup" aria-label={tr('social:leaderboard.classificarPor')} className="flex gap-1 mb-2">
          {[
            { id: 'workouts', label: tr('social:leaderboard.treinos') },
            { id: 'run_km', label: tr('social:leaderboard.corrida') }
          ].map((opt) => {
            const active = (opt.id === 'run_km') === byKm;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  triggerHaptic(6);
                  setMetric(opt.id);
                }}
                className={`min-h-[44px] px-4 rounded-full text-[13px] font-semibold cursor-pointer touch-manipulation transition-colors ${
                  active ? 'bg-pro/15 text-white ring-1 ring-pro' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}
      <ul className="divide-y divide-white/[0.05] border-y border-white/[0.06]">
        {ranked.map((s, index) => {
          const f = friendships.find((x) => x.friend_id === s.friend_id) || {};
          const friendPayload = { ...s, friendship_id: f.friendship_id };
          const displayName = s.full_name || (s.username ? `@${s.username}` : tr('social:common.atleta'));

          return (
            <li key={s.friend_id} className="flex items-center gap-2.5 py-2.5 group">
              <motion.button
                type="button"
                whileTap={reducedMotion ? undefined : { scale: 0.985 }}
                transition={SPRING}
                onClick={() => {
                  triggerHaptic(8);
                  onOpenH2H(friendPayload);
                }}
                className="flex-1 min-w-0 min-h-[52px] flex items-center gap-3 text-left cursor-pointer touch-manipulation py-1"
              >
                <span
                  className={`w-6 text-center font-display text-[19px] font-semibold tabular-nums shrink-0 ${rankColor(index)}`}
                >
                  {index + 1}
                </span>

                <Avatar url={s.avatar_url} name={displayName} size={44} />

                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-semibold text-white truncate flex items-center gap-1.5">
                    <span className="truncate">{displayName}</span>
                    {isAthleteVerified(s) && <VerifiedBadge size={14} profile={s} />}
                  </p>
                  <p className="text-[13px] text-zinc-400 tabular-nums truncate mt-0.5">
                    {byKm
                      ? `${fmtKm(s.run_km_week)} · ${fmtInt(s.runs_week || 0)} ${s.runs_week === 1 ? 'corrida' : 'corridas'}`
                      : `${fmtInt(s.workouts_week)} ${s.workouts_week === 1 ? 'treino' : 'treinos'} · ${fmtKg(s.volume_week_kg)}`}
                  </p>
                </div>

                {s.streak != null && s.streak > 0 && (
                  <span className="inline-flex items-center gap-1 font-display text-[14px] font-semibold text-white tabular-nums shrink-0 pr-1">
                    <Flame className="w-3.5 h-3.5 text-pro" strokeWidth={2} aria-hidden="true" />
                    {s.streak}d
                  </span>
                )}
              </motion.button>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(10);
                    onOpenChat(friendPayload);
                  }}
                  aria-label={tr('social:leaderboard.conversarCom', { displayName: displayName })}
                  title={tr('social:leaderboard.conversarCom', { displayName: displayName })}
                  className="min-w-[44px] min-h-[44px] rounded-full hover:bg-white/[0.06] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer touch-manipulation transition-colors"
                >
                  <MessageCircle className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    onOpenH2H(friendPayload);
                  }}
                  aria-label={tr('social:leaderboard.compararCom', { displayName: displayName })}
                  className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400 group-hover:text-zinc-200 cursor-pointer touch-manipulation transition-colors"
                >
                  <ChevronRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
