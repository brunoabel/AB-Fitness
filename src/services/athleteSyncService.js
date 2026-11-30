/**
 * Sincroniza com a conta o check-in de prontidão (por dia) e as preferências de exercício.
 * Escreve primeiro no aparelho (utils/subjectiveReadiness.js, utils/exercisePreferences.js); a nuvem
 * é atualizada logo a seguir ou, sem rede, por fila (utils/syncQueue.js), filtrada por userId no envio.
 * O treinador com vínculo ativo lê estas tabelas (RLS da migration 20261148).
 */

import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { enqueueJob, flushQueue } from '../utils/syncQueue.js';
import { isPermanentSyncError } from '../utils/syncErrors.js';
import { getExercisePreferences, replaceExercisePreferences } from '../utils/exercisePreferences.js';
import { getSubjectiveReadinessToday, saveSubjectiveReadinessToday } from '../utils/subjectiveReadiness.js';
import { localDateKey } from '../utils/dateKey.js';
import { addShieldedDays, getShieldedDays, planStreakShields } from '../utils/streakShield.js';
import { mergeFootballSessions } from '../utils/football.js';

export const ATHLETE_SYNC_QUEUE_KEY = 'ab_fitness_athlete_sync_queue_v1';

const canSync = (userId) => Boolean(isSupabaseConfigured() && supabase && userId && userId !== 'guest-local-user');

function classifySupabaseResult(error) {
  if (!error) return true;
  if (isPermanentSyncError(error)) {
    return { skip: true, error: error.message || error.code || 'erro_definitivo' };
  }
  return false;
}

async function sendJob(job) {
  try {
    if (job.type === 'readiness') {
      const { error } = await supabase.from('athlete_readiness_checkins').upsert(
        {
          user_id: job.userId,
          checkin_date: job.date,
          score: job.score,
          status: job.status,
          sleep: job.sleep,
          energy: job.energy,
          soreness: job.soreness,
          updated_at: new Date(job.savedAt || Date.now()).toISOString()
        },
        { onConflict: 'user_id,checkin_date' }
      );
      return classifySupabaseResult(error);
    }
    if (job.type === 'exercise_prefs') {
      const { error } = await supabase.from('athlete_exercise_preferences').upsert(
        {
          user_id: job.userId,
          favorite: job.favorite,
          avoid: job.avoid,
          updated_at: new Date(job.updatedAt || Date.now()).toISOString()
        },
        { onConflict: 'user_id' }
      );
      return classifySupabaseResult(error);
    }
    if (job.type === 'football_session') {
      const { error } = await supabase.from('football_sessions').upsert(
        { id: job.id, user_id: job.userId, session_date: job.date, kind: job.kind, minutes: job.minutes, rpe: job.rpe },
        { onConflict: 'id' }
      );
      return classifySupabaseResult(error);
    }
    if (job.type === 'football_session_delete') {
      const { error } = await supabase.from('football_sessions').delete().eq('id', job.id).eq('user_id', job.userId);
      return classifySupabaseResult(error);
    }
    if (job.type === 'streak_shield') {
      const { error } = await supabase.from('streak_shields').insert({ user_id: job.userId, shield_date: job.date });
      if (!error || error.code === '23505') return true; // já existe: nada a fazer
      return classifySupabaseResult(error);
    }
    return true; // tipo desconhecido: descarta
  } catch {
    return false;
  }
}

async function sendOrQueue(job) {
  const result = await sendJob(job);
  if (result === false) enqueueJob(ATHLETE_SYNC_QUEUE_KEY, job);
  return result === true;
}

/** Envia o check-in de hoje (já gravado no aparelho). */
export function pushReadinessCheckin(userId, entry, today = new Date()) {
  if (!canSync(userId) || !entry || typeof entry.score !== 'number') return Promise.resolve(false);
  const date = localDateKey(today);
  return sendOrQueue({ key: `readiness:${userId}:${date}`, type: 'readiness', userId, date, ...entry });
}

/** Envia as preferências atuais do aparelho. */
export function pushExercisePreferences(userId, prefs = getExercisePreferences()) {
  if (!canSync(userId)) return Promise.resolve(false);
  return sendOrQueue({
    key: `exercise_prefs:${userId}`,
    type: 'exercise_prefs',
    userId,
    favorite: prefs.favorite || [],
    avoid: prefs.avoid || [],
    updatedAt: prefs.updatedAt || Date.now()
  });
}

/**
 * Arranque / regresso da rede: envia o que ficou em fila e acerta o aparelho com a nuvem.
 * Preferências: ganha o lado com `updated_at` mais recente. Check-in de hoje: a nuvem preenche o que falta.
 */
export async function syncAthleteData(userId) {
  if (!canSync(userId)) return;
  await flushQueue(ATHLETE_SYNC_QUEUE_KEY, { filterFn: (job) => job.userId === userId, sendFn: sendJob }).catch(() => 0);

  try {
    const { data: remote } = await supabase
      .from('athlete_exercise_preferences')
      .select('favorite, avoid, updated_at')
      .eq('user_id', userId)
      .maybeSingle();
    const local = getExercisePreferences();
    const remoteAt = remote?.updated_at ? new Date(remote.updated_at).getTime() : 0;
    if (remote && remoteAt > local.updatedAt) {
      replaceExercisePreferences({ favorite: remote.favorite, avoid: remote.avoid, updatedAt: remoteAt });
    } else if (local.updatedAt > remoteAt && (local.favorite.length || local.avoid.length || remote)) {
      await pushExercisePreferences(userId, local);
    }
  } catch {}

  try {
    const since = localDateKey(new Date(Date.now() - 60 * 86400000));
    const { data: football } = await supabase
      .from('football_sessions')
      .select('id, session_date, kind, minutes, rpe')
      .eq('user_id', userId)
      .gte('session_date', since);
    if (Array.isArray(football) && football.length) {
      mergeFootballSessions(football.map((r) => ({ id: r.id, date: r.session_date, kind: r.kind, minutes: r.minutes, rpe: r.rpe })));
    }
  } catch {}

  try {
    const { data: shields } = await supabase.from('streak_shields').select('shield_date').eq('user_id', userId);
    if (Array.isArray(shields) && shields.length) addShieldedDays(shields.map((r) => r.shield_date));
  } catch {}

  try {
    if (!getSubjectiveReadinessToday()) {
      const { data: today } = await supabase
        .from('athlete_readiness_checkins')
        .select('sleep, energy, soreness')
        .eq('user_id', userId)
        .eq('checkin_date', localDateKey(new Date()))
        .maybeSingle();
      if (today) saveSubjectiveReadinessToday(today);
    }
  } catch {}
}

/**
 * Escudo de sequência (PRO): protege a falha recente desta semana, se houver sequência a proteger.
 * Grava no aparelho e envia para a conta (athlete_streak no servidor também o conta). Devolve os dias protegidos agora.
 */
export function applyStreakShields(userId, { canShield, completedDays, schedule, runsHistory, today = new Date() }) {
  const planned = planStreakShields({ completedDays, schedule, runsHistory, shieldedDays: getShieldedDays(), canShield, today });
  if (!planned.length) return [];
  addShieldedDays(planned);
  if (canSync(userId)) {
    planned.forEach((date) => {
      sendOrQueue({ key: `shield:${userId}:${date}`, type: 'streak_shield', userId, date }).catch(() => {});
    });
  }
  return planned;
}

/** Modo Futebol: envia um treino de equipa ou jogo registado neste aparelho. */
export function pushFootballSession(userId, session) {
  if (!canSync(userId) || !session?.id) return Promise.resolve(false);
  return sendOrQueue({ key: `football:${session.id}`, type: 'football_session', userId, ...session });
}

export function deleteFootballSessionRemote(userId, id) {
  if (!canSync(userId) || !id) return Promise.resolve(false);
  return sendOrQueue({ key: `football:${id}`, type: 'football_session_delete', userId, id });
}

/** Treinador: check-ins do atleta nos últimos `days` dias (mais recente primeiro). */
export async function listAthleteReadiness(athleteId, days = 7) {
  if (!isSupabaseConfigured() || !supabase || !athleteId) return [];
  const since = new Date(Date.now() - (days - 1) * 86400000);
  const { data, error } = await supabase
    .from('athlete_readiness_checkins')
    .select('checkin_date, score, status, sleep, energy, soreness')
    .eq('user_id', athleteId)
    .gte('checkin_date', localDateKey(since))
    .order('checkin_date', { ascending: false });
  return error || !Array.isArray(data) ? [] : data;
}
