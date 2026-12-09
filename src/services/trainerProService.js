/**
 * Serviços Pro do Trainer Hub v3 (mensalidades, metas 360, chat direto, exercícios próprios e periodização).
 * Degrada silenciosamente se a migration 20261205 ainda não tiver sido aplicada.
 */
import { supabase } from '../lib/supabase.js';
import { canUseTrainerHub } from './trainerService.js';
import { normalizeHabitTargets } from '../components/trainer/trainerBillingAndHabits.js';
import { tr } from '../i18n/tr.js';

const fail = (error) => ({ data: null, error: error?.message || String(error) });

// ---------- Fase 2 & 3: Mensalidades e Metas de Hábitos 360 ----------

export async function getRosterBillingAndHabits(athleteIds = []) {
  const ids = Array.from(new Set((Array.isArray(athleteIds) ? athleteIds : []).filter(Boolean)));
  if (!canUseTrainerHub() || ids.length === 0) return { data: {}, error: null };

  try {
    const { data, error } = await supabase
      .from('trainer_rosters')
      .select('athlete_id, plan_name, monthly_fee_cents, currency, billing_due_day, billing_status, last_paid_at, next_due_date, habit_targets')
      .in('athlete_id', ids)
      .eq('status', 'active');

    if (error) return { data: {}, error: null };
    const map = {};
    for (const row of data || []) {
      if (row?.athlete_id) map[row.athlete_id] = row;
    }
    return { data: map, error: null };
  } catch {
    return { data: {}, error: null };
  }
}

export async function updateRosterBilling(athleteId, payload = {}) {
  if (!canUseTrainerHub() || !athleteId) return fail(tr('trainer:proService.semSessao'));
  const fee = payload.monthlyFeeCents != null && Number.isFinite(Number(payload.monthlyFeeCents))
    ? Math.max(0, Math.round(Number(payload.monthlyFeeCents)))
    : null;
  const dueDay = payload.billingDueDay != null && Number.isFinite(Number(payload.billingDueDay))
    ? Math.min(31, Math.max(1, Math.round(Number(payload.billingDueDay))))
    : null;

  const { error } = await supabase.rpc('update_roster_billing', {
    p_athlete_id: athleteId,
    p_plan_name: (payload.planName || '').trim().slice(0, 80) || null,
    p_monthly_fee_cents: fee,
    p_currency: payload.currency || 'EUR',
    p_billing_due_day: dueDay,
    p_billing_status: payload.billingStatus || 'paid',
    p_next_due_date: payload.nextDueDate || null
  });
  if (error) return fail(error);
  return { data: true, error: null };
}

export async function markRosterPaid(athleteId, nextDueDate = null) {
  if (!canUseTrainerHub() || !athleteId) return fail(tr('trainer:proService.semSessao'));
  const { error } = await supabase.rpc('mark_roster_paid', {
    p_athlete_id: athleteId,
    p_next_due_date: nextDueDate || null
  });
  if (error) return fail(error);
  return { data: true, error: null };
}

export async function setRosterHabitTargets(athleteId, rawTargets = {}) {
  if (!canUseTrainerHub() || !athleteId) return fail(tr('trainer:proService.semSessao'));
  const clean = normalizeHabitTargets(rawTargets);
  const { error } = await supabase.rpc('set_roster_habit_targets', {
    p_athlete_id: athleteId,
    p_targets: clean
  });
  if (error) return fail(error);
  return { data: clean, error: null };
}

export async function getMyHabitTargets(userId) {
  if (!canUseTrainerHub(userId)) return { data: null, error: null };
  try {
    const { data, error } = await supabase.rpc('get_my_habit_targets');
    if (error) return { data: null, error: null };
    const row = Array.isArray(data) ? data[0] : data;
    return { data: row?.habit_targets || null, error: null };
  } catch {
    return { data: null, error: null };
  }
}

export async function getAthleteWeeklyRunsCount(athleteId) {
  if (!canUseTrainerHub() || !athleteId) return { data: 0, error: null };
  try {
    const sinceIso = new Date(Date.now() - 7 * 86400000).toISOString();
    const { count, error } = await supabase
      .from('runs')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', athleteId)
      .gte('created_at', sinceIso);
    if (error) return { data: 0, error: null };
    return { data: Number(count) || 0, error: null };
  } catch {
    return { data: 0, error: null };
  }
}

const safeHttpUrl = (raw) => {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
};

export async function listTrainerMessages(trainerId, athleteId, limit = 80) {
  if (!canUseTrainerHub() || !trainerId || !athleteId) return { data: [], error: null };
  try {
    const { data, error } = await supabase
      .from('trainer_messages')
      .select('id, trainer_id, athlete_id, sender_id, body, video_url, read_at, created_at')
      .eq('trainer_id', trainerId)
      .eq('athlete_id', athleteId)
      .order('created_at', { ascending: true })
      .limit(limit);
    if (error) return fail(error);
    return { data: data || [], error: null };
  } catch (err) {
    return fail(err);
  }
}

export async function sendTrainerMessage({ trainerId, athleteId, senderId, body, videoUrl }) {
  if (!canUseTrainerHub() || !trainerId || !athleteId || !senderId) {
    return { data: null, error: tr('trainer:proService.sessaoInvalidaParaEnviar') };
  }
  const cleanBody = typeof body === 'string' ? body.trim().slice(0, 2000) : '';
  if (!cleanBody) return { data: null, error: tr('trainer:proService.escreveUmaMensagemAntes') };
  const cleanVideoUrl = safeHttpUrl(videoUrl);
  try {
    const { data, error } = await supabase
      .from('trainer_messages')
      .insert({
        trainer_id: trainerId,
        athlete_id: athleteId,
        sender_id: senderId,
        body: cleanBody,
        video_url: cleanVideoUrl,
      })
      .select('id, trainer_id, athlete_id, sender_id, body, video_url, read_at, created_at')
      .single();
    if (error) return fail(error);
    return { data, error: null };
  } catch (err) {
    return fail(err);
  }
}

export async function markTrainerMessagesRead({ trainerId, athleteId, readerId }) {
  if (!canUseTrainerHub() || !trainerId || !athleteId || !readerId) return { error: null };
  try {
    const { error } = await supabase
      .from('trainer_messages')
      .update({ read_at: new Date().toISOString() })
      .eq('trainer_id', trainerId)
      .eq('athlete_id', athleteId)
      .neq('sender_id', readerId)
      .is('read_at', null);
    return { error: error ? error.message || String(error) : null };
  } catch (err) {
    return { error: err?.message || String(err) };
  }
}

export async function getUnreadTrainerMessagesCount({ trainerId, athleteId, readerId }) {
  if (!canUseTrainerHub() || !trainerId || !athleteId || !readerId) return { data: 0, error: null };
  try {
    const { count, error } = await supabase
      .from('trainer_messages')
      .select('id', { count: 'exact', head: true })
      .eq('trainer_id', trainerId)
      .eq('athlete_id', athleteId)
      .neq('sender_id', readerId)
      .is('read_at', null);
    if (error) return { data: 0, error: null };
    return { data: Number(count) || 0, error: null };
  } catch {
    return { data: 0, error: null };
  }
}

export async function listTrainerCustomExercises(trainerId) {
  if (!canUseTrainerHub() || !trainerId) return { data: [], error: null };
  try {
    const { data, error } = await supabase
      .from('trainer_custom_exercises')
      .select('id, trainer_id, name, muscle_group, equipment, video_url, cues, created_at')
      .eq('trainer_id', trainerId)
      .order('name', { ascending: true });
    if (error) return fail(error);
    return { data: data || [], error: null };
  } catch (err) {
    return fail(err);
  }
}

export async function createTrainerCustomExercise({ trainerId, name, muscleGroup, equipment, videoUrl, cues }) {
  if (!canUseTrainerHub() || !trainerId) {
    return { data: null, error: tr('trainer:proService.sessaoInvalidaParaCriar') };
  }
  const cleanName = typeof name === 'string' ? name.trim().slice(0, 120) : '';
  if (cleanName.length < 2) {
    return { data: null, error: tr('trainer:proService.oNomeDoExercicio') };
  }
  const cleanMuscle = typeof muscleGroup === 'string' && muscleGroup.trim() ? muscleGroup.trim().slice(0, 60) : 'Geral';
  const cleanEquip = typeof equipment === 'string' && equipment.trim() ? equipment.trim().slice(0, 60) : 'other';
  const cleanVideoUrl = safeHttpUrl(videoUrl);
  const cleanCues = typeof cues === 'string' && cues.trim() ? cues.trim().slice(0, 1000) : null;
  try {
    const { data, error } = await supabase
      .from('trainer_custom_exercises')
      .insert({
        trainer_id: trainerId,
        name: cleanName,
        muscle_group: cleanMuscle,
        equipment: cleanEquip,
        video_url: cleanVideoUrl,
        cues: cleanCues,
      })
      .select('id, trainer_id, name, muscle_group, equipment, video_url, cues, created_at')
      .single();
    if (error) return fail(error);
    return { data, error: null };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteTrainerCustomExercise(exerciseId, trainerId) {
  if (!canUseTrainerHub() || !exerciseId || !trainerId) {
    return { error: tr('trainer:proService.parametrosInvalidos') };
  }
  try {
    const { error } = await supabase
      .from('trainer_custom_exercises')
      .delete()
      .eq('id', exerciseId)
      .eq('trainer_id', trainerId);
    return { error: error ? error.message || String(error) : null };
  } catch (err) {
    return { error: err?.message || String(err) };
  }
}
