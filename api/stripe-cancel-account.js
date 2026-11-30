/**
 * Vercel Serverless Function: antes de eliminar a conta, apaga o cliente Stripe do próprio utilizador.
 * Apagar o cliente na Stripe cancela de imediato as subscrições ativas (deixa de haver cobranças depois de a conta
 * desaparecer) e remove o e-mail guardado na Stripe (RGPD). Sem cliente Stripe associado responde 200 sem fazer nada.
 * Autentica com o JWT do Supabase e lê o stripe_customer_id do próprio perfil (RLS).
 */

import { createClient } from '@supabase/supabase-js';
import { requireSupabaseUser } from './_auth.js';
import { applyCors } from './_cors.js';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;

export default async function handler(req, res) {
  if (applyCors(req, res, 'POST, OPTIONS')) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  const { user, error: authError } = await requireSupabaseUser(req);
  if (authError || !user) {
    return res.status(401).json({ error: authError || 'Autenticação necessária' });
  }

  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const authedSupabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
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
  if (!customerId) {
    return res.status(200).json({ deleted: false, reason: 'sem_cliente_stripe' });
  }

  if (!STRIPE_SECRET_KEY) {
    return res.status(500).json({ error: 'Pagamentos indisponíveis neste momento. Tenta mais tarde.' });
  }

  try {
    const stripeRes = await fetch(`https://api.stripe.com/v1/customers/${encodeURIComponent(customerId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${STRIPE_SECRET_KEY}` }
    });
    // 404: o cliente já não existe na Stripe, nada a cancelar
    if (stripeRes.ok || stripeRes.status === 404) {
      return res.status(200).json({ deleted: true });
    }
    const body = await stripeRes.json().catch(() => ({}));
    console.error('Falha ao apagar cliente Stripe na eliminação de conta:', stripeRes.status, body?.error?.code || '');
    return res.status(502).json({ error: 'Não foi possível cancelar a subscrição. Tenta novamente.' });
  } catch (err) {
    console.error('Erro de rede com a Stripe na eliminação de conta:', err?.message || err);
    return res.status(502).json({ error: 'Não foi possível cancelar a subscrição. Tenta novamente.' });
  }
}
