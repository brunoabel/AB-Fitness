/**
 * Cobrança por Pix do Trainer Hub (migration 20261207). O dinheiro vai direto do aluno para a chave do PT.
 * As leituras devolvem o erro real; só uma tabela que ainda não existe conta como vazio (readFailure).
 */
import { supabase } from '../lib/supabase.js';
import { canUseTrainerHub } from './trainerService.js';
import { readFailure } from './trainerReadResult.js';
import { markRosterPaid } from './trainerProService.js';
import { computeNextMonthlyDueDate, nextDueAfterPayment } from '../components/trainer/trainerBillingAndHabits.js';
import { normalizeMerchantText, normalizePixKey } from '../utils/pixBrCode.js';
import { tr } from '../i18n/tr.js';

const fail = (error) => ({ data: null, error: error?.message || String(error) });

export async function getMyPixSettings(trainerId) {
  if (!canUseTrainerHub(trainerId) || !trainerId) return { data: null, error: null };
  try {
    const { data, error } = await supabase
      .from('trainer_pix_settings')
      .select('trainer_id, key_type, pix_key, receiver_name, receiver_city, updated_at')
      .eq('trainer_id', trainerId)
      .maybeSingle();
    if (error) return readFailure(null, error);
    return { data: data || null, error: null };
  } catch (err) {
    return readFailure(null, err);
  }
}

export async function savePixSettings({ trainerId, keyType, pixKey, receiverName, receiverCity }) {
  if (!canUseTrainerHub(trainerId) || !trainerId) return fail(tr('trainer:pixService.semSessao'));
  const norm = normalizePixKey(keyType, pixKey);
  if (norm.error) return fail(norm.error);
  const name = normalizeMerchantText(receiverName, 25);
  const city = normalizeMerchantText(receiverCity, 15);
  if (!name) return fail(tr('trainer:pixService.informeONomeDe'));
  if (!city) return fail(tr('trainer:pixService.informeACidade'));

  const row = {
    trainer_id: trainerId,
    key_type: keyType,
    pix_key: norm.key,
    receiver_name: name,
    receiver_city: city,
    updated_at: new Date().toISOString()
  };
  const { data, error } = await supabase
    .from('trainer_pix_settings')
    .upsert(row, { onConflict: 'trainer_id' })
    .select('trainer_id, key_type, pix_key, receiver_name, receiver_city, updated_at')
    .single();
  if (error) return fail(error);
  return { data, error: null };
}

/** Últimas cobranças de um aluno (lado do PT). */
export async function listAthleteCharges(trainerId, athleteId, limit = 6) {
  if (!canUseTrainerHub(trainerId) || !trainerId || !athleteId) return { data: [], error: null };
  try {
    const { data, error } = await supabase
      .from('trainer_charges')
      .select('id, athlete_id, amount_cents, reference_month, due_date, txid, status, reported_at, paid_at, created_at')
      .eq('trainer_id', trainerId)
      .eq('athlete_id', athleteId)
      .order('reference_month', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) return readFailure([], error);
    return { data: data || [], error: null };
  } catch (err) {
    return readFailure([], err);
  }
}

export async function createCharge({ athleteId, amountCents, dueDate }) {
  if (!canUseTrainerHub() || !athleteId) return fail(tr('trainer:pixService.semSessao'));
  const { data, error } = await supabase.rpc('create_trainer_charge', {
    p_athlete_id: athleteId,
    p_amount_cents: Math.round(Number(amountCents)),
    p_due_date: dueDate
  });
  if (error) return fail(error);
  return { data, error: null };
}

/** Cria as cobranças do mês que vencem em até 5 dias. Devolve quantas criou. */
export async function ensureMonthlyCharges() {
  if (!canUseTrainerHub()) return { data: 0, error: null };
  try {
    const { data, error } = await supabase.rpc('ensure_trainer_monthly_charges');
    if (error) return readFailure(0, error);
    return { data: Number(data) || 0, error: null };
  } catch (err) {
    return readFailure(0, err);
  }
}

export async function confirmChargePaid(chargeId, nextDueDate = null) {
  if (!canUseTrainerHub() || !chargeId) return fail(tr('trainer:pixService.semSessao'));
  const { error } = await supabase.rpc('confirm_trainer_charge_paid', {
    p_charge_id: chargeId,
    p_next_due_date: nextDueDate || null
  });
  if (error) return fail(error);
  return { data: true, error: null };
}

/** "Marcar como pago" a partir da lista: confirma a cobrança Pix em aberto, se houver, ou regista só o pagamento. */
export async function settleRosterPayment(trainerId, ath, now = new Date()) {
  const { data: charges, error } = await listAthleteCharges(trainerId, ath?.athlete_id);
  if (error) return fail(error);
  const open = charges.find((c) => c.status === 'pending' || c.status === 'reported');
  if (!open) return markRosterPaid(ath?.athlete_id, nextDueAfterPayment(ath, now));
  // Cada mês tem a sua cobrança: avança um mês a partir da data dela, como na ficha do atleta
  const due = String(open.due_date).slice(0, 10);
  return confirmChargePaid(open.id, computeNextMonthlyDueDate(ath.billing_due_day || Number(due.slice(8, 10)), new Date(`${due}T12:00:00Z`)));
}

export async function cancelCharge(chargeId) {
  if (!canUseTrainerHub() || !chargeId) return fail(tr('trainer:pixService.semSessao'));
  const { error } = await supabase.rpc('cancel_trainer_charge', { p_charge_id: chargeId });
  if (error) return fail(error);
  return { data: true, error: null };
}

/** Lado do aluno: cobranças em aberto com a chave do PT para montar o Pix. */
export async function getMyOpenCharges(userId) {
  if (!canUseTrainerHub(userId) || !userId) return { data: [], error: null };
  try {
    const { data, error } = await supabase.rpc('get_my_trainer_charges');
    if (error) return readFailure([], error);
    return { data: Array.isArray(data) ? data : [], error: null };
  } catch (err) {
    return readFailure([], err);
  }
}

export async function reportChargePaid(chargeId) {
  if (!canUseTrainerHub() || !chargeId) return fail(tr('trainer:pixService.semSessao'));
  const { error } = await supabase.rpc('report_trainer_charge_paid', { p_charge_id: chargeId });
  if (error) return fail(error);
  return { data: true, error: null };
}
