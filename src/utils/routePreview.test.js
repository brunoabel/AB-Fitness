import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildRoutePath } from './routePreview.js';

describe('routePreview — buildRoutePath', () => {
  it('devolve vazio para percursos inválidos ou com um só ponto', () => {
    assert.equal(buildRoutePath(null), '');
    assert.equal(buildRoutePath([[41, -8.5]]), '');
    assert.equal(buildRoutePath([[41, -8.5], [41, -8.5]]), '');
    assert.equal(buildRoutePath([['x', 1], [null, 2]]), '');
  });

  it('cabe no viewBox e começa com M', () => {
    const route = [[41.0, -8.5], [41.01, -8.5], [41.01, -8.49], [41.0, -8.49]];
    const d = buildRoutePath(route, 100, 56, 4);
    assert.match(d, /^M/);
    const nums = d.replace(/[ML]/g, ' ').trim().split(/\s+/).map(Number);
    for (let i = 0; i < nums.length; i += 2) {
      assert.ok(nums[i] >= 0 && nums[i] <= 100, `x fora: ${nums[i]}`);
      assert.ok(nums[i + 1] >= 0 && nums[i + 1] <= 56, `y fora: ${nums[i + 1]}`);
    }
  });

  it('norte fica em cima (y menor)', () => {
    const d = buildRoutePath([[41.0, -8.5], [41.01, -8.5]], 100, 56, 4);
    const [, y0, , y1] = d.replace(/[ML]/g, ' ').trim().split(/\s+/).map(Number);
    assert.ok(y1 < y0);
  });
});
