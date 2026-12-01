import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { autoRunTitle, formatShareDate, formatDistancePt, shareStats, realRoute, projectRoute } from './runShareCanvas.js';

describe('cartão de partilha da corrida', () => {
  it('título automático pela hora de início', () => {
    assert.equal(autoRunTitle(new Date(2026, 11, 1, 7, 30)), 'Corrida da manhã');
    assert.equal(autoRunTitle(new Date(2026, 11, 1, 12, 30)), 'Corrida à hora de almoço');
    assert.equal(autoRunTitle(new Date(2026, 11, 1, 18, 10)), 'Corrida da tarde');
    assert.equal(autoRunTitle(new Date(2026, 11, 1, 21, 0)), 'Corrida da noite');
    assert.equal(autoRunTitle(new Date(2026, 11, 1, 3, 0)), 'Corrida de madrugada');
  });

  it('data curta em pt-PT e distância com vírgula', () => {
    assert.equal(formatShareDate(new Date(2026, 11, 1)), '1 dez 2026');
    assert.equal(formatShareDate(null), '');
    assert.equal(formatDistancePt(5.236), '5,24');
    assert.equal(formatDistancePt(undefined), '0,00');
  });

  it('sem ritmo abaixo de 200 m (o GPS não dá valores com sentido)', () => {
    assert.equal(shareStats({ distanceKm: 0.01, durationSeconds: 47 }).pace, null);
    const s = shareStats({ distanceKm: 5, durationSeconds: 1500 });
    assert.equal(s.distance, '5,00');
    assert.equal(s.pace, "5'00\"");
  });

  it('nunca inventa percurso e mantém a proporção dentro da caixa', () => {
    assert.deepEqual(realRoute(null), []);
    assert.equal(projectRoute([{ lat: 38.7, lng: -9.1 }], 0, 0, 100, 100), null);
    const pts = projectRoute([{ lat: 38.70, lng: -9.20 }, { lat: 38.70, lng: -9.10 }], 0, 0, 200, 200);
    assert.equal(pts.length, 2);
    for (const p of pts) {
      assert.ok(p.x >= 0 && p.x <= 200 && p.y >= 0 && p.y <= 200);
    }
    assert.ok(Math.abs(pts[0].y - pts[1].y) < 1e-6);
  });
});
