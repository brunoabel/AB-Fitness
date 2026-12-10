import { tr, decimalMark } from '../../i18n/tr.js';
const CURRENCY_META = {
  EUR: { symbol: '€', after: true },
  BRL: { symbol: 'R$', after: false },
  USD: { symbol: '$', after: false }
};

/** Formata cêntimos para exibição limpa em PT-PT (ex.: 12000 -> "120 €", 12050 -> "120,50 €"). */
export function formatCurrencyCents(cents, currency = 'EUR') {
  if (cents == null || cents === '') return null;
  const n = Number(cents);
  if (!Number.isFinite(n)) return null;
  const meta = CURRENCY_META[currency] || CURRENCY_META.EUR;
  const whole = n / 100;
  const hasDecimals = Math.abs(n % 100) !== 0;
  const numStr = whole.toLocaleString(tr('common:localeTag'), {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0
  });
  return meta.after ? `${numStr} ${meta.symbol}` : `${meta.symbol} ${numStr}`;
}

function parseIsoDayUtc(dateStr) {
  const m = String(dateStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function todayUtcFromDate(now = new Date()) {
  const d = now instanceof Date ? now : new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** Calcula o estado efetivo da mensalidade de um atleta com base no estado guardado e na data de vencimento. */
export function computeEffectiveBillingStatus(row, now = new Date()) {
  if (!row || (row.monthly_fee_cents == null && !row.plan_name && !row.next_due_date)) {
    return { configured: false, status: 'unconfigured', label: tr('trainer:billingData.semPlano'), daysUntilDue: null };
  }

  if (row.billing_status === 'paused') {
    return { configured: true, status: 'paused', label: tr('trainer:billingData.pausado'), daysUntilDue: null };
  }

  const dueUtc = parseIsoDayUtc(row.next_due_date);
  if (dueUtc != null) {
    const daysUntilDue = Math.round((dueUtc - todayUtcFromDate(now)) / 86400000);
    if (daysUntilDue < 0) {
      const absDays = Math.abs(daysUntilDue);
      return {
        configured: true,
        status: 'overdue',
        label: absDays === 1 ? tr('trainer:billingData.atrasadoHa1Dia') : tr('trainer:billingData.atrasadoHaDias', { absDays: absDays }),
        daysUntilDue
      };
    }
    if (daysUntilDue <= 5) {
      return {
        configured: true,
        status: 'due_soon',
        label: daysUntilDue === 0 ? tr('trainer:billingData.venceHoje') : tr('trainer:billingData.venceEmD', { daysUntilDue: daysUntilDue }),
        daysUntilDue
      };
    }
    return {
      configured: true,
      status: row.billing_status === 'overdue' ? 'overdue' : 'paid',
      label: row.billing_status === 'overdue' ? tr('trainer:billingData.emAtraso') : tr('trainer:billingData.emDia'),
      daysUntilDue
    };
  }

  if (row.billing_status === 'overdue') {
    return { configured: true, status: 'overdue', label: tr('trainer:billingData.emAtraso'), daysUntilDue: null };
  }
  if (row.billing_status === 'due_soon') {
    return { configured: true, status: 'due_soon', label: tr('trainer:billingData.aVencer'), daysUntilDue: null };
  }
  return { configured: true, status: 'paid', label: tr('trainer:billingData.emDia'), daysUntilDue: null };
}

/** Calcula a próxima data de vencimento mensal (`YYYY-MM-DD`) respeitando o último dia do mês. */
export function computeNextMonthlyDueDate(dueDay, fromDate = new Date()) {
  const base = fromDate instanceof Date ? fromDate : new Date(fromDate);
  const clampedDay = Math.min(31, Math.max(1, Number(dueDay) || base.getUTCDate() || 1));
  let year = base.getUTCFullYear();
  let month = base.getUTCMonth() + 1; // próximo mês (0-indexado após +1)
  if (month > 11) {
    month = 0;
    year += 1;
  }
  const maxDayInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const finalDay = Math.min(clampedDay, maxDayInMonth);
  const mm = String(month + 1).padStart(2, '0');
  const dd = String(finalDay).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

/** Vencimento seguinte depois de receber a mensalidade: conta a partir da data em dívida, nunca fica no passado nem na mesma data. */
export function nextDueAfterPayment(row, now = new Date()) {
  const due = String(row?.next_due_date || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) return computeNextMonthlyDueDate(row?.billing_due_day, now);
  const dueDay = row.billing_due_day || Number(due.slice(8, 10));
  const today = now.toISOString().slice(0, 10);
  let next = due;
  do next = computeNextMonthlyDueDate(dueDay, new Date(`${next}T12:00:00Z`));
  while (next <= today);
  return next;
}

/** Resumo financeiro mensal do roster ativo do PT. */
export function computeMonthlyRevenueSummary(roster = [], now = new Date()) {
  let totalCents = 0;
  let configuredCount = 0;
  let overdueCount = 0;
  let dueSoonCount = 0;
  let paidCount = 0;
  const currencyFreq = {};

  for (const row of Array.isArray(roster) ? roster : []) {
    const eff = computeEffectiveBillingStatus(row, now);
    if (!eff.configured) continue;
    configuredCount += 1;
    if (eff.status !== 'paused' && Number(row.monthly_fee_cents) > 0) {
      totalCents += Math.round(Number(row.monthly_fee_cents));
      const cur = row.currency || 'EUR';
      currencyFreq[cur] = (currencyFreq[cur] || 0) + 1;
    }
    if (eff.status === 'overdue') overdueCount += 1;
    else if (eff.status === 'due_soon') dueSoonCount += 1;
    else if (eff.status === 'paid') paidCount += 1;
  }

  const currency = Object.entries(currencyFreq).sort((a, b) => b[1] - a[1])[0]?.[0] || 'EUR';
  return { totalCents, currency, configuredCount, overdueCount, dueSoonCount, paidCount };
}

/** Gera link direto do WhatsApp com mensagem cordial de lembrete de renovação. */
export function buildBillingReminderWhatsAppUrl({
  athleteName = '',
  planName = '',
  feeCents = null,
  currency = 'EUR',
  nextDueDate = null
} = {}) {
  const firstName = String(athleteName || '').trim().split(/\s+/)[0] || '';
  const greeting = firstName ? tr('trainer:billingData.ola', { firstName: firstName }) : tr('trainer:billingData.olaSemNome');
  const fee = formatCurrencyCents(feeCents, currency);
  const planPart = planName ? tr('trainer:billingData.doPlano', { planName: planName }) : '';
  const feePart = fee ? ` (${fee})` : '';
  let datePart = '';
  if (nextDueDate && /^\d{4}-\d{2}-\d{2}/.test(String(nextDueDate))) {
    const [y, m, d] = String(nextDueDate).slice(0, 10).split('-');
    datePart = tr('trainer:billingData.previstaPara', { d: d, m: m, y: y });
  }
  const msg = tr('trainer:billingData.passavaSoParaLembrar', { greeting: greeting, planPart: planPart, feePart: feePart, datePart: datePart });
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

const posBounded = (val, min, max) => {
  if (val == null || val === '') return null;
  const n = Number(String(val).replace(',', '.'));
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
};

/** Normaliza metas diárias/semanais de hábitos definidas pelo PT para o atleta. */
export function normalizeHabitTargets(raw = {}) {
  const out = {};
  const water = posBounded(raw?.water_ml, 500, 10000);
  if (water != null) out.water_ml = Math.round(water);

  const steps = posBounded(raw?.steps_daily, 1000, 50000);
  if (steps != null) out.steps_daily = Math.round(steps);

  const runs = posBounded(raw?.runs_weekly, 1, 14);
  if (runs != null) out.runs_weekly = Math.round(runs);

  const sleep = posBounded(raw?.sleep_hours, 4, 14);
  if (sleep != null) out.sleep_hours = Math.round(sleep * 10) / 10;

  return out;
}

/** Calcula o progresso atual face às metas de hábitos configuradas pelo PT. */
export function computeHabitProgress({ targets = {}, actuals = {} } = {}) {
  const clean = normalizeHabitTargets(targets);
  const items = [];

  if (clean.water_ml != null) {
    const liters = (clean.water_ml / 1000).toFixed(1).replace('.', decimalMark());
    const actualWater = actuals.waterMl != null && Number.isFinite(Number(actuals.waterMl)) ? Number(actuals.waterMl) : null;
    items.push({
      key: 'water_ml',
      label: tr('trainer:billingData.hidratacaoDia'),
      targetText: `${liters} L`,
      actualText: actualWater != null ? tr('trainer:billingData.lHoje', { value: (actualWater / 1000).toLocaleString(tr('common:localeTag'), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }) : tr('trainer:billingData.metaAtivaNaApp'),
      pct: actualWater != null ? Math.min(100, Math.round((actualWater / clean.water_ml) * 100)) : null,
      met: actualWater != null ? actualWater >= clean.water_ml : null
    });
  }

  if (clean.steps_daily != null) {
    const actualSteps = actuals.steps != null && Number.isFinite(Number(actuals.steps)) ? Number(actuals.steps) : null;
    items.push({
      key: 'steps_daily',
      label: tr('trainer:billingData.passosDia'),
      targetText: clean.steps_daily.toLocaleString(tr('common:localeTag')),
      actualText: actualSteps != null ? tr('trainer:billingData.hoje', { value: Math.round(actualSteps).toLocaleString(tr('common:localeTag')) }) : tr('trainer:billingData.semLeituraAppleHealth'),
      pct: actualSteps != null ? Math.min(100, Math.round((actualSteps / clean.steps_daily) * 100)) : null,
      met: actualSteps != null ? actualSteps >= clean.steps_daily : null
    });
  }

  if (clean.runs_weekly != null) {
    const actualRuns = actuals.runsWeekly != null && Number.isFinite(Number(actuals.runsWeekly)) ? Number(actuals.runsWeekly) : null;
    items.push({
      key: 'runs_weekly',
      label: tr('trainer:billingData.corridasSemana'),
      targetText: `${clean.runs_weekly}×`,
      actualText: actualRuns != null ? tr('trainer:billingData.nosUltimos7d', { actualRuns: actualRuns }) : tr('trainer:billingData.t0NosUltimos7d'),
      pct: actualRuns != null ? Math.min(100, Math.round((actualRuns / clean.runs_weekly) * 100)) : null,
      met: actualRuns != null ? actualRuns >= clean.runs_weekly : null
    });
  }

  if (clean.sleep_hours != null) {
    const actualSleep = actuals.sleepHours != null && Number.isFinite(Number(actuals.sleepHours)) ? Number(actuals.sleepHours) : null;
    items.push({
      key: 'sleep_hours',
      label: tr('trainer:billingData.sonoNoite'),
      targetText: `${clean.sleep_hours.toFixed(1).replace('.', decimalMark())}h`,
      actualText: actualSleep != null ? tr('trainer:billingData.hUltimaNoite', { value: actualSleep.toFixed(1).replace('.', decimalMark()) }) : tr('trainer:billingData.semLeituraDeSono'),
      pct: actualSleep != null ? Math.min(100, Math.round((actualSleep / clean.sleep_hours) * 100)) : null,
      met: actualSleep != null ? actualSleep >= clean.sleep_hours : null
    });
  }

  return items;
}
