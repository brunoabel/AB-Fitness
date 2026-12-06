import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  goalSignature, repBand, levelAt, positionForLevel, levelGrid, dialAngle, dialValue, paintDay,
  sessionStats, catalogDots, availableCount, regionTarget, regionsFor, signatureValues, radarPoints, barbellLoad
} from './stageMath.js';

describe('instrumentos do onboarding', () => {
  it('assinatura do objetivo vem da tabela de prescrição', () => {
    assert.deepEqual(goalSignature('strength').heavy, { min: 5, max: 8, rest: 180 });
    assert.deepEqual(goalSignature('hypertrophy').compound, { min: 8, max: 12, rest: 120 });
    assert.equal(goalSignature('nada'), null);
    const b = repBand(1, 20);
    assert.equal(b.left, 0);
    assert.equal(b.width, 100);
  });

  it('linha do tempo da experiência e grelha de séries', () => {
    assert.equal(levelAt(0.1), 'beginner');
    assert.equal(levelAt(0.5), 'intermediate');
    assert.equal(levelAt(1), 'advanced');
    assert.equal(levelAt(positionForLevel('advanced')), 'advanced');
    assert.deepEqual(levelGrid('beginner'), { sets: 3, rir: 3, compoundRir: 2 });
    assert.equal(levelGrid('advanced').sets, 4);
    assert.equal(levelGrid('x'), null);
  });

  it('mostrador: ida e volta entre valor e ângulo, extremos presos', () => {
    for (const age of [14, 25, 52, 90]) assert.equal(dialValue(dialAngle(age, 14, 90), 14, 90), age);
    assert.equal(dialValue(90, 14, 90), 14); // ponto morto em baixo, mais perto do início
  });

  it('pintar dias respeita mínimo e máximo', () => {
    assert.deepEqual(paintDay([0, 2], 4, true), [0, 2, 4]);
    assert.deepEqual(paintDay([0, 2], 2, false), [0, 2]);
    assert.deepEqual(paintDay([0, 1, 2, 3, 4, 5], 6, true), [0, 1, 2, 3, 4, 5]);
    assert.deepEqual(paintDay([0, 2, 4], 2, false), [0, 4]);
  });

  it('estatísticas da sessão e catálogo', () => {
    const plan = [
      { exercises: [{ defaultSets: 3 }, { defaultSets: 4 }] },
      { isRestDay: true, exercises: [] },
      { exercises: [{ defaultSets: 3 }, { defaultSets: 3 }, { defaultSets: 2 }] }
    ];
    const s = sessionStats(plan);
    assert.equal(s.days, 2);
    assert.equal(s.exercises, 3);
    assert.equal(s.sets, 8);
    assert.equal(s.blocks.length, 2);
    assert.equal(s.firstDay.length, 2);
    const counts = { gym: 3, home_minimal: 2, home_no_equip: 1 };
    assert.deepEqual(catalogDots(counts), ['home_no_equip', 'home_minimal', 'home_minimal', 'gym', 'gym', 'gym']);
    assert.equal(availableCount(counts, 'home_gym'), 3);
    assert.equal(availableCount(counts, 'gym'), 6);
  });

  it('peso numa barra olímpica', () => {
    assert.deepEqual(barbellLoad(80, 'kg'), { bar: 20, plates: [25, 5], remainder: 0 });
    const r = barbellLoad(89.5, 'kg');
    assert.equal(r.plates.reduce((a, b) => a + b, 0) * 2 + r.bar + r.remainder, 89.5);
    assert.deepEqual(barbellLoad(225, 'lbs').plates, [45, 45]);
    assert.deepEqual(barbellLoad(10, 'kg').plates, []);
  });

  it('mapa corporal: região para prioridade ou dor', () => {
    assert.equal(regionTarget('peito', 'focus'), 'upper_chest');
    assert.equal(regionTarget('costas', 'pain'), 'lower_back');
    assert.equal(regionTarget('abdomen', 'focus'), null);
    assert.ok(regionsFor(['glutes_hams'], 'focus').has('posteriores'));
  });

  it('assinatura final entre 0 e 1 e pontos do radar', () => {
    const vals = signatureValues({ primaryGoal: 'strength', experienceLevel: 'advanced', daysPerWeek: 6, hasSport: false }, [{ exercises: [{ defaultSets: 4 }] }]);
    assert.equal(vals.length, 6);
    assert.ok(vals.every((v) => v.value >= 0 && v.value <= 1));
    assert.equal(vals.find((v) => v.id === 'load').value, 1);
    const pts = radarPoints([1, 1, 1, 1, 1, 1], 50, 50, 40);
    assert.equal(Math.round(pts[0][1]), 10);
  });
});
