import assert from 'node:assert/strict';
import test from 'node:test';
import { focus, live, weapon } from '../src/effects.js';

test('weapons follow each life’s shot number and the firing level', () => {
  const throws = [1, 2, 3, 4].map(n => weapon('human', 1, n));
  assert.deepEqual(throws, ['rock', 'spear', 'rock', 'spear']);
  const tiers = [1, 2, 3, 4, 5];
  assert.deepEqual(tiers.map(level => weapon('human', level, 2)),
    ['spear', 'arrow', 'ball', 'blast', 'solar']);
  assert.deepEqual(tiers.map(level => weapon('ai', level, 1)),
    ['spark', 'pulse', 'bolt', 'shell', 'plasma']);
  assert.equal(weapon('ai', 6, 1), undefined);
});

test('focus ranks specials, alternates sides and rejects replaced fighters', () => {
  const units = new Map([['h', {player:{team:'human',life:1}}], ['b', {player:{team:'ai',life:2}}]]);
  const red = {from:'h',to:'b',fromLife:1,toLife:2,special:100};
  const blue = {from:'b',to:'h',fromLife:2,toLife:1,special:25};
  assert.equal(focus([], units), undefined);
  assert.equal(focus([blue, red], units), red);
  assert.equal(focus([blue, red], units, 'human'), blue);
  assert.equal(focus([red, {...blue, special:0}], units, 'human'), red);
  assert.ok(live(units, red));
  units.get('b').player.life++;
  assert.ok(!live(units, red) && !live(units, blue));
});
