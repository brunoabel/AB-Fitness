import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectPlateau, applyPlateauToHint } from './plateauDetection.js';

const session = (w, reps = 8) => ({ exercisesData: { supino: [{ weight: w, reps, completed: true }] } });

describe('deteção de platô', () => {
  it('3 sessões sem melhorar 1% são platô', () => {
    const history = [session(80), session(80), session(80), session(80), session(77.5)];
    const p = detectPlateau('supino', history);
    assert.equal(p.sessions, 3);
    assert.match(p.suggestion, /5 a 6 repetições/);
    assert.match(applyPlateauToHint({ rationale: 'Base.' }, p).rationale, /^Base\. 3 sessões sem progresso/);
  });

  it('progresso ou poucas sessões não são platô', () => {
    assert.equal(detectPlateau('supino', [session(85), session(82.5), session(80), session(80)]), null);
    assert.equal(detectPlateau('supino', [session(80), session(80)]), null);
    assert.equal(applyPlateauToHint({ rationale: 'x' }, null).rationale, 'x');
  });
});
