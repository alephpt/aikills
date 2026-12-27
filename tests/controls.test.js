import test from 'node:test';
import assert from 'node:assert/strict';
import { localJoin } from '../src/controls.js';
import { createFeed } from '../src/events.js';

test('local display names select a fighter without bypassing the life lock', () => {
  const frames = [];
  const feed = createFeed(state => frames.push(state));
  assert.match(localJoin(feed, 'Me', 'ai'), /full/i);
  feed.reset();
  assert.match(localJoin(feed, ' ', 'ai'), /name/i);
  assert.equal(localJoin(feed, 'Zed', 'human'), '');
  assert.equal(feed.selected, 'local-zed');
  assert.equal(frames.at(-1).players[0].name, 'Zed');
  assert.match(localJoin(feed, ' zED ', 'ai'), /already/i);
  assert.equal(localJoin(feed, 'Ax', 'ai'), '');
  const { selected, players } = feed.state();
  assert.equal(players.length, 2);
  assert.equal(selected, players[1].id);
  assert.equal(feed.selected, selected);
  assert.ok(players.every(p => p.shot === 0));
  feed.tap(feed.selected, 560);
  assert.equal(feed.state().players[1].level, 5);
  assert.equal(feed.state().players[1].shot, 1);
});
