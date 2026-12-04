/**
 * AB Fitness — Serviço de Sincronização em Nuvem de Corridas (Supabase PostgreSQL).
 */

import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { simplifyRoute } from '../utils/runningService';
import { getRunsHistory } from '../utils/storage';
import { enqueueJob, flushQueue, readQueue, removeJobByKey } from '../utils/syncQueue';
import { isPermanentSyncError } from '../utils/syncErrors';

const RUNS_SYNC_QUEUE_KEY = 'ab_fitness_runs_sync_queue_v1';

async function deleteRunRow(runId, userId) {
  const { error } = await supabase.from('runs').delete().eq('id', runId).eq('user_id', userId);
  if (error) throw error;
}

const canSyncRuns = (userId) => Boolean(isSupabaseConfigured() && supabase && userId && userId !== 'guest-local-user');

/**
 * Apaga a corrida também na nuvem; sem isso o próximo merge (syncUserRunsFromSupabase) trazia-a de volta.
 * Sem rede fica na fila como job de apagar e o merge ignora-a até o servidor confirmar.
 */
export async function deleteRunFromSupabase(runId, userId) {
  if (!canSyncRuns(userId) || !runId) return;
  // Um envio pendente da mesma corrida recriava-a depois de apagada
  try {
    const pending = readQueue(RUNS_SYNC_QUEUE_KEY);
    const withoutUpsert = removeJobByKey(pending, `${userId}:${runId}`);
    if (withoutUpsert.length !== pending.length) localStorage.setItem(RUNS_SYNC_QUEUE_KEY, JSON.stringify(withoutUpsert));
  } catch {}
  try {
    await deleteRunRow(runId, userId);
  } catch {
    enqueueJob(RUNS_SYNC_QUEUE_KEY, { key: `${userId}:del:${runId}`, type: 'delete', userId, runId });
  }
}

async function pushRunRow(payload) {
  const { error } = await supabase
    .from('runs')
    .upsert(payload, { onConflict: 'id' });
  if (error) throw error;
}

/**
 * Salva ou sincroniza um registo de corrida na tabela `public.runs` do Supabase.
 * Em falha de rede/offline, coloca na fila persistente para reenvio automático na reconexão.
 */
export async function syncRunToSupabase(runRecord, userId) {
  if (!isSupabaseConfigured() || !supabase || !userId || userId === 'guest-local-user') {
    return runRecord;
  }

  const payload = {
    id: runRecord.id,
    user_id: userId,
    distance_km: Number(runRecord.distanceKm) || 0,
    duration_seconds: Number(runRecord.durationSeconds) || 0,
    avg_pace: runRecord.avgPace || '--:--',
    avg_pace_seconds: Number(runRecord.avgPaceSeconds) || 0,
    calories: Number(runRecord.calories) || 0,
    avg_speed_kmh: Number(runRecord.avgSpeedKmh) || 0,
    elevation_gain_m: Number(runRecord.elevationGainM) || 0,
    splits: runRecord.splits || [],
    coordinates: simplifyRoute(runRecord.coordinates || [], 600, 2.0),
    is_simulation: Boolean(runRecord.isSimulation),
    // Simulações nunca chegam ao Clube; o feed dos amigos só recebe o percurso cortado (get_friend_runs)
    is_shared: Boolean(runRecord.isShared) && !runRecord.isSimulation,
    created_at: new Date(runRecord.timestamp || Date.now()).toISOString()
  };

  // Entra na fila ANTES do envio: se o iOS matar a app a meio do pedido, a corrida é reenviada no próximo
  // arranque (upsert por id, sem duplicar). Sai da fila quando o servidor confirma.
  const jobKey = `${userId}:${payload.id}`;
  enqueueJob(RUNS_SYNC_QUEUE_KEY, { key: jobKey, userId, payload });
  try {
    await pushRunRow(payload);
    try {
      localStorage.setItem(RUNS_SYNC_QUEUE_KEY, JSON.stringify(removeJobByKey(readQueue(RUNS_SYNC_QUEUE_KEY), jobKey)));
    } catch {}
  } catch (err) {
    console.warn('Corrida guardada localmente e enfileirada para sync:', err?.message || err);
  }

  return runRecord;
}

/** Reenvia corridas que ficaram pendentes offline assim que a ligação regressa. */
export async function flushRunsSyncQueue(userId) {
  if (!isSupabaseConfigured() || !supabase || !userId || userId === 'guest-local-user') {
    return 0;
  }
  return flushQueue(RUNS_SYNC_QUEUE_KEY, {
    filterFn: (job) => job.userId === userId,
    sendFn: async (job) => {
      try {
        if (job.type === 'delete') await deleteRunRow(job.runId, job.userId);
        else await pushRunRow(job.payload);
        return true;
      } catch (err) {
        // Corrida rejeitada pelo servidor não pode bloquear as seguintes (fica na dead-letter, não se perde)
        return isPermanentSyncError(err) ? { skip: true, error: err?.message || err?.code } : false;
      }
    }
  });
}

/**
 * Busca todas as corridas salvas na nuvem para o usuário e mescla com o armazenamento local
 */
export async function syncUserRunsFromSupabase(userId) {
  if (!isSupabaseConfigured() || !supabase || !userId || userId === 'guest-local-user') {
    return getRunsHistory();
  }

  try {
    const { data, error } = await supabase
      .from('runs')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('Erro ao carregar corridas do Supabase:', error.message);
      return getRunsHistory();
    }

    if (data && data.length > 0) {
      const localRuns = getRunsHistory() || [];
      const localMap = new Map(localRuns.map((r) => [r.id, r]));
      const queued = readQueue(RUNS_SYNC_QUEUE_KEY);
      const pendingIds = new Set(queued.map((j) => j.payload?.id).filter(Boolean));
      const pendingDeletes = new Set(queued.filter((j) => j.type === 'delete').map((j) => j.runId));

      // Mesclar dados da nuvem sem sobrescrever corridas ainda pendentes de envio local
      data.forEach((row) => {
        if (pendingDeletes.has(row.id)) return;
        if (pendingIds.has(row.id) && localMap.has(row.id)) return;
        const existing = localMap.get(row.id);
        const cloudCoords = Array.isArray(row.coordinates) ? row.coordinates : [];
        const keepLocalCoords = existing && Array.isArray(existing.coordinates) && existing.coordinates.length > cloudCoords.length;
        localMap.set(row.id, {
          id: row.id,
          timestamp: new Date(row.created_at).getTime(),
          date: row.created_at,
          distanceKm: Number(row.distance_km),
          durationSeconds: Number(row.duration_seconds),
          avgPace: row.avg_pace,
          avgPaceSeconds: Number(row.avg_pace_seconds),
          calories: Number(row.calories),
          avgSpeedKmh: Number(row.avg_speed_kmh),
          elevationGainM: Number(row.elevation_gain_m),
          splits: row.splits || [],
          coordinates: keepLocalCoords ? existing.coordinates : cloudCoords,
          isSimulation: Boolean(row.is_simulation),
          isShared: Boolean(row.is_shared),
          // O objetivo/sessão guiada só existe no aparelho (a tabela runs não o guarda)
          ...(existing?.targetId ? { targetId: existing.targetId } : {})
        });
      });

      // Mesmo teto do saveRunRecord: sem ele o histórico da nuvem enchia o localStorage do aparelho
      const mergedRuns = Array.from(localMap.values())
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
        .slice(0, 100);

      // Persistir lista unificada no localStorage
      try {
        localStorage.setItem('ab_fitness_runs_v1', JSON.stringify(mergedRuns));
      } catch {}

      return mergedRuns;
    }
  } catch (err) {
    console.warn('Falha ao sincronizar histórico de corridas:', err);
  }

  return getRunsHistory();
}
