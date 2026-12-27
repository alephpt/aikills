import test from 'node:test';
import assert from 'node:assert/strict';
import { createFeed } from '../src/events.js';

test('demo resets to isolated live channels; snapshots cannot change the battle', async () => {
  const frames = [];
  const feed = createFeed((state, events) => frames.push({ state, events }));
  await Promise.resolve();
  assert.equal(frames[0].state.players.length, 16);
  assert.equal(feed.state().demo, true);
  feed.reset();
  assert.equal(feed.state().leaders.level, null);
  assert.equal(feed.state().teams.ai.leader, null);
  assert.equal(feed.comment('1', 'One', '!human'), 'ignored');
  assert.equal(feed.comment('', 'One', 'ai'), 'invalid');
  assert.equal(feed.comment('1', '\u0000', 'ai'), 'invalid');
  assert.equal(feed.comment('1', ' One ', ' HUMAN '), 'joined');
  assert.equal(feed.state().teams.human.leader.id, '1');
  assert.equal(feed.state().teams.ai.leader, null);
  assert.equal(feed.comment('1', 'Two', 'ai'), 'locked');
  assert.equal(feed.comment('2', 'One', 'AI'), 'joined');
  feed.tap('2', 60);
  await Promise.resolve();
  assert.ok(frames.at(-1).events.some(e => e.type === 'level' && e.id === '2'));
  feed.state().players[0].hp = 0;
  feed.tick();
  const live = feed.state();
  assert.equal(live.status, 'playing');
  assert.equal(live.players[0].hp, 90);
  assert.equal(live.leaders.level.id, '2');
  assert.deepEqual(live.players.map(p => p.level), [1, 2]);
  feed.reset(true);
  assert.equal(feed.state().demo, true);
});

test('frame batching never drops game input or leaks a previous round', async () => {
  const frames = [];
  const feed = createFeed((state, events) => frames.push({ state, events }));
  feed.tap('demo-Nova', 100);
  feed.reset();
  feed.comment('a', 'A', 'human');
  feed.comment('b', 'B', 'ai');
  for (let n = 0; n < 125; n++) feed.tap('a');
  assert.equal(feed.state().players[0].shot, 5);
  assert.equal(feed.state().players[0].likes, 125);
  await Promise.resolve();
  assert.equal(frames.length, 1);
  assert.equal(frames[0].state.round, 2);
  assert.deepEqual(frames[0].events.filter(e => e.type === 'attack').map(e => e.special), [100]);
});

test('control reads follow live selection and replay mode, not the previous frame', () => {
  const feed = createFeed(() => {});
  assert.equal(feed.demo, true);
  assert.equal(feed.selected, 'demo-Nova');
  feed.reset();
  assert.equal(feed.demo, false);
  assert.equal(feed.selected, null);
  feed.comment('a', 'A', 'human');
  feed.comment('b', 'B', 'ai');
  assert.equal(feed.selected, 'a');
  feed.tap('b', 1, true);
  assert.equal(feed.selected, 'b');
  assert.equal(feed.tap('missing', 1, true), 'missing');
  assert.equal(feed.selected, 'b');
  feed.reset(feed.demo);
  assert.equal(feed.state().players.length, 0);
});
