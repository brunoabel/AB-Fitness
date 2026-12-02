import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeComposition,
  bodyMassIndex,
  waistHipRatio,
  protocolsForSex,
  siriBodyFat,
  equationSexFromProfile
} from './bodyComposition.js';

const near = (a, b, tol = 0.05) => assert.ok(Math.abs(a - b) <= tol, `${a} ≈ ${b}`);

test('Pollock 7 homem: soma 100 mm, 30 anos', () => {
  // D = 1,112 - 0,043499 + 0,0055 - 0,0086478 = 1,0653532 ; Siri = 495/D - 450 = 14,6 %
  const sf = { peitoral: 10, axilar_media: 15, triceps: 12, subescapular: 15, abdominal: 20, suprailiaca: 13, coxa: 15 };
  const r = computeComposition({ protocol: 'pollock7', sex: 'male', age: 30, weightKg: 80, skinfolds: sf });
  assert.deepEqual(r.missing, []);
  assert.equal(r.sum, 100);
  near(r.density, 1.0654, 0.0001);
  near(r.bodyFatPct, 14.6);
  near(r.fatMassKg, 11.7, 0.1);
  near(r.leanMassKg, 68.3, 0.1);
});

test('Pollock 3 mulher usa tríceps, suprailíaca e coxa', () => {
  // soma 60, 25 anos: D = 1,0994921 - 0,059574 + 0,00828 - 0,00348 = 1,0447181 ; Siri = 23,8 %
  const r = computeComposition({ protocol: 'pollock3', sex: 'female', age: 25, weightKg: 60, skinfolds: { triceps: 20, suprailiaca: 18, coxa: 22, peitoral: 99 } });
  assert.equal(r.sum, 60);
  near(r.bodyFatPct, 23.8);
});

test('Guedes homem não precisa de idade e usa log10', () => {
  // soma 45: D = 1,17136 - 0,06706 * log10(45) = 1,060497 ; Siri = 16,8 %
  const r = computeComposition({ protocol: 'guedes3', sex: 'male', skinfolds: { triceps: 12, suprailiaca: 15, abdominal: 18 } });
  assert.deepEqual(r.missing, []);
  near(r.bodyFatPct, siriBodyFat(1.17136 - 0.06706 * Math.log10(45)), 0.05);
  near(r.bodyFatPct, 16.8);
  assert.equal(r.fatMassKg, null); // sem peso não há massa gorda
});

test('Petroski só existe para homens', () => {
  assert.ok(protocolsForSex('male').some((p) => p.id === 'petroski4'));
  assert.ok(!protocolsForSex('female').some((p) => p.id === 'petroski4'));
  const r = computeComposition({ protocol: 'petroski4', sex: 'female', age: 30, skinfolds: {} });
  assert.deepEqual(r.missing, ['sexo']);
});

test('dobras e idade em falta são listadas, sem número inventado', () => {
  const r = computeComposition({ protocol: 'pollock3', sex: 'male', skinfolds: { peitoral: 10, abdominal: '' } });
  assert.equal(r.bodyFatPct, null);
  assert.deepEqual(r.missing, ['abdominal', 'coxa', 'idade']);
});

test('aceita vírgula decimal e rejeita resultado fora do intervalo validado', () => {
  const ok = computeComposition({ protocol: 'guedes3', sex: 'female', skinfolds: { coxa: '25,5', suprailiaca: '18', subescapular: '16,5' } });
  assert.equal(ok.sum, 60);
  const absurd = computeComposition({ protocol: 'guedes3', sex: 'male', skinfolds: { triceps: 1, suprailiaca: 1, abdominal: 1 } });
  assert.equal(absurd.bodyFatPct, null);
  assert.ok(absurd.missing.includes('fora_do_intervalo'));
});

test('% manual de bioimpedância', () => {
  const r = computeComposition({ protocol: 'manual', weightKg: 70, manualBodyFatPct: '18,4' });
  assert.equal(r.bodyFatPct, 18.4);
  near(r.leanMassKg, 57.1, 0.1);
  assert.deepEqual(computeComposition({ protocol: 'manual', manualBodyFatPct: 0 }).missing, ['percentual']);
});

test('IMC, cintura/quadril e sexo do perfil', () => {
  assert.equal(bodyMassIndex(80, 180), 24.7);
  assert.equal(bodyMassIndex(80, null), null);
  assert.equal(waistHipRatio({ cintura: 80, quadril: 100 }), 0.8);
  assert.equal(waistHipRatio({ cintura: 80 }), null);
  assert.equal(equationSexFromProfile('female'), 'female');
  assert.equal(equationSexFromProfile('other'), null);
});
