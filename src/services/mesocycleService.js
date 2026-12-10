/**
 * Sincroniza o mesociclo (src/utils/mesocycleState.js) com public.mesocycles quando há sessão.
 * O estado local é a fonte da verdade no aparelho; a tabela guarda o histórico e permite retomar noutro aparelho.
 */
import { supabase, isSupabaseConfigured } from '../lib/supabase.js';
import { MESO_STATE_KEY } from '../utils/mesocycleState.js';

const GUEST_ID = 'guest-local-user';
const canSync = (userId) => Boolean(isSupabaseConfigured() && supabase && userId && userId !== GUEST_ID);

const toRow = (userId, m, status) => ({
  user_id: userId,
  start_date: m.startDate,
  weeks: m.weeks,
  deload_week: m.deloadWeek ?? null,
  deload_reasons: m.deloadReasons || [],
  status,
  updated_at: new Date().toISOString()
});

const upsert = (rows) => supabase.from('mesocycles').upsert(rows, { onConflict: 'user_id,start_date' });

/**
 * Envia o mesociclo atual (ativo) e os anteriores (concluídos). Falhas ficam só no aviso da consola.
 * O ativo e o histórico vão em pedidos separados: num pedido só, as linhas do histórico (sem calibração)
 * mandariam calibration a null, e um registo do histórico recusado levaria o ativo com ele.
 */
export async function syncMesocycle(userId, state) {
  if (!canSync(userId) || !state?.startDate) return { synced: false };
  // Calibração individual (motor P2) vai só no mesociclo ativo; o histórico não a envia, para não apagar a que já lá está
  const active = { ...toRow(userId, state, 'active'), calibration: state.calibration || {}, volume_records: state.volumeRecords || [] };
  let { error } = await upsert([active]);
  if (error && /calibration|volume_records/.test(error.message || '')) ({ error } = await upsert([toRow(userId, state, 'active')]));
  if (error) {
    console.warn('Mesociclo guardado só localmente (Supabase):', error.message);
    return { synced: false, error: error.message };
  }
  // Um deload reativo pode fechar o mesociclo antes da 4.ª semana (migration 20261229 aceita 1 a 6 semanas)
  const history = (state.history || []).map((h) => toRow(userId, { ...h, deloadWeek: h.reactive ? h.weeks : null }, 'completed'));
  if (history.length) {
    const { error: historyError } = await upsert(history);
    if (historyError) console.warn('Histórico de mesociclos guardado só localmente (Supabase):', historyError.message);
  }
  return { synced: true };
}

/** Num aparelho novo (sem estado local), retoma o mesociclo ativo da conta. */
export async function restoreMesocycle(userId, storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!canSync(userId)) return false;
  try {
    if (storage?.getItem(MESO_STATE_KEY)) return false;
  } catch {
    return false;
  }
  const query = (columns) =>
    supabase.from('mesocycles').select(columns).eq('user_id', userId).eq('status', 'active').order('start_date', { ascending: false }).limit(1).maybeSingle();
  let { data, error } = await query('start_date, weeks, deload_week, deload_reasons, calibration, volume_records');
  if (error) ({ data, error } = await query('start_date, weeks, deload_week, deload_reasons'));
  if (error || !data) return false;
  try {
    storage?.setItem(MESO_STATE_KEY, JSON.stringify({
      startDate: data.start_date,
      weeks: data.weeks,
      deloadWeek: data.deload_week,
      deloadReasons: data.deload_reasons || [],
      history: [],
      dismissedUntil: null,
      calibration: data.calibration || {},
      volumeRecords: Array.isArray(data.volume_records) ? data.volume_records : []
    }));
  } catch {
    return false;
  }
  return true;
}
