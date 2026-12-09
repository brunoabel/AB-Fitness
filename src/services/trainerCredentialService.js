/**
 * Selo de profissional verificado (migration 20261206): CREF no Brasil, cédula TPTD em Portugal.
 * O PT submete; admin/CEO aprova depois de conferir no registo público. Nunca lança: devolve { data, error }.
 */
import { supabase } from '../lib/supabase.js';
import { canUseTrainerHub } from './trainerService.js';
import { tr } from '../i18n/tr.js';

const fail = (error) => ({ data: null, error: error?.message || String(error) });

export const CREDENTIAL_COUNTRIES = {
  BR: { label: tr('trainer:credentialService.brasil'), registry: 'CREF', example: '012345-G/SP', source: tr('trainer:credentialService.confefCrefDoEstado') },
  PT: { label: tr('trainer:credentialService.portugal'), registry: tr('trainer:credentialService.cedulaTptd'), example: '12345', source: 'IPDJ' }
};

/** Normaliza e valida o número antes de enviar (o servidor repete a validação). */
export function normalizeRegistry(value) {
  const clean = String(value ?? '')
    .replace(/^\s*(cref|tptd|c[ée]dula)\s*[:nº°-]*\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
  const valid = clean.length >= 3 && clean.length <= 40 && /\d{3,}/.test(clean);
  return { value: clean, valid };
}

/** Rótulo do selo, ex.: "CREF 012345-G/SP". */
export function credentialLabel(cred) {
  if (!cred) return '';
  const info = CREDENTIAL_COUNTRIES[cred.country];
  return info ? `${info.registry} ${cred.registry}` : cred.registry;
}

export async function getMyCredential(userId) {
  if (!canUseTrainerHub(userId)) return { data: null, error: null };
  const { data, error } = await supabase
    .from('trainer_credentials')
    .select('country, registry, registry_name, status, review_note, submitted_at')
    .eq('trainer_id', userId)
    .maybeSingle();
  if (error) return { data: null, error: error.message };
  return { data: data || null, error: null };
}

/** Selo aprovado de um PT (visível a qualquer utilizador com sessão). */
export async function getApprovedCredential(trainerId) {
  if (!canUseTrainerHub() || !trainerId) return { data: null, error: null };
  const { data, error } = await supabase
    .from('trainer_credentials')
    .select('country, registry, status')
    .eq('trainer_id', trainerId)
    .eq('status', 'approved')
    .maybeSingle();
  if (error) return { data: null, error: error.message };
  return { data: data || null, error: null };
}

export async function submitCredential(userId, { country, registry, registryName }) {
  if (!canUseTrainerHub(userId)) return fail(tr('trainer:credentialService.semSessao'));
  const norm = normalizeRegistry(registry);
  if (!CREDENTIAL_COUNTRIES[country] || !norm.valid) return fail(tr('trainer:credentialService.confirmeOPaisE'));
  const { error } = await supabase.rpc('submit_trainer_credential', {
    p_country: country,
    p_registry: norm.value,
    p_registry_name: (registryName || '').trim() || null
  });
  if (error) return fail(error);
  return { data: true, error: null };
}

export async function listCredentials(status = 'pending') {
  if (!canUseTrainerHub()) return { data: [], error: null };
  const { data, error } = await supabase.rpc('list_trainer_credentials', { p_status: status });
  if (error) return { data: [], error: error.message };
  return { data: data || [], error: null };
}

export async function reviewCredential(trainerId, approve, note = '') {
  if (!canUseTrainerHub() || !trainerId) return fail(tr('trainer:credentialService.semSessao'));
  const { error } = await supabase.rpc('review_trainer_credential', {
    p_trainer_id: trainerId,
    p_approve: Boolean(approve),
    p_note: note || null
  });
  if (error) return fail(error);
  return { data: true, error: null };
}
