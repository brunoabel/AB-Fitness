import React, { useMemo, useState } from 'react';
import { Search, ChevronRight, AlertTriangle, ClipboardPlus, ArrowUpDown, Loader2, UserPlus } from 'lucide-react';
import { SkeletonList } from '../ui/Skeleton';
import WeekStrip from './WeekStrip';
import { isAlert } from './RedFlagList';
import { comparePriority, getAthletePriority } from './trainerAnalytics';
import { computeEffectiveBillingStatus } from './trainerBillingAndHabits';
import { triggerHaptic } from '../../utils/audio';
import { currentLocale, tr } from '../../i18n/tr.js';

const isSameDay = (iso) => {
  if (!iso) return false;
  return new Date(iso).toDateString() === new Date().toDateString();
};

const timeAgo = (iso) => {
  if (!iso) return tr('trainer:roster.semSessoes');
  const diffMs = Date.now() - new Date(iso).getTime();
  const hours = Math.floor(diffMs / 3600000);
  if (hours < 1) return tr('trainer:roster.agoraHaPouco');
  if (hours < 24) return tr('trainer:roster.haH', { hours: hours });
  const days = Math.floor(hours / 24);
  return tr('trainer:roster.haD', { days: days });
};

/**
 * Coluna de roster em fluxo editorial OLED sem caixas: ordenação por urgência clínica,
 * telemetria tabular (sem font-mono) e prescrição rápida com alvo de toque seguro.
 */
export default function RosterPanel({
  roster, loading, selectedAthleteId, onSelect, onQuickAssign, pendingAssignId = null, onOpenInvite,
  search, onSearchChange, filter, onFilterChange
}) {
  const [sortBy, setSortBy] = useState('priority');
  const locale = currentLocale();
  const { filters, sortModes } = useMemo(
    () => ({
      filters: [
        { id: 'all', label: tr('trainer:roster.todos') },
        { id: 'today', label: tr('trainer:roster.hoje') },
        { id: 'alert', label: tr('trainer:roster.alerta') }
      ],
      sortModes: [
        { id: 'priority', label: tr('trainer:roster.urgencia') },
        { id: 'recent', label: tr('trainer:roster.recentes') },
        { id: 'adherence', label: tr('trainer:roster.aderencia') },
        { id: 'name', label: 'A-Z' }
      ]
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale]
  );
  const alerts = roster.filter(isAlert);
  const allTags = Array.from(new Set(roster.flatMap((a) => a.tags || []))).sort();
  const isTagFilter = filter.startsWith('tag:');

  const filtered = roster
    .filter((ath) => {
      if (search && !(ath.full_name || '').toLowerCase().includes(search.toLowerCase())) return false;
      if (filter === 'today') return isSameDay(ath.last_session_at);
      if (filter === 'alert') return isAlert(ath);
      if (isTagFilter) return (ath.tags || []).includes(filter.slice(4));
      return true;
    })
    .slice()
    .sort((a, b) => {
      if (sortBy === 'priority') return comparePriority(a, b);
      if (sortBy === 'recent') {
        const ta = a.last_session_at ? new Date(a.last_session_at).getTime() : 0;
        const tb = b.last_session_at ? new Date(b.last_session_at).getTime() : 0;
        return tb - ta;
      }
      if (sortBy === 'adherence') {
        return (b.workouts_7d || 0) - (a.workouts_7d || 0);
      }
      return (a.full_name || '').localeCompare(b.full_name || '', 'pt');
    });

  const cycleSort = () => {
    triggerHaptic(8);
    const idx = sortModes.findIndex((m) => m.id === sortBy);
    setSortBy(sortModes[(idx + 1) % sortModes.length].id);
  };

  const currentSortLabel = sortModes.find((m) => m.id === sortBy)?.label || tr('trainer:roster.urgencia');

  return (
    <div className="flex flex-col h-full">
      <div className="shrink-0 px-4 sm:px-5 pt-3 pb-3 space-y-2.5 border-b border-white/[0.08]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => { triggerHaptic(8); onFilterChange(f.id); }}
                className={`shrink-0 min-h-[44px] px-3.5 rounded-full border text-[12px] font-semibold tabular-nums cursor-pointer transition-colors ${
                  filter === f.id
                    ? 'bg-white border-white text-black'
                    : 'bg-surface border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/20'
                }`}
              >
                {f.label}{f.id === 'alert' && alerts.length > 0 ? ` (${alerts.length})` : ''}
              </button>
            ))}
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => { triggerHaptic(8); onFilterChange(filter === `tag:${tag}` ? 'all' : `tag:${tag}`); }}
                className={`shrink-0 min-h-[44px] px-3.5 rounded-full border text-[12px] font-semibold cursor-pointer transition-colors ${
                  filter === `tag:${tag}`
                    ? 'bg-white border-white text-black'
                    : 'bg-surface border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/20'
                }`}
              >
                #{tag}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={cycleSort}
            title={tr('trainer:roster.alternarOrdenacaoDaLista')}
            className="shrink-0 min-h-[44px] px-2.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] text-[11px] font-semibold text-zinc-300 inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <ArrowUpDown className="w-3 h-3 text-zinc-400" strokeWidth={1.75} />
            <span>{currentSortLabel}</span>
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={tr('trainer:roster.pesquisarAtleta')}
            className="w-full min-h-[44px] pl-10 pr-4 py-1.5 rounded-full bg-surface border border-white/[0.08] text-base sm:text-[13px] text-white placeholder-zinc-500 focus:outline-none focus:border-accent-hover transition-colors"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-white/[0.05]">
        {loading ? (
          <div className="p-4"><SkeletonList rows={4} label={tr('trainer:roster.aCarregarAtletas')} /></div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-10 text-center space-y-3">
            <p className="text-[14px] font-medium text-zinc-300">
              {roster.length === 0 ? tr('trainer:roster.aindaSemAtletasVinculados') : tr('trainer:roster.nenhumAtletaParaEste')}
            </p>
            {roster.length === 0 && onOpenInvite && (
              <>
                <p className="text-[12px] text-zinc-500 max-w-xs mx-auto">
                  {tr('trainer:roster.partilhaOTeuCodigo')}
                </p>
                <button
                  type="button"
                  onClick={() => { triggerHaptic(10); onOpenInvite(); }}
                  className="mt-1 min-h-[44px] px-5 rounded-full bg-primary hover:bg-primary-hover text-app font-bold text-[13px] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <UserPlus className="w-4 h-4" strokeWidth={2} />
                  {tr('trainer:roster.convidarPrimeiroAtleta')}
                </button>
              </>
            )}
          </div>
        ) : (
          filtered.map((ath) => {
            const initials = (ath.full_name || 'A').split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
            const selected = ath.athlete_id === selectedAthleteId;
            const priority = getAthletePriority(ath);
            const pending = pendingAssignId === ath.athlete_id;
            const billing = computeEffectiveBillingStatus(ath);
            return (
              <div
                key={ath.roster_id}
                className={`group px-4 sm:px-5 py-3 transition-colors ${
                  selected
                    ? 'bg-accent/20 border-l-2 border-l-accent-hover'
                    : 'border-l-2 border-l-transparent hover:bg-white/[0.025]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelect(ath.athlete_id)}
                  aria-current={selected ? 'true' : undefined}
                  className="w-full min-h-[44px] flex items-center gap-3 text-left cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-full bg-white/[0.08] ring-1 ring-white/[0.14] text-white flex items-center justify-center font-heading font-bold text-[12px] shrink-0 overflow-hidden">
                    {ath.avatar_url ? (
                      <img src={ath.avatar_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      initials
                    )}
                  </span>
                  <span className="block min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="text-[14px] font-semibold text-white truncate">{ath.full_name}</span>
                      {priority.level !== 'ok' && (
                        <>
                          <AlertTriangle
                            className={`w-3.5 h-3.5 shrink-0 ${priority.level === 'urgent' ? 'text-rose-400' : 'text-zinc-300'}`}
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                          <span className="sr-only">{priority.reason}</span>
                        </>
                      )}
                    </span>
                    <span className="block text-[11px] text-zinc-400 tabular-nums truncate mt-0.5">
                      <span>{timeAgo(ath.last_session_at)}</span>
                      <span aria-hidden="true" className="mx-1.5 text-zinc-600">·</span>
                      <span>{tr('trainer:roster.sessoes7d', { value: ath.workouts_7d || 0 })}</span>
                      {Number(ath.streak) > 0 && (
                        <>
                          <span aria-hidden="true" className="mx-1.5 text-zinc-600">·</span>
                          <span className="text-white font-semibold">{ath.streak}d</span>
                        </>
                      )}
                      {(billing.status === 'overdue' || billing.status === 'due_soon') && (
                        <>
                          <span aria-hidden="true" className="mx-1.5 text-zinc-600">·</span>
                          <span className={`font-semibold ${billing.status === 'overdue' ? 'text-rose-400' : 'text-amber-300'}`}>
                            {billing.label}
                          </span>
                        </>
                      )}
                    </span>
                    {ath.tags?.length > 0 && (
                      <span className="flex items-center gap-1.5 mt-1 flex-wrap">
                        {ath.tags.map((tag) => (
                          <span key={tag} className="text-[10px] font-semibold text-zinc-400">#{tag}</span>
                        ))}
                      </span>
                    )}
                  </span>
                  <ChevronRight className="w-4 h-4 text-zinc-600 shrink-0 md:hidden" strokeWidth={1.75} aria-hidden="true" />
                </button>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <WeekStrip daysTrainedThisWeek={ath.days_trained_this_week} size={15} />
                  <button
                    type="button"
                    onClick={() => { triggerHaptic(10); onQuickAssign(ath.athlete_id); }}
                    disabled={pending}
                    aria-busy={pending}
                    aria-label={pending ? tr('trainer:roster.aPrepararTreino') : `${tr('trainer:roster.prescreverTreino')}: ${ath.full_name}`}
                    className="min-h-[44px] px-3 rounded-full bg-surface hover:bg-accent/30 border border-white/[0.08] hover:border-accent-hover text-zinc-200 hover:text-white text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    {pending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2} />
                    ) : (
                      <ClipboardPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                    )}
                    <span>{tr('trainer:roster.prescrever')}</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
