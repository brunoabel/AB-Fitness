import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  compareAssessments,
  fatMassKg,
  formatSignedDelta,
  leanMassKg
} from './assessmentCompare.js';

test('leanMassKg e fatMassKg calculam corretamente a partir de peso e %G', () => {
  const row = { weight_kg: 80, body_fat_pct: 20 };
  assert.equal(fatMassKg(row), 16);
  assert.equal(leanMassKg(row), 64);
  assert.equal(leanMassKg({ weight_kg: 80, body_fat_pct: null }), null);
});

test('formatSignedDelta formata sinal e casas decimais em PT-PT', () => {
  assert.equal(formatSignedDelta(1.2, ' kg'), '+1,2 kg');
  assert.equal(formatSignedDelta(-1.8, '%'), '-1,8%');
  assert.equal(formatSignedDelta(0, ' kg'), '0,0 kg');
  assert.equal(formatSignedDelta(-0.04, '%', 1), '0,0%');
  assert.equal(formatSignedDelta(null, ' kg'), null);
});

test('compareAssessments calcula deltas de composicao, IMC, RCQ, perimetros, fotos e dias', () => {
  const before = {
    assessed_at: '2026-10-01T10:00:00Z',
    weight_kg: 82,
    height_cm: 180,
    body_fat_pct: 20,
    circumferences: { cintura: 88, quadril: 100, braco_d: 36 },
    photos: { front: 'u/1/front.jpg', side: 'u/1/side.jpg' }
  };
  const after = {
    assessed_at: '2026-11-30T10:00:00Z',
    weight_kg: 79,
    height_cm: 180,
    body_fat_pct: 15,
    circumferences: { cintura: 82, quadril: 99, braco_d: 37.2 },
    photos: { front: 'u/2/front.jpg', back: 'u/2/back.jpg' }
  };

  const diff = compareAssessments(before, after);
  assert.equal(diff.daysBetween, 60);
  assert.deepEqual(diff.weightKg, { before: 82, after: 79, delta: -3 });
  assert.deepEqual(diff.bodyFatPct, { before: 20, after: 15, delta: -5 });
  assert.deepEqual(diff.fatMassKg, { before: 16.4, after: 11.9, delta: -4.5 });
  assert.deepEqual(diff.leanMassKg, { before: 65.6, after: 67.1, delta: 1.5 });
  assert.deepEqual(diff.bmi, { before: 25.3, after: 24.4, delta: -0.9 });
  assert.deepEqual(diff.whr, { before: 0.88, after: 0.83, delta: -0.05 });

  assert.equal(diff.circumferences.length, 3);
  const waist = diff.circumferences.find((c) => c.key === 'cintura');
  assert.deepEqual(waist, { key: 'cintura', label: 'Cintura', before: 88, after: 82, delta: -6 });
  assert.deepEqual(diff.photoViews, ['front', 'side', 'back']);
});

test('compareAssessments lida com registos parciais sem lancar erros', () => {
  const diff = compareAssessments(
    { assessed_at: '2026-10-01T10:00:00Z', weight_kg: 75 },
    { assessed_at: '2026-10-15T10:00:00Z', circumferences: { cintura: 80 } }
  );
  assert.equal(diff.daysBetween, 14);
  assert.deepEqual(diff.weightKg, { before: 75, after: null, delta: null });
  assert.deepEqual(diff.circumferences, [{ key: 'cintura', label: 'Cintura', before: null, after: 80, delta: null }]);
  assert.deepEqual(diff.photoViews, []);
});
