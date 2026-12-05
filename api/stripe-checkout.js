/**
 * Vercel Serverless Function: Criação de sessão de Checkout Stripe (PRO mensal, PRO anual ou Personal Trainer).
 * Autentica o utilizador via JWT do Supabase e gera o URL seguro de pagamento.
 * O cliente envia `{ plan: 'pro' | 'pro_annual' | 'trainer' }`; o Price ID vem sempre das variáveis do servidor.
 */

import { createClient } from '@supabase/supabase-js';
import { checkoutTrialDays, resolveBillingCurrency, resolveCheckoutPrice, selectRegionalPrices } from '../src/utils/stripeEntitlements.js';

import { applyCors } from './_cors.js';
import { fetchWithTimeout } from './_fetch.js';
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
const ALL_PRICES = {
  pro: process.env.STRIPE_PRO_PRICE_ID,
  proAnnual: process.env.STRIPE_PRO_ANNUAL_PRICE_ID,
  trainer: process.env.STRIPE_TRAINER_PRICE_ID,
  proBrl: process.env.STRIPE_PRO_BRL_PRICE_ID,
  proAnnualBrl: process.env.STRIPE_PRO_ANNUAL_BRL_PRICE_ID,
  trainerBrl: process.env.STRIPE_TRAINER_BRL_PRICE_ID
};

const ALLOWED_ORIGIN_PATTERNS = [
  /^https:\/\/([a-z0-9-]+\.)?abfitness\.app$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
  /^https:\/\/bafitness-[a-z0-9-]+-brunoabels-projects\.vercel\.app$/
];

function resolveSafeOrigin(rawOrigin) {
  if (typeof rawOrigin === 'string' && ALLOWED_ORIGIN_PATTERNS.some((re) => re.test(rawOrigin))) {
    return rawOrigin;
  }
  return 'https://www.abfitness.app';
}

export default async function handler(req, res) {
  if (applyCors(req, res, 'POST, OPTIONS')) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  if (!STRIPE_SECRET_KEY) {
    return res.status(500).json({ error: 'STRIPE_SECRET_KEY não configurada no servidor.' });
  }

  // 1. Validação do JWT Supabase
  const authHeader = req.headers.authorization || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();

  if (!token || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return res.status(401).json({ error: 'Autenticação necessária' });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
    global: { fetch: fetchWithTimeout }
  });

  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData?.user) {
    return res.status(401).json({ error: 'Sessão inválida ou expirada' });
  }

  const user = userData.user;

  // 2. Parse e validação estrita de Price ID contra allowlist do servidor
  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
  } catch {
    return res.status(400).json({ error: 'JSON inválido' });
  }

  const billingCurrency = resolveBillingCurrency(req.headers);
  const regionalPrices = selectRegionalPrices(billingCurrency, ALL_PRICES);
  const regionalAllowedIds = Object.values(regionalPrices).filter(Boolean);

  // Compatibilidade: `priceId` explícito continua aceite, mas só dentro da região resolvida no servidor
  if (body.priceId !== undefined && !regionalAllowedIds.includes(body.priceId)) {
    return res.status(400).json({ error: 'Plano inválido' });
  }
  if (body.plan !== undefined && !['pro', 'pro_annual', 'trainer'].includes(body.plan)) {
    return res.status(400).json({ error: 'Plano inválido' });
  }
  const resolved = resolveCheckoutPrice(body.plan, regionalPrices);
  const priceId = body.priceId || resolved.priceId;
  if (!priceId || !regionalAllowedIds.includes(priceId)) {
    return res.status(503).json({
      error: resolved.plan === 'trainer'
        ? 'O plano Personal Trainer ainda não está disponível.'
        : 'Este plano ainda não está disponível.'
    });
  }

  // 2b. Verifica elegibilidade para o teste (7 dias, só no anual) e subscrições ativas no perfil
  const authedSupabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` }, fetch: fetchWithTimeout },
    auth: { persistSession: false }
  });
  const { data: profileRow, error: profileErr } = await authedSupabase
    .from('profiles')
    .select('trial_granted_at, stripe_customer_id, is_pro')
    .eq('id', user.id)
    .maybeSingle();

  if (profileErr) {
    return res.status(500).json({ error: 'Não foi possível verificar o estado da tua conta. Tenta novamente.' });
  }

  // Já tem acesso PRO ativo: bloqueia checkout duplicado (com ou sem stripe_customer_id)
  if (profileRow?.is_pro) {
    if (profileRow.stripe_customer_id) {
      return res.status(409).json({
        error: 'Já tens uma subscrição ativa. Muda de plano em Gerir subscrição.',
        code: 'already_subscribed'
      });
    }
    return res.status(409).json({
      error: 'Já tens acesso PRO ativo nesta conta.',
      code: 'already_pro_external'
    });
  }

  const eligibleForTrial = Boolean(!profileRow?.trial_granted_at && !profileRow?.stripe_customer_id);
  const origin = resolveSafeOrigin(req.headers.origin);

  // 3. Criação da Checkout Session via API REST Stripe
  try {
    const params = new URLSearchParams();
    params.append('mode', 'subscription');
    if (profileRow?.stripe_customer_id) {
      params.append('customer', profileRow.stripe_customer_id);
    } else if (user.email) {
      params.append('customer_email', user.email);
    }
    params.append('client_reference_id', user.id);
    params.append('metadata[user_id]', user.id);
    params.append('metadata[plan]', resolved.plan);
    params.append('metadata[currency]', billingCurrency);
    params.append('line_items[0][price]', priceId);
    params.append('line_items[0][quantity]', '1');
    params.append('subscription_data[metadata][user_id]', user.id);
    params.append('subscription_data[metadata][plan]', resolved.plan);
    params.append('subscription_data[metadata][currency]', billingCurrency);
    const trialDays = checkoutTrialDays(resolved.plan, eligibleForTrial);
    if (trialDays > 0) {
      params.append('subscription_data[trial_period_days]', String(trialDays));
    }
    params.append('success_url', `${origin}/?pro_success=true&session_id={CHECKOUT_SESSION_ID}`);
    params.append('cancel_url', `${origin}/?pro_cancel=true`);

    const idempotencyBucket = Math.floor(Date.now() / 60000);
    const createSession = (body, keySuffix = '') => fetchWithTimeout('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${STRIPE_SECRET_KEY}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': `ab_checkout_${user.id}_${resolved.plan}_${priceId}_${idempotencyBucket}${keySuffix}`
      },
      body: body.toString()
    });

    let stripeRes = await createSession(params);
    let session = await stripeRes.json();

    // Cliente Stripe apagado (ex.: eliminação de conta interrompida): cria a sessão pelo e-mail em vez de falhar sempre
    if (!stripeRes.ok && session?.error?.code === 'resource_missing' && session?.error?.param === 'customer') {
      params.delete('customer');
      if (user.email) params.set('customer_email', user.email);
      stripeRes = await createSession(params, '_nocust');
      session = await stripeRes.json();
    }
    if (!stripeRes.ok) {
      console.error('Erro na API Stripe Checkout:', session);
      return res.status(stripeRes.status).json({ error: session.error?.message || 'Erro ao criar sessão de pagamento' });
    }

    return res.status(200).json({ url: session.url, id: session.id });
  } catch (err) {
    console.error('Falha ao comunicar com Stripe:', err);
    return res.status(500).json({ error: 'Erro de comunicação com a plataforma de pagamentos' });
  }
}
