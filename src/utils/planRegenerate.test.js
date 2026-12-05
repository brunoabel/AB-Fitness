import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { proPlanChanges } from './planRegenerate.js';

describe('refazer o plano', () => {
  const prev = { primaryGoal: 'hypertrophy', trainingLocation: 'home', equipment: ['dumbbell'], injuries: [], daysPerWeek: 4 };
  it('objetivo, local e equipamento são PRO', () => {
    assert.deepEqual(proPlanChanges(prev, { ...prev, primaryGoal: 'strength' }), ['primaryGoal']);
    assert.deepEqual(proPlanChanges(prev, { ...prev, trainingLocation: 'gym' }), ['trainingLocation']);
    assert.deepEqual(proPlanChanges(prev, { ...prev, equipment: ['dumbbell', 'bench'] }), ['equipment']);
  });
  it('lesões, dias e primeiro perfil são grátis', () => {
    assert.deepEqual(proPlanChanges(prev, { ...prev, injuries: ['knee'], daysPerWeek: 3 }), []);
    assert.deepEqual(proPlanChanges(null, prev), []);
  });
});
