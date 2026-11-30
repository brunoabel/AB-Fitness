import { supabase } from '../lib/supabase';
import { canUseSocial } from './socialService';
import { apiUrl } from '../platform/native.js';

/**
 * Cancela a subscrição web antes de apagar a conta (api/stripe-cancel-account.js apaga o cliente Stripe,
 * o que cancela as subscrições ativas). Sem isto a Stripe continuava a cobrar uma conta que já não existe.
 */
async function cancelStripeBeforeDeletion() {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) return { ok: false, error: 'Sessão expirada. Inicia sessão outra vez para eliminar a conta.' };
  try {
    const res = await fetch(apiUrl('/api/stripe-cancel-account'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    });
    if (res.ok) return { ok: true };
    const body = await res.json().catch(() => ({}));
    return { ok: false, error: body.error || 'Não foi possível cancelar a subscrição. Tenta novamente.' };
  } catch {
    return { ok: false, error: 'Sem ligação. Liga-te à internet para eliminar a conta.' };
  }
}

/** Apaga os dados guardados neste aparelho (localStorage com prefixo ab_/la_, IndexedDB e caches). */
export async function wipeLocalData() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('ab_') || k.startsWith('la_'))
      .forEach((k) => localStorage.removeItem(k));
  } catch { /* armazenamento indisponível */ }
  try {
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('ab_fitness_idb_v1');
      req.onsuccess = req.onerror = req.onblocked = () => resolve();
    });
  } catch { /* sem IndexedDB */ }
  try {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
  } catch { /* sem Cache API */ }
}

/**
 * Elimina a conta: remove as fotografias do bucket, chama o RPC (apaga a conta e tudo o que depende dela)
 * e limpa o aparelho. Devolve { ok, error }. O chamador termina a sessão local depois de ok.
 */
export async function deleteMyAccount(userId) {
  if (!canUseSocial(userId)) return { ok: false, error: 'Sem sessão iniciada.' };
  try {
    // Primeiro a subscrição: se falhar, nada é apagado e o utilizador pode tentar de novo
    const billing = await cancelStripeBeforeDeletion();
    if (!billing.ok) return { ok: false, error: billing.error };

    const [{ data: avatarFiles }, { data: legacyPostFiles }, { data: postFiles }] = await Promise.all([
      supabase.storage.from('avatars').list(userId, { limit: 100 }),
      supabase.storage.from('avatars').list(`${userId}/posts`, { limit: 100 }),
      supabase.storage.from('posts').list(userId, { limit: 100 })
    ]);
    if (avatarFiles?.length) {
      const topFiles = avatarFiles.filter((f) => f.name && f.name !== 'posts').map((f) => `${userId}/${f.name}`);
      if (topFiles.length) await supabase.storage.from('avatars').remove(topFiles);
    }
    if (legacyPostFiles?.length) {
      await supabase.storage.from('avatars').remove(legacyPostFiles.map((f) => `${userId}/posts/${f.name}`));
    }
    if (postFiles?.length) {
      await supabase.storage.from('posts').remove(postFiles.map((f) => `${userId}/${f.name}`));
    }

    const { error } = await supabase.rpc('delete_user_account_and_data', { p_confirm: 'ELIMINAR' });
    if (error) return { ok: false, error: error.message };

    await wipeLocalData();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'Falha de ligação. Tenta novamente.' };
  }
}
