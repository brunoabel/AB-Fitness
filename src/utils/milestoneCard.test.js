import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatSignedDelta, formatValuePt, buildMilestoneCardContent } from './milestoneCard.js';

describe('milestoneCard · lógica pura', () => {
  it('formata variações assinadas e valores em pt-PT sem ,0 desnecessário', () => {
    assert.equal(formatSignedDelta(-4.2), '-4,2');
    assert.equal(formatSignedDelta(2), '+2');
    assert.equal(formatSignedDelta(0), '0');
    assert.equal(formatValuePt(78.0), '78');
    assert.equal(formatValuePt(73.8), '73,8');
  });

  it('escolhe a maior variação relativa como herói e exclui-a das secundárias', () => {
    const content = buildMilestoneCardContent({
      days: 90,
      hasPhotos: true,
      deltas: [
        { label: 'Peso', unit: 'kg', first: 80, last: 76.8 },
        { label: 'Cintura', unit: 'cm', first: 88, last: 81 },
        { label: '% Gordura', unit: '%', first: 20, last: 16 }
      ],
      lifts: [
        { name: 'Agachamento', e1RM: 140, weight: 120, reps: 5 },
        { name: 'Supino Reto', e1RM: 105, weight: 90, reps: 5 }
      ]
    });

    assert.equal(content.title, '90 dias de evolução');
    assert.equal(content.hero.kind, 'delta');
    assert.equal(content.hero.label, '% Gordura');
    assert.equal(content.hero.value, '-4');
    assert.equal(content.hero.unit, '%');
    assert.equal(content.hero.detail, 'De 20 para 16 %');
    assert.deepEqual(content.secondaryDeltas, [
      ['Peso', '-3,2 kg'],
      ['Cintura', '-7 cm']
    ]);
    assert.equal(content.topLifts.length, 2);
  });

  it('faz fallback para ganho de força ou melhor 1RM quando não há variação corporal diferente de zero', () => {
    const gainContent = buildMilestoneCardContent({
      days: 60,
      deltas: [{ label: 'Peso', unit: 'kg', first: 75, last: 75 }],
      lifts: [
        { name: 'Peso Morto', e1RM: 160, weight: 140, reps: 4, deltaPct: 18 },
        { name: 'Supino Reto', e1RM: 95, weight: 80, reps: 5, deltaPct: 8 }
      ]
    });
    assert.equal(gainContent.hero.kind, 'lift-gain');
    assert.equal(gainContent.hero.value, '+18');
    assert.equal(gainContent.hero.unit, '%');
    assert.equal(gainContent.hero.label, 'Peso Morto');
    assert.equal(gainContent.topLifts.length, 1);

    const maxLiftContent = buildMilestoneCardContent({
      days: 30,
      deltas: [],
      lifts: [{ name: 'Supino Reto', e1RM: 100, weight: 85, reps: 5 }]
    });
    assert.equal(maxLiftContent.hero.kind, 'lift');
    assert.equal(maxLiftContent.hero.value, '100');
    assert.equal(maxLiftContent.hero.unit, 'kg');
    assert.equal(maxLiftContent.topLifts.length, 0);
  });

  it('usa dias sem repetir no título quando não há deltas nem marcas', () => {
    const content = buildMilestoneCardContent({ days: 45, deltas: [], lifts: [] });
    assert.equal(content.hero.kind, 'days');
    assert.equal(content.hero.value, '45');
    assert.equal(content.hero.unit, 'dias');
    assert.equal(content.title, 'A minha evolução');

    const empty = buildMilestoneCardContent();
    assert.equal(empty.hero.kind, 'empty');
    assert.equal(empty.title, 'A minha evolução');
  });
});
