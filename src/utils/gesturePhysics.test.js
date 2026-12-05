import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decideAxis, rubberband, velocityOf, passes } from './gesturePhysics.js';

describe('física dos gestos', () => {
  it('decide o eixo só depois da folga e com dominância', () => {
    assert.equal(decideAxis(3, 4), null);
    assert.equal(decideAxis(30, 5), 'x');
    assert.equal(decideAxis(10, 10), 'y');
    assert.equal(decideAxis(-40, 12), 'x');
  });

  it('elástico segue 1:1 e depois endurece', () => {
    assert.equal(rubberband(-5), 0);
    assert.equal(rubberband(80), 80);
    assert.ok(rubberband(400) < 400);
    assert.ok(rubberband(400) > 140);
  });

  it('velocidade na janela de 100 ms', () => {
    assert.equal(velocityOf([{ t: 0, v: 0 }]), 0);
    assert.equal(velocityOf([{ t: 0, v: 0 }, { t: 50, v: 50 }]), 1);
    assert.equal(velocityOf([{ t: 0, v: 0 }, { t: 500, v: 10 }, { t: 550, v: 60 }]), 1);
  });

  it('conta por distância ou lançamento', () => {
    assert.equal(passes(120, 0), true);
    assert.equal(passes(120, -0.5), false);
    assert.equal(passes(40, 0.8), true);
    assert.equal(passes(40, 0.2), false);
    assert.equal(passes(10, 2), false);
  });
});
