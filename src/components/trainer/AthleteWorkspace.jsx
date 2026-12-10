import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Trans } from 'react-i18next';
import {
  ArrowLeft,
  AlertTriangle,
  Plus,
  Archive,
  StickyNote,
  Tag,
  X as XIcon,
  MessageSquareText,
  MessageSquare,
  Check,
  Copy,
  UserMinus,
  FileDown,
  Activity,
  Pencil,
  TrendingUp,
  Award,
  Share2,
  MoreHorizontal
} from 'lucide-react';
import { SkeletonList } from '../ui/Skeleton';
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
import { localDateKey } from '../../utils/dateKey';
import { triggerHaptic } from '../../utils/audio';
import VerifiedBadge from '../ui/VerifiedBadge';
import { isAthleteVerified } from '../../utils/userVerification';
import ProgramBuilderSheet from './ProgramBuilderSheet';
import TrainerChatSheet from './TrainerChatSheet';
import { getUnreadTrainerMessagesCount } from '../../services/trainerProService';
import { formatBlockBadge } from './trainerPeriodization';
import SectionError from './SectionError';
import AthleteFeedback from './AthleteFeedback';
import AthleteAssessmentsPanel from './AthleteAssessmentsPanel';
import AthleteBillingHabitsPanel from './AthleteBillingHabitsPanel';
import {
  computeFourWeekVolumeTrend,
  extractTopPrsAndLatestWeights,
  formatFitnessLabels,
  formatScheduledDays,
  getProgramExpiryStatus
} from './trainerAnalytics';
import { tr, decimalMark } from '../../i18n/tr.js';
import { exerciseName } from '../../i18n/exerciseNames.js';

/**
 * Dossiê do atleta em fluxo OLED sem blocos: telemetria de 7 dias, restrições articulares,
 * prescrições ativas em ledger, feedback pós-treino e nota clínica persistida.
 */
export default function AthleteWorkspace({
  athleteId,
  athleteSummary = null,
  onBack,
  onArchiveAthlete,
  embedded = false,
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
  const [tagInput, setTagInput] = useState('');
  const [savingTags, setSavingTags] = useState(false);
  const [confirmArchiveProgId, setConfirmArchiveProgId] = useState(null);
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [openProgMenuId, setOpenProgMenuId] = useState(null);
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
    setLoading(true);
    setLoadError(null);
    try {
      const [ctx, progs, fb, checkins, snapRes] = await Promise.all([
        getAthleteContext(requestedId),
        listAssignedProgramsForAthlete(requestedId),
        listAthleteFeedback(requestedId),
        listAthleteReadiness(requestedId, 7).catch(() => []),
        getAthleteStrengthSnapshot(requestedId, 28).catch(() => ({ data: null }))
      ]);
      if (latestAthleteRef.current !== requestedId) return;
      if (ctx.error || progs.error || fb.error) {
        setLoadError(tr('trainer:workspace.naoFoiPossivelCarregar'));
      }
      if (!ctx.error) {
        setContext(ctx.data);
        setNote((ctx.data?.member || athleteSummary)?.private_notes ?? '');
        if (ctx.data?.member) setTags(ctx.data.member.tags || []);
      }
      setReadiness(checkins);
      setPrograms(progs.data || []);
      setFeedback(fb.data || []);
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

  useEffect(() => {
    setConfirmArchiveProgId(null);
    setConfirmUnlink(false);
    setHeaderMenuOpen(false);
    setOpenProgMenuId(null);
    setActionError(null);
    setChatOpen(false);
    setTags(initialTags);
    setNote(athleteSummary?.private_notes || '');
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

  const addTag = () => {
    const value = tagInput.trim();
    if (!value || tags.includes(value)) {
      setTagInput('');
      return;
    }
    setTagInput('');
    persistTags([...tags, value]);
  };

  const removeTag = (tag) => {
    triggerHaptic(8);
    persistTags(tags.filter((t) => t !== tag));
  };

  const injuries = context?.fitness?.injuries || [];
  const activePrograms = programs.filter((p) => p.status === 'active');
  const pastPrograms = programs.filter((p) => p.status !== 'active');
  const lastProgram = programs[0] || null;

  const displayName = context?.profile?.full_name || athleteSummary?.full_name || tr('social:common.atleta');
  const avatarUrl = context?.profile?.avatar_url || athleteSummary?.avatar_url || '';
  const initials = displayName.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
  const workouts7d = athleteSummary?.workouts_7d ?? 0;
  const volume7d = Math.round(Number(athleteSummary?.volume_7d_kg || 0));
  const streak = athleteSummary?.streak ?? 0;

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
  const maxBucketVol = useMemo(
    () => Math.max(1, ...volumeTrend.buckets.map((b) => b.volumeKg || 0)),
    [volumeTrend.buckets]
  );

  const handleArchiveProgram = async (programId) => {
    if (confirmArchiveProgId !== programId) {
      triggerHaptic(8);
      setConfirmArchiveProgId(programId);
      return;
    }
    triggerHaptic(10);
    setConfirmArchiveProgId(null);
    setOpenProgMenuId(null);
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
    setActionError(null);
    try {
      const { error } = await setRosterNote(athleteId, note);
      if (error) {
        setActionError(tr('trainer:workspace.naoFoiPossivelGuardar2'));
        return;
      }
      triggerHaptic(10);
      setNoteSavedFlash(true);
      setTimeout(() => setNoteSavedFlash(false), 2000);
      onTagsChanged?.();
    } catch {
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

  const handleUnlinkConfirm = async () => {
    if (!confirmUnlink) {
      triggerHaptic(8);
      setConfirmUnlink(true);
      return;
    }
    triggerHaptic(12);
    await onArchiveAthlete?.(athleteId);
  };

  const content = (
    <main className={embedded ? 'max-w-3xl px-5 sm:px-7 py-5 space-y-6' : 'max-w-3xl mx-auto w-full px-4 sm:px-6 py-5 space-y-6 flex-1'}>
      {(loadError || actionError) && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 flex items-center justify-between gap-3">
          <p className="text-[12px] text-rose-300" role="alert">
            {loadError || actionError}
          </p>
          {loadError && (
            <button
              type="button"
              onClick={load}
              className="min-h-[36px] px-3 rounded-lg bg-surface border border-white/[0.08] text-[12px] font-semibold text-white hover:bg-surface-2 cursor-pointer shrink-0"
            >
              {tr('trainer:workspace.tentarNovamente')}
            </button>
          )}
        </div>
      )}
      {loading ? (
        <SkeletonList rows={4} label={tr('trainer:workspace.aCarregarDossieDo')} />
      ) : (
        <>
          {/* Cabeçalho de Identidade e Ledger 7 Dias */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-12 h-12 rounded-full bg-white/[0.08] ring-1 ring-white/[0.15] text-white flex items-center justify-center font-heading font-bold text-[15px] shrink-0 overflow-hidden">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    initials
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-heading text-[20px] font-bold tracking-tight text-white truncate">
                      {displayName}
                    </h2>
                    {isAthleteVerified(context?.profile) && <VerifiedBadge size={16} profile={context?.profile} />}
                  </div>
                  <p className="text-[12px] text-zinc-400 truncate mt-0.5">
                    {fitnessLabels.summaryLine || tr('trainer:workspace.acompanhamentoAtivo')}
                  </p>
                  {fitnessLabels.metricsLine && (
                    <p className="text-[11px] text-zinc-500 tabular-nums truncate mt-0.5">
                      {fitnessLabels.metricsLine}
                    </p>
                  )}
                </div>
              </div>

              <div className="relative flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(10);
                    setHeaderMenuOpen(false);
                    setBuildingProgram({ mode: 'create', seedProgram: lastProgram });
                  }}
                  className="min-h-[42px] px-4 rounded-full bg-primary hover:bg-primary-hover glass-btn-primary text-app font-bold text-[13px] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" strokeWidth={2.5} />
                  <span>{tr('trainer:workspace.prescrever')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    setHeaderMenuOpen((v) => !v);
                  }}
                  aria-label={tr('trainer:workspace.maisOpcoesDoAtleta')}
                  aria-expanded={headerMenuOpen}
                  className="w-11 h-11 rounded-full glass-btn text-zinc-200 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <MoreHorizontal className="w-4 h-4" strokeWidth={1.75} />
                </button>

                {headerMenuOpen && (
                  <div className="absolute right-0 top-13 z-30 min-w-[210px] rounded-2xl bg-surface-2 border border-white/[0.12] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.75)] space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setHeaderMenuOpen(false);
                        handleShareReportCard();
                      }}
                      disabled={sharingReport}
                      className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.08] flex items-center gap-2.5 cursor-pointer disabled:opacity-50"
                    >
                      <Share2 className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
                      <span>{sharingReport ? tr('trainer:workspace.aPrepararRelatorio') : tr('trainer:workspace.partilharRelatorioVisual')}</span>
                    </button>
                    {!isNativeApp() && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(10);
                          setHeaderMenuOpen(false);
                          exportAthleteMonthlyPdf(context, programs, feedback, {
                            trainerName: user?.user_metadata?.full_name || '',
                            volumeTrend,
                            topPrs: strengthStats.topPrs
                          });
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.08] flex items-center gap-2.5 cursor-pointer"
                      >
                        <FileDown className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
                        <span>{tr('trainer:workspace.exportarPdfMensal')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(8);
                        setHeaderMenuOpen(false);
                        setChatOpen(true);
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-[13px] font-medium text-zinc-200 hover:bg-white/[0.06] flex items-center gap-2.5 cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
                      <span>{tr('trainer:workspace.mensagemDireta')}</span>
                      {unreadChat > 0 && (
                        <span className="ml-auto px-1.5 py-0.5 rounded-full bg-white text-black text-[10px] font-bold tabular-nums">
                          {unreadChat}
                        </span>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 divide-x divide-white/[0.08] border-y border-white/[0.08] py-3">
              <div className="pr-3">
                <span className="block text-[11px] text-zinc-400">{tr('trainer:workspace.sessoes7d')}</span>
                <span className="font-display text-[20px] font-bold tabular-nums text-white mt-0.5 block">
                  {workouts7d}
                </span>
              </div>
              <div className="px-3">
                <span className="block text-[11px] text-zinc-400">{tr('trainer:workspace.volume7d')}</span>
                <span className="font-display text-[20px] font-bold tabular-nums text-white mt-0.5 block">
                  {volume7d.toLocaleString(tr('common:localeTag'))} <span className="text-[12px] font-normal text-zinc-400">{tr('trainer:workspace.kg')}</span>
                </span>
              </div>
              <div className="pl-3">
                <span className="block text-[11px] text-zinc-400">{tr('trainer:workspace.sequencia')}</span>
                <span className="font-display text-[20px] font-bold tabular-nums text-white mt-0.5 block">
                  {streak} <span className="text-[12px] font-normal text-zinc-400">{tr('trainer:workspace.dias')}</span>
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setChatOpen(true);
                }}
                className="glass-btn min-h-[44px] px-4 rounded-full text-[13px] font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4 text-zinc-200" strokeWidth={1.85} />
                <span>{tr('trainer:workspace.mensagemDireta')}</span>
                {unreadChat > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-white text-black text-[11px] font-bold tabular-nums">
                    {unreadChat}
                  </span>
                )}
              </button>
            </div>

            {/* Prontidão Wearable & Fadiga Muscular do Atleta */}
            {context?.recovery && (
              <div className="p-3.5 rounded-xl bg-surface-2 border border-white/[0.08] space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-white">
                    <Activity className="w-3.5 h-3.5 text-zinc-400" />
                    {tr('trainer:workspace.prontidaoRecuperacao72h')}
                  </span>
                  {context.recovery.biometrics ? (
                    <span className="text-[11px] font-semibold text-emerald-400 tabular-nums">
                      {String(context.recovery.biometrics.provider || '').toUpperCase()} · {context.recovery.biometrics.recovery_score ?? context.recovery.biometrics.sleep_score ?? '--'}%
                      {context.recovery.biometrics.hrv_ms ? tr('trainer:workspace.hrvMs', { hrv_ms: context.recovery.biometrics.hrv_ms }) : ''}
                    </span>
                  ) : (
                    <span className="text-[11px] text-zinc-500">{tr('trainer:workspace.semWearableAtivo')}</span>
                  )}
                </div>
                {Array.isArray(context.recovery.fatigue) && context.recovery.fatigue.some((m) => Number(m.fatigue) >= 35) ? (
                  <div className="flex flex-wrap gap-1.5">
                    {context.recovery.fatigue
                      .filter((m) => Number(m.fatigue) >= 35)
                      .map((m) => (
                        <span
                          key={m.muscle_id}
                          className="px-2 py-0.5 rounded bg-white/[0.05] border border-white/[0.08] text-[11px] text-zinc-300 tabular-nums"
                        >
                          <Trans i18nKey="trainer:workspace.c0C0Rec" values={{ muscle_id: m.muscle_id, recovery: m.recovery }} components={{ c0: <strong className="text-white" /> }} />
                        </span>
                      ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-zinc-400">{tr('trainer:workspace.todasAsRegioesMusculares')}</p>
                )}
              </div>
            )}

            {/* Check-in de prontidão do atleta (sono, energia, corpo), últimos 7 dias */}
            <div className="p-3.5 rounded-xl bg-surface-2 border border-white/[0.08] space-y-2.5">
              {(() => {
                const today = readiness.find((r) => r.checkin_date === localDateKey(new Date()));
                const label = { peak: tr('trainer:workspace.prontoParaCarga'), moderate: tr('trainer:workspace.moderado'), recovery: tr('trainer:workspace.precisaDeRecuperar') };
                return (
                  <>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">{tr('trainer:workspace.checkInDeHoje')}</span>
                      {today ? (
                        <span className="text-[11px] font-semibold text-white tabular-nums">
                          {today.score}% · {label[today.status] || today.status}
                        </span>
                      ) : (
                        <span className="text-[11px] text-zinc-500">{tr('trainer:workspace.aindaSemCheckIn')}</span>
                      )}
                    </div>
                    {today && (
                      <p className="text-[11px] text-zinc-400 tabular-nums">
                        {tr('trainer:workspace.sono5Energia5', { sleep: today.sleep, energy: today.energy, soreness: today.soreness })}
                      </p>
                    )}
                    {readiness.length > 1 && (
                      <div className="flex items-end gap-1 h-8" aria-label={tr('trainer:workspace.prontidaoDosUltimos7')}>
                        {[...readiness].reverse().map((r) => (
                          <span
                            key={r.checkin_date}
                            title={`${r.checkin_date}: ${r.score}%`}
                            className="flex-1 rounded-sm bg-white/70"
                            style={{ height: `${Math.max(12, r.score)}%` }}
                          />
                        ))}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            {/* Evolução & Força (28 dias) */}
            {(volumeTrend.totalSessions28d > 0 || strengthStats.topPrs.length > 0) && (
              <div className="p-3.5 rounded-xl bg-surface-2 border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-white">
                    <TrendingUp className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.9} />
                    {tr('trainer:workspace.evolucaoForca28d')}
                  </span>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span className="text-[11px] text-zinc-400">
                      {tr('trainer:workspace.sessoes', { totalSessions28d: volumeTrend.totalSessions28d })}
                    </span>
                    {volumeTrend.deltaPct !== null && (
                      <span
                        className={`text-[11px] font-semibold ${
                          volumeTrend.deltaPct >= 0 ? 'text-emerald-400' : 'text-zinc-400'
                        }`}
                      >
                        {tr('trainer:workspace.vsSemAnt', { value: volumeTrend.deltaPct >= 0 ? `+${volumeTrend.deltaPct}%` : `${volumeTrend.deltaPct}%` })}
                      </span>
                    )}
                  </div>
                </div>

                {volumeTrend.buckets.some((b) => b.volumeKg > 0 || b.sessionsCount > 0) && (
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {volumeTrend.buckets.map((b) => {
                      const heightPct = b.volumeKg > 0 ? Math.max(18, Math.round((b.volumeKg / maxBucketVol) * 100)) : 8;
                      const volLabel = b.volumeKg >= 1000
                        ? `${(b.volumeKg / 1000).toFixed(1).replace('.', decimalMark())} t`
                        : `${b.volumeKg} kg`;
                      return (
                        <div key={b.label} className="space-y-1 text-center">
                          <div className="h-10 flex items-end justify-center">
                            <span
                              className={`w-full rounded-sm transition-[height] ${
                                b.volumeKg > 0 ? 'bg-white/75' : 'bg-white/[0.08]'
                              }`}
                              style={{ height: `${heightPct}%` }}
                              title={tr('trainer:workspace.kgSessoes', { label: b.label, value: b.volumeKg.toLocaleString(tr('common:localeTag')), sessionsCount: b.sessionsCount })}
                            />
                          </div>
                          <span className="block text-[10px] font-semibold text-white tabular-nums">{volLabel}</span>
                          <span className="block text-[10px] text-zinc-500 tabular-nums">
                            {b.label} · {b.sessionsCount}×
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {strengthStats.topPrs.length > 0 && (
                  <div className="pt-2.5 border-t border-white/[0.06] space-y-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-400">
                      <Award className="w-3 h-3" strokeWidth={2} />
                      {tr('trainer:workspace.topPrsEstimados28d')}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {strengthStats.topPrs.map((pr) => (
                        <div
                          key={pr.exerciseCode}
                          className="px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06] flex items-center justify-between gap-2"
                        >
                          <span className="text-[12px] text-zinc-200 truncate">{exerciseName(pr.name)}</span>
                          <span className="text-[11px] font-semibold text-white tabular-nums shrink-0">
                            {tr('trainer:workspace.e1rmKg', { weightKg: pr.weightKg, reps: pr.reps, e1rm: pr.e1rm })}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {context?.fitnessError && <SectionError message={tr('trainer:common.falhaFicha')} onRetry={load} />}

          {/* Restrições / Lesões em linha editorial */}
          {injuries.length > 0 && (
            <div className="border-l-2 border-rose-400 pl-3.5 py-1 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" strokeWidth={1.75} />
              <p className="text-[13px] text-zinc-200 leading-relaxed">
                <Trans i18nKey="trainer:workspace.c0RestricoesArticularesReportadas" values={{ value: injuries.join(', ') }} components={{ c0: <strong className="text-rose-400 font-semibold" /> }} />
              </p>
            </div>
          )}

          {/* Tags do Atleta */}
          <section>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400 mb-2">
              <Tag className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{tr('trainer:workspace.etiquetasDoTreinador')}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="pl-2.5 pr-1.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.08] text-[12px] font-medium text-white inline-flex items-center gap-1"
                >
                  #{tag}
                  <button
                    type="button"
                    onClick={() => removeTag(tag)}
                    aria-label={tr('trainer:workspace.removerEtiqueta', { tag: tag })}
                    className="w-4 h-4 rounded-full hover:bg-white/10 cursor-pointer flex items-center justify-center"
                  >
                    <XIcon className="w-2.5 h-2.5" strokeWidth={2.5} />
                  </button>
                </span>
              ))}
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }}
                onBlur={addTag}
                placeholder={tags.length ? tr('trainer:workspace.novaEtiqueta') : tr('trainer:workspace.exHipertrofiaVipOmbro')}
                disabled={savingTags}
                className="min-w-[140px] flex-1 px-2.5 py-1 rounded-full bg-transparent border border-dashed border-white/[0.15] text-base sm:text-[12px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-accent-hover"
              />
            </div>
          </section>

          {/* Treinos Prescritos em Ledger */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-section font-semibold text-white">
                {tr('trainer:workspace.treinosPrescritos')}
              </h3>
              {pastPrograms.length > 0 && (
                <span className="text-[12px] text-zinc-500 tabular-nums">
                  {tr('trainer:workspace.arquivadoS', { length: pastPrograms.length })}
                </span>
              )}
            </div>

            {activePrograms.length === 0 ? (
              <div className="py-6 border-y border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-[14px] font-medium text-zinc-300">
                    {tr('trainer:workspace.aindaSemTreinoAtivo')}
                  </p>
                  <p className="text-[12px] text-zinc-500 mt-0.5">
                    {tr('trainer:workspace.criaUmaPrescricaoDo')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => { triggerHaptic(10); setBuildingProgram({ mode: 'create', seedProgram: lastProgram }); }}
                  className="self-start sm:self-auto min-h-[40px] px-3.5 rounded-xl bg-primary text-app font-bold text-[13px] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" strokeWidth={2.5} />
                  {tr('trainer:workspace.prescreverPrimeiroTreino')}
                </button>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06] border-y border-white/[0.08]">
                {activePrograms.map((p) => {
                  const isConfirming = confirmArchiveProgId === p.id;
                  const daysLabel = formatScheduledDays(p.scheduled_days);
                  const expiry = getProgramExpiryStatus(p.expires_at);
                  const blockBadge = formatBlockBadge(p);
                  return (
                    <div key={p.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-semibold text-white truncate">{p.title}</p>
                        {blockBadge && (
                          <span className="mt-1 inline-flex items-center px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-[11px] font-semibold text-zinc-200 tabular-nums">
                            {blockBadge}
                          </span>
                        )}
                        <p className="text-[12px] text-zinc-400 tabular-nums mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span>{tr('trainer:workspace.exercicios', { length: (p.structure_json || []).length })}</span>
                          {p.target_rpe && <span>{tr('trainer:workspace.rpe', { target_rpe: p.target_rpe })}</span>}
                          {p.rest_timer_seconds && <span>{tr('trainer:workspace.descansoS', { rest_timer_seconds: p.rest_timer_seconds })}</span>}
                          {daysLabel && <span className="text-zinc-200 font-medium">· {daysLabel}</span>}
                          {expiry && (
                            <span
                              className={`font-semibold ${
                                expiry.expired
                                  ? 'text-rose-400'
                                  : expiry.expiringSoon
                                    ? 'text-amber-300'
                                    : 'text-zinc-400'
                              }`}
                            >
                              · {expiry.label}
                            </span>
                          )}
                        </p>
                        {p.coach_notes && (
                          <p className="text-[12px] text-zinc-300 mt-1 line-clamp-2">
                            {tr('trainer:workspace.nota', { coach_notes: p.coach_notes })}
                          </p>
                        )}
                      </div>
                      <div className="relative flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic(8);
                            setOpenProgMenuId(null);
                            setBuildingProgram({ mode: 'edit', program: p });
                          }}
                          title={tr('trainer:workspace.editarTreino')}
                          className="min-h-[38px] px-3 rounded-full glass-btn text-zinc-100 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>{tr('trainer:workspace.editar')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic(8);
                            setConfirmArchiveProgId(null);
                            setOpenProgMenuId((prev) => (prev === p.id ? null : p.id));
                          }}
                          aria-label={tr('trainer:workspace.maisAcoesPara', { title: p.title })}
                          aria-expanded={openProgMenuId === p.id}
                          className="w-9 h-9 rounded-full glass-btn text-zinc-200 hover:text-white flex items-center justify-center cursor-pointer"
                        >
                          <MoreHorizontal className="w-4 h-4" strokeWidth={1.75} />
                        </button>

                        {openProgMenuId === p.id && (
                          <div className="absolute right-0 top-11 z-30 min-w-[190px] rounded-2xl bg-surface-2 border border-white/[0.12] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.75)] space-y-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic(8);
                                setOpenProgMenuId(null);
                                setBuildingProgram({ mode: 'create', seedProgram: p });
                              }}
                              className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.08] flex items-center gap-2 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                              <span>{tr('trainer:workspace.duplicarEProgredir')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleArchiveProgram(p.id)}
                              className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold text-rose-400 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                            >
                              <Archive className="w-3.5 h-3.5" strokeWidth={1.75} />
                              <span>{isConfirming ? tr('trainer:workspace.confirmarArquivo') : tr('trainer:workspace.arquivarPrescricao')}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Feedback Recente + Inspeção Série a Série */}
          <section className="space-y-2">
            <h3 className="font-heading text-section font-semibold text-white flex items-center gap-2">
              <MessageSquareText className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
              {tr('trainer:workspace.feedbackSessoesExecutadas')}
            </h3>
            <AthleteFeedback
              sessions={feedback}
              athleteId={athleteId}
              programs={programs}
              onReplySaved={(sessionId, replyText) => {
                setFeedback((prev) =>
                  prev.map((s) =>
                    s.id === sessionId
                      ? { ...s, coach_reply: replyText || null, coach_replied_at: replyText ? new Date().toISOString() : null }
                      : s
                  )
                );
              }}
            />
          </section>

          {/* Anamnese e Avaliação Física */}
          <AthleteAssessmentsPanel
            athleteId={athleteId}
            trainerId={user?.id}
            athleteFitness={context?.fitness}
          />

          {/* Plano, Mensalidade e Metas 360 */}
          <AthleteBillingHabitsPanel
            athleteId={athleteId}
            athleteName={displayName}
            member={context?.member}
            loadError={context ? context.memberError : loadError}
            onRetry={load}
            biometrics={context?.recovery?.biometrics}
            onBillingUpdated={onTagsChanged}
          />

          {/* Nota Privada do Treinador */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-section font-semibold text-white flex items-center gap-2">
                <StickyNote className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
                {tr('trainer:workspace.notaClinicaPrivada')}
              </h3>
              {noteSavedFlash && (
                <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-400">
                  <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                  {tr('trainer:workspace.guardada')}
                </span>
              )}
            </div>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 500))}
              rows={3}
              placeholder={tr('trainer:workspace.visivelApenasParaTi')}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-base text-white placeholder:text-zinc-500 resize-none focus:outline-none focus:border-accent-hover"
            />
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={saveNote}
                disabled={savingNote}
                className="min-h-[40px] px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60 transition-colors"
              >
                {savingNote ? tr('trainer:workspace.aGuardar') : tr('trainer:workspace.guardarNota')}
              </button>

              {onArchiveAthlete && (
                <div className="flex items-center gap-2">
                  {confirmUnlink && (
                    <button
                      type="button"
                      onClick={() => setConfirmUnlink(false)}
                      className="min-h-[36px] px-2.5 text-[12px] font-medium text-zinc-400 hover:text-white cursor-pointer"
                    >
                      {tr('trainer:workspace.cancelar')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleUnlinkConfirm}
                    className={`min-h-[36px] px-3 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      confirmUnlink
                        ? 'bg-rose-500/20 border border-rose-400/40 text-rose-300'
                        : 'text-zinc-500 hover:text-rose-400'
                    }`}
                  >
                    <UserMinus className="w-3.5 h-3.5" strokeWidth={1.75} />
                    {confirmUnlink ? tr('trainer:workspace.confirmarArquivoDoVinculo') : tr('trainer:workspace.arquivarVinculo')}
                  </button>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );

  return (
    <div className={embedded ? 'h-full overflow-y-auto' : 'min-h-dvh bg-app text-zinc-100 flex flex-col'}>
      {!embedded && (
        <header className="sticky top-0 z-20 w-full bg-surface/95 backdrop-blur-md border-b border-white/[0.08] pt-[max(env(safe-area-inset-top,0px),12px)]">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-2.5 pb-3 flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label={tr('trainer:workspace.voltarALista')}
              className="w-11 h-11 rounded-xl bg-surface-2 border border-white/[0.08] text-zinc-300 hover:text-white cursor-pointer active:scale-95 flex items-center justify-center"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <h1 className="font-heading text-section font-semibold text-white truncate flex items-center gap-1.5">
              <span>{displayName}</span>
              {isAthleteVerified(context?.profile) && <VerifiedBadge size={16} profile={context?.profile} />}
            </h1>
          </div>
        </header>
      )}

      {content}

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
          roleLabel="Canal clinico direto"
          onClose={() => setChatOpen(false)}
          onRead={() => setUnreadChat(0)}
        />
      )}
    </div>
  );
}
