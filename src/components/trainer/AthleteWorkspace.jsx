import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue } from 'motion/react';
import { ArrowLeft, ClipboardPlus, FileDown, MessageSquare, MoreHorizontal, Share2, Tag, UserMinus } from 'lucide-react';
import { Skeleton } from '../ui/Skeleton';
import { ActionSheet } from '../ui/Sheet';
import ConfirmSheet from '../ui/ConfirmSheet';
import { useSwipeBack } from '../../hooks/useGestures';
import { useAuth } from '../../context';
import { isNativeApp } from '../../platform/native.js';
import { shareAthleteReportCard } from './trainerReportCard';
import {
  getAthleteContext,
  listAssignedProgramsForAthlete,
  archiveAssignedProgram,
  setRosterNote,
  setRosterTags,
  listAthleteFeedback,
  exportAthleteMonthlyPdf,
  getAthleteStrengthSnapshot
} from '../../services/trainerService';
import { listAthleteReadiness } from '../../services/athleteSyncService';
import { EXERCISE_CATALOG } from '../../data/exerciseMedia.js';
import { triggerHaptic } from '../../utils/audio';
import VerifiedBadge from '../ui/VerifiedBadge';
import { isAthleteVerified } from '../../utils/userVerification';
import ProgramBuilderSheet from './ProgramBuilderSheet';
import TrainerChatSheet from './TrainerChatSheet';
import { getUnreadTrainerMessagesCount } from '../../services/trainerProService';
import SectionError from './SectionError';
import AthleteToday from './AthleteToday';
import AthleteTrainingTab from './AthleteTrainingTab';
import AthleteProgressTab from './AthleteProgressTab';
import AthleteNotesTab from './AthleteNotesTab';
import WorkspaceTabs from './WorkspaceTabs';
import ReplySheet from './ReplySheet';
import AthleteAssessmentsPanel from './AthleteAssessmentsPanel';
import AthleteBillingHabitsPanel from './AthleteBillingHabitsPanel';
import { computeFourWeekVolumeTrend, extractTopPrsAndLatestWeights, formatFitnessLabels, painReportOf } from './trainerAnalytics';
import { tr } from '../../i18n/tr.js';

const TAB_IDS = ['training', 'progress', 'assessments', 'payments', 'notes'];
const tabKey = (athleteId) => `ab_trainer_tab_${athleteId}`;
/** Último segmento aberto deste atleta nesta sessão. */
const savedTab = (athleteId) => {
  try {
    const id = sessionStorage.getItem(tabKey(athleteId));
    return TAB_IDS.includes(id) ? id : 'training';
  } catch {
    return 'training';
  }
};

/**
 * Ficha do atleta: cabeçalho com o nome, bloco "Hoje" com a próxima ação e cinco segmentos.
 * Ações ocasionais (mensagem, relatórios, etiquetas, arquivar) estão no "•••".
 */
export default function AthleteWorkspace({
  athleteId,
  athleteSummary = null,
  onBack,
  onArchiveAthlete,
  tags: initialTags = [],
  onTagsChanged
}) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [context, setContext] = useState(null);
  const [programs, setPrograms] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [readiness, setReadiness] = useState([]);
  const [strengthRaw, setStrengthRaw] = useState(null);
  const [sharingReport, setSharingReport] = useState(false);
  const [buildingProgram, setBuildingProgram] = useState(null); // null | { mode, seedProgram, program }
  const [note, setNote] = useState(athleteSummary?.private_notes || '');
  const [savingNote, setSavingNote] = useState(false);
  const [noteSavedFlash, setNoteSavedFlash] = useState(false);
  const [tags, setTags] = useState(initialTags);
  const [savingTags, setSavingTags] = useState(false);
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [replyingTo, setReplyingTo] = useState(null);
  const [tab, setTab] = useState(() => savedTab(athleteId));
  const [visited, setVisited] = useState(() => [savedTab(athleteId)]);
  const noteDirtyRef = useRef(false);
  const panelPrefix = useId();
  const paneRef = useRef(null);
  const paneX = useMotionValue(0);
  // No telemóvel a ficha ocupa o ecrã: arrastar para a direita volta à lista
  useSwipeBack(paneRef, paneX, onBack, { enabled: !window.matchMedia('(min-width: 768px)').matches });
  const [loadError, setLoadError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);

  useEffect(() => {
    if (!user?.id || !athleteId) return undefined;
    let alive = true;
    getUnreadTrainerMessagesCount({
      trainerId: user.id,
      athleteId,
      readerId: user.id,
    }).then(({ data }) => {
      if (alive) setUnreadChat(data || 0);
    });
    return () => {
      alive = false;
    };
  }, [user?.id, athleteId]);

  // Atleta pedido mais recente: respostas atrasadas de outro atleta não podem escrever neste ecrã
  const latestAthleteRef = useRef(athleteId);
  latestAthleteRef.current = athleteId;

  const load = async () => {
    const requestedId = athleteId;
    try {
      const [ctx, progs, fb, checkins, snapRes] = await Promise.all([
        getAthleteContext(requestedId),
        listAssignedProgramsForAthlete(requestedId),
        listAthleteFeedback(requestedId),
        listAthleteReadiness(requestedId, 7).catch(() => []),
        getAthleteStrengthSnapshot(requestedId, 28).catch(() => ({ data: null }))
      ]);
      if (latestAthleteRef.current !== requestedId) return;
      setLoadError(ctx.error || progs.error || fb.error ? tr('trainer:workspace.naoFoiPossivelCarregar') : null);
      if (!ctx.error) {
        setContext(ctx.data);
        // Uma nota a meio não pode ser trocada pela que está guardada
        if (!noteDirtyRef.current) setNote((ctx.data?.member || athleteSummary)?.private_notes ?? '');
        if (ctx.data?.member) setTags(ctx.data.member.tags || []);
      }
      setReadiness(checkins);
      if (!progs.error) setPrograms(progs.data || []);
      if (!fb.error) setFeedback(fb.data || []);
      setStrengthRaw(snapRes?.data ? { ...snapRes.data, fetchedAt: Date.now() } : null);
    } catch {
      if (latestAthleteRef.current === requestedId) {
        setLoadError(tr('trainer:workspace.naoFoiPossivelCarregar'));
      }
    } finally {
      if (latestAthleteRef.current === requestedId) {
        setLoading(false);
      }
    }
  };

  // O Hub dá uma key por atleta: cada ficha nasce limpa
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [athleteId]);

  const persistTags = async (nextTags) => {
    const prevTags = tags;
    setTags(nextTags);
    setSavingTags(true);
    setActionError(null);
    try {
      const { error } = await setRosterTags(athleteId, nextTags);
      if (error) {
        setTags(prevTags);
        setActionError(tr('trainer:workspace.naoFoiPossivelGuardar'));
        return;
      }
      onTagsChanged?.();
    } catch {
      setTags(prevTags);
      setActionError(tr('trainer:workspace.naoFoiPossivelGuardar'));
    } finally {
      setSavingTags(false);
    }
  };

  const injuries = context?.fitness?.injuries || [];
  const activePrograms = programs.filter((p) => p.status === 'active');
  const lastProgram = programs[0] || null;

  const displayName = context?.profile?.full_name || athleteSummary?.full_name || tr('social:common.atleta');

  const fitnessLabels = useMemo(() => formatFitnessLabels(context?.fitness), [context?.fitness]);
  const volumeTrend = useMemo(
    () => (
      strengthRaw?.fetchedAt
        ? computeFourWeekVolumeTrend(strengthRaw.sessions || [], strengthRaw.logs || [], new Date(strengthRaw.fetchedAt))
        : { buckets: [], totalSessions28d: 0, totalVolume28d: 0, deltaPct: null }
    ),
    [strengthRaw]
  );
  const strengthStats = useMemo(
    () => extractTopPrsAndLatestWeights(strengthRaw?.logs || [], EXERCISE_CATALOG, 4),
    [strengthRaw]
  );

  const handleArchiveProgram = async (programId) => {
    triggerHaptic(10);
    setActionError(null);
    try {
      const { error } = await archiveAssignedProgram(programId);
      if (error) {
        setActionError(tr('trainer:workspace.naoFoiPossivelArquivar'));
        return;
      }
      load();
    } catch {
      setActionError(tr('trainer:workspace.naoFoiPossivelArquivar'));
    }
  };

  const saveNote = async () => {
    setSavingNote(true);
    // Já antes do pedido: o que for escrito enquanto grava volta a marcar a nota como alterada
    noteDirtyRef.current = false;
    setActionError(null);
    try {
      const { error } = await setRosterNote(athleteId, note);
      if (error) {
        noteDirtyRef.current = true;
        setActionError(tr('trainer:workspace.naoFoiPossivelGuardar2'));
        return;
      }
      triggerHaptic(10);
      setNoteSavedFlash(true);
      setTimeout(() => setNoteSavedFlash(false), 2000);
      onTagsChanged?.();
    } catch {
      noteDirtyRef.current = true;
      setActionError(tr('trainer:workspace.naoFoiPossivelGuardar2'));
    } finally {
      setSavingNote(false);
    }
  };

  const handleShareReportCard = async () => {
    if (sharingReport) return;
    triggerHaptic(10);
    setSharingReport(true);
    setActionError(null);
    try {
      await shareAthleteReportCard({
        athleteContext: context,
        trainerName: user?.user_metadata?.full_name || '',
        volumeTrend,
        topPrs: strengthStats.topPrs,
        programs,
        readiness
      });
    } catch {
      setActionError(tr('trainer:workspace.naoFoiPossivelGerar'));
    } finally {
      setSharingReport(false);
    }
  };

  const handleExportPdf = () => {
    triggerHaptic(10);
    exportAthleteMonthlyPdf(context, programs, feedback, {
      trainerName: user?.user_metadata?.full_name || '',
      volumeTrend,
      topPrs: strengthStats.topPrs
    });
  };

  const openBuilder = (next) => {
    triggerHaptic(10);
    setBuildingProgram(next);
  };
  const changeTab = (id) => {
    setTab(id);
    setVisited((prev) => (prev.includes(id) ? prev : [...prev, id]));
    try {
      sessionStorage.setItem(tabKey(athleteId), id);
    } catch {}
  };

  const tabs = [
    { id: 'training', label: tr('trainer:workspace.tabTreino') },
    { id: 'progress', label: tr('trainer:workspace.tabProgresso') },
    { id: 'assessments', label: tr('trainer:workspace.tabAvaliacoes') },
    { id: 'payments', label: tr('trainer:workspace.tabPagamentos') },
    { id: 'notes', label: tr('trainer:workspace.tabNotas') }
  ];

  const panels = {
    training: () => (
      <AthleteTrainingTab
        athleteId={athleteId}
        programs={programs}
        feedback={feedback}
        onEdit={(program) => openBuilder({ mode: 'edit', program })}
        onDuplicate={(program) => openBuilder({ mode: 'create', seedProgram: program })}
        onArchive={handleArchiveProgram}
        onReply={setReplyingTo}
      />
    ),
    progress: () => (
      <AthleteProgressTab
        athlete={athleteSummary}
        trend={volumeTrend}
        topPrs={strengthStats.topPrs}
        recovery={context?.recovery}
        readiness={readiness}
        failed={!strengthRaw}
        onRetry={load}
      />
    ),
    assessments: () => (
      <>
        {(fitnessLabels.summaryLine || fitnessLabels.metricsLine) && (
          <p className="pt-5 text-body text-zinc-300 tabular-nums">
            {fitnessLabels.summaryLine}
            <span className="block text-[13px] text-zinc-400">{fitnessLabels.metricsLine}</span>
          </p>
        )}
        <AthleteAssessmentsPanel athleteId={athleteId} trainerId={user?.id} athleteFitness={context?.fitness} />
      </>
    ),
    payments: () => (
      <AthleteBillingHabitsPanel
        athleteId={athleteId}
        athleteName={displayName}
        member={context?.member}
        loadError={context ? context.memberError : loadError}
        onRetry={load}
        biometrics={context?.recovery?.biometrics}
        onBillingUpdated={onTagsChanged}
      />
    ),
    notes: () => (
      <AthleteNotesTab
        note={note}
        onNoteChange={(value) => {
          noteDirtyRef.current = true;
          setNote(value);
        }}
        onSaveNote={saveNote}
        savingNote={savingNote}
        noteSaved={noteSavedFlash}
        tags={tags}
        onTagsChange={persistTags}
        savingTags={savingTags}
      />
    )
  };

  return (
    <>
      {/* As folhas ficam fora deste painel: arrastar dentro delas não volta à lista */}
      <motion.div ref={paneRef} style={{ x: paneX }} className="h-full flex flex-col bg-app">
        <header className="shrink-0 border-b border-white/[0.06] pt-[max(env(safe-area-inset-top,0px),8px)] md:pt-2">
          <div className="pl-2 pr-2 md:pl-6 md:pr-4 pb-2 flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                onBack();
              }}
              aria-label={tr('trainer:workspace.voltarALista')}
              className="md:hidden w-11 h-11 rounded-full text-zinc-300 hover:text-white cursor-pointer flex items-center justify-center shrink-0"
            >
              <ArrowLeft className="w-5 h-5" strokeWidth={1.75} />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="font-heading text-section font-semibold text-white flex items-center gap-1.5">
                <span className="truncate">{displayName}</span>
                {isAthleteVerified(context?.profile) && <VerifiedBadge size={16} profile={context?.profile} />}
              </h1>
              <p className="text-[13px] leading-[18px] text-zinc-400 truncate">{tr('trainer:workspace.acompanhamentoAtivo')}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setMenuOpen(true);
              }}
              aria-label={unreadChat > 0 ? tr('trainer:workspace.maisOpcoesPorLer', { count: unreadChat }) : tr('trainer:workspace.maisOpcoesDoAtleta')}
              className="relative w-11 h-11 rounded-full text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <MoreHorizontal className="w-5 h-5" strokeWidth={1.75} />
              {unreadChat > 0 && <span aria-hidden="true" className="absolute top-2 right-2 w-2 h-2 rounded-full bg-pro" />}
            </button>
          </div>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
          <main className="max-w-3xl pb-[calc(24px+env(safe-area-inset-bottom,0px))]">
            {(loadError || actionError) && (
              <SectionError message={loadError || actionError} onRetry={loadError ? load : undefined} className="px-4 sm:px-6 py-3 border-b border-white/[0.06]" />
            )}
            {loading ? (
              <div role="status" aria-label={tr('trainer:workspace.aCarregarAtleta')} className="px-4 sm:px-6 pt-6">
                <Skeleton className="h-8 w-3/5" />
                <Skeleton className="mt-3 h-4 w-4/5 rounded-md" />
                <Skeleton className="mt-6 h-[54px] rounded-full" />
                <Skeleton className="mt-6 h-11 rounded-full" />
                <Skeleton className="mt-6 h-40" />
              </div>
            ) : (
              <>
                <AthleteToday
                  athlete={athleteSummary}
                  feedback={feedback}
                  readiness={readiness}
                  injuries={injuries}
                  injuriesFailed={Boolean(context?.fitnessError)}
                  onRetry={load}
                  activeProgram={activePrograms[0]}
                  onPrescribe={() => openBuilder({ mode: 'create', seedProgram: lastProgram })}
                  onEdit={() => openBuilder({ mode: 'edit', program: activePrograms[0] })}
                  onReply={setReplyingTo}
                  onMessage={() => setChatOpen(true)}
                  onOpenPayments={() => changeTab('payments')}
                />
                <div className="sticky top-0 z-10 bg-app px-4 sm:px-6 py-2">
                  <WorkspaceTabs label={tr('trainer:workspace.seccoesDaFicha')} tabs={tabs} value={tab} onChange={changeTab} idPrefix={panelPrefix} />
                </div>
                {/* Um segmento já aberto fica montado: mudar de segmento não perde o que o PT estava a escrever */}
                {tabs.map(({ id }) => (
                  <div
                    key={id}
                    role="tabpanel"
                    id={`${panelPrefix}-panel-${id}`}
                    aria-labelledby={`${panelPrefix}-tab-${id}`}
                    hidden={tab !== id}
                    className="px-4 sm:px-6"
                  >
                    {visited.includes(id) && panels[id]()}
                  </div>
                ))}
              </>
            )}
          </main>
        </div>
      </motion.div>

      <AnimatePresence>
        {menuOpen && (
          <ActionSheet
            key="menu"
            title={displayName}
            onClose={() => setMenuOpen(false)}
            actions={[
              { id: 'message', icon: MessageSquare, label: tr('trainer:roster.enviarMensagem'), detail: unreadChat > 0 ? tr('trainer:workspace.porLer', { count: unreadChat }) : null, onSelect: () => setChatOpen(true) },
              activePrograms.length > 0 && { id: 'assign', icon: ClipboardPlus, label: tr('trainer:workspace.prescreverOutro'), onSelect: () => openBuilder({ mode: 'create', seedProgram: lastProgram }) },
              { id: 'card', icon: Share2, label: sharingReport ? tr('trainer:workspace.aPrepararRelatorio') : tr('trainer:workspace.partilharRelatorio'), disabled: sharingReport || loading, onSelect: handleShareReportCard },
              !isNativeApp() && { id: 'pdf', icon: FileDown, label: tr('trainer:workspace.relatorioPdf'), disabled: loading, onSelect: handleExportPdf },
              { id: 'tags', icon: Tag, label: tr('trainer:workspace.etiquetas'), disabled: loading, onSelect: () => changeTab('notes') },
              onArchiveAthlete && { id: 'unlink', icon: UserMinus, label: tr('trainer:workspace.arquivarVinculo'), danger: true, onSelect: () => setConfirmUnlink(true) }
            ]}
          />
        )}
        {confirmUnlink && (
          <ConfirmSheet
            key="unlink"
            title={tr('trainer:workspace.arquivarVinculoTitulo', { name: displayName })}
            message={tr('trainer:workspace.arquivarVinculoTexto')}
            confirmLabel={tr('trainer:workspace.arquivarVinculo')}
            onCancel={() => setConfirmUnlink(false)}
            onConfirm={() => {
              setConfirmUnlink(false);
              onArchiveAthlete(athleteId);
            }}
          />
        )}
        {replyingTo && (
          <ReplySheet
            key="reply"
            session={replyingTo}
            onClose={() => setReplyingTo(null)}
            onSaved={(sessionId, text) =>
              setFeedback((prev) => prev.map((s) => (s.id === sessionId ? { ...s, coach_reply: text || null, coach_replied_at: text ? new Date().toISOString() : null } : s)))
            }
          />
        )}
      </AnimatePresence>

      {buildingProgram && (
        <ProgramBuilderSheet
          key={buildingProgram.mode === 'edit' ? buildingProgram.program?.id : 'create'}
          trainerId={user?.id}
          athleteId={athleteId}
          athleteName={displayName}
          lastProgram={buildingProgram.mode === 'edit' ? null : (buildingProgram.seedProgram || lastProgram)}
          editingProgram={buildingProgram.mode === 'edit' ? buildingProgram.program : null}
          athleteRecovery={context?.recovery}
          athleteInjuries={injuries}
          painReport={painReportOf(athleteSummary, feedback)}
          healthDataMissing={!context || Boolean(context.fitnessError)}
          athleteLatestWeights={strengthStats.latestWeightsByCode}
          onClose={() => setBuildingProgram(null)}
          onSaved={() => {
            setBuildingProgram(null);
            load();
          }}
        />
      )}

      {chatOpen && user?.id && athleteId && (
        <TrainerChatSheet
          trainerId={user.id}
          athleteId={athleteId}
          currentUserId={user.id}
          peerName={displayName}
          peerAvatarUrl={context?.profile?.avatar_url || athleteSummary?.avatar_url}
          onClose={() => setChatOpen(false)}
          onRead={() => setUnreadChat(0)}
        />
      )}
    </>
  );
}
