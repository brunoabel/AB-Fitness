import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBillingReminderWhatsAppUrl,
  computeEffectiveBillingStatus,
  computeHabitProgress,
  computeMonthlyRevenueSummary,
  computeNextMonthlyDueDate,
  nextDueAfterPayment,
  formatCurrencyCents,
  normalizeHabitTargets
} from './trainerBillingAndHabits.js';

test('formatCurrencyCents formata EUR, BRL e USD corretamente', () => {
  assert.equal(formatCurrencyCents(12000, 'EUR'), '120 €');
  assert.equal(formatCurrencyCents(12050, 'EUR'), '120,50 €');
  assert.equal(formatCurrencyCents(35000, 'BRL'), 'R$ 350');
  assert.equal(formatCurrencyCents(15000, 'USD'), '$ 150');
  assert.equal(formatCurrencyCents(null, 'EUR'), null);
});

test('computeEffectiveBillingStatus deteta sem plano, pausado, atraso, a vencer e em dia', () => {
  const now = new Date('2026-12-03T12:00:00Z');
  assert.equal(computeEffectiveBillingStatus({}, now).status, 'unconfigured');
  assert.equal(computeEffectiveBillingStatus({ monthly_fee_cents: 10000, billing_status: 'paused' }, now).status, 'paused');

  const overdue = computeEffectiveBillingStatus({ monthly_fee_cents: 10000, next_due_date: '2026-12-01' }, now);
  assert.equal(overdue.status, 'overdue');
  assert.equal(overdue.label, 'Atrasado há 2 dias');

  const dueSoon = computeEffectiveBillingStatus({ monthly_fee_cents: 10000, next_due_date: '2026-12-06' }, now);
  assert.equal(dueSoon.status, 'due_soon');
  assert.equal(dueSoon.label, 'Vence em 3d');

  const paid = computeEffectiveBillingStatus({ monthly_fee_cents: 10000, next_due_date: '2026-12-20', billing_status: 'paid' }, now);
  assert.equal(paid.status, 'paid');
  assert.equal(paid.label, 'Em dia');
});

test('computeNextMonthlyDueDate avanca um mes respeitando o limite de dias de fevereiro', () => {
  assert.equal(computeNextMonthlyDueDate(31, new Date('2026-01-31T10:00:00Z')), '2026-02-28');
  assert.equal(computeNextMonthlyDueDate(15, new Date('2026-12-10T10:00:00Z')), '2027-01-15');
});

test('computeMonthlyRevenueSummary soma ativos configurados e ignora pausados', () => {
  const now = new Date('2026-12-03T12:00:00Z');
  const summary = computeMonthlyRevenueSummary([
    { monthly_fee_cents: 12000, currency: 'EUR', next_due_date: '2026-12-20', billing_status: 'paid' },
    { monthly_fee_cents: 10000, currency: 'EUR', next_due_date: '2026-12-01' },
    { monthly_fee_cents: 15000, currency: 'EUR', billing_status: 'paused' },
    { monthly_fee_cents: null }
  ], now);
  assert.equal(summary.totalCents, 22000);
  assert.equal(summary.currency, 'EUR');
  assert.equal(summary.configuredCount, 3);
  assert.equal(summary.overdueCount, 1);
  assert.equal(summary.paidCount, 1);
});

test('buildBillingReminderWhatsAppUrl gera mensagem limpa sem travessoes', () => {
  const url = buildBillingReminderWhatsAppUrl({
    athleteName: 'João Silva',
    planName: 'Consultoria Mensal',
    feeCents: 12000,
    currency: 'EUR',
    nextDueDate: '2026-12-05'
  });
  assert.ok(url.startsWith('https://wa.me/?text='));
  const decoded = decodeURIComponent(url.split('text=')[1]);
  assert.ok(decoded.includes('Olá João!'));
  assert.ok(decoded.includes('05/12/2026'));
  assert.ok(!decoded.includes('—'));
});

test('normalizeHabitTargets e computeHabitProgress calculam metas e percentagens corretamente', () => {
  const targets = normalizeHabitTargets({ water_ml: '3000', steps_daily: 8000, runs_weekly: 2, sleep_hours: '7,5', bogus: 99 });
  assert.deepEqual(targets, { water_ml: 3000, steps_daily: 8000, runs_weekly: 2, sleep_hours: 7.5 });

  const progress = computeHabitProgress({
    targets,
    actuals: { steps: 6000, runsWeekly: 2, sleepHours: 8 }
  });
  assert.equal(progress.length, 4);
  const stepsItem = progress.find((i) => i.key === 'steps_daily');
  assert.equal(stepsItem.pct, 75);
  assert.equal(stepsItem.met, false);
  const sleepItem = progress.find((i) => i.key === 'sleep_hours');
  assert.equal(sleepItem.pct, 100);
  assert.equal(sleepItem.met, true);
});

test('nextDueAfterPayment avanca a partir da data em divida', () => {
  const at = (iso) => new Date(`${iso}T10:00:00Z`);
  const row = (next_due_date, billing_due_day = null) => ({ next_due_date, billing_due_day });
  // Pago antes do vencimento, na viragem do mes: nao pode ficar na mesma data
  assert.equal(nextDueAfterPayment(row('2027-01-02', 2), at('2026-12-30')), '2027-02-02');
  // Em atraso desde 30/11 e pago a 10/12: o proximo e 30/12, nao 30/01
  assert.equal(nextDueAfterPayment(row('2026-11-30', 30), at('2026-12-10')), '2026-12-30');
  // Varios meses em atraso: primeira data futura
  assert.equal(nextDueAfterPayment(row('2026-08-05'), at('2026-12-10')), '2027-01-05');
  assert.equal(nextDueAfterPayment(row(null, 15), at('2026-12-10')), '2027-01-15');
});
