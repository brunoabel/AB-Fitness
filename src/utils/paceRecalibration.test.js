import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { paceZones, paceLineFor, formatPace, normalizeManualRef, parseTimeInput, zoneForStep, racePaceSec, paceAdvice, livePaceCue, paceTargetCue, zoneLine } from './paceRecalibration.js';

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

describe('ritmo-alvo durante a corrida', () => {
  const now = Date.UTC(2026, 11, 1);
  const z = paceZones([run(now - 86400000, 300)], { now });

  it('tempo de referência escrito quando não há 5/10 km recente', () => {
    assert.equal(parseTimeInput('25:30'), 1530);
    assert.equal(parseTimeInput(' 1:02:10 '), 3730);
    assert.equal(parseTimeInput('25:75'), null);
    assert.equal(parseTimeInput('1:75:00'), null);
    assert.equal(parseTimeInput('vinte'), null);
    assert.equal(normalizeManualRef({ km: 5, seconds: 25 * 60 }).seconds, 1500);
    assert.equal(normalizeManualRef({ km: 5, seconds: 5 * 60 }), null);
    assert.equal(normalizeManualRef({ km: 21, seconds: 6000 }), null);
    const manual = paceZones([], { now, manual: { km: 5, seconds: 25 * 60 } });
    assert.equal(manual.manual, true);
    assert.equal(manual.basis, '5k');
    assert.match(paceLineFor('tempo', manual), /tempo de referência/);
    // Um 10 km registado ganha ao tempo escrito
    assert.equal(paceZones([run(now - 86400000, 300)], { now, manual: { km: 5, seconds: 25 * 60 } }).manual, false);
  });

  it('zona de cada passo e ritmo de prova', () => {
    assert.deepEqual(zoneForStep({ kind: 'tempo' }, z), z.zones.threshold);
    assert.deepEqual(zoneForStep({ kind: 'hard' }, z), z.zones.intervals);
    assert.equal(zoneForStep({ kind: 'recover' }, z), null);
    assert.equal(zoneForStep({ kind: 'stride' }, z), null);
    const rp = racePaceSec(z, 21.0975);
    assert.ok(rp > 300 && rp < 330, `meia a ${rp} s/km com 10 km a 50 min`);
    const mp = zoneForStep({ kind: 'race_pace' }, z, 21.0975);
    assert.ok(mp[0] < rp && mp[1] > rp);
  });

  it('avisa fora da zona, depois de estabilizar e com intervalo entre avisos', () => {
    const zone = [300, 310];
    assert.equal(paceAdvice(280, zone), 'fast');
    assert.equal(paceAdvice(330, zone), 'slow');
    assert.equal(paceAdvice(305, zone), null);
    const base = { step: { kind: 'tempo' }, zone, secondsInStep: 120, secondsSinceLastCue: 200 };
    assert.match(livePaceCue({ ...base, paceSec: 280 }), /^Estás mais rápido do que o alvo\. Abranda para 5 e 00 a 5 e 10\.$/);
    assert.match(livePaceCue({ ...base, paceSec: 340 }), /^Estás abaixo do alvo/);
    assert.equal(livePaceCue({ ...base, paceSec: 280, secondsInStep: 20 }), null);
    assert.equal(livePaceCue({ ...base, paceSec: 280, secondsSinceLastCue: 30 }), null);
    // Em ritmo leve, ir mais devagar não gera aviso
    assert.equal(livePaceCue({ ...base, step: { kind: 'easy' }, paceSec: 400 }), null);
    assert.match(livePaceCue({ ...base, step: { kind: 'easy' }, paceSec: 250 }), /mais rápido/);
    assert.equal(paceTargetCue([295, 305]), 'Alvo: 4 e 55 a 5 e 05 por quilómetro.');
    assert.equal(zoneLine([295, 305]), 'Alvo 4:55 a 5:05/km');
  });
});
