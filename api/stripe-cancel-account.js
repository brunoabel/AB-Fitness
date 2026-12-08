/**
 * Vercel Serverless Function: cancela a subscrição Stripe e, quando `deleteAccount: true`,
 * elimina a conta no Supabase (RPC) e limpa as fotografias do Storage com paginação e service role.
 * Ordem garantida: primeiro Stripe, depois RPC `delete_user_account_and_data`, e só por fim Storage.
 */

import { createClient } from '@supabase/supabase-js';
import { requireSupabaseUser } from './_auth.js';
import { applyCors } from './_cors.js';
import { fetchWithTimeout } from './_fetch.js';
import { buildEntitlementPatch, mergeOtherAccessSources } from '../src/utils/stripeEntitlements.js';
import { loadVipGrants } from './_vipGrants.js';
import { appleRevokeConfig, revokeAppleAuthorization } from './_appleRevoke.js';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;

async function listAllStoragePaths(adminSupabase, bucket, prefix, { skipNames = [], recursive = false, maxDepth = 4 } = {}) {
  const skip = new Set(skipNames);
  const paths = [];
  const limit = 100;
  let offset = 0;

  for (let page = 0; page < 50; page++) {
    const { data, error } = await adminSupabase.storage.from(bucket).list(prefix, { limit, offset });
    if (error || !Array.isArray(data) || data.length === 0) break;
    for (const item of data) {
      if (!item?.name || skip.has(item.name)) continue;
      // Pastas virtuais não têm id no list()
      if (item.id === null && item.metadata === null) {
        if (recursive && maxDepth > 0) {
          const nested = await listAllStoragePaths(adminSupabase, bucket, `${prefix}/${item.name}`, {
            recursive: true,
            maxDepth: maxDepth - 1
          });
          paths.push(...nested);
        }
        continue;
      }
      paths.push(`${prefix}/${item.name}`);
    }
    if (data.length < limit) break;
    offset += data.length;
  }

  return paths;
}

async function removeStorageInBatches(adminSupabase, bucket, paths) {
  let removed = 0;
  for (let i = 0; i < paths.length; i += 100) {
    const chunk = paths.slice(i, i + 100);
    const { error } = await adminSupabase.storage.from(bucket).remove(chunk);
    if (!error) removed += chunk.length;
  }
  return removed;
}

/** Depois de apagar o cliente Stripe sem conseguir apagar a conta: limpa a ligação e o PRO que vinha da Stripe. */
async function detachDeletedStripeCustomer(userId) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return;
  try {
    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
      global: { fetch: fetchWithTimeout }
    });
    const { data: profile } = await admin.from('profiles').select('*').eq('id', userId).maybeSingle();
    if (!profile) return;
    const vip = await loadVipGrants(admin, userId);
    const noStripe = { isPro: false, trainerActive: false, trialing: false };
    const patch = buildEntitlementPatch(profile, mergeOtherAccessSources(noStripe, profile, vip));
    patch.stripe_customer_id = null;
    const { error } = await admin.from('profiles').update(patch).eq('id', userId);
    if (error) console.error('Falha ao desligar o cliente Stripe apagado do perfil:', error.message);
  } catch (err) {
    console.error('Falha ao desligar o cliente Stripe apagado do perfil:', err?.message || err);
  }
}

export default async function handler(req, res) {
  if (applyCors(req, res, 'POST, OPTIONS')) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
  } catch {
    return res.status(400).json({ error: 'Corpo JSON inválido' });
  }

  const { user, error: authError } = await requireSupabaseUser(req);
  if (authError || !user) {
    return res.status(401).json({ error: authError || 'Autenticação necessária' });
  }

  const deleteAccount = Boolean(body?.deleteAccount);
  if (deleteAccount && body?.confirm !== 'ELIMINAR') {
    return res.status(400).json({ error: 'Confirmação inválida para eliminar conta.' });
  }

  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const authedSupabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` }, fetch: fetchWithTimeout },
    auth: { persistSession: false }
  });
  const { data: profileRow, error: profileErr } = await authedSupabase
    .from('profiles')
    .select('stripe_customer_id')
    .eq('id', user.id)
    .maybeSingle();

  if (profileErr) {
    return res.status(500).json({ error: 'Não foi possível ler a tua subscrição.' });
  }

  const customerId = profileRow?.stripe_customer_id;
  if (customerId) {
    if (!STRIPE_SECRET_KEY) {
      return res.status(500).json({ error: 'Pagamentos indisponíveis neste momento. Tenta mais tarde.' });
    }
    try {
      const stripeRes = await fetchWithTimeout(`https://api.stripe.com/v1/customers/${encodeURIComponent(customerId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${STRIPE_SECRET_KEY}` }
      });
      if (!stripeRes.ok && stripeRes.status !== 404) {
        const stripeBody = await stripeRes.json().catch(() => ({}));
        console.error('Falha ao apagar cliente Stripe na eliminação de conta:', stripeRes.status, stripeBody?.error?.code || '');
        return res.status(502).json({ error: 'Não foi possível cancelar a subscrição. Tenta novamente.' });
      }
    } catch (err) {
      console.error('Erro de rede com a Stripe na eliminação de conta:', err?.message || err);
      return res.status(502).json({ error: 'Não foi possível cancelar a subscrição. Tenta novamente.' });
    }
  }

  if (!deleteAccount) {
    if (customerId) await detachDeletedStripeCustomer(user.id);
    return res.status(200).json(customerId ? { deleted: true } : { deleted: false, reason: 'sem_cliente_stripe' });
  }

  if (!SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(500).json({ error: 'Configuração do servidor incompleta para eliminar a conta.' });
  }

  const adminSupabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
    global: { fetch: fetchWithTimeout }
  });

  // Conta com Sign in with Apple: revoga a autorização na Apple antes de apagar (exigência da Apple).
  // Uma falha aqui não impede o apagamento: o utilizador pode sempre revogar em Definições > Apple ID.
  if (typeof body?.appleAuthorizationCode === 'string' && body.appleAuthorizationCode) {
    const revoked = await revokeAppleAuthorization(body.appleAuthorizationCode, appleRevokeConfig());
    if (!revoked.ok) console.error('Revogação Apple falhou na eliminação de conta:', revoked.reason);
  }

  // Elimina primeiro o utilizador em auth.users (ON DELETE CASCADE limpa todas as tabelas relacionais);
  // só depois apaga as fotografias no Storage (incluindo assessment-photos privadas).
  const { error: deleteUserErr } = await adminSupabase.auth.admin.deleteUser(user.id);
  if (deleteUserErr) {
    console.error('Erro ao eliminar auth.users via admin API:', deleteUserErr.message);
    // O cliente Stripe já foi apagado: a conta que fica não pode apontar para ele (o checkout seguinte falharia)
    if (customerId) await detachDeletedStripeCustomer(user.id);
    return res.status(500).json({ error: 'Não foi possível eliminar a conta neste momento. Tenta novamente.' });
  }

  let storageCleaned = 0;
  try {
    const [avatarPaths, legacyPostPaths, postPaths, assessmentPhotoPaths] = await Promise.all([
      listAllStoragePaths(adminSupabase, 'avatars', user.id, { skipNames: ['posts'] }),
      listAllStoragePaths(adminSupabase, 'avatars', `${user.id}/posts`),
      listAllStoragePaths(adminSupabase, 'posts', user.id),
      listAllStoragePaths(adminSupabase, 'assessment-photos', user.id, { recursive: true })
    ]);
    storageCleaned += await removeStorageInBatches(adminSupabase, 'avatars', [...avatarPaths, ...legacyPostPaths]);
    storageCleaned += await removeStorageInBatches(adminSupabase, 'posts', postPaths);
    storageCleaned += await removeStorageInBatches(adminSupabase, 'assessment-photos', assessmentPhotoPaths);
  } catch (err) {
    console.warn('Falha parcial ao limpar Storage após eliminação de conta:', err?.message || err);
  }

  return res.status(200).json({ ok: true, deleted: true, storageCleaned });
}
