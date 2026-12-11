import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { firstNameOf, goalPhrase, openingCopy, pillarsFor, ctaLabel, REASON_TITLES, PRO_PILLARS, FREE_KEEPS, PRO_CARD, FREE_CARD, plansHeadline, faqItems, proCard, freeCard, reasonTitle } from './proCopy.js';

const ADV = { experienceLevel: 'advanced' };
const JARGON = /mesociclo|deload|1RM|RIR|plat[ôo]/i;

const allCopy = () => [
  ...Object.values(REASON_TITLES),
  ...PRO_PILLARS.flatMap((p) => [p.title, p.short, p.line]), FREE_KEEPS,
  ...PRO_CARD.rows, PRO_CARD.tagline, PRO_CARD.footer,
  ...FREE_CARD.rows.map((r) => r.label), FREE_CARD.tagline, FREE_CARD.footer,
  ...Object.values(openingCopy({ name: 'Ana', profile: { primaryGoal: 'strength' } })),
  ...Object.values(plansHeadline({ trialDays: 7, name: 'Ana' })),
  ...['apple', 'web'].flatMap((store) => faqItems({ trialDays: 7, store }).flatMap((f) => [f.q, f.a])),
  ...pillarsFor('default', ADV).flatMap((p) => [p.short, p.line]),
  ...proCard(ADV).rows, proCard(ADV).tagline, ...freeCard(ADV).rows.map((r) => r.label)
];

describe('cena dos planos', () => {
  it('topo e FAQ seguem o teste e a loja', () => {
    assert.equal(plansHeadline({ trialDays: 7 }).eyebrow, '7 dias grátis no plano anual');
    assert.equal(plansHeadline({}).eyebrow, 'AB Fitness PRO');
    assert.equal(PRO_CARD.rows.length, FREE_CARD.rows.length);
    assert.equal(plansHeadline({ name: 'Ana' }).title, 'Ana, o grátis regista. O\u00a0PRO decide.');
    assert.equal(faqItems({ trialDays: 0 })[0].id, 'cancel');
    assert.match(faqItems({ trialDays: 7, store: 'apple' })[0].a, /No dia 5 avisamos-te/);
    assert.equal(/avisamos/.test(faqItems({ trialDays: 7, store: 'web' })[0].a), false);
  });
});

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

describe('copy por nível', () => {
  it('sem jargão para quem não é avançado, com o termo técnico para o avançado', () => {
    const plain = [
      ...pillarsFor('default').flatMap((p) => [p.short, p.line]),
      PRO_CARD.tagline, ...PRO_CARD.rows, ...FREE_CARD.rows.map((r) => r.label),
      reasonTitle('mesocycles', { experienceLevel: 'intermediate' }),
      faqItems({}).find((f) => f.id === 'why').a
    ];
    for (const line of plain) assert.equal(JARGON.test(line), false, line);
    assert.match(proCard(ADV).tagline, /deload/);
    assert.match(reasonTitle('mesocycles', ADV), /mesociclo/);
    assert.equal(reasonTitle('history'), REASON_TITLES.history);
  });
});
