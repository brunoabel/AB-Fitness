import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ClipboardList, Play, MessageSquareText, MessageSquare, ClipboardCheck, Check, Target } from 'lucide-react';
import { useAuth } from '../../context';
import {
  listMyAssignedPrograms,
  getMyTrainer,
  getLatestCoachReplyForAthlete,
  assignedProgramToWorkout,
  canUseTrainerHub
} from '../../services/trainerService';
import { getMyAnamnesisRequest } from '../../services/assessmentService';
import { getMyHabitTargets, getUnreadTrainerMessagesCount } from '../../services/trainerProService';
import { normalizeHabitTargets } from './trainerBillingAndHabits';
import { getLocalFitnessProfile } from '../../services/fitnessProfileService';
import { isBeginnerProfile } from '../onboarding/profileSchema';
import { triggerHaptic } from '../../utils/audio';
import AnamnesisFormSheet from './AnamnesisFormSheet';
import TrainerChatSheet from './TrainerChatSheet';
import { formatBlockBadge } from './trainerPeriodization';
import { VerifiedTrainerBadge } from './TrainerCredentialCard';
import PixChargeCard from './PixChargeCard';
import SectionError from './SectionError';
import { getMyOpenCharges } from '../../services/trainerPixService';
import { Trans } from 'react-i18next';
import { tr, decimalMark } from '../../i18n/tr.js';

/** "Prescrito pelo teu PT": treinos avulsos, resposta ao check-in, pedido de anamnese e metas de hábitos. */
export default function AssignedProgramsCard({
  onStartWorkout,
  programs: externalPrograms = null,
  trainer: externalTrainer = null,
  latestCoachReply: externalReply = null,
  externalData = false
}) {
  const { user, session } = useAuth();
  const reducedMotion = useReducedMotion();
  const userId = user?.id;
  // Sem sessão do próprio utilizador o pedido sai como anónimo e leva 401 (arranque, troca de conta, token expirado)
  const accessToken = session?.user?.id === userId ? session?.access_token : null;
  const [fetchedPrograms, setFetchedPrograms] = useState([]);
  const [fetchedTrainer, setFetchedTrainer] = useState(null);
  const [fetchedReply, setFetchedReply] = useState(null);
  const [anamnesisRequest, setAnamnesisRequest] = useState(null);
  const [anamnesisOpen, setAnamnesisOpen] = useState(false);
  const [anamnesisDoneNotice, setAnamnesisDoneNotice] = useState(false);
  const [habitTargets, setHabitTargets] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);
  const [openCharges, setOpenCharges] = useState([]);
  const [chargesFailed, setChargesFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const isSimple = isBeginnerProfile(getLocalFitnessProfile());

  useEffect(() => {
    if (externalData || !canUseTrainerHub(userId)) return undefined;
    let alive = true;
    Promise.all([
      listMyAssignedPrograms(userId),
      getMyTrainer(),
      getLatestCoachReplyForAthlete(userId).catch(() => ({ data: null }))
    ]).then(([progs, trainerRes, rep]) => {
      if (!alive) return;
      setFetchedPrograms(progs.data || []);
      setFetchedTrainer(trainerRes.data || null);
      setFetchedReply(rep.data || null);
    });
    return () => {
      alive = false;
    };
  }, [userId, externalData]);

  useEffect(() => {
    if (!canUseTrainerHub(userId) || !accessToken) return undefined;
    let alive = true;
    Promise.all([
      getMyAnamnesisRequest(userId).catch(() => ({ data: null })),
      getMyHabitTargets(userId).catch(() => ({ data: null })),
      getMyOpenCharges(userId)
    ]).then(([anamRes, habRes, chargesRes]) => {
      if (!alive) return;
      setAnamnesisRequest(anamRes?.data || null);
      setHabitTargets(habRes?.data || null);
      setOpenCharges(chargesRes?.data || []);
      setChargesFailed(Boolean(chargesRes?.error));
    });
    return () => {
      alive = false;
    };
  }, [userId, accessToken, attempt]);

  const habitSummaryParts = useMemo(() => {
    const clean = normalizeHabitTargets(habitTargets || {});
    const parts = [];
    if (clean.water_ml != null) parts.push(tr('home:assigned.lAgua', { value: (clean.water_ml / 1000).toFixed(1).replace('.', decimalMark()) }));
    if (clean.steps_daily != null) parts.push(tr('home:assigned.passosDia', { value: clean.steps_daily.toLocaleString(tr('common:localeTag')) }));
    if (clean.runs_weekly != null) parts.push(tr('home:assigned.corridasSem', { runs_weekly: clean.runs_weekly }));
    if (clean.sleep_hours != null) parts.push(tr('system:trainer.sleep', { a: clean.sleep_hours.toFixed(1).replace('.', decimalMark()) }));
    return parts;
  }, [habitTargets]);

  const programs = externalData ? (externalPrograms || []) : fetchedPrograms;
  const trainer = externalData ? externalTrainer : fetchedTrainer;
  const latestReply = externalData ? externalReply : fetchedReply;
  const hasReply = Boolean(latestReply?.coach_reply);
  const resolvedTrainerId = trainer?.trainer_id || trainer?.id || null;

  useEffect(() => {
    if (!canUseTrainerHub(userId) || !resolvedTrainerId || !accessToken) return undefined;
    let alive = true;
    getUnreadTrainerMessagesCount({
      trainerId: resolvedTrainerId,
      athleteId: userId,
      readerId: userId,
    }).then(({ data }) => {
      if (alive) setUnreadChat(data || 0);
    });
    return () => {
      alive = false;
    };
  }, [resolvedTrainerId, userId, accessToken]);

  if (
    !programs.length &&
    !hasReply &&
    !anamnesisRequest &&
    !anamnesisDoneNotice &&
    habitSummaryParts.length === 0 &&
    !resolvedTrainerId &&
    openCharges.length === 0
  ) {
    return null;
  }

  return (
    <>
      <div className="max-w-5xl xl:max-w-6xl 2xl:max-w-[1360px] mx-auto px-4 sm:px-6 pt-1 pb-2 space-y-2.5">
        {anamnesisDoneNotice && (
          <div className="px-4 py-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center gap-2 text-[12px] text-emerald-400 font-semibold">
            <Check className="w-4 h-4 shrink-0" strokeWidth={2.25} />
            <span>{tr('home:assigned.anamneseEnviadaAoTeu')}</span>
          </div>
        )}

        {chargesFailed && resolvedTrainerId && (
          <SectionError message={tr('home:assigned.falhaPagamentos')} onRetry={() => setAttempt((n) => n + 1)} />
        )}

        {openCharges.map((charge) => (
          <PixChargeCard
            key={charge.id}
            charge={charge}
            onReported={(id) =>
              setOpenCharges((list) => list.map((c) => (c.id === id ? { ...c, status: 'reported' } : c)))
            }
          />
        ))}

        {anamnesisRequest && (
          <div className="px-4 py-3.5 rounded-3xl bg-gradient-to-b from-[#0E131D] via-[#080A0F] to-[#050608] border border-white/[0.08] border-t-white/[0.14] flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <ClipboardCheck className="w-4 h-4 text-zinc-200 shrink-0 mt-0.5" strokeWidth={1.75} />
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-white truncate">
                  {tr('home:assigned.anamnesePedidaPor', { value: trainer?.full_name || tr('home:assigned.oTeuPt2') })}
                </p>
                <p className="text-[12px] text-zinc-400 mt-0.5 leading-snug">
                  {tr('home:assigned.respondeEm2Minutos')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                setAnamnesisOpen(true);
              }}
              className="min-h-[40px] px-4 rounded-full bg-primary hover:bg-zinc-200 text-app font-semibold text-xs shrink-0 cursor-pointer transition-colors"
            >
              {tr('home:assigned.preencher')}
            </button>
          </div>
        )}

        {hasReply && (
          <div className="px-4 py-2.5 rounded-2xl bg-surface-2/80 border-l-2 border-white/35 flex items-start gap-2.5">
            <MessageSquareText className="w-4 h-4 text-zinc-300 shrink-0 mt-0.5" strokeWidth={1.75} />
            <p className="text-[12px] text-zinc-200 leading-relaxed min-w-0">
              <strong className="text-white">{trainer?.full_name || tr('home:assigned.oTeuPt')}</strong>
              {latestReply.workout_title ? ` (${latestReply.workout_title})` : ''}: "{latestReply.coach_reply}"
            </p>
          </div>
        )}

        {habitSummaryParts.length > 0 && (
          <div className="px-4 py-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] flex items-center gap-2.5 text-[12px] text-zinc-300 tabular-nums">
            <Target className="w-4 h-4 text-zinc-300 shrink-0" strokeWidth={1.75} />
            <span className="truncate">
              <strong className="text-white font-semibold">{tr('home:assigned.metasDoTeuPt')}</strong> {habitSummaryParts.join(' · ')}
            </span>
          </div>
        )}

        {programs.length > 0 ? (
          <div className="rounded-3xl bg-gradient-to-b from-[#0E131D] via-[#080A0F] to-[#050608] border border-white/[0.08] border-t-white/[0.14] overflow-hidden">
            <div className="px-4 pt-3.5 pb-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ClipboardList className="w-4 h-4 text-zinc-300 shrink-0" strokeWidth={1.75} />
                <span className="text-micro uppercase tracking-wider text-zinc-400 truncate">
                  {tr('home:assigned.prescritoPor', { value: trainer?.full_name || tr('home:assigned.oTeuPt2') })}
                </span>
              </div>
              {resolvedTrainerId && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    setChatOpen(true);
                  }}
                  className="glass-btn min-h-[36px] px-3 rounded-full text-[12px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-zinc-200" strokeWidth={1.85} />
                  <span>{tr('home:assigned.falarCom', { value: trainer?.full_name?.split(' ')[0] || tr('home:assigned.pt') })}</span>
                  {unreadChat > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-white text-black text-[10px] font-bold tabular-nums">
                      {unreadChat}
                    </span>
                  )}
                </button>
              )}
            </div>
            <div className="divide-y divide-white/[0.06]">
              {programs.map((p) => {
                const blockBadge = formatBlockBadge(p);
                return (
                <div key={p.id} className="px-4 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-body font-semibold text-white truncate">{p.title}</p>
                    {blockBadge && (
                      <span className="mt-1 inline-flex items-center px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-[11px] font-semibold text-zinc-200 tabular-nums">
                        {blockBadge}
                      </span>
                    )}
                    <p className="text-[12px] text-zinc-400 tabular-nums mt-0.5">
                      {tr('home:assigned.exercicios', { length: (p.structure_json || []).length, value: p.target_rpe
                        ? isSimple
                          ? tr('home:assigned.esforco10', { target_rpe: p.target_rpe })
                          : tr('home:assigned.rpe', { target_rpe: p.target_rpe })
                        : '' })}
                    </p>
                    {p.coach_notes && (
                      <p className="text-[12px] text-zinc-300 mt-1 line-clamp-2">
                        {p.coach_notes}
                      </p>
                    )}
                  </div>
                  <motion.button
                    type="button"
                    whileTap={reducedMotion ? undefined : { scale: 0.96 }}
                    onClick={() => {
                      triggerHaptic(10);
                      onStartWorkout(
                        assignedProgramToWorkout(p, trainer?.full_name, {
                          isBeginner: isSimple,
                          latestCoachReply: latestReply
                        })
                      );
                    }}
                    className="min-h-[40px] px-4 rounded-full bg-primary hover:bg-zinc-200 text-app font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" strokeWidth={2} />
                    {tr('home:assigned.comecar')}
                  </motion.button>
                </div>
                );
              })}
            </div>
          </div>
        ) : (
          resolvedTrainerId && (
            <div className="px-4 py-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-3">
              <span className="text-[12px] text-zinc-300 truncate">
                <Trans i18nKey="home:assigned.coachedBy" values={{ name: trainer?.full_name || tr('home:assigned.oTeuPt2') }} components={{ b: <strong className="text-white" /> }} /> <VerifiedTrainerBadge trainerId={resolvedTrainerId} className="ml-1 align-middle" />
              </span>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setChatOpen(true);
                }}
                className="glass-btn min-h-[44px] px-3.5 rounded-full text-[12px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <MessageSquare className="w-3.5 h-3.5 text-zinc-200" strokeWidth={1.85} />
                <span>{tr('home:assigned.falarCom', { value: trainer?.full_name?.split(' ')[0] || tr('home:assigned.pt') })}</span>
                {unreadChat > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-white text-black text-[10px] font-bold tabular-nums">
                    {unreadChat}
                  </span>
                )}
              </button>
            </div>
          )
        )}
      </div>

      {anamnesisOpen && (
        <AnamnesisFormSheet
          userId={userId}
          trainerName={trainer?.full_name || ''}
          extraQuestions={Array.isArray(anamnesisRequest?.extra_questions) ? anamnesisRequest.extra_questions : []}
          onClose={() => setAnamnesisOpen(false)}
          onSubmitted={() => {
            setAnamnesisOpen(false);
            setAnamnesisRequest(null);
            setAnamnesisDoneNotice(true);
          }}
        />
      )}

      {chatOpen && resolvedTrainerId && userId && (
        <TrainerChatSheet
          trainerId={resolvedTrainerId}
          athleteId={userId}
          currentUserId={userId}
          peerName={trainer?.full_name || 'Personal Trainer'}
          roleLabel="Personal Trainer"
          onClose={() => setChatOpen(false)}
          onRead={() => setUnreadChat(0)}
        />
      )}
    </>
  );
}
