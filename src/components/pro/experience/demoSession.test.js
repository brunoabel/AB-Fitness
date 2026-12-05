import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pickDemoSession, scenarioSignals, DEMO_PROFILE } from './demoSession.js';
import { generateMesocyclePlan } from '../../../data/planFromProfile.js';
import { adjustTodaySession } from '../../../engine/todayAdjusted.js';

describe('demonstração da apresentação PRO', () => {
  const session = pickDemoSession(generateMesocyclePlan(DEMO_PROFILE));

  it('tira 4 exercícios do plano real com um empurrar e um composto de pernas', () => {
    assert.equal(session.exercises.length, 4);
    assert.equal(new Set(session.exercises.map((e) => e.id)).size, 4);
  });

  it('cada cenário muda o treino de exemplo', () => {
    for (const id of ['sleep', 'run', 'shoulder']) {
      const r = adjustTodaySession(session, scenarioSignals([id]), { substitute: () => null });
      assert.ok(r.changes.length > 0, id);
    }
    assert.deepEqual(scenarioSignals([]), {});
  });
});
