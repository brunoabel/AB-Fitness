import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ClipboardList, Play, MessageSquareText } from 'lucide-react';
import { useAuth } from '../../context';
import {
  listMyAssignedPrograms,
  getMyTrainer,
  getLatestCoachReplyForAthlete,
  assignedProgramToWorkout,
  canUseTrainerHub
} from '../../services/trainerService';
import { getLocalFitnessProfile } from '../../services/fitnessProfileService';
import { isBeginnerProfile } from '../onboarding/profileSchema';
import { triggerHaptic } from '../../utils/audio';

/** "Prescrito pelo teu PT": treinos avulsos atribuídos pelo trainer e última resposta ao check-in do atleta. */
export default function AssignedProgramsCard({
  onStartWorkout,
  programs: externalPrograms = null,
  trainer: externalTrainer = null,
  latestCoachReply: externalReply = null,
  externalData = false
}) {
  const { user } = useAuth();
  const reducedMotion = useReducedMotion();
  const userId = user?.id;
  const [fetchedPrograms, setFetchedPrograms] = useState([]);
  const [fetchedTrainer, setFetchedTrainer] = useState(null);
  const [fetchedReply, setFetchedReply] = useState(null);
  const isSimple = isBeginnerProfile(getLocalFitnessProfile());

  useEffect(() => {
    if (externalData || !canUseTrainerHub(userId)) return undefined;
    let alive = true;
    Promise.all([
      listMyAssignedPrograms(userId),
      getMyTrainer(),
      getLatestCoachReplyForAthlete(userId).catch(() => ({ data: null }))
    ]).then(([progs, tr, rep]) => {
      if (!alive) return;
      setFetchedPrograms(progs.data || []);
      setFetchedTrainer(tr.data || null);
      setFetchedReply(rep.data || null);
    });
    return () => {
      alive = false;
    };
  }, [userId, externalData]);

  const programs = externalData ? (externalPrograms || []) : fetchedPrograms;
  const trainer = externalData ? externalTrainer : fetchedTrainer;
  const latestReply = externalData ? externalReply : fetchedReply;
  const hasReply = Boolean(latestReply?.coach_reply);

  if (!programs.length && !hasReply) return null;

  return (
    <div className="max-w-5xl xl:max-w-6xl 2xl:max-w-[1360px] mx-auto px-4 sm:px-6 pt-1 pb-2 space-y-2">
      {hasReply && (
        <div className="px-4 py-2.5 rounded-2xl bg-surface-2/80 border-l-2 border-accent-hover flex items-start gap-2.5">
          <MessageSquareText className="w-4 h-4 text-zinc-300 shrink-0 mt-0.5" strokeWidth={1.75} />
          <p className="text-[12px] text-zinc-200 leading-relaxed min-w-0">
            <strong className="text-white">{trainer?.full_name || 'O teu PT'}</strong>
            {latestReply.workout_title ? ` (${latestReply.workout_title})` : ''}: "{latestReply.coach_reply}"
          </p>
        </div>
      )}

      {programs.length > 0 && (
        <div className="rounded-3xl bg-gradient-to-b from-surface-2/85 to-surface-2/25 border border-accent-hover/70 overflow-hidden">
          <div className="px-4 pt-3.5 pb-1 flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-zinc-300" strokeWidth={1.75} />
            <span className="text-micro uppercase tracking-wider text-zinc-400">
              Prescrito por {trainer?.full_name || 'o teu PT'}
            </span>
          </div>
          <div className="divide-y divide-white/[0.06]">
            {programs.map((p) => (
              <div key={p.id} className="px-4 py-3 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-body font-semibold text-white truncate">{p.title}</p>
                  <p className="text-[12px] text-zinc-400 tabular-nums">
                    {(p.structure_json || []).length} exercícios
                    {p.target_rpe
                      ? isSimple
                        ? ` · Esforço ${p.target_rpe}/10`
                        : ` · RPE ${p.target_rpe}`
                      : ''}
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
                  Começar
                </motion.button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
