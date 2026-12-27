import test from 'node:test';
import assert from 'node:assert/strict';
import { newMatch, join, tap, advance, scoreboard } from '../src/match.js';

function volley(game, id, shots) {
  for (let i = 0; i < shots; i++) {
    advance(game, 1500);
    tap(game, id, 56);
  }
}

function earnKO(game, id) {
  const team = game.players.find(p => p.id === id).team;
  const before = game.scores[team];
  for (let i = 0; i < 120 && game.scores[team] === before; i++) volley(game, id, 1);
  assert.equal(game.scores[team], before + 1);
}

test('waiting teams, capacity, slot handoff, surviving side and final lock', () => {
  const game = newMatch();
  for (let i = 0; i < 8; i++) assert.equal(join(game, 'h' + i, 'Pilot', 'human'), 'joined');
  advance(game, 60000);
  assert.equal(game.elapsed, 0);
  assert.equal(join(game, 'extra', 'Extra', 'human'), 'full');
  assert.equal(join(game, 'h0', 'Alias', 'ai'), 'locked');
  for (let i = 0; i < 8; i++) join(game, 'r' + i, 'Bot', 'ai');
  const original = game.players.slice();
  advance(game, 180000);
  assert.ok(original.every(p => p.hp === 100 && p.shot === 0));
  earnKO(game, 'h0');
  const dead = original.find(p => p.hp === 0);
  assert.equal(join(game, 'extra', 'Extra', dead.team), 'joined');
  assert.equal(game.players.at(-1).slot, dead.slot);
  assert.equal(join(game, dead.id, dead.name, 'ai'), 'cooldown');
  assert.equal(tap(game, dead.id, 1), 'missing');
  volley(game, 'h0', 120);
  assert.equal(game.status, 'over');
  assert.ok(game.players.every(p => p.team === game.winner));
  assert.equal(join(game, 'late', 'Late', 'human'), 'over');
  assert.equal(tap(game, game.players[0].id, 2), 'over');
});

test('one ready tap fires once; streaks expire, and the surviving team can trail on kills', () => {
  const game = newMatch();
  join(game, 'h', 'Pilot', 'human');
  tap(game, 'h', 560);
  join(game, 'a', 'a', 'ai');
  tap(game, 'h', 1);
  tap(game, 'h', 5);
  for (const id of ['b', 'c']) join(game, id, id, 'ai');
  advance(game, 20000);
  const attacks = game.events.filter(e => e.type === 'attack');
  assert.deepEqual(attacks.map(e => [e.to, e.damage, e.level, e.special]), [['a', 7, 5, 0]]);
  earnKO(game, 'h');
  earnKO(game, 'h');
  assert.ok(game.players[0].streak >= 1);
  advance(game, 15000);
  assert.equal(game.players[0].streak, 0);
  assert.equal(scoreboard(game).leaders.streak, null);
  volley(game, game.players.find(p => p.team === 'ai').id, 15);
  assert.deepEqual(game.scores, { human: 2, ai: 1 });
  assert.equal(game.winner, 'ai');
  assert.equal(scoreboard(game).leaders.kills.id, 'h');
});

test('the same viewer keeps kills after switching sides but never moves team points', () => {
  const game = newMatch();
  for (const id of ['a', 'b']) join(game, id, id, 'ai');
  for (const id of ['x', 'y', 'z']) join(game, id, id, 'human');
  earnKO(game, 'a');
  earnKO(game, 'b');
  const hero = game.players.find(p => p.team === 'human');
  earnKO(game, hero.id);
  const dead = ['a', 'b'].find(id => !game.players.some(p => p.id === id));
  advance(game, 3000);
  assert.equal(join(game, dead, dead, 'human'), 'joined');
  const { level, kills, streak, shot } = game.players.at(-1);
  assert.deepEqual([level, kills, streak, shot], [1, 1, 0, 0]);
  earnKO(game, dead);
  assert.deepEqual(game.scores, { human: 2, ai: 2 });
  assert.equal(scoreboard(game).leaders.kills.kills, 2);
});

test('tap bursts match single presses; stats rise at every tier and cap at five', () => {
  const game = newMatch();
  for (const id of ['a', 'b']) join(game, id, id, 'human');
  const [a, b] = game.players;
  for (const n of [60, 100, 160, 240]) {
    const before = { ...a };
    for (let i = 0; i < n; i++) tap(game, 'a', 1);
    for (const key of ['level', 'rate', 'power', 'multiplier']) assert.ok(a[key] > before[key]);
  }
  tap(game, 'b', 560);
  assert.deepEqual([a.level, a.xp], [b.level, b.xp]);
  assert.equal(tap(game, 'b', 1), 'max');
  for (const n of [0, -1, 1.1, NaN, Infinity, '8']) assert.equal(tap(game, 'a', n), 'ignored');
});

test('25/50/100 fire during reload, 75 does not; one strongest blast per batch', () => {
  const game = newMatch();
  join(game, 'a', 'A', 'human');
  join(game, 'b', 'B', 'ai');
  for (const count of [24, 1, 25, 25, 25, 25, 1000]) tap(game, 'a', count);
  const shots = game.events.filter(e => e.type === 'attack');
  assert.deepEqual(shots.map(e => e.special), [0, 25, 50, 100, 25, 100]);
  assert.deepEqual(shots.map(e => e.damage), [3, 5, 6, 12, 8, 27]);
  assert.equal(game.players[0].likes, 1125);
});

test('KO XP crosses a tier without extra likes; an active XP lead breaks level ties', () => {
  const game = newMatch();
  join(game, 'a', 'A', 'human');
  join(game, 'b', 'B', 'human');
  tap(game, 'b', 58);
  assert.equal(scoreboard(game).teams.human.leader.id, 'b');
  tap(game, 'a', 560);
  join(game, 'x', 'X', 'ai');
  for (let i = 0; i < 14; i++) {
    advance(game, 1400);
    tap(game, 'a', 1);
  }
  tap(game, 'b', 1);
  const { likes, xp, level, kills } = game.players[1];
  assert.deepEqual([likes, xp, level, kills], [59, 11, 2, 1]);
});
