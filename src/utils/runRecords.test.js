import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { bestEffortSeconds, computePersonalRecords, detectNewRecords, formatRecordTime } from './runRecords.js';

const run = (id, paces, extra = {}) => ({
  id,
  distanceKm: paces.length + (extra.tailKm || 0),
  splits: paces.map((s, i) => ({ km: i + 1, durationSeconds: s })),
  ...extra
});

describe('runRecords — recordes pessoais', () => {
  it('melhor janela de parciais consecutivos', () => {
    const r = run('a', [330, 300, 290, 310, 305, 280, 300]);
    assert.equal(bestEffortSeconds(r, 1), 280);
    assert.equal(bestEffortSeconds(r, 5), 290 + 310 + 305 + 280 + 300);
    assert.equal(bestEffortSeconds(r, 10), null);
  });

  it('meia maratona soma a fração ao ritmo da janela', () => {
    const r = run('h', Array(21).fill(300), { tailKm: 0.2 });
    assert.equal(bestEffortSeconds(r, 21.0975), Math.round(21 * 300 + 0.0975 * 300));
    // Sem distância suficiente não conta
    assert.equal(bestEffortSeconds(run('x', Array(21).fill(300)), 21.0975), null);
  });

  it('ignora simulações e parciais absurdos', () => {
    assert.equal(bestEffortSeconds(run('s', [300], { isSimulation: true }), 1), null);
    assert.equal(bestEffortSeconds(run('g', [30, 300]), 1), 300);
    assert.equal(bestEffortSeconds(run('g2', [300, 40, 300, 300, 300, 300, 300]), 5), 1500);
  });

  it('recordes do histórico e deteção de novos', () => {
    const old = run('old', [320, 320, 320, 320, 320]);
    const fresh = run('new', [300, 310, 300, 305, 300]);
    const recs = computePersonalRecords([old, fresh]);
    assert.equal(recs['5k'].runId, 'new');
    const found = detectNewRecords(fresh, [old, fresh]);
    assert.deepEqual(found.map((f) => f.id), ['1k', '5k']);
    assert.equal(found[1].previousSeconds, 1600);
    assert.equal(detectNewRecords(old, [old, fresh]).length, 0);
    assert.equal(detectNewRecords(old, [old])[0].previousSeconds, null);
  });

  it('formata tempos', () => {
    assert.equal(formatRecordTime(1471), '24:31');
    assert.equal(formatRecordTime(6125), '1:42:05');
  });
});
