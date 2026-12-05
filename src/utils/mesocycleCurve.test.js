import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { defaultCurvePoints, mesocycleCurvePoints, describeCurve } from './mesocycleCurve.js';
import { generateMesocyclePlan } from '../data/planFromProfile.js';

describe('curva do mesociclo', () => {
  it('sobe 4 semanas e cai no deload', () => {
    const pts = defaultCurvePoints();
    assert.equal(pts.length, 5);
    assert.ok(pts[3].value >= pts[0].value);
    assert.ok(pts[4].value < pts[3].value);
    assert.equal(pts[4].isDeload, true);
    assert.equal(describeCurve(pts), 'Mesociclo de 5 semanas: 4 semanas a subir com RIR 3, 2, 1, 0 e uma semana de deload no fim.');
  });

  it('usa o plano real gerado pelo perfil', () => {
    const plan = generateMesocyclePlan({ primaryGoal: 'hypertrophy', experienceLevel: 'intermediate', daysPerWeek: 4, sessionMinutes: 60, trainingLocation: 'gym' });
    const pts = mesocycleCurvePoints(plan);
    assert.equal(pts.length, 5);
    assert.equal(Math.max(...pts.map((p) => p.value)), 1);
    assert.ok(pts[4].value < pts[3].value);
  });
});
