import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { firstNameOf, goalPhrase, openingCopy, pillarsFor, ctaLabel, REASON_TITLES, PRO_PILLARS, COMPARISON_ROWS } from './proCopy.js';

const allCopy = () => [
  ...Object.values(REASON_TITLES),
  ...PRO_PILLARS.flatMap((p) => [p.title, p.line]),
  ...COMPARISON_ROWS.map((r) => r.label),
  ...Object.values(openingCopy({ name: 'Ana', profile: { primaryGoal: 'strength' } }))
];

describe('copy do PRO', () => {
  it('personaliza nome e objetivo', () => {
    assert.equal(firstNameOf('Ana Sofia Costa'), 'Ana');
    assert.equal(firstNameOf(''), '');
    assert.equal(goalPhrase({ primaryGoal: 'hypertrophy', sports: ['corrida'] }), 'ganhar massa muscular e correr melhor');
    assert.equal(goalPhrase(null), 'treinar com consistência');
    assert.match(openingCopy({ name: 'Ana', profile: { primaryGoal: 'fat_loss' } }).title, /^Ana, o teu plano está feito/);
    assert.match(openingCopy({ name: '', profile: {} }).title, /^O teu plano está feito/);
  });

  it('pilar do contexto vem primeiro e CTA reflete o teste', () => {
    assert.equal(pillarsFor('race_plan')[0].id, 'running');
    assert.equal(pillarsFor('default').length, 5);
    assert.equal(ctaLabel({ trialDays: 7 }), 'Começar 7 dias grátis');
    assert.equal(ctaLabel({}), 'Assinar PRO');
  });

  it('sem travessões nem emojis', () => {
    for (const line of allCopy()) {
      assert.equal(/[—–]/.test(line), false, line);
      assert.equal(/\p{Extended_Pictographic}/u.test(line), false, line);
    }
  });
});
