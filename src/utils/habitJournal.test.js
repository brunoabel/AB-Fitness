import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { habitImpact, habitInsightLine, saveHabitsToday, getHabitJournal } from './habitJournal.js';
import { readinessBaseline } from './readinessLog.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

describe('diário de hábitos e linha de base', () => {
  it('efeito só com 4 semanas e dias suficientes', () => {
    const journal = {};
    const log = [];
    for (let i = 1; i <= 28; i++) {
      const d = `2026-11-${String(i).padStart(2, '0')}`;
      const drank = i % 7 === 0 || i % 7 === 1;
      journal[d] = drank ? ['alcohol'] : [];
      log.push({ date: d, score: drank ? 55 : 75 });
    }
    const impact = habitImpact(journal, log);
    assert.equal(impact[0].tag, 'alcohol');
    assert.equal(impact[0].delta, -20);
    assert.equal(habitInsightLine(impact[0]), 'Nos dias com álcool, a tua prontidão fica 20 pontos abaixo.');
    const short = Object.fromEntries(Object.entries(journal).slice(0, 20));
    assert.deepEqual(habitImpact(short, log), []);
  });

  it('guarda etiquetas válidas e calcula a média de 30 dias', () => {
    const storage = memory();
    saveHabitsToday(['stress', 'inventada'], new Date(2026, 11, 5), storage);
    assert.deepEqual(getHabitJournal(storage)['2026-12-05'], ['stress']);
    const log = Array.from({ length: 8 }, (_, i) => ({ date: `2026-11-${10 + i}`, score: 70 + i }));
    assert.deepEqual(readinessBaseline(log, '2026-12-05'), { mean: 74, n: 8 });
    assert.equal(readinessBaseline(log.slice(0, 5), '2026-12-05'), null);
  });
});
