/**
 * Vercel Serverless Function: preços públicos dos planos (lidos da Stripe com os Price IDs do servidor).
 * Serve o seletor mensal/anual do paywall. Sem autenticação: só devolve valor, moeda e intervalo.
 * Plano sem Price ID configurado (ou que a Stripe recuse) vem a `null` e o cliente esconde-o.
 */

import { summarizeStripePrice } from '../src/utils/stripeEntitlements.js';
import { applyCors } from './_cors.js';

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
const PRICES = {
  pro: process.env.STRIPE_PRO_PRICE_ID,
  proAnnual: process.env.STRIPE_PRO_ANNUAL_PRICE_ID,
  trainer: process.env.STRIPE_TRAINER_PRICE_ID
};

async function fetchPrice(priceId) {
  const id = typeof priceId === 'string' ? priceId.trim() : '';
  if (!id || !STRIPE_SECRET_KEY) return null;
  try {
    const res = await fetch(`https://api.stripe.com/v1/prices/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${STRIPE_SECRET_KEY}` }
    });
    if (!res.ok) return null;
    return summarizeStripePrice(await res.json());
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  if (applyCors(req, res, 'GET, OPTIONS')) return;
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método não permitido' });
  }
  const [pro, proAnnual, trainer] = await Promise.all([
    fetchPrice(PRICES.pro),
    fetchPrice(PRICES.proAnnual),
    fetchPrice(PRICES.trainer)
  ]);
  // Preços mudam raramente: 1 h na CDN, e serve a cópia antiga enquanto revalida
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).json({ pro, proAnnual, trainer });
}
