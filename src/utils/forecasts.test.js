import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { project1RM, riegel, predictRaces } from './forecasts.js';

const DAY = 86400000;

describe('previsões', () => {
  const now = Date.UTC(2026, 11, 1);
  it('projeta o 1RM com teto e só com dados suficientes', () => {
    const pts = [0, 7, 14, 21].map((d, i) => ({ ts: now - (21 - d) * DAY, e1rm: 100 + i * 2.5 }));
    const p = project1RM(pts, { now });
    assert.equal(p.current, 107.5);
    assert.ok(p.projected > p.current && p.projected <= 107.5 * 1.1);
    assert.equal(project1RM(pts.slice(0, 2), { now }), null);
    const fast = [0, 7, 14].map((d, i) => ({ ts: now - (14 - d) * DAY, e1rm: 100 + i * 20 }));
    assert.equal(project1RM(fast, { now }).projected, 154);
  });

  it('Riegel e previsão de prova pelo melhor 10 km', () => {
    assert.equal(riegel(3000, 10, 21.0975), 6619);
    const run = { id: 'r', distanceKm: 10, splits: Array.from({ length: 10 }, (_, i) => ({ km: i + 1, durationSeconds: 300 })) };
    const pr = predictRaces([run]);
    assert.equal(pr.basis, '10k');
    assert.equal(pr.half, 6619);
    assert.equal(predictRaces([]), null);
  });
});
