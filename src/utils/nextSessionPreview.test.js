import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { nextSessionPreview } from './nextSessionPreview.js';

const done = (weight, reps, extra = {}) => ({ weight, reps, type: 'N', done: true, ...extra });
const cfg = () => ({ repRange: [8, 10], targetRir: 1, increment: { step: 2.5, pct: 0 } });

describe('próximo treino', () => {
  it('sobe carga no topo da faixa e soma uma rep abaixo dele, carga primeiro', () => {
    const exercises = [{ id: 'row', name: 'Remada' }, { id: 'bench', name: 'Supino' }];
    const data = {
      row: [done(60, 9), done(60, 8)],
      bench: [done(80, 10), done(80, 10)]
    };
    const out = nextSessionPreview(exercises, data, cfg);
    assert.equal(out.length, 2);
    assert.deepEqual(out[0], { id: 'bench', name: 'Supino', label: '82,5 kg × 8', delta: '+2,5 kg', type: 'OVERLOAD' });
    assert.equal(out[1].label, '60 kg × 10');
    assert.equal(out[1].delta, '+1 rep');
  });

  it('ignora manter, aquecimento e exercícios sem séries feitas', () => {
    const exercises = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }];
    const data = {
      a: [done(50, 10, { rpe: 10 }), done(50, 10, { rpe: 10 })],
      b: [done(20, 12, { type: 'W' })],
      c: [{ weight: 40, reps: 8, type: 'N', done: false }]
    };
    assert.deepEqual(nextSessionPreview(exercises, data, cfg), []);
  });

  it('respeita o limite', () => {
    const exercises = ['a', 'b', 'c'].map((id) => ({ id, name: id }));
    const data = Object.fromEntries(exercises.map((e) => [e.id, [done(40, 10)]]));
    assert.equal(nextSessionPreview(exercises, data, cfg).length, 2);
  });
});
