import assert from 'node:assert/strict';
import test from 'node:test';
import { clock, position } from '../src/arena.js';

test('match clock counts whole seconds across the minute boundary', () => {
  assert.equal(clock(0), '00:00');
  assert.equal(clock(50), clock(0));
  assert.equal(clock(999), clock(0));
  assert.equal(clock(1000), '00:01');
  assert.equal(clock(59999), '00:59');
  assert.equal(clock(60000), '01:00');
  assert.equal(clock(730199), '12:10');
});

test('formation mirrors eight fighters per side and keeps all nameplates and bodies distinct', () => {
  const loaded = [];
  for (let slot = 0; slot < 8; slot++) {
    const human = position({ team: 'human', slot });
    const ai = position({ team: 'ai', slot });
    assert.equal(human.center + ai.center, 1920);
    assert.equal(human.feet, ai.feet);
    assert.equal(human.face, -ai.face);
    loaded.push(human, ai);
  }
  for (const p of loaded) {
    assert.ok(p.x >= 0 && p.x + 240 <= 1920);
    assert.ok(p.y > 148 && p.feet < 935);
    const overlaps = q => p !== q && Math.abs(q.x-p.x) < 240 && p.y < q.feet && q.y < p.feet;
    assert.ok(!loaded.some(overlaps));
  }
  assert.throws(() => position({ team: 'human', slot: 8 }), TypeError);
});
