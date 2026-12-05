/**
 * Ponte de Compras na App (StoreKit 2 / App Store via RevenueCat Capacitor Plugin).
 * Sem chaves configuradas ou na web devolve no-ops seguros sem alterar o build web.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { isNativeApp, platformName } from './native.js';
import { summarizeNativeProduct, INTRO_ELIGIBLE } from '../utils/priceDisplay.js';

export const NATIVE_PRODUCT_IDS = {
  pro: 'app.abfitness.pro.monthly',
  pro_annual: 'app.abfitness.pro.annual',
  trainer: 'app.abfitness.trainer.monthly'
};

let purchasesPlugin = null;
let configuredKey = null;
let configuredUserId = null;

function getPlugin() {
  return purchasesPlugin || (purchasesPlugin = registerPlugin('Purchases'));
}

export function getRevenueCatApiKey() {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_REVENUECAT_IOS_KEY) {
    return String(import.meta.env.VITE_REVENUECAT_IOS_KEY).trim();
  }
  return '';
}

/** Plugin RevenueCat instalado no binário (chave definida sem o plugin dava um botão "Assinar" que falhava sempre). */
function isPurchasesPluginAvailable() {
  try {
    return Capacitor.isPluginAvailable('Purchases');
  } catch {
    return false;
  }
}

export function isNativePurchasesConfigured() {
  return isNativeApp() && platformName() === 'ios' && Boolean(getRevenueCatApiKey()) && isPurchasesPluginAvailable();
}

/** Seleciona o pacote RevenueCat correspondente ao plano (`pro`, `pro_annual`, `trainer`). */
export function selectNativePackage(offerings, plan = 'pro') {
  const targetProductId = NATIVE_PRODUCT_IDS[plan] || NATIVE_PRODUCT_IDS.pro;
  const buckets = [];
  if (Array.isArray(offerings?.current?.availablePackages)) {
    buckets.push(...offerings.current.availablePackages);
  }
  if (offerings?.all && typeof offerings.all === 'object') {
    for (const offering of Object.values(offerings.all)) {
      if (Array.isArray(offering?.availablePackages)) {
        buckets.push(...offering.availablePackages);
      }
    }
  }
  if (buckets.length === 0) return null;

  const byProduct = buckets.find((p) => p?.product?.identifier === targetProductId);
  if (byProduct) return byProduct;

  if (plan === 'pro_annual') {
    return (
      buckets.find((p) => p?.packageType === 'ANNUAL' || p?.identifier === '$rc_annual') || null
    );
  }
  if (plan === 'trainer') {
    return (
      buckets.find(
        (p) =>
          String(p?.identifier || '').toLowerCase().includes('trainer') ||
          String(p?.product?.identifier || '').toLowerCase().includes('trainer')
      ) || null
    );
  }
  return (
    buckets.find((p) => p?.packageType === 'MONTHLY' || p?.identifier === '$rc_monthly') || null
  );
}

/** Extrai direitos ativos do objeto `customerInfo` devolvido pelo RevenueCat. */
export function extractActiveEntitlements(
  customerInfo,
  { proId = 'pro', trainerId = 'trainer' } = {}
) {
  const active = customerInfo?.entitlements?.active;
  if (!active || typeof active !== 'object') {
    return { isPro: false, trainerActive: false };
  }
  const trainerActive = Boolean(active[trainerId]);
  const isPro = Boolean(trainerActive || active[proId] || Object.keys(active).length > 0);
  return { isPro, trainerActive };
}

export async function configureNativePurchases(userId = null) {
  if (!isNativePurchasesConfigured()) return false;
  const apiKey = getRevenueCatApiKey();
  const normalizedUser = typeof userId === 'string' && userId && userId !== 'guest-local-user' ? userId : null;
  try {
    const plugin = getPlugin();
    if (configuredKey !== apiKey) {
      await plugin.configure({
        apiKey,
        ...(normalizedUser ? { appUserID: normalizedUser } : {})
      });
      configuredKey = apiKey;
      configuredUserId = normalizedUser;
      return true;
    }
    if (normalizedUser && configuredUserId !== normalizedUser && typeof plugin.logIn === 'function') {
      await plugin.logIn({ appUserID: normalizedUser });
      configuredUserId = normalizedUser;
    }
    return true;
  } catch {
    return false;
  }
}

export async function fetchNativeOfferings(userId = null) {
  if (!isNativePurchasesConfigured()) return null;
  const ready = await configureNativePurchases(userId);
  if (!ready) return null;
  try {
    const plugin = getPlugin();
    const offerings = await plugin.getOfferings();
    const pro = summarizeNativeProduct(selectNativePackage(offerings, 'pro')?.product);
    const proAnnual = summarizeNativeProduct(selectNativePackage(offerings, 'pro_annual')?.product);
    const trainer = summarizeNativeProduct(selectNativePackage(offerings, 'trainer')?.product);
    // Teste só aparece com elegibilidade confirmada (estado desconhecido mostra o preço normal: nunca enganar)
    const withTrial = [pro, proAnnual].filter((p) => p?.trialDays > 0);
    if (withTrial.length > 0) {
      let eligibility = {};
      try {
        eligibility = (await plugin.checkTrialOrIntroductoryPriceEligibility({ productIdentifiers: withTrial.map((p) => p.identifier) })) || {};
      } catch {
        eligibility = {};
      }
      for (const p of withTrial) {
        if (eligibility[p.identifier]?.status !== INTRO_ELIGIBLE) p.trialDays = 0;
      }
    }
    return {
      pro,
      proAnnual,
      trainer,
      rawOfferings: offerings
    };
  } catch {
    return null;
  }
}

export async function purchaseNativePlan(plan = 'pro', userId = null) {
  if (!isNativePurchasesConfigured()) {
    return {
      purchased: false,
      cancelled: false,
      isPro: false,
      trainerActive: false,
      error: 'Compras App Store ainda não ativadas neste build.'
    };
  }
  const ready = await configureNativePurchases(userId);
  if (!ready) {
    return {
      purchased: false,
      cancelled: false,
      isPro: false,
      trainerActive: false,
      error: 'Não foi possível ligar à App Store. Tenta novamente.'
    };
  }

  try {
    const plugin = getPlugin();
    const offerings = await plugin.getOfferings();
    const pkg = selectNativePackage(offerings, plan);
    if (!pkg) {
      return {
        purchased: false,
        cancelled: false,
        isPro: false,
        trainerActive: false,
        error: 'Plano indisponível na App Store neste momento.'
      };
    }

    const res = await plugin.purchasePackage({ aPackage: pkg });
    const ent = extractActiveEntitlements(res?.customerInfo);
    return {
      purchased: true,
      cancelled: false,
      ...ent,
      error: null
    };
  } catch (err) {
    const cancelled = Boolean(err?.userCancelled || err?.code === '1' || err?.code === 1);
    return {
      purchased: false,
      cancelled,
      isPro: false,
      trainerActive: false,
      error: cancelled ? null : (err?.message || 'Não foi possível concluir a compra na App Store.')
    };
  }
}

export async function restoreNativePurchases(userId = null) {
  if (!isNativePurchasesConfigured()) {
    return {
      restored: false,
      isPro: false,
      trainerActive: false,
      error: 'Compras App Store ainda não ativadas neste build. Se já assinaste na web, inicia sessão com a mesma conta.'
    };
  }
  const ready = await configureNativePurchases(userId);
  if (!ready) {
    return {
      restored: false,
      isPro: false,
      trainerActive: false,
      error: 'Não foi possível ligar à App Store. Tenta novamente.'
    };
  }

  try {
    const res = await getPlugin().restorePurchases();
    const ent = extractActiveEntitlements(res?.customerInfo);
    return {
      restored: ent.isPro,
      ...ent,
      error: ent.isPro ? null : 'Nenhuma subscrição ativa encontrada nesta conta Apple.'
    };
  } catch (err) {
    return {
      restored: false,
      isPro: false,
      trainerActive: false,
      error: err?.message || 'Não foi possível restaurar compras na App Store.'
    };
  }
}
