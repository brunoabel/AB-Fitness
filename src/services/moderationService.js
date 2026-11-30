/**
 * Denunciar e bloquear (App Store Review Guideline 1.2; migration 20261152).
 * - Bloquear apaga a amizade e grava o bloqueio: o servidor recusa novos pedidos de amizade nos dois sentidos,
 *   e as mensagens já exigem amizade. O cliente esconde do feed e da pesquisa quem está bloqueado.
 * - Denunciar grava em content_reports; o admin vê e resolve no painel (Moderação).
 */
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { apiUrl } from '../platform/native.js';

export const REPORT_REASONS = [
  { id: 'spam', label: 'Spam ou publicidade' },
  { id: 'harassment', label: 'Assédio ou bullying' },
  { id: 'nudity', label: 'Nudez ou conteúdo sexual' },
  { id: 'violence', label: 'Violência ou ameaças' },
  { id: 'hate', label: 'Discurso de ódio' },
  { id: 'other', label: 'Outro motivo' }
];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const canUse = () => Boolean(isSupabaseConfigured() && supabase);

let blockedCache = new Set();

/** Ids bloqueados por mim (cache em memória, atualizada por loadBlockedIds). */
export function blockedIds() {
  return blockedCache;
}

export async function loadBlockedIds() {
  if (!canUse()) return blockedCache;
  const { data, error } = await supabase.from('user_blocks').select('blocked_id');
  if (!error && Array.isArray(data)) blockedCache = new Set(data.map((r) => r.blocked_id));
  return blockedCache;
}

/** Remove de uma lista os itens de pessoas bloqueadas (lógica pura). */
export function withoutBlocked(list = [], idOf = (x) => x?.user_id, blocked = blockedCache) {
  if (!blocked?.size) return list;
  return list.filter((item) => !blocked.has(idOf(item)));
}

export async function blockUser(currentUserId, targetUserId, { friendshipId = null } = {}) {
  if (!canUse() || !UUID_RE.test(String(targetUserId)) || targetUserId === currentUserId) {
    return { error: 'Não foi possível bloquear.' };
  }
  const { error } = await supabase.from('user_blocks').upsert(
    { blocker_id: currentUserId, blocked_id: targetUserId },
    { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true }
  );
  if (error) return { error: 'Não foi possível bloquear. Tenta de novo.' };
  if (friendshipId) {
    await supabase.from('friendships').delete().eq('id', friendshipId);
  } else {
    await supabase
      .from('friendships')
      .delete()
      .or(`and(requester_id.eq.${currentUserId},addressee_id.eq.${targetUserId}),and(requester_id.eq.${targetUserId},addressee_id.eq.${currentUserId})`);
  }
  blockedCache = new Set([...blockedCache, targetUserId]);
  return { error: null };
}

export async function unblockUser(currentUserId, targetUserId) {
  if (!canUse()) return { error: 'Sem ligação.' };
  const { error } = await supabase.from('user_blocks').delete().eq('blocker_id', currentUserId).eq('blocked_id', targetUserId);
  if (!error) blockedCache = new Set([...blockedCache].filter((id) => id !== targetUserId));
  return { error: error ? 'Não foi possível desbloquear.' : null };
}

/** Pessoas que bloqueei, com nome e foto (RPC list_my_blocks, migration 20261154). */
export async function listMyBlocks() {
  if (!canUse()) return { data: [], error: null };
  const { data, error } = await supabase.rpc('list_my_blocks');
  if (error) return { data: [], error: 'Não foi possível carregar a lista.' };
  return { data: data || [], error: null };
}

/** `target`: { type: 'post'|'profile'|'message', id, userId } */
export async function reportContent(currentUserId, target, reason, details = '') {
  if (!canUse() || !currentUserId) return { error: 'Inicia sessão para denunciar.' };
  if (!REPORT_REASONS.some((r) => r.id === reason)) return { error: 'Escolhe um motivo.' };
  const { error } = await supabase.from('content_reports').insert({
    reporter_id: currentUserId,
    target_type: target.type,
    target_id: String(target.id).slice(0, 100),
    target_user_id: UUID_RE.test(String(target.userId)) ? target.userId : null,
    reason,
    details: String(details || '').trim().slice(0, 500) || null
  });
  if (error) {
    if (error.code === '23505') return { error: 'Já denunciaste este conteúdo.' };
    return { error: 'Não foi possível enviar a denúncia. Tenta de novo.' };
  }
  return { error: null };
}

// ---------- Admin ----------
export async function listOpenReports() {
  if (!canUse()) return { data: [], error: null };
  const { data, error } = await supabase.rpc('admin_list_open_reports');
  return { data: Array.isArray(data) ? data : [], error: error?.message || null };
}

export async function dismissReport(reportId) {
  const { error } = await supabase.from('content_reports').update({ status: 'dismissed', resolved_at: new Date().toISOString() }).eq('id', reportId);
  return { error: error?.message || null };
}

export async function removeReportedPost(reportId) {
  if (!canUse()) return { error: 'Sem ligação.' };
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (!token) return { error: 'Sessão expirada.' };
    const res = await fetch(apiUrl('/api/moderation-remove-post'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ reportId })
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { error: body.error || 'Não foi possível remover a publicação.' };
    return { error: null };
  } catch {
    return { error: 'Sem ligação. Tenta de novo.' };
  }
}

export async function suspendUserAccount(userId, reason = '') {
  if (!canUse() || !UUID_RE.test(String(userId))) {
    return { error: 'Utilizador inválido para suspensão.' };
  }
  const { error } = await supabase.rpc('admin_suspend_user', {
    p_user_id: userId,
    p_reason: String(reason || '').trim().slice(0, 300) || null,
    p_suspend: true
  });
  return { error: error?.message || null };
}
