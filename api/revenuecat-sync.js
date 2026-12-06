/**
 * Vercel Serverless Function: confirmação direta da compra na App Store.
 * Depois de comprar ou restaurar, a app chama esta rota com a sessão do Supabase; o servidor pergunta à RevenueCat
 * pelo próprio utilizador (nunca por outro id) e aplica o PRO no perfil na hora. O webhook continua como segunda via.
 */
import { createClient } from '@supabase/supabase-js';
import { applyCors } from './_cors.js';
import { fetchWithTimeout } from './_fetch.js';
import { requireSupabaseUser } from './_auth.js';
import { applyRevenueCatToProfile } from './_revenuecatApply.js';
import { DEFAULT_PRO_ENTITLEMENT, DEFAULT_TRAINER_ENTITLEMENT, entitlementsFromSubscriber } from '../src/utils/revenueCatEntitlements.js';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
// Chave pública da app iOS (a mesma que vai dentro do binário): chega para ler o cliente da RevenueCat
const REVENUECAT_KEY = (process.env.REVENUECAT_IOS_PUBLIC_KEY || process.env.VITE_REVENUECAT_IOS_KEY || '').trim();
const PRO_ENTITLEMENT_ID = (process.env.REVENUECAT_PRO_ENTITLEMENT_ID || DEFAULT_PRO_ENTITLEMENT).trim();
const TRAINER_ENTITLEMENT_ID = (process.env.REVENUECAT_TRAINER_ENTITLEMENT_ID || DEFAULT_TRAINER_ENTITLEMENT).trim();

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' });
  if (!REVENUECAT_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(500).json({ error: 'Configuração incompleta para confirmar compras.' });
  }

  const { user, error: authError } = await requireSupabaseUser(req);
  if (!user) return res.status(401).json({ error: authError });

  try {
    const rcRes = await fetchWithTimeout(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(user.id)}`, {
      headers: { Authorization: `Bearer ${REVENUECAT_KEY}`, 'X-Platform': 'ios' }
    });
    if (!rcRes.ok) return res.status(502).json({ error: 'A App Store não respondeu. Tenta de novo.' });
    const body = await rcRes.json().catch(() => null);
    const rc = entitlementsFromSubscriber(body?.subscriber, { proEntitlementId: PRO_ENTITLEMENT_ID, trainerEntitlementId: TRAINER_ENTITLEMENT_ID });

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false }, global: { fetch: fetchWithTimeout } });
    const { data: profile, error: readErr } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
    if (readErr || !profile) return res.status(404).json({ error: 'Perfil não encontrado.' });

    await applyRevenueCatToProfile(supabase, profile, rc);
    return res.status(200).json({ isPro: rc.isPro, trainerActive: rc.trainerActive, trialing: rc.trialing });
  } catch (err) {
    console.error('Erro ao confirmar compra RevenueCat:', err?.message || err);
    return res.status(500).json({ error: 'Não foi possível confirmar a compra agora.' });
  }
}
