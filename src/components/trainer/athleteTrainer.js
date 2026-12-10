import { localDateKey, toLocalDateKey } from '../../utils/dateKey.js';
import { sanitizeScheduledDays } from './trainerAnalytics.js';

// Uma resposta antiga já não é novidade, mesmo num aparelho novo
const REPLY_FRESH_DAYS = 14;

/** Último dia (YYYY-MM-DD) em que cada treino do PT foi feito, do histórico do aparelho e das sessões na nuvem. */
export function lastDoneByProgram(history = [], sessions = []) {
  const out = {};
  const add = (id, when) => {
    const key = toLocalDateKey(when);
    if (id && key && (!out[id] || key > out[id])) out[id] = key;
  };
  for (const w of history) add(w?.assignedProgramId, w?.completedAt || w?.timestamp);
  for (const s of sessions) add(s?.assigned_program_id, s?.completed_at);
  return out;
}

/**
 * Treino do PT sem dias marcados que ocupa o dia de hoje: o mais recente que ainda não foi feito nem expirou (um
 * treino expirado não tira o lugar ao plano do atleta). Se o treino de hoje já está feito, fica o que foi feito, para
 * o cartão não trocar de treino depois de acabar.
 */
export function pickTrainerWorkoutForToday(programs = [], { doneOn = {}, todayDone = false, now = new Date() } = {}) {
  const loose = programs.filter((p) => p && p.status !== 'archived' && sanitizeScheduledDays(p.scheduled_days).length === 0);
  if (todayDone) return loose.find((p) => doneOn[p.id] === localDateKey(now)) || null;
  const expired = (p) => Boolean(p.expires_at) && new Date(p.expires_at) < now;
  return loose.find((p) => !doneOn[p.id] && !expired(p)) || null;
}

const replyKey = (reply) => `${reply.id}:${reply.coach_replied_at || ''}`;

export const isOverdueCharge = (charge, now = new Date()) =>
  charge?.status === 'pending' && String(charge.due_date || '').slice(0, 10) < localDateKey(now);

/** O que está à espera do atleta, só o mais importante: 'payment' | 'form' | 'message' | 'reply' | null. */
export function trainerPending({ charges = [], form = null, unread = 0, reply = null, seenReply = null } = {}, now = new Date()) {
  if (charges.some((c) => isOverdueCharge(c, now))) return 'payment';
  if (form) return 'form';
  if (unread > 0) return 'message';
  if (reply?.coach_reply && replyKey(reply) !== seenReply && now - new Date(reply.coach_replied_at) < REPLY_FRESH_DAYS * 86400000) return 'reply';
  return null;
}

export { replyKey };
