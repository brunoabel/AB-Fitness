import { supabase, isSupabaseConfigured } from '../lib/supabase.js';
import { normalizeVipCode } from '../utils/vipPass.js';

export const PENDING_VIP_CODE_KEY = 'ab_fitness_pending_vip_code_v1';

export function savePendingVipCode(code) {
  const clean = normalizeVipCode(code);
  try {
    if (clean) localStorage.setItem(PENDING_VIP_CODE_KEY, clean);
  } catch {}
  return clean;
}

export function readPendingVipCode() {
  try {
    return normalizeVipCode(localStorage.getItem(PENDING_VIP_CODE_KEY) || '');
  } catch {
    return '';
  }
}

export function clearPendingVipCode() {
  try {
    localStorage.removeItem(PENDING_VIP_CODE_KEY);
  } catch {}
}

export async function previewVipPass(code) {
  const clean = normalizeVipCode(code);
  if (!clean || !isSupabaseConfigured() || !supabase) {
    return { data: { valid: false }, error: null };
  }
  try {
    const { data, error } = await supabase.rpc('preview_vip_pass', { p_code: clean });
    if (error) return { data: { valid: false }, error: error.message };
    return { data: data || { valid: false }, error: null };
  } catch (err) {
    return { data: { valid: false }, error: err?.message || 'Erro ao validar convite.' };
  }
}

export async function redeemVipPass(code) {
  const clean = normalizeVipCode(code);
  if (!clean) return { data: null, error: 'Indica um código de convite válido.' };
  if (!isSupabaseConfigured() || !supabase) {
    return { data: null, error: 'Serviço indisponível offline.' };
  }
  try {
    const { data, error } = await supabase.rpc('redeem_vip_pass', { p_code: clean });
    if (error) return { data: null, error: error.message || 'Não foi possível ativar o passe VIP.' };
    return { data, error: null };
  } catch (err) {
    return { data: null, error: err?.message || 'Não foi possível ativar o passe VIP.' };
  }
}

export async function createVipPass({
  code = null,
  label = '',
  grantsPro = true,
  grantsCoach = false,
  maxUses = 1,
  expiresDays = null,
} = {}) {
  if (!isSupabaseConfigured() || !supabase) {
    return { data: null, error: 'Supabase não configurado.' };
  }
  try {
    const { data, error } = await supabase.rpc('create_vip_pass', {
      p_code: code ? normalizeVipCode(code) : null,
      p_label: label ? label.trim().slice(0, 80) : null,
      p_grants_pro: Boolean(grantsPro),
      p_grants_coach: Boolean(grantsCoach),
      p_max_uses: Math.max(1, Math.min(500, Number(maxUses) || 1)),
      p_expires_days: expiresDays ? Number(expiresDays) : null,
    });
    if (error) return { data: null, error: error.message };
    return { data, error: null };
  } catch (err) {
    return { data: null, error: err?.message || 'Erro ao gerar passe VIP.' };
  }
}

export async function listVipPasses() {
  if (!isSupabaseConfigured() || !supabase) {
    return { data: [], error: 'Supabase não configurado.' };
  }
  try {
    const { data, error } = await supabase.rpc('list_vip_passes');
    if (error) return { data: [], error: error.message };
    return { data: Array.isArray(data) ? data : [], error: null };
  } catch (err) {
    return { data: [], error: err?.message || 'Erro ao carregar passes VIP.' };
  }
}

export async function setVipPassRevoked(passId, revoked) {
  if (!isSupabaseConfigured() || !supabase || !passId) {
    return { data: null, error: 'Parâmetros inválidos.' };
  }
  try {
    const { data, error } = await supabase.rpc('set_vip_pass_revoked', {
      p_pass_id: passId,
      p_revoked: Boolean(revoked),
    });
    if (error) return { data: null, error: error.message };
    return { data, error: null };
  } catch (err) {
    return { data: null, error: err?.message || 'Erro ao atualizar passe VIP.' };
  }
}
