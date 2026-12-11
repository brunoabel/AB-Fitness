import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { WEEKLY_SCHEDULE } from '../data/workouts';
import { 
  saveExerciseWeights, 
  addWorkoutToHistory 
} from '../utils/storage';
import { isPermanentSyncError } from '../utils/syncErrors.js';
import { enqueueJob, flushQueue } from '../utils/syncQueue';
import { tr } from '../i18n/tr.js';

/**
 * Serviço Modular de Treinos e Banco de Dados (Supabase PostgreSQL & Fallback Local)
 * Separação rigorosa de responsabilidades entre regras de negócio e interface.
 */

// Busca o plano semanal personalizado do usuário logado
export async function fetchUserSchedule(userId) {
  if (!isSupabaseConfigured() || !supabase || !userId || userId === 'guest-local-user') {
    return getLocalCustomPlan() || WEEKLY_SCHEDULE;
  }

  try {
    // 1. Tentar buscar dias de treino customizados do usuário no Supabase
    const { data: days, error: daysError } = await supabase
      .from('workout_days')
      .select(`
        id,
        day_number,
        day_name,
        title,
        focus,
        duration,
        intensity,
        is_rest_day,
        badge,
        exercises:exercises (
          id,
          exercise_code,
          name,
          target_muscle,
          secondary_muscle,
          equipment,
          suggested_weight,
          suggested_reps,
          default_sets,
          rest_time_seconds,
          order_index,
          badge,
          soccer_benefit,
          tips
        )
      `)
      .eq('user_id', userId)
      .order('day_number', { ascending: true });

    if (daysError) {
      console.warn('Erro ao carregar treinos do Supabase, usando padrão local:', daysError.message);
      // Sem rede o Supabase devolve erro (não lança): fica o plano pessoal guardado, não o plano genérico
      return getLocalCustomPlan() || WEEKLY_SCHEDULE;
    }

    // Se o usuário ainda não possui treinos cadastrados no Supabase, semeia o plano padrão para ele
    if (!days || days.length === 0) {
      await seedDefaultPlanForUser(userId);
      return WEEKLY_SCHEDULE;
    }

    // Mapear dados retornados do Supabase para o formato consumido pela UI
    const mapped = days.map((d) => ({
      dayId: d.day_number,
      supabaseDayId: d.id,
      name: d.day_name,
      shortName: d.day_name.slice(0, 3),
      title: d.title,
      focus: d.focus,
      duration: d.duration,
      intensity: d.intensity,
      badge: d.badge,
      isRestDay: d.is_rest_day,
      exercises: (d.exercises || [])
        .sort((a, b) => (a.order_index || 0) - (b.order_index || 0))
        .map((ex) => ({
          id: ex.exercise_code,
          supabaseExerciseId: ex.id,
          name: ex.name,
          target: ex.target_muscle,
          secondary: ex.secondary_muscle,
          equipment: ex.equipment,
          suggestedWeight: Number(ex.suggested_weight) || 10,
          suggestedReps: ex.suggested_reps || 10,
          defaultSets: ex.default_sets || 3,
          restTime: ex.rest_time_seconds || 60,
          badge: ex.badge,
          soccerBenefit: ex.soccer_benefit,
          steps: ex.tips || [],
          breathingTip: 'Controle a respiração durante a fase de esforço.',
          beginnerMistake: 'Evite movimentos bruscos e mantenha a postura.'
        }))
    }));

    // BLINDAGEM DE SEGURANÇA: Se por qualquer motivo os treinos do Supabase vierem sem exercícios,
    // NUNCA sobrescrever com lista vazia. Mantém o cronograma padrão com todos os exercícios.
    const totalExercises = mapped.reduce((acc, d) => acc + (d.exercises?.length || 0), 0);
    if (totalExercises === 0) {
      console.warn('Treinos retornados sem exercícios no Supabase. Mantendo WEEKLY_SCHEDULE.');
      return getLocalCustomPlan() || WEEKLY_SCHEDULE;
    }

    return mapped;
  } catch (err) {
    console.error('Falha de rede ao buscar plano no Supabase:', err);
    return getLocalCustomPlan() || WEEKLY_SCHEDULE;
  }
}

// Semeia o plano personalizado inicial para o novo usuário no banco de dados isolado
export async function seedDefaultPlanForUser(userId) {
  if (!isSupabaseConfigured() || !supabase || !userId) return;

  try {
    // 1. Criar plano principal
    const { data: plan, error: planError } = await supabase
      .from('workout_plans')
      .insert({
        user_id: userId,
        title: 'AB Fitness — Performance de Atleta & Shape',
        description: 'Plano focado em atletas de futebol e hipertrofia progressiva',
        is_active: true
      })
      .select()
      .single();

    if (planError || !plan) {
      console.warn('Não foi possível semear plano no Supabase:', planError?.message);
      return;
    }

    // 2. Inserir todos os dias em lote (1 viagem HTTP em vez de 7 sequenciais)
    const dayPayloads = WEEKLY_SCHEDULE.map((day) => ({
      user_id: userId,
      plan_id: plan.id,
      day_number: day.dayId,
      day_name: day.name,
      title: day.title,
      focus: day.focus,
      duration: day.duration,
      intensity: day.intensity,
      is_rest_day: day.isRestDay,
      badge: day.badge
    }));

    const { data: insertedDays, error: daysInsertError } = await supabase
      .from('workout_days')
      .insert(dayPayloads)
      .select('id, day_number');

    if (daysInsertError || !insertedDays || insertedDays.length === 0) return;

    const dayIdByNumber = new Map(insertedDays.map((d) => [d.day_number, d.id]));

    // 3. Inserir todos os exercícios da semana num único lote
    const allExercisePayloads = [];
    WEEKLY_SCHEDULE.forEach((day) => {
      const dayRowId = dayIdByNumber.get(day.dayId);
      if (!dayRowId || !Array.isArray(day.exercises) || day.exercises.length === 0) return;
      day.exercises.forEach((ex, index) => {
        allExercisePayloads.push({
          user_id: userId,
          workout_day_id: dayRowId,
          exercise_code: ex.id,
          name: ex.name,
          target_muscle: ex.target,
          secondary_muscle: ex.secondary || null,
          equipment: ex.equipment,
          suggested_weight: ex.suggestedWeight || 10,
          suggested_reps: ex.suggestedReps || 10,
          default_sets: ex.defaultSets || 3,
          rest_time_seconds: ex.restTime || 60,
          order_index: index,
          badge: ex.badge,
          soccer_benefit: ex.soccerBenefit,
          tips: ex.steps || []
        });
      });
    });

    if (allExercisePayloads.length > 0) {
      await supabase.from('exercises').insert(allExercisePayloads);
    }
  } catch (err) {
    console.error('Erro na semeadura inicial do usuário:', err);
  }
}

// Salva sessão de treino e registros de séries no Supabase + LocalStorage
/**
 * Regista um treino concluído. Com `persistLocally: false` só sincroniza com o Supabase
 * (usado pelo treino ativo, que já grava o histórico local com o seu próprio formato).
 * @returns {Promise<{ synced: boolean, error?: string, summary: object }>}
 */
export async function recordWorkoutCompletion({
  userId,
  workout = {},
  durationSeconds,
  exercisesData,
  notes = '',
  persistLocally = true,
  assignedProgramId = null,
  sessionId: presetSessionId = null
}) {
  // 1. Calcular métricas precisas da sessão
  let totalSets = 0;
  let totalVolumeKg = 0;
  Object.values(exercisesData || {}).forEach((sets) => {
    if (Array.isArray(sets)) {
      sets.forEach((s) => {
        if (s.completed) {
          totalSets++;
          totalVolumeKg += (Number(s.weight) || 0) * (Number(s.reps) || 0);
        }
      });
    }
  });

  const durationMinutes = Math.max(1, Math.round((durationSeconds || 0) / 60));
  const now = new Date();
  const dateFormatted = now.toLocaleDateString(tr('common:localeTag'), {
    day: '2-digit',
    month: 'short'
  });

  // Atualizar LocalStorage primeiro para resposta visual instantânea e offline-ready
  const summary = {
    id: `workout_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
    workoutDayId: workout.dayId ?? null,
    workoutName: workout.name || workout.title || 'Treino',
    dayName: workout.name || workout.title || 'Treino',
    workoutTitle: workout.title || workout.name || 'Treino Concluído',
    durationSeconds: durationSeconds || 0,
    durationMinutes,
    totalSets,
    totalVolumeKg,
    date: dateFormatted,
    completedAt: now.toISOString(),
    notes,
    exerciseCount: workout.exercises?.length || 0,
    exercisesData
  };
  if (persistLocally) {
    addWorkoutToHistory(summary);
    // Salvar cargas de cada exercício no LocalStorage
    Object.entries(exercisesData || {}).forEach(([exId, sets]) => {
      saveExerciseWeights(exId, sets);
    });
  }

  // 2. Se o usuário estiver autenticado no Supabase, sincronizar na nuvem
  if (!canSyncUser(userId)) return { synced: false, summary };

  const job = {
    sessionId: presetSessionId || newSessionId(),
    userId,
    workoutName: summary.workoutName,
    workoutTitle: summary.workoutTitle,
    durationSeconds: durationSeconds || 0,
    notes,
    exercisesData,
    assignedProgramId,
    completedAt: summary.completedAt,
    queuedAt: Date.now()
  };
  // Entra na fila ANTES do envio: se o iOS matar a app a meio do pedido, o treino é reenviado no próximo arranque
  // (o envio é idempotente por sessionId). Sai da fila quando o servidor confirma.
  enqueueSync(job);
  const result = await syncSessionToCloud(job);
  if (result.synced) writeQueue(readQueue().filter((j) => j.sessionId !== job.sessionId));
  else if (await isReallyPermanent(result)) moveToDeadLetter(job, result.error);
  return { ...result, summary, sessionId: job.sessionId };
}

/* ------------------------------------------------------------------------------------------
 * Fila de sincronização offline: treinos concluídos sem rede ficam guardados e são reenviados
 * no arranque da app e quando a ligação volta. O id da sessão é gerado no cliente, por isso
 * reenviar não duplica registos (upsert da sessão + substituição dos logs dessa sessão).
 * ---------------------------------------------------------------------------------------- */
const SYNC_QUEUE_KEY = 'ab_fitness_sync_queue_v1';
const canSyncUser = (userId) => Boolean(isSupabaseConfigured() && supabase && userId && userId !== 'guest-local-user');

export function newSessionId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function readQueue() {
  try {
    const raw = localStorage.getItem(SYNC_QUEUE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeQueue(list) {
  try {
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(list));
  } catch {}
}

function enqueueSync(job) {
  writeQueue([...readQueue().filter((j) => j.sessionId !== job.sessionId), job]);
}

export const getPendingSyncCount = (userId) => readQueue().filter((j) => !userId || j.userId === userId).length;

/* Dead-letter: treinos que o servidor rejeitou de forma definitiva (dados inválidos, permissão).
 * Saem da fila para não bloquearem os seguintes; o utilizador pode tentar de novo ou descartar. */
const DEAD_LETTER_KEY = 'ab_fitness_sync_deadletter_v1';

function readDeadLetter() {
  try {
    const list = JSON.parse(localStorage.getItem(DEAD_LETTER_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeDeadLetter(list) {
  try {
    localStorage.setItem(DEAD_LETTER_KEY, JSON.stringify(list));
  } catch {}
}

function moveToDeadLetter(job, error) {
  writeQueue(readQueue().filter((j) => j.sessionId !== job.sessionId));
  writeDeadLetter([
    ...readDeadLetter().filter((j) => j.sessionId !== job.sessionId),
    { ...job, failedAt: Date.now(), lastError: String(error || 'Erro desconhecido') }
  ]);
}

export const getFailedSyncJobs = (userId) => readDeadLetter().filter((j) => !userId || j.userId === userId);

/** Devolve o treino à fila e tenta reenviar já. */
export function retryFailedSyncJob(sessionId, userId) {
  const job = readDeadLetter().find((j) => j.sessionId === sessionId);
  if (!job) return Promise.resolve(0);
  writeDeadLetter(readDeadLetter().filter((j) => j.sessionId !== sessionId));
  const { failedAt: _failedAt, lastError: _lastError, ...clean } = job;
  enqueueSync(clean);
  return flushWorkoutSyncQueue(userId);
}

export function discardFailedSyncJob(sessionId) {
  writeDeadLetter(readDeadLetter().filter((j) => j.sessionId !== sessionId));
}


const VALID_SET_TYPES = new Set(['N', 'W', 'D', 'F']);

function buildCloudLogPayloads(job) {
  const logs = [];
  Object.entries(job.exercisesData || {}).forEach(([exCode, sets]) => {
    if (!Array.isArray(sets)) return;
    sets.forEach((set, setIndex) => {
      const rawType = String(set.type || 'N').toUpperCase();
      const setType = VALID_SET_TYPES.has(rawType) ? rawType : 'N';
      const rpeNum = set.rpe !== null && set.rpe !== undefined && set.rpe !== '' ? Number(set.rpe) : null;
      const validRpe = rpeNum !== null && Number.isFinite(rpeNum) && rpeNum >= 1 && rpeNum <= 10 ? rpeNum : null;
      const durNum = set.seconds !== undefined && set.seconds !== null ? Math.round(Number(set.seconds)) : null;
      const validDuration = durNum !== null && Number.isFinite(durNum) && durNum >= 0 ? durNum : null;

      logs.push({
        exercise_code: exCode,
        set_number: setIndex + 1,
        weight_kg: Number(set.weight) || 0,
        reps_completed: Number(set.reps) || 0,
        completed: Boolean(set.completed || set.done),
        set_type: setType,
        rpe: validRpe,
        duration_seconds: validDuration
      });
    });
  });
  return logs;
}

/**
 * Um 42501 "row-level security" também aparece quando a sessão expirou e a renovação falhou (rede instável):
 * o pedido segue sem JWT. Aí o treino não pode ir para a dead-letter (invisível); fica na fila até haver sessão.
 */
async function isReallyPermanent(res) {
  if (!res?.permanent) return false;
  if (!/row-level security|42501/i.test(String(res.error || ''))) return true;
  try {
    const { data } = await supabase.auth.getSession();
    const session = data?.session;
    const expiresAtMs = Number(session?.expires_at) * 1000;
    return Boolean(session) && (!Number.isFinite(expiresAtMs) || expiresAtMs > Date.now());
  } catch {
    return false;
  }
}

async function syncSessionToCloud(job) {
  const notes = job.notes || 'Treino finalizado com sucesso no AB Fitness';
  const richLogs = buildCloudLogPayloads(job);

  // Hora real do treino (jobs antigos na fila só têm queuedAt)
  const completedAt = job.completedAt || new Date(job.queuedAt || Date.now()).toISOString();
  const fail = (error) => ({ synced: false, error: error?.message || String(error), permanent: isPermanentSyncError(error) });
  const isRpcMissing = (error) =>
    error.code === 'PGRST202' ||
    error.code === '42883' ||
    /sync_workout_session_atomic/i.test(error.message || '');

  try {
    // 1. Caminho preferencial: RPC transacional atómica (preserva set_type, rpe e duration_seconds)
    const rpcArgs = {
      p_session_id: job.sessionId,
      p_workout_day_name: job.workoutName,
      p_workout_title: job.workoutTitle,
      p_duration_seconds: job.durationSeconds,
      p_notes: notes,
      p_assigned_program_id: job.assignedProgramId || null,
      p_logs: richLogs
    };
    let { error: rpcError } = await supabase.rpc('sync_workout_session_atomic', { ...rpcArgs, p_completed_at: completedAt });
    // BD ainda sem a migration 20261134: a assinatura antiga não conhece p_completed_at
    if (rpcError && isRpcMissing(rpcError)) {
      ({ error: rpcError } = await supabase.rpc('sync_workout_session_atomic', rpcArgs));
    }

    if (!rpcError) return { synced: true };
    if (!isRpcMissing(rpcError)) return fail(rpcError);

    // 2. Fallback retrocompatível caso a migration 20261123 ainda não tenha sido aplicada na BD
    const { error: sessionError } = await supabase
      .from('workout_sessions')
      .upsert(
        {
          id: job.sessionId,
          user_id: job.userId,
          workout_day_name: job.workoutName,
          workout_title: job.workoutTitle,
          duration_seconds: job.durationSeconds,
          notes,
          assigned_program_id: job.assignedProgramId || null,
          completed_at: completedAt
        },
        { onConflict: 'id', ignoreDuplicates: true }
      );
    if (sessionError) return fail(sessionError);

    const legacyPayloads = richLogs.map((l) => ({
      user_id: job.userId,
      session_id: job.sessionId,
      exercise_code: l.exercise_code,
      set_number: l.set_number,
      weight_kg: l.weight_kg,
      reps_completed: l.reps_completed,
      completed: l.completed
    }));

    const { error: deleteError } = await supabase.from('exercise_logs').delete().eq('session_id', job.sessionId);
    if (deleteError) return fail(deleteError);
    if (legacyPayloads.length > 0) {
      const { error: logsError } = await supabase.from('exercise_logs').insert(legacyPayloads);
      if (logsError) return fail(logsError);
    }
    return { synced: true };
  } catch (err) {
    return { synced: false, error: err?.message || String(err) };
  }
}

let flushing = null;
/** Reenvia os treinos pendentes deste utilizador. Seguro para chamar várias vezes. */
export function flushWorkoutSyncQueue(userId) {
  if (!canSyncUser(userId) || (typeof navigator !== 'undefined' && navigator.onLine === false)) return Promise.resolve(0);
  if (flushing) return flushing;
  flushing = (async () => {
    let sent = 0;
    for (const job of readQueue().filter((j) => j.userId === userId)) {
      const res = await syncSessionToCloud(job);
      if (!res.synced) {
        // Erro definitivo sai da fila; transitório (rede) para o ciclo e preserva a ordem
        if (await isReallyPermanent(res)) {
          moveToDeadLetter(job, res.error);
          continue;
        }
        break;
      }
      writeQueue(readQueue().filter((j) => j.sessionId !== job.sessionId));
      sent += 1;
    }
    return sent;
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

const STORAGE_CUSTOM_PLAN_KEY = 'ab_fitness_custom_plan_v1';
const PLAN_SYNC_QUEUE_KEY = 'ab_fitness_plan_sync_queue_v1';

// Salva plano personalizado no Supabase e LocalStorage (com fila offline para reconexão)
export async function saveCustomUserPlan(userId, planDays, planTitle = 'AB Fitness — Plano Personalizado', { _fromQueue = false } = {}) {
  // Salvar no LocalStorage para resposta imediata
  try {
    localStorage.setItem(STORAGE_CUSTOM_PLAN_KEY, JSON.stringify(planDays));
  } catch {}

  // Se logado no Supabase, atualizar na nuvem sem nunca ficar sem plano:
  // insere o plano novo primeiro e só apaga os dias antigos depois de tudo gravado.
  if (isSupabaseConfigured() && supabase && userId && userId !== 'guest-local-user') {
    let newDayIds = [];
    try {
      const { data: oldDays, error: oldErr } = await supabase.from('workout_days').select('id').eq('user_id', userId);
      if (oldErr) throw oldErr;

      const { data: existingPlans } = await supabase
        .from('workout_plans')
        .select('id')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(1);

      let planRow = null;
      if (existingPlans && existingPlans.length > 0) {
        const { data: updatedPlan, error: updErr } = await supabase
          .from('workout_plans')
          .update({ title: planTitle, is_active: true, updated_at: new Date().toISOString() })
          .eq('id', existingPlans[0].id)
          .select()
          .single();
        if (updErr) throw updErr;
        planRow = updatedPlan;
      } else {
        const { data: insertedPlan, error: insErr } = await supabase
          .from('workout_plans')
          .insert({ user_id: userId, title: planTitle, is_active: true })
          .select()
          .single();
        if (insErr) throw insErr;
        planRow = insertedPlan;
      }

      const { data: dayRows, error: daysErr } = await supabase
        .from('workout_days')
        .insert(
          planDays.map((day) => ({
            user_id: userId,
            plan_id: planRow?.id,
            day_number: day.dayId,
            day_name: day.name,
            title: day.title,
            focus: day.focus,
            duration: day.duration,
            intensity: day.intensity,
            is_rest_day: day.isRestDay,
            badge: day.badge
          }))
        )
        .select('id, day_number');
      if (daysErr) throw daysErr;
      newDayIds = (dayRows || []).map((r) => r.id);

      const dayIdByNumber = new Map((dayRows || []).map((r) => [r.day_number, r.id]));
      const exPayloads = planDays.flatMap((day) =>
        (day.exercises || []).map((ex, idx) => ({
          user_id: userId,
          workout_day_id: dayIdByNumber.get(day.dayId),
          exercise_code: ex.id,
          name: ex.name,
          target_muscle: ex.target,
          secondary_muscle: ex.secondary || null,
          equipment: ex.equipment,
          suggested_weight: ex.suggestedWeight || 10,
          suggested_reps: ex.suggestedReps || 10,
          default_sets: ex.defaultSets || 3,
          rest_time_seconds: ex.restTime || 60,
          order_index: idx,
          badge: ex.badge,
          soccer_benefit: ex.soccerBenefit || null,
          tips: ex.executionSteps || ex.steps || []
        }))
      );
      if (exPayloads.length > 0) {
        const { error: exErr } = await supabase.from('exercises').insert(exPayloads);
        if (exErr) throw exErr;
      }

      const oldIds = (oldDays || []).map((d) => d.id);
      if (oldIds.length > 0) {
        const { error: delErr } = await supabase.from('workout_days').delete().in('id', oldIds);
        if (delErr) console.warn('Plano novo gravado, mas os dias antigos não foram removidos:', delErr.message);
      }
    } catch (err) {
      console.warn('Erro ao salvar plano personalizado no Supabase (plano enfileirado para sync):', err?.message || err);
      // Desfaz o que tiver sido inserido; os exercícios caem em cascata com os dias
      if (newDayIds.length > 0) {
        await supabase.from('workout_days').delete().in('id', newDayIds).then(() => {}, () => {});
      }
      if (_fromQueue) throw err;
      enqueueJob(PLAN_SYNC_QUEUE_KEY, {
        key: `plan:${userId}`,
        userId,
        planDays,
        planTitle
      });
    }
  }

  return planDays;
}

/** Reenvia alterações de plano semanal guardadas offline assim que a rede regressar. */
export async function flushPlanSyncQueue(userId) {
  if (!isSupabaseConfigured() || !supabase || !userId || userId === 'guest-local-user') {
    return 0;
  }
  return flushQueue(PLAN_SYNC_QUEUE_KEY, {
    filterFn: (job) => job.userId === userId,
    sendFn: async (job) => {
      try {
        await saveCustomUserPlan(userId, job.planDays, job.planTitle, { _fromQueue: true });
        return true;
      } catch (err) {
        return isPermanentSyncError(err) ? { skip: true, error: err?.message || err?.code } : false;
      }
    }
  });
}

// Recupera plano salvo localmente se existir e tiver exercícios válidos
export function getLocalCustomPlan() {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_PLAN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const hasExercises = parsed.some((d) => Array.isArray(d.exercises) && d.exercises.length > 0);
    return hasExercises ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Funções Exclusivas para o Painel de Administrador
 */

// Busca todos os atletas, treinos e estatísticas gerais
export async function fetchAdminAthletesData() {
  if (!isSupabaseConfigured() || !supabase) {
    return { athletes: [], sessions: [], totalLogsCount: 0, totalVolumeKg: 0, totals: null };
  }

  // Caminho preferencial (migration 20261138): totais e listas limitadas calculados no servidor
  try {
    const [summaryRes, athletesRes, sessionsRes] = await Promise.all([
      supabase.rpc('admin_dashboard_summary'),
      supabase.rpc('admin_list_athletes', { p_search: null, p_limit: 500, p_offset: 0 }),
      supabase.rpc('admin_recent_sessions', { p_limit: 100 })
    ]);
    if (!summaryRes.error && !athletesRes.error && !sessionsRes.error) {
      const summary = Array.isArray(summaryRes.data) ? summaryRes.data[0] : summaryRes.data;
      return {
        athletes: athletesRes.data || [],
        sessions: sessionsRes.data || [],
        totalLogsCount: Number(summary?.logs) || 0,
        totalVolumeKg: Math.round(Number(summary?.volume_kg) || 0),
        totals: {
          athletes: Number(summary?.athletes) || 0,
          sessions: Number(summary?.sessions) || 0,
          sessions7d: Number(summary?.sessions_7d) || 0,
          activeAthletes7d: Number(summary?.active_athletes_7d) || 0
        }
      };
    }
  } catch (err) {
    console.warn('RPCs do painel admin indisponíveis, a usar o caminho antigo:', err);
  }

  // Fallback sem a migration: lê até um teto seguro em vez de tabelas inteiras
  try {
    // 1. Buscar perfis cadastrados (limitado para evitar sobrecarga)
    const { data: athletes, error: athError } = await supabase
      .from('profiles')
      .select('id, email, full_name, avatar_url, role, created_at, is_verified, is_pro, is_premium')
      .order('created_at', { ascending: false })
      .limit(200);

    if (athError) {
      console.error('Erro ao buscar perfis de atletas:', athError);
      return { athletes: [], sessions: [], totalLogsCount: 0, totalVolumeKg: 0 };
    }

    // 2. Buscar sessões recentes concluídas (limitado)
    const { data: sessions, error: sessError } = await supabase
      .from('workout_sessions')
      .select('id, user_id, workout_day_name, workout_title, duration_seconds, completed_at')
      .order('completed_at', { ascending: false })
      .limit(200);

    if (sessError) {
      console.warn('Erro ao carregar sessões:', sessError.message);
    }

    // 3. Buscar logs recentes de exercícios para volume
    const { data: logs } = await supabase
      .from('exercise_logs')
      .select('weight_kg, reps_completed, completed')
      .order('created_at', { ascending: false })
      .limit(2000);

    const totalVolumeKg = (logs || []).reduce(
      (acc, curr) => acc + (Number(curr.weight_kg) * Number(curr.reps_completed) || 0),
      0
    );

    return {
      athletes: athletes || [],
      sessions: sessions || [],
      totalLogsCount: logs?.length || 0,
      totalVolumeKg: Math.round(totalVolumeKg),
      totals: null
    };
  } catch (err) {
    console.error('Erro no serviço administrativo:', err);
    return { athletes: [], sessions: [], totalLogsCount: 0, totalVolumeKg: 0 };
  }
}

// Busca detalhes aprofundados e histórico de um atleta específico
export async function fetchAthleteDetails(athleteId) {
  if (!isSupabaseConfigured() || !supabase || !athleteId) return null;

  try {
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, email, full_name, avatar_url, role, athlete_type, created_at, is_verified, is_pro, is_premium, trial_ends_at, timezone')
      .eq('id', athleteId)
      .maybeSingle();

    const { data: sessions } = await supabase
      .from('workout_sessions')
      .select('id, user_id, workout_day_name, workout_title, duration_seconds, completed_at, actual_rpe, pain_flag, athlete_feedback')
      .eq('user_id', athleteId)
      .order('completed_at', { ascending: false })
      .limit(50);

    const { data: plans } = await supabase
      .from('workout_plans')
      .select('id, user_id, title, description, is_active, created_at, updated_at')
      .eq('user_id', athleteId)
      .order('created_at', { ascending: false })
      .limit(10);

    return {
      profile,
      sessions: sessions || [],
      plans: plans || []
    };
  } catch (err) {
    console.error('Erro ao buscar detalhes do atleta:', err);
    return null;
  }
}

/** Promove um atleta comum a personal trainer (role = 'coach'). Só um admin pode chamar. */
export async function promoteToCoach(userId) {
  if (!isSupabaseConfigured() || !supabase || !userId) return { data: null, error: 'Sem sessão' };
  const { data, error } = await supabase.rpc('promote_to_coach', { p_user_id: userId });
  if (error) return { data: null, error: error.message };
  return { data: data?.[0] || null, error: null };
}

/** Reverte um trainer de volta a atleta comum (role = 'athlete'). Só um admin pode chamar. */
export async function demoteToAthlete(userId) {
  if (!isSupabaseConfigured() || !supabase || !userId) return { data: null, error: 'Sem sessão' };
  const { data, error } = await supabase.rpc('demote_to_athlete', { p_user_id: userId });
  if (error) return { data: null, error: error.message };
  return { data: data?.[0] || null, error: null };
}

