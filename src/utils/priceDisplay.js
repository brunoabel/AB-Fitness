import { currentLocale, tr } from '../i18n/tr.js';
/**
 * Apresentação de preços do PRO (pura, testável). Regra da Apple 3.1.2(c): o valor faturado
 * ("34,99 € por ano") é sempre o texto de preço principal; o equivalente mensal e a poupança são secundários.
 * Os valores vêm sempre do StoreKit (RevenueCat) ou da Stripe, nunca fixos no código.
 */

const UNIT_DAYS = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };
/** Estado RevenueCat INTRO_ELIGIBILITY_STATUS_ELIGIBLE. */
export const INTRO_ELIGIBLE = 2;

function localeFor(currency) {
  if (currentLocale() === 'en') return 'en';
  return String(currency || '').toUpperCase() === 'BRL' ? 'pt-BR' : 'pt-PT';
}

export function formatMoney(value, currency = 'EUR') {
  const n = Number(value);
  if (!Number.isFinite(n)) return '';
  const code = String(currency || 'EUR').toUpperCase();
  try {
    return new Intl.NumberFormat(localeFor(code), { style: 'currency', currency: code }).format(n);
  } catch {
    return `${n.toFixed(2).replace('.', ',')} ${code}`;
  }
}

/** Dias de teste grátis de uma oferta introdutória (só conta se o preço introdutório for 0). */
export function introTrialDays(intro) {
  if (!intro || Number(intro.price) !== 0) return 0;
  const unit = UNIT_DAYS[String(intro.periodUnit || '').toUpperCase()] || 0;
  const units = Number(intro.periodNumberOfUnits) || 0;
  const cycles = Math.max(1, Number(intro.cycles) || 1);
  return unit * units * cycles;
}

/** Resumo de um StoreProduct do RevenueCat com o que a UI precisa. */
export function summarizeNativeProduct(product) {
  if (!product) return null;
  const price = Number(product.price);
  return {
    identifier: product.identifier || '',
    title: product.title || '',
    priceString: product.priceString || '',
    price: Number.isFinite(price) ? price : null,
    currencyCode: product.currencyCode || '',
    pricePerMonthString: product.pricePerMonthString || null,
    trialDays: introTrialDays(product.introPrice)
  };
}

/** "2,92 €" a partir do anual (usa o valor do StoreKit quando existe). */
export function monthlyEquivalent(annual) {
  if (!annual) return '';
  if (annual.pricePerMonthString) return annual.pricePerMonthString;
  if (!Number.isFinite(annual.price) || annual.price <= 0) return '';
  return formatMoney(Math.floor((annual.price / 12) * 100) / 100, annual.currencyCode);
}

/** Poupança do anual face a 12 meses do mensal, em % inteira (0 se faltar algo ou não compensar). */
export function savingsPct(monthly, annual) {
  const m = Number(monthly?.price);
  const a = Number(annual?.price);
  if (!(m > 0) || !(a > 0)) return 0;
  if (monthly.currencyCode && annual.currencyCode && monthly.currencyCode !== annual.currencyCode) return 0;
  const pct = Math.round((1 - a / (m * 12)) * 100);
  return pct > 0 ? pct : 0;
}

/** "59,88 €": 12 meses do mensal, âncora riscada do anual (vazio se as moedas não coincidirem). */
export function annualizedMonthly(monthly, annual) {
  const m = Number(monthly?.price);
  if (!(m > 0)) return '';
  if (annual?.currencyCode && monthly.currencyCode && annual.currencyCode !== monthly.currencyCode) return '';
  return formatMoney(Math.round(m * 12 * 100) / 100, monthly.currencyCode);
}

/** "0,16 €": custo do anual por treino, a partir dos dias por semana do perfil (arredondado para baixo). */
export function perSessionPrice(annual, sessionsPerWeek) {
  const a = Number(annual?.price);
  const days = Math.round(Number(sessionsPerWeek));
  if (!(a > 0) || !(days >= 1 && days <= 7)) return '';
  return formatMoney(Math.floor((a / (days * 52)) * 100) / 100, annual.currencyCode);
}

/**
 * Texto legal do plano escolhido (3.1.2(c)).
 * @param {{ priceString: string, period: 'year'|'month', trialDays?: number, store?: 'apple'|'web' }} p
 */
export function billingTerms({ priceString, period, trialDays = 0, store = 'apple' }) {
  if (!priceString) return '';
  const per = period === 'year' ? tr('pro:price.porAno') : tr('pro:price.porMes');
  const where = store === 'apple' ? tr('pro:price.nasDefinicoesDaConta') : tr('pro:price.naGestaoDaSubscricao');
  const start = trialDays > 0 ? tr('pro:price.diasGratisDepois', { trialDays: trialDays, priceString: priceString, per: per }) : tr('pro:price.text2', { priceString: priceString, per: per });
  return tr('pro:price.renovaAutomaticamenteAteCancelares', { start: start, where: where });
}

/** Linha temporal do teste: [{ day, label }]. Vazia sem teste. */
export function trialTimeline({ trialDays = 0, priceString = '', period = 'year' }) {
  if (!(trialDays > 0) || !priceString) return [];
  const remindDay = Math.max(1, trialDays - 2);
  return [
    { day: 0, label: tr('pro:price.hoje'), text: tr('pro:price.acessoProCompleto') },
    { day: remindDay, label: tr('pro:price.dia', { remindDay: remindDay }), text: tr('pro:price.avisamosTeAntesDe') },
    { day: trialDays, label: tr('pro:price.dia2', { trialDays: trialDays }), text: tr('pro:price.salvoSeCancelares', { priceString: priceString, value: period === 'year' ? tr('pro:price.porAno') : tr('pro:price.porMes') }) }
  ];
}
