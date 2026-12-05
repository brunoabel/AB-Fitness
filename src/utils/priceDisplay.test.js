import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { introTrialDays, summarizeNativeProduct, monthlyEquivalent, savingsPct, billingTerms, trialTimeline, annualizedMonthly, perSessionPrice } from './priceDisplay.js';

describe('preços do PRO', () => {
  const monthly = summarizeNativeProduct({ identifier: 'm', price: 4.99, priceString: '4,99 €', currencyCode: 'EUR' });
  const annual = summarizeNativeProduct({
    identifier: 'a', price: 34.99, priceString: '34,99 €', currencyCode: 'EUR',
    introPrice: { price: 0, priceString: '0,00 €', cycles: 1, period: 'P1W', periodUnit: 'DAY', periodNumberOfUnits: 7 }
  });

  it('teste grátis só quando a oferta custa 0', () => {
    assert.equal(annual.trialDays, 7);
    assert.equal(introTrialDays({ price: 0, periodUnit: 'WEEK', periodNumberOfUnits: 1, cycles: 1 }), 7);
    assert.equal(introTrialDays({ price: 0.99, periodUnit: 'MONTH', periodNumberOfUnits: 1, cycles: 1 }), 0);
    assert.equal(monthly.trialDays, 0);
  });

  it('equivalente mensal arredondado para baixo e poupança', () => {
    assert.match(monthlyEquivalent(annual), /2,91/);
    assert.equal(monthlyEquivalent({ ...annual, pricePerMonthString: '2,92 €' }), '2,92 €');
    assert.equal(savingsPct(monthly, annual), 42);
    assert.equal(savingsPct(monthly, { ...annual, currencyCode: 'BRL' }), 0);
  });

  it('âncora de 12 meses e custo por treino', () => {
    assert.match(annualizedMonthly(monthly, annual), /59,88/);
    assert.equal(annualizedMonthly(monthly, { ...annual, currencyCode: 'BRL' }), '');
    assert.equal(annualizedMonthly(null, annual), '');
    assert.match(perSessionPrice(annual, 4), /0,16/);
    assert.match(perSessionPrice(annual, 3), /0,22/);
    assert.equal(perSessionPrice(annual, 0), '');
    assert.equal(perSessionPrice(annual, undefined), '');
  });

  it('texto legal e linha temporal', () => {
    assert.equal(
      billingTerms({ priceString: '34,99 €', period: 'year', trialDays: 7 }),
      '7 dias grátis, depois 34,99 € por ano. Renova automaticamente até cancelares, no mínimo 24 horas antes do fim do período, nas Definições da conta Apple.'
    );
    assert.equal(billingTerms({ priceString: '4,99 €', period: 'month' }).startsWith('4,99 € por mês.'), true);
    const t = trialTimeline({ trialDays: 7, priceString: '34,99 €' });
    assert.deepEqual(t.map((s) => s.label), ['Hoje', 'Dia 5', 'Dia 7']);
    assert.deepEqual(trialTimeline({ trialDays: 0, priceString: '34,99 €' }), []);
  });
});
