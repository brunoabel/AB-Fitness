import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useTransform } from 'motion/react';
import { Banknote, ChevronRight, ClipboardPlus, ListFilter, MessageSquare, RefreshCw, Search, UserPlus, X } from 'lucide-react';
import { usePullToRefresh } from '../../hooks/useGestures';
import Sheet, { ActionSheet, ChoiceList } from '../ui/Sheet';
import { Skeleton } from '../ui/Skeleton';
import RosterRow from './RosterRow';
import SectionError from './SectionError';
import { getAthletePriority, needsTrainer } from './trainerAnalytics';
import { computeEffectiveBillingStatus } from './trainerBillingAndHabits';
import { SEARCH_FROM, groupRoster } from './rosterView';
import { triggerHaptic } from '../../utils/audio';
import { currentLocale, tr } from '../../i18n/tr.js';

/** Esqueleto com a forma do ecrã real: frase, resumo e linhas. */
function RosterSkeleton() {
  return (
    <div role="status" aria-label={tr('trainer:roster.aCarregarAtletas')} className="px-4 sm:px-5 pt-6">
      <Skeleton className="h-12 w-3/5" />
      <Skeleton className="mt-3 mb-8 h-4 w-2/5 rounded-md" />
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="h-[60px] flex items-center gap-3 border-b border-white/[0.06]">
          <Skeleton className="w-10 h-10 rounded-full shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className={`h-3.5 rounded-md ${i % 2 ? 'w-1/3' : 'w-1/2'}`} />
            <Skeleton className="h-3 w-2/5 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Coluna principal do Hub: quantos atletas precisam do PT hoje, um resumo de uma linha e a lista por grupos.
 * Tudo rola junto; puxar para baixo atualiza.
 */
export default function RosterPanel({
  roster, loading, loadError, onRefresh, summary, onOpenSummary,
  selectedAthleteId, onSelect, onQuickAssign, onMessage, onMarkPaid, pendingAssignId = null, onOpenInvite
}) {
  const [view, setView] = useState({ search: '', filter: 'all', sort: 'priority' });
  const [filterOpen, setFilterOpen] = useState(false);
  const [menuFor, setMenuFor] = useState(null);
  const [swipedId, setSwipedId] = useState(null);
  const rootRef = useRef(null);
  const pull = useMotionValue(0);
  const pullOpacity = useTransform(pull, [0, 40, 72], [0, 0.5, 1]);
  const pullRotate = useTransform(pull, [0, 72], [0, 270]);
  usePullToRefresh(rootRef, pull, onRefresh);

  const locale = currentLocale();
  const tags = useMemo(() => Array.from(new Set(roster.flatMap((a) => a.tags || []))).sort((a, b) => a.localeCompare(b)), [roster]);
  const { shown, sorts, groupTitles } = useMemo(
    () => ({
      shown: [
        { id: 'all', label: tr('trainer:roster.todos') },
        { id: 'today', label: tr('trainer:roster.treinaramHoje') },
        ...tags.map((tag) => ({ id: `tag:${tag}`, label: `#${tag}` }))
      ],
      sorts: [
        { id: 'priority', label: tr('trainer:roster.quemPrecisaDeTi') },
        { id: 'recent', label: tr('trainer:roster.treinoMaisRecente') },
        { id: 'adherence', label: tr('trainer:roster.maisTreinos') },
        { id: 'name', label: tr('trainer:roster.nomeAZ') }
      ],
      groupTitles: { needs: tr('trainer:roster.precisamDeTi'), quiet: tr('trainer:roster.semNoticias'), ok: tr('trainer:roster.emDia') }
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale, tags]
  );

  const groups = groupRoster(roster, view);
  const needCount = roster.filter((a) => needsTrainer(getAthletePriority(a))).length;
  const patch = (next) => setView((v) => ({ ...v, ...next }));
  const activeFilter = view.filter === 'all' ? null : shown.find((f) => f.id === view.filter);

  const actionsFor = (ath) => {
    const billing = computeEffectiveBillingStatus(ath).status;
    return [
      { id: 'assign', icon: ClipboardPlus, label: tr('trainer:roster.prescrever'), menuLabel: tr('trainer:roster.prescreverTreino'), onSelect: () => onQuickAssign(ath.athlete_id) },
      { id: 'message', icon: MessageSquare, label: tr('trainer:roster.mensagem'), menuLabel: tr('trainer:roster.enviarMensagem'), onSelect: () => onMessage(ath) },
      (billing === 'overdue' || billing === 'due_soon') && {
        id: 'paid', icon: Banknote, label: tr('trainer:roster.marcarPago'), menuLabel: tr('trainer:roster.marcarComoPago'), onSelect: () => onMarkPaid(ath)
      }
    ].filter(Boolean);
  };

  let body;
  if (loading) body = <RosterSkeleton />;
  else if (loadError && roster.length === 0) body = <SectionError message={loadError} onRetry={onRefresh} className="px-4 sm:px-5 py-8" />;
  else if (roster.length === 0) {
    body = (
      <div className="px-6 pt-16 pb-10 text-center">
        <h2 className="font-heading text-title-xl font-bold text-white text-balance">{tr('trainer:roster.aindaSemAtletas')}</h2>
        <p className="mt-2 text-body text-zinc-400 max-w-xs mx-auto text-pretty">{tr('trainer:roster.partilhaOTeuCodigo')}</p>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(10);
            onOpenInvite();
          }}
          className="mt-6 min-h-[54px] px-7 rounded-full bg-primary hover:bg-primary-hover glass-btn-primary text-app font-semibold text-body inline-flex items-center gap-2 cursor-pointer"
        >
          <UserPlus className="w-5 h-5" strokeWidth={1.75} />
          {tr('trainer:roster.convidarPrimeiroAtleta')}
        </button>
      </div>
    );
  } else {
    body = (
      <>
        {loadError && <SectionError message={loadError} onRetry={onRefresh} className="px-4 sm:px-5 pt-3" />}
        <div className="pl-4 sm:pl-5 pr-1 pt-5 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-heading font-bold text-white text-[22px] leading-tight tracking-tight flex flex-wrap items-baseline gap-x-2.5">
              {needCount > 0 ? (
                <>
                  <span className="font-display text-[56px] leading-none tabular-nums">{needCount}</span>
                  <span>{tr('trainer:roster.precisamHoje', { count: needCount })}</span>
                </>
              ) : (
                <span className="text-[34px] leading-none py-[11px]">{tr('trainer:roster.tudoEmDia')}</span>
              )}
            </h2>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                onOpenSummary();
              }}
              className="min-h-[44px] max-w-full inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white tabular-nums text-left cursor-pointer"
            >
              <span className="min-w-0">{summary}</span>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
          {roster.length > 1 && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setFilterOpen(true);
              }}
              aria-label={tr('trainer:roster.filtrarEOrdenar')}
              className="w-11 h-11 mt-3 rounded-full flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer shrink-0"
            >
              <ListFilter className="w-5 h-5" strokeWidth={1.75} />
            </button>
          )}
        </div>

        {roster.length >= SEARCH_FROM && (
          <div className="relative mx-4 sm:mx-5 mt-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" strokeWidth={1.75} aria-hidden="true" />
            <input
              type="search"
              value={view.search}
              onChange={(e) => patch({ search: e.target.value })}
              aria-label={tr('trainer:roster.pesquisarAtleta')}
              placeholder={tr('trainer:roster.pesquisarAtleta')}
              className="w-full min-h-[44px] pl-10 pr-4 rounded-full bg-surface border border-white/[0.08] text-base text-white placeholder:text-zinc-400 focus:outline-none focus:border-accent-hover"
            />
          </div>
        )}

        {activeFilter && (
          <button
            type="button"
            onClick={() => patch({ filter: 'all' })}
            aria-label={tr('trainer:roster.limparFiltro', { filtro: activeFilter.label })}
            className="ml-4 sm:ml-5 mt-2 min-h-[44px] pl-3.5 pr-3 rounded-full bg-accent/70 border border-accent-hover text-[13px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            {activeFilter.label}
            <X className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
          </button>
        )}

        {groups.length === 0 && <p className="px-5 py-10 text-center text-body text-zinc-400">{tr('trainer:roster.nenhumAtletaParaEste')}</p>}
        {groups.map((group) => (
          <section key={group.id} className="pt-4">
            <h3 className="px-4 sm:px-5 pb-1 text-[13px] font-semibold text-zinc-400">
              {groupTitles[group.id] || sorts.find((o) => o.id === view.sort).label}
            </h3>
            <ul className="border-t border-white/[0.06]">
              {group.rows.map(({ ath, priority }) => (
                <RosterRow
                  key={ath.athlete_id}
                  ath={ath}
                  priority={priority}
                  actions={actionsFor(ath)}
                  selected={ath.athlete_id === selectedAthleteId}
                  pending={pendingAssignId === ath.athlete_id}
                  swiped={swipedId === ath.athlete_id}
                  onSwipedChange={(open) => setSwipedId(open ? ath.athlete_id : null)}
                  onSelect={() => onSelect(ath.athlete_id)}
                  onOpenMenu={() => setMenuFor(ath)}
                />
              ))}
            </ul>
          </section>
        ))}
      </>
    );
  }

  return (
    <div ref={rootRef} className="h-full">
      <div className="h-full overflow-y-auto overscroll-contain pb-[calc(24px+env(safe-area-inset-bottom,0px))]" onScroll={() => swipedId && setSwipedId(null)}>
        <motion.div aria-hidden="true" style={{ height: pull, opacity: pullOpacity }} className="flex items-end justify-center overflow-hidden">
          <motion.span style={{ rotate: pullRotate }} className="mb-2 w-8 h-8 flex items-center justify-center text-zinc-300">
            <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
          </motion.span>
        </motion.div>
        {body}
      </div>

      <AnimatePresence>
        {filterOpen && (
          <Sheet key="filter" title={tr('trainer:roster.filtrarEOrdenar')} onClose={() => setFilterOpen(false)}>
            <ChoiceList label={tr('trainer:roster.mostrar')} options={shown} value={view.filter} onChange={(filter) => patch({ filter })} />
            <ChoiceList label={tr('trainer:roster.ordenarPor')} options={sorts} value={view.sort} onChange={(sort) => patch({ sort })} />
          </Sheet>
        )}
        {menuFor && (
          <ActionSheet
            key="row"
            title={menuFor.full_name}
            onClose={() => setMenuFor(null)}
            actions={actionsFor(menuFor).map((a) => ({ ...a, label: a.menuLabel }))}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
