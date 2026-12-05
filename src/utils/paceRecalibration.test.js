import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { paceZones, paceLineFor, formatPace } from './paceRecalibration.js';

const run = (ts, secPerKm) => ({ id: String(ts), timestamp: ts, distanceKm: 10, splits: Array.from({ length: 10 }, (_, i) => ({ km: i + 1, durationSeconds: secPerKm })) });

describe('ritmos que recalibram', () => {
  const now = Date.UTC(2026, 11, 1);
  it('zonas pelo melhor 10 km recente, aliviadas com prontidão baixa', () => {
    const z = paceZones([run(now - 86400000, 300)], { now });
    assert.equal(z.basis, '10k');
    assert.ok(z.zones.threshold[0] > 300 && z.zones.threshold[0] < 330);
    assert.ok(z.zones.easy[0] > z.zones.threshold[1]);
    assert.ok(z.zones.intervals[1] < z.zones.threshold[0]);
    const eased = paceZones([run(now - 86400000, 300)], { now, readiness: 40 });
    assert.ok(eased.zones.threshold[0] > z.zones.threshold[0]);
    assert.match(paceLineFor('tempo', z), /^Limiar a \d:\d{2} a \d:\d{2}\/km/);
  });
  it('sem corridas recentes não inventa', () => {
    assert.equal(paceZones([run(now - 200 * 86400000, 300)], { now }), null);
    assert.equal(paceLineFor('tempo', null), '');
    assert.equal(formatPace(295), '4:55');
  });
});
