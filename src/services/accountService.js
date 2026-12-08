import { supabase } from '../lib/supabase';
import { canUseSocial } from './socialService';
import { apiUrl } from '../platform/native.js';

/** Apaga os dados guardados neste aparelho (localStorage com prefixo ab_/la_, IndexedDB e caches). */
export async function wipeLocalData() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('ab_') || k.startsWith('la_'))
      .forEach((k) => localStorage.removeItem(k));
  } catch { /* armazenamento indisponível */ }
  try {
    await Promise.all(
      ['ab_fitness_idb_v1', 'ab_fitness_body_v1'].map(
        (name) =>
          new Promise((resolve) => {
            const req = indexedDB.deleteDatabase(name);
            req.onsuccess = req.onerror = req.onblocked = () => resolve();
          })
      )
    );
  } catch { /* sem IndexedDB */ }
  try {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
  } catch { /* sem Cache API */ }
}

/**
 * Elimina a conta no servidor: cancela eventual subscrição Stripe, corre `delete_user_account_and_data`
 * e só depois apaga as fotografias do Storage com paginação e service role. Por fim limpa os dados locais.
 */
export async function deleteMyAccount(userId, { appleAuthorizationCode = '' } = {}) {
  if (!canUseSocial(userId)) return { ok: false, error: 'Sem sessão iniciada.' };
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (!token) return { ok: false, error: 'Sessão expirada. Inicia sessão outra vez para eliminar a conta.' };

    const res = await fetch(apiUrl('/api/stripe-cancel-account'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ deleteAccount: true, confirm: 'ELIMINAR', ...(appleAuthorizationCode ? { appleAuthorizationCode } : {}) })
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: body.error || 'Não foi possível eliminar a conta. Tenta novamente.' };
    }

    await wipeLocalData();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'Sem ligação. Liga-te à internet para eliminar a conta.' };
  }
}
