/**
 * Vercel Serverless Function: Webhook seguro do RevenueCat (App Store / Google Play).
 * Valida o segredo Authorization, garante idempotência e sincroniza `public.profiles`
 * coexistindo com eventuais subscrições ativas da Stripe na web.
 */

import { createClient } from '@supabase/supabase-js';
import { computeEntitlements } from '../src/utils/stripeEntitlements.js';
import { fetchWithTimeout } from './_fetch.js';
import { loadVipGrants } from './_vipGrants.js';
import {
  DEFAULT_PRO_ENTITLEMENT,
  DEFAULT_TRAINER_ENTITLEMENT,
  verifyRevenueCatAuthHeader,
  extractRevenueCatUserId,
  computeRevenueCatEntitlements,
  buildRevenueCatProfilePatch
} from '../src/utils/revenueCatEntitlements.js';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const REVENUECAT_WEBHOOK_AUTH = process.env.REVENUECAT_WEBHOOK_AUTH;
const PRO_ENTITLEMENT_ID = (process.env.REVENUECAT_PRO_ENTITLEMENT_ID || DEFAULT_PRO_ENTITLEMENT).trim();
const TRAINER_ENTITLEMENT_ID = (process.env.REVENUECAT_TRAINER_ENTITLEMENT_ID || DEFAULT_TRAINER_ENTITLEMENT).trim();
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
const STRIPE_TRAINER_PRICE_IDS = [
  process.env.STRIPE_TRAINER_PRICE_ID,
  process.env.STRIPE_TRAINER_BRL_PRICE_ID
].filter((v) => typeof v === 'string' && v.trim() !== '').map((v) => v.trim());

async function readRawBody(req) {
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  if (req.body && typeof req.body === 'object') return JSON.stringify(req.body);
  if (req && typeof req[Symbol.asyncIterator] === 'function') {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    }
    return Buffer.concat(chunks).toString('utf8');
  }
  return '';
}

async function listStripeSubscriptions(customerId) {
  if (!STRIPE_SECRET_KEY || !customerId) return null;
  const url = `https://api.stripe.com/v1/subscriptions?customer=${encodeURIComponent(customerId)}&status=all&limit=100`;
  const res = await fetchWithTimeout(url, { headers: { Authorization: `Bearer ${STRIPE_SECRET_KEY}` } });
  if (!res.ok) return null;
  const body = await res.json().catch(() => null);
  return Array.isArray(body?.data) ? body.data : null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  if (!REVENUECAT_WEBHOOK_AUTH) {
    console.error('REVENUECAT_WEBHOOK_AUTH não configurado no servidor.');
    return res.status(500).json({ error: 'Configuração de webhook incompleta' });
  }

  const authHeader = req.headers?.authorization;
  if (!verifyRevenueCatAuthHeader(authHeader, REVENUECAT_WEBHOOK_AUTH)) {
    return res.status(401).json({ error: 'Autorização inválida' });
  }

  let body;
  try {
    const raw = await readRawBody(req);
    body = raw ? JSON.parse(raw) : {};
  } catch {
    return res.status(400).json({ error: 'JSON inválido' });
  }

  const event = body?.event || body;
  const eventType = String(event?.type || '').toUpperCase();
  if (eventType === 'TEST') {
    return res.status(200).json({ received: true, test: true });
  }

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('Configuração do Supabase Service Role incompleta para o Webhook RevenueCat.');
    return res.status(500).json({ error: 'Erro de configuração interna' });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
    global: { fetch: fetchWithTimeout }
  });

  const rawEventId = typeof event?.id === 'string' ? event.id.trim() : '';
  const dedupeId = rawEventId ? `rc:${rawEventId}` : '';

  try {
    if (dedupeId) {
      const { data: existingEvent, error: checkErr } = await supabase
        .from('stripe_webhook_events')
        .select('event_id')
        .eq('event_id', dedupeId)
        .maybeSingle();
      if (checkErr && checkErr.code !== '42P01' && checkErr.code !== 'PGRST205') {
        console.error('Erro ao verificar idempotência RevenueCat:', checkErr);
        return res.status(500).json({ error: 'Falha ao verificar evento' });
      }
      if (existingEvent) {
        return res.status(200).json({ received: true, duplicate: true });
      }
    }

    const rcEntitlements = computeRevenueCatEntitlements(event, {
      proEntitlementId: PRO_ENTITLEMENT_ID,
      trainerEntitlementId: TRAINER_ENTITLEMENT_ID
    });
    if (!rcEntitlements.shouldApply) {
      return res.status(200).json({ received: true, ignored: true });
    }

    const userId = extractRevenueCatUserId(event);
    if (!userId) {
      console.warn('Webhook RevenueCat sem app_user_id utilizável:', { eventId: rawEventId || null, eventType });
      return res.status(200).json({ received: true, matched: false });
    }

    const { data: profile, error: readErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (readErr) throw new Error(`Falha ao ler perfil ${userId}: ${readErr.message}`);
    if (!profile) {
      console.warn('Webhook RevenueCat sem perfil correspondente:', { userId, eventType });
      return res.status(200).json({ received: true, matched: false });
    }

    let stripeEntitlements = null;
    if ((!rcEntitlements.isPro || !rcEntitlements.trainerActive) && profile.stripe_customer_id) {
      const subs = await listStripeSubscriptions(profile.stripe_customer_id).catch(() => null);
      if (subs) {
        stripeEntitlements = computeEntitlements(subs, STRIPE_TRAINER_PRICE_IDS);
      }
    }

    const vip = rcEntitlements.isPro && rcEntitlements.trainerActive ? null : await loadVipGrants(supabase, profile.id);
    const patch = buildRevenueCatProfilePatch(profile, rcEntitlements, { stripeEntitlements, vip });
    const { error: updateErr } = await supabase.from('profiles').update(patch).eq('id', profile.id);
    if (updateErr) throw new Error(`Falha ao atualizar perfil ${profile.id}: ${updateErr.message}`);

    // Regista idempotência só depois de confirmar que o evento correspondeu a um perfil e foi aplicado
    if (dedupeId) {
      const { error: dedupeErr } = await supabase
        .from('stripe_webhook_events')
        .insert({ event_id: dedupeId, event_type: `rc:${eventType || 'UNKNOWN'}` });
      if (dedupeErr && dedupeErr.code !== '23505' && dedupeErr.code !== '42P01' && dedupeErr.code !== 'PGRST205') {
        console.warn('Falha ao gravar idempotência RevenueCat após aplicar perfil:', dedupeErr.message);
      }
    }

    return res.status(200).json({ received: true, applied: true });
  } catch (err) {
    console.error('Erro ao processar evento RevenueCat:', err);
    return res.status(500).json({ error: 'Falha ao processar webhook' });
  }
}
