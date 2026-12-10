import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { ArrowLeft, Layers, MoreHorizontal, ShieldCheck, Users, X } from 'lucide-react';
import { useAuth } from '../../context';
import {
  getRosterOverview,
  archiveRosterLink,
  listAssignedProgramsForAthlete,
  listAthleteFeedback,
  getAthleteContext,
  getAthleteStrengthSnapshot,
  computeRosterAdherence
} from '../../services/trainerService';
import { ensureMonthlyCharges, settleRosterPayment } from '../../services/trainerPixService';
import { computeMonthlyRevenueSummary, formatCurrencyCents } from './trainerBillingAndHabits';
import { EXERCISE_CATALOG } from '../../data/exerciseMedia.js';
import { extractTopPrsAndLatestWeights, painReportOf } from './trainerAnalytics';
import { triggerHaptic } from '../../utils/audio';
import InviteCodeSheet from './InviteCodeSheet';
import TrainerCredentialCard from './TrainerCredentialCard';
import TrainerPlanBar from './TrainerPlanBar';
import RosterPanel from './RosterPanel';
import TrainerChatSheet from './TrainerChatSheet';
import Sheet, { ActionSheet } from '../ui/Sheet';
import ConfirmSheet from '../ui/ConfirmSheet';
import { trainedToday } from './rosterView';
import AthleteWorkspace from './AthleteWorkspace';
import ProgramBuilderSheet from './ProgramBuilderSheet';
import { tr } from '../../i18n/tr.js';

// Ao voltar à app a lista atualiza-se sozinha, no máximo uma vez por minuto
const STALE_MS = 60000;

/**
 * Trainer Hub: quem precisa do PT hoje e a lista de atletas. O resto (modelos, plano, selo, números) está no "•••" e
 * em folhas. Em tablet e computador a ficha abre ao lado da lista.
 */
export default function TrainerHubView({ onBack }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [roster, setRoster] = useState([]);
  const [invitingOpen, setInvitingOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [sheet, setSheet] = useState(null); // 'menu' | 'summary' | 'plan' | 'badge'
  const [chatWith, setChatWith] = useState(null);
  const [payingFor, setPayingFor] = useState(null);
  const [selectedAthleteId, setSelectedAthleteId] = useState(null);
  const [quickAssign, setQuickAssign] = useState(null); // { athleteId, athleteName, lastProgram }
  const [loadError, setLoadError] = useState(null);
  const [actionError, setActionError] = useState(null);

  const [pendingAssignId, setPendingAssignId] = useState(null);
  const pendingAssignRef = useRef(null);
  const payingRef = useRef(null);
  const mountedRef = useRef(false);
  const loadedAtRef = useRef(0);

  const load = useCallback(async () => {
    loadedAtRef.current = Date.now();
    const { data, error } = await getRosterOverview().catch((err) => ({ data: [], error: err?.message || String(err) }));
    if (!mountedRef.current) return;
    setLoadError(error ? tr('trainer:hub.naoFoiPossivelCarregar') : null);
    if (!error) setRoster(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    // Melhor esforço: se falhar, a cobrança do mês é criada na próxima abertura do Hub
    ensureMonthlyCharges();
    load();
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - loadedAtRef.current > STALE_MS) load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      mountedRef.current = false;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  const avgAdherence = computeRosterAdherence(roster);
  const revenue = useMemo(() => computeMonthlyRevenueSummary(roster), [roster]);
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

  const handleMarkPaid = async () => {
    const ath = payingFor;
    setPayingFor(null);
    // A confirmação ainda aceita toques enquanto sai do ecrã: um segundo confirmava a cobrança seguinte
    // (depois de recarregar, a linha é outro objeto e volta a poder ser paga)
    if (!ath || payingRef.current === ath) return;
    payingRef.current = ath;
    setActionError(null);
    const { error } = await settleRosterPayment(user?.id, ath).catch((err) => ({ error: err }));
    if (error) payingRef.current = null;
    if (!mountedRef.current) return;
    if (error) setActionError(tr('trainer:hub.naoFoiPossivelMarcarPago', { name: ath.full_name }));
    else load();
  };

  const handleQuickAssign = async (athleteId) => {
    // Referência e não só estado: um duplo toque chega antes do próximo desenho
    if (pendingAssignRef.current) return;
    pendingAssignRef.current = athleteId;
    setPendingAssignId(athleteId);
    setActionError(null);
    const ath = roster.find((a) => a.athlete_id === athleteId);
    try {
      const [progsRes, ctxRes, snapRes, feedbackRes] = await Promise.all([
        listAssignedProgramsForAthlete(athleteId),
        getAthleteContext(athleteId).catch(() => ({ data: null })),
        getAthleteStrengthSnapshot(athleteId, 28).catch(() => ({ data: null })),
        ath?.last_pain_flag ? listAthleteFeedback(athleteId).catch(() => ({ data: [] })) : null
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
        healthDataMissing: !ctxRes?.data || Boolean(ctxRes.data.fitnessError),
        painReport: painReportOf(ath, feedbackRes?.data),
        latestWeights: latestWeightsByCode
      });
    } catch {
      setActionError(tr('trainer:hub.naoFoiPossivelCarregar2'));
    } finally {
      pendingAssignRef.current = null;
      if (mountedRef.current) setPendingAssignId(null);
    }
  };

  const trainedCount = roster.filter((a) => trainedToday(a)).length;
  const summary = tr('trainer:hub.resumo', { count: trainedCount, total: roster.length, pct: avgAdherence });
  const closeSheet = () => setSheet(null);

  // Sem atletas não há ficha para mostrar: a lista ocupa a largura toda
  const split = loading || roster.length > 0 || Boolean(selectedAthleteId);

  return (
    <div className="h-dvh bg-app text-zinc-100 flex flex-col overflow-hidden">
      <header className={`${selectedAthleteId ? 'hidden md:block' : ''} shrink-0 w-full border-b border-white/[0.06] pt-[max(env(safe-area-inset-top,0px),8px)]`}>
        <div className="max-w-6xl mx-auto pl-2 pr-3 sm:px-5 pb-2 flex items-center gap-1">
          <button
            type="button"
            onClick={onBack}
            className="w-11 h-11 rounded-full text-zinc-300 hover:text-white cursor-pointer flex items-center justify-center shrink-0"
            aria-label={tr('trainer:hub.voltar')}
          >
            <ArrowLeft className="w-5 h-5" strokeWidth={1.75} />
          </button>
          <h1 className="min-w-0 flex-1 font-heading text-section font-semibold text-white truncate">{tr('trainer:hub.trainerHub')}</h1>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              setSheet('menu');
            }}
            aria-label={tr('trainer:hub.maisOpcoes')}
            className="w-11 h-11 rounded-full text-zinc-300 hover:text-white cursor-pointer flex items-center justify-center shrink-0"
          >
            <MoreHorizontal className="w-5 h-5" strokeWidth={1.75} />
          </button>
          {/* Sem atletas, o convite é o botão do ecrã vazio; com a ficha aberta ao lado, o CTA branco é o da ficha */}
          {roster.length > 0 && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                setInvitingOpen(true);
              }}
              className={`min-h-[44px] px-4 rounded-full font-semibold text-[14px] cursor-pointer shrink-0 ${
                selectedAthleteId ? 'glass-btn text-white' : 'bg-primary hover:bg-primary-hover glass-btn-primary text-app'
              }`}
            >
              {tr('trainer:hub.convidar')}
            </button>
          )}
        </div>
      </header>

      {actionError && (
        <div className="shrink-0 max-w-6xl mx-auto w-full pl-4 sm:pl-5 pr-1 flex items-center justify-between gap-2 border-b border-white/[0.06]">
          <p className="py-2 text-[13px] text-rose-400 leading-snug" role="alert">{actionError}</p>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label={tr('trainer:hub.fecharAviso')}
            className="w-11 h-11 flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      )}

      <div className={`flex-1 min-h-0 max-w-6xl mx-auto w-full ${split ? 'md:grid md:grid-cols-[360px_1fr] md:divide-x md:divide-white/[0.06]' : ''}`}>
        <div className={`${selectedAthleteId ? 'hidden md:block' : 'block'} h-full min-h-0`}>
          <RosterPanel
            roster={roster}
            loading={loading}
            loadError={loadError}
            onRefresh={load}
            summary={summary}
            onOpenSummary={() => setSheet('summary')}
            selectedAthleteId={selectedAthleteId}
            onSelect={setSelectedAthleteId}
            onQuickAssign={handleQuickAssign}
            onMessage={setChatWith}
            onMarkPaid={setPayingFor}
            pendingAssignId={pendingAssignId}
            onOpenInvite={() => setInvitingOpen(true)}
          />
        </div>

        <div className={`${selectedAthleteId ? 'block' : split ? 'hidden md:block' : 'hidden'} h-full min-h-0`}>
          {selectedAthleteId ? (
            <AthleteWorkspace
              key={selectedAthleteId}
              athleteId={selectedAthleteId}
              athleteSummary={selectedAthlete}
              tags={selectedAthlete?.tags || []}
              onTagsChanged={load}
              onArchiveAthlete={handleArchiveAthlete}
              onBack={() => setSelectedAthleteId(null)}
            />
          ) : (
            roster.length > 0 && (
              <p className="h-full flex items-center justify-center p-8 text-center text-body text-zinc-400">{tr('trainer:hub.escolheUmAtleta')}</p>
            )
          )}
        </div>
      </div>

      <AnimatePresence>
        {sheet === 'menu' && (
          <ActionSheet
            key="menu"
            title={tr('trainer:hub.trainerHub')}
            onClose={closeSheet}
            actions={[
              { id: 'templates', icon: Layers, label: tr('trainer:hub.modelosDeTreino'), onSelect: () => setTemplatesOpen(true) },
              { id: 'plan', icon: Users, label: tr('trainer:hub.planoELimite'), onSelect: () => setSheet('plan') },
              { id: 'badge', icon: ShieldCheck, label: tr('trainer:hub.seloVerificado'), onSelect: () => setSheet('badge') }
            ]}
          />
        )}
        {sheet === 'summary' && (
          <Sheet key="summary" title={tr('trainer:hub.resumoTitulo')} onClose={closeSheet}>
            <dl className="divide-y divide-white/[0.06]">
              {[
                [tr('trainer:hub.atletasAtivos'), roster.length],
                [tr('trainer:hub.treinaramHoje'), trainedCount],
                [tr('trainer:hub.aderencia7Dias'), `${avgAdherence}%`],
                [
                  tr('trainer:hub.mensalidadesDoMes'),
                  revenue.configuredCount > 0 ? formatCurrencyCents(revenue.totalCents, revenue.currency) : tr('trainer:hub.porDefinir'),
                  revenue.overdueCount > 0 ? tr('trainer:hub.emAtraso', { count: revenue.overdueCount }) : null
                ]
              ].map(([label, value, note]) => (
                <div key={label} className="min-h-[64px] py-2 flex items-center justify-between gap-4">
                  <dt className="min-w-0 text-body text-zinc-300">
                    {label}
                    {note && <span className="block text-[13px] text-amber-300">{note}</span>}
                  </dt>
                  <dd className="font-display text-title-xl font-bold tabular-nums text-white text-right">{value}</dd>
                </div>
              ))}
            </dl>
          </Sheet>
        )}
        {sheet === 'plan' && (
          <Sheet key="plan" title={tr('trainer:hub.planoELimite')} onClose={closeSheet}>
            <TrainerPlanBar />
          </Sheet>
        )}
        {sheet === 'badge' && (
          <Sheet key="badge" title={tr('trainer:hub.seloVerificado')} onClose={closeSheet}>
            <TrainerCredentialCard trainerId={user?.id} />
          </Sheet>
        )}
        {payingFor && (
          <ConfirmSheet
            key="paid"
            title={tr('trainer:hub.marcarPagoTitulo', { name: payingFor.full_name })}
            message={tr('trainer:hub.marcarPagoTexto')}
            confirmLabel={tr('trainer:roster.marcarComoPago')}
            onCancel={() => setPayingFor(null)}
            onConfirm={handleMarkPaid}
          />
        )}
      </AnimatePresence>

      {chatWith && user?.id && (
        <TrainerChatSheet
          trainerId={user.id}
          athleteId={chatWith.athlete_id}
          currentUserId={user.id}
          peerName={chatWith.full_name}
          onClose={() => setChatWith(null)}
        />
      )}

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
          painReport={quickAssign.painReport}
          healthDataMissing={quickAssign.healthDataMissing}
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
