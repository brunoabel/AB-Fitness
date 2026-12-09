import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, RefreshCw, Ticket, Layers, MoreHorizontal } from 'lucide-react';
import { useAuth } from '../../context';
import {
  getRosterOverview,
  archiveRosterLink,
  listAssignedProgramsForAthlete,
  getAthleteContext,
  getAthleteStrengthSnapshot,
  computeRosterAdherence
} from '../../services/trainerService';
import { getRosterBillingAndHabits } from '../../services/trainerProService';
import { ensureMonthlyCharges } from '../../services/trainerPixService';
import { computeMonthlyRevenueSummary, formatCurrencyCents } from './trainerBillingAndHabits';
import { EXERCISE_CATALOG } from '../../data/exerciseMedia.js';
import { extractTopPrsAndLatestWeights } from './trainerAnalytics';
import { triggerHaptic } from '../../utils/audio';
import InviteCodeSheet from './InviteCodeSheet';
import TrainerCredentialCard, { VerifiedTrainerBadge } from './TrainerCredentialCard';
import TrainerPlanBar from './TrainerPlanBar';
import RosterPanel from './RosterPanel';
import RedFlagList, { isAlert } from './RedFlagList';
import AthleteWorkspace from './AthleteWorkspace';
import ProgramBuilderSheet from './ProgramBuilderSheet';
import { tr } from '../../i18n/tr.js';

const isSameDay = (iso) => iso && new Date(iso).toDateString() === new Date().toDateString();

/**
 * Command Center do Trainer Hub: Consola de Treinador OLED sem blocos.
 * Ledger tipográfico de alta densidade, triagem clínica e master-detail responsivo.
 */
export default function TrainerHubView({ onBack }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [roster, setRoster] = useState([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [invitingOpen, setInvitingOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedAthleteId, setSelectedAthleteId] = useState(null);
  const [quickAssign, setQuickAssign] = useState(null); // { athleteId, athleteName, lastProgram }
  const [loadError, setLoadError] = useState(null);
  const [actionError, setActionError] = useState(null);

  const mergeBillingIntoRoster = async (rows) => {
    const list = rows || [];
    const ids = list.map((r) => r.athlete_id).filter(Boolean);
    if (ids.length === 0) return list;
    const { data: billingMap } = await getRosterBillingAndHabits(ids);
    if (!billingMap) return list;
    return list.map((r) => ({ ...r, ...billingMap[r.athlete_id] }));
  };

  const load = async () => {
    setLoadError(null);
    try {
      const { data, error } = await getRosterOverview();
      if (error) {
        setLoadError(tr('trainer:hub.naoFoiPossivelCarregar'));
      } else {
        setRoster(await mergeBillingIntoRoster(data || []));
      }
    } catch {
      setLoadError(tr('trainer:hub.naoFoiPossivelCarregar'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let alive = true;
    ensureMonthlyCharges().catch(() => {});
    getRosterOverview()
      .then(async ({ data, error }) => {
        if (!alive) return;
        if (error) {
          setLoadError(tr('trainer:hub.naoFoiPossivelCarregar'));
        } else {
          const enriched = await mergeBillingIntoRoster(data || []);
          if (alive) setRoster(enriched);
        }
      })
      .catch(() => {
        if (alive) setLoadError(tr('trainer:hub.naoFoiPossivelCarregar'));
      })
      .finally(() => {
        if (alive) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    return () => {
      alive = false;
    };
  }, []);

  const activeToday = roster.filter((a) => isSameDay(a.last_session_at)).length;
  const avgAdherence = computeRosterAdherence(roster);
  const revenue = useMemo(() => computeMonthlyRevenueSummary(roster), [roster]);
  const revenueLabel = revenue.configuredCount > 0 ? formatCurrencyCents(revenue.totalCents, revenue.currency) : null;
  const alerts = roster.filter(isAlert);
  const selectedAthlete = roster.find((a) => a.athlete_id === selectedAthleteId) || null;

  const handleArchiveAthlete = async (athleteId) => {
    setActionError(null);
    try {
      const { error } = await archiveRosterLink(user?.id, athleteId);
      if (error) {
        setActionError(tr('trainer:hub.naoFoiPossivelArquivar'));
        return;
      }
      if (selectedAthleteId === athleteId) setSelectedAthleteId(null);
      load();
    } catch {
      setActionError(tr('trainer:hub.naoFoiPossivelArquivar'));
    }
  };

  const handleQuickAssign = async (athleteId) => {
    setActionError(null);
    const ath = roster.find((a) => a.athlete_id === athleteId);
    try {
      const [progsRes, ctxRes, snapRes] = await Promise.all([
        listAssignedProgramsForAthlete(athleteId),
        getAthleteContext(athleteId).catch(() => ({ data: null })),
        getAthleteStrengthSnapshot(athleteId, 28).catch(() => ({ data: null }))
      ]);
      if (progsRes.error) {
        setActionError(tr('trainer:hub.naoFoiPossivelCarregar2'));
        return;
      }
      const { latestWeightsByCode } = extractTopPrsAndLatestWeights(snapRes?.data?.logs || [], EXERCISE_CATALOG, 0);
      setQuickAssign({
        athleteId,
        athleteName: ath?.full_name || '',
        lastProgram: progsRes.data?.[0] || null,
        recovery: ctxRes?.data?.recovery || null,
        injuries: ctxRes?.data?.fitness?.injuries || [],
        latestWeights: latestWeightsByCode
      });
    } catch {
      setActionError(tr('trainer:hub.naoFoiPossivelCarregar2'));
    }
  };

  return (
    <div className="h-dvh bg-app text-zinc-100 flex flex-col overflow-hidden">
      <header className="shrink-0 w-full bg-app border-b border-white/[0.08] pt-[max(env(safe-area-inset-top,0px),12px)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-2.5 pb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (selectedAthleteId) {
                  triggerHaptic(8);
                  setSelectedAthleteId(null);
                } else {
                  onBack();
                }
              }}
              className="w-11 h-11 rounded-full bg-surface border border-white/[0.08] text-zinc-300 hover:text-white transition-colors cursor-pointer active:scale-95 flex items-center justify-center md:hidden shrink-0"
              aria-label={selectedAthleteId ? tr('trainer:hub.voltarALista') : tr('trainer:hub.voltar')}
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={onBack}
              className="hidden md:flex w-11 h-11 rounded-full bg-surface border border-white/[0.08] text-zinc-300 hover:text-white transition-colors cursor-pointer active:scale-95 items-center justify-center shrink-0"
              aria-label={tr('trainer:hub.voltar')}
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <div className="min-w-0">
              <h1 className="font-heading text-section font-semibold text-white leading-none truncate">
                {selectedAthleteId && selectedAthlete ? (
                  <span className="md:hidden">{selectedAthlete.full_name}</span>
                ) : null}
                <span className={selectedAthleteId ? 'hidden md:inline' : 'inline'}>{tr('trainer:hub.trainerHub')}</span>
              </h1>
              <p className="text-[12px] text-zinc-400 tabular-nums mt-0.5 truncate flex items-center gap-2">
                <span className="truncate">{roster.length} {roster.length === 1 ? tr('trainer:hub.atletaVinculado') : tr('trainer:hub.atletasVinculados')}</span>
                <VerifiedTrainerBadge trainerId={user?.id} />
              </p>
            </div>
          </div>

          {/* Desktop: Modelos + Convidar + Atualizar */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => { triggerHaptic(10); setTemplatesOpen(true); }}
              className="min-h-[44px] px-4 rounded-full glass-btn text-white font-semibold text-[13px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Layers className="w-4 h-4 text-zinc-300" strokeWidth={1.75} />
              <span>{tr('trainer:hub.modelos')}</span>
            </button>
            <button
              type="button"
              onClick={() => { triggerHaptic(10); setInvitingOpen(true); }}
              className="min-h-[44px] px-4 rounded-full bg-primary hover:bg-primary-hover glass-btn-primary text-app font-bold text-[13px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Ticket className="w-4 h-4" strokeWidth={2} />
              <span>{tr('trainer:hub.convidar')}</span>
            </button>
            <button
              type="button"
              onClick={() => { setRefreshing(true); triggerHaptic(10); load(); }}
              disabled={refreshing}
              className="w-11 h-11 rounded-full glass-btn text-zinc-200 hover:text-white cursor-pointer flex items-center justify-center disabled:opacity-50"
              aria-label={tr('trainer:hub.atualizar')}
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} strokeWidth={1.75} />
            </button>
          </div>

          {/* Mobile: no máximo 2 controlos no topo (Convidar + •••) */}
          {!selectedAthleteId && (
            <div className="relative flex md:hidden items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(10);
                  setMobileMenuOpen(false);
                  setInvitingOpen(true);
                }}
                className="min-h-[44px] px-4 rounded-full bg-primary hover:bg-primary-hover glass-btn-primary text-app font-bold text-[13px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Ticket className="w-4 h-4" strokeWidth={2} />
                <span>{tr('trainer:hub.convidar')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setMobileMenuOpen((v) => !v);
                }}
                aria-label={tr('trainer:hub.maisOpcoes')}
                aria-expanded={mobileMenuOpen}
                className="w-11 h-11 rounded-full glass-btn text-zinc-200 hover:text-white cursor-pointer flex items-center justify-center"
              >
                <MoreHorizontal className="w-4 h-4" strokeWidth={1.75} />
              </button>

              {mobileMenuOpen && (
                <div className="absolute right-0 top-13 z-30 min-w-[196px] rounded-2xl bg-surface-2 border border-white/[0.12] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.75)] space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(10);
                      setMobileMenuOpen(false);
                      setTemplatesOpen(true);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.08] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Layers className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
                    <span>{tr('trainer:hub.modelosDeTreino')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(10);
                      setMobileMenuOpen(false);
                      setRefreshing(true);
                      load();
                    }}
                    disabled={refreshing}
                    className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.08] flex items-center gap-2.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-4 h-4 text-zinc-400 ${refreshing ? 'animate-spin' : ''}`} strokeWidth={1.75} />
                    <span>{tr('trainer:hub.atualizarLista')}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Ledger Editorial de Comando (sem caixas KPI) */}
        <div
          className={`${selectedAthleteId ? 'hidden md:grid' : 'grid'} max-w-6xl mx-auto px-4 sm:px-6 py-3 ${
            revenueLabel ? 'grid-cols-2 sm:grid-cols-4 gap-y-2 sm:divide-x sm:divide-white/[0.08]' : 'grid-cols-3 divide-x divide-white/[0.08]'
          } border-t border-white/[0.06]`}
        >
          <div className="pr-3">
            <span className="block text-[11px] text-zinc-400">{tr('trainer:hub.atletasAtivos')}</span>
            <span className="font-display text-[22px] font-bold tabular-nums text-white leading-tight mt-0.5 block">
              {roster.length}
            </span>
          </div>
          <div className="px-3">
            <span className="block text-[11px] text-zinc-400">{tr('trainer:hub.treinaramHoje')}</span>
            <span className="font-display text-[22px] font-bold tabular-nums text-white leading-tight mt-0.5 block">
              {activeToday}<span className="text-zinc-500 font-normal">/{roster.length}</span>
            </span>
          </div>
          <div className={revenueLabel ? 'pr-3 sm:px-3' : 'pl-3'}>
            <span className="block text-[11px] text-zinc-400">{tr('trainer:hub.aderencia7d')}</span>
            <span className="font-display text-[22px] font-bold tabular-nums text-white leading-tight mt-0.5 block">
              {avgAdherence}%
            </span>
          </div>
          {revenueLabel && (
            <div className="pl-3">
              <span className="block text-[11px] text-zinc-400">
                {tr('trainer:hub.mensalidades', { value: revenue.overdueCount > 0 ? tr('trainer:hub.atraso', { overdueCount: revenue.overdueCount }) : '' })}
              </span>
              <span className="font-display text-[22px] font-bold tabular-nums text-white leading-tight mt-0.5 block">
                {revenueLabel}
              </span>
            </div>
          )}
        </div>

        {alerts.length > 0 && (
          <div className={`${selectedAthleteId ? 'hidden md:block' : 'block'} max-w-6xl mx-auto px-4 sm:px-6 pb-3`}>
            <RedFlagList athletes={alerts} onSelect={setSelectedAthleteId} />
          </div>
        )}

        {(loadError || actionError) && (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-3 flex items-center justify-between gap-3">
            <p className="text-[12px] text-rose-400" role="alert">
              {loadError || actionError}
            </p>
            {loadError && (
              <button
                type="button"
                onClick={() => { setLoading(true); load(); }}
                className="min-h-[36px] px-3 rounded-lg bg-surface border border-white/[0.08] text-[12px] font-semibold text-white hover:bg-surface-2 cursor-pointer shrink-0"
              >
                {tr('trainer:hub.tentarNovamente')}
              </button>
            )}
          </div>
        )}
      </header>
      <div className="shrink-0 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-3 empty:hidden">
        <TrainerPlanBar refreshKey={roster.length} />
      </div>
      <div className="shrink-0 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-3 empty:hidden">
        <TrainerCredentialCard trainerId={user?.id} />
      </div>

      <div className="flex-1 min-h-0 max-w-6xl mx-auto w-full md:grid md:grid-cols-[360px_1fr] md:divide-x md:divide-white/[0.08]">
        <div className={`${selectedAthleteId ? 'hidden md:block' : 'block'} h-full min-h-0`}>
          <RosterPanel
            roster={roster}
            loading={loading}
            selectedAthleteId={selectedAthleteId}
            onSelect={setSelectedAthleteId}
            onQuickAssign={handleQuickAssign}
            onOpenInvite={() => setInvitingOpen(true)}
            search={search}
            onSearchChange={setSearch}
            filter={filter}
            onFilterChange={setFilter}
          />
        </div>

        <div className={`${selectedAthleteId ? 'block' : 'hidden md:block'} h-full min-h-0`}>
          {selectedAthleteId ? (
            <AthleteWorkspace
              key={selectedAthleteId}
              athleteId={selectedAthleteId}
              athleteSummary={selectedAthlete}
              embedded
              tags={selectedAthlete?.tags || []}
              onTagsChanged={load}
              onArchiveAthlete={handleArchiveAthlete}
              onBack={() => setSelectedAthleteId(null)}
            />
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-1.5">
              <p className="text-[14px] font-medium text-zinc-300">
                {tr('trainer:hub.selecionaUmAtletaA')}
              </p>
              <p className="text-[12px] text-zinc-500 max-w-xs">
                {tr('trainer:hub.consultaVolumeSemanalRestricoes')}
              </p>
            </div>
          )}
        </div>
      </div>

      {invitingOpen && (
        <InviteCodeSheet trainerId={user?.id} onClose={() => setInvitingOpen(false)} />
      )}

      {templatesOpen && (
        <ProgramBuilderSheet
          trainerId={user?.id}
          templateOnly
          roster={roster}
          onBulkAssigned={load}
          onClose={() => setTemplatesOpen(false)}
          onSaved={() => setTemplatesOpen(false)}
        />
      )}

      {quickAssign && (
        <ProgramBuilderSheet
          trainerId={user?.id}
          athleteId={quickAssign.athleteId}
          athleteName={quickAssign.athleteName}
          lastProgram={quickAssign.lastProgram}
          athleteRecovery={quickAssign.recovery}
          athleteInjuries={quickAssign.injuries}
          athleteLatestWeights={quickAssign.latestWeights}
          onClose={() => setQuickAssign(null)}
          onSaved={() => {
            setQuickAssign(null);
            load();
          }}
        />
      )}
    </div>
  );
}
