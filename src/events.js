import { newMatch, join, tap, advance, scoreboard } from './match.js';

const exhibition = {
  human: ['Nova', 'Juno', 'Rook', 'Ash', 'Phoenix', 'Kai', 'Vega', 'Luna'],
  ai: ['Bolt', 'Pixel', 'Echo', 'Flux', 'Atlas', 'Hex', 'Zero', 'Spark']
};
const frame = globalThis.requestAnimationFrame?.bind(globalThis) ?? queueMicrotask;
const maxAge = 250;

function seed(game) {
  const tiers = { human: [1, 3, 5, 4, 5, 2, 2, 1], ai: [1, 3, 4, 4, 5, 1, 3, 2] };
  const demo = { at: 360, turn: 0, human: [], ai: [] };
  for (const [team, names] of Object.entries(exhibition)) {
    names.forEach((name, i) => {
      join(game, 'demo-' + name, name, team, tiers[team][i]);
      demo[team].push(game.players.at(-1));
    });
  }
  game.events.length = 0;
  return demo;
}

function simulate(game, demo, ms) {
  const until = game.elapsed + ms;
  const batches = [9, 25, 50, 14, 100, 24, 38, 10, 90];
  while (game.status === 'playing' && demo.at <= until) {
    // Rotate only through seeded lives. A replacement never inherits a demo tap.
    const side = demo.turn % 2 ? 'ai' : 'human';
    const pilots = demo[side].filter(p => game.players.includes(p));
    advance(game, demo.at - game.elapsed);
    const pilot = pilots.shift();
    if (pilot) {
      tap(game, pilot.id, batches[demo.turn % batches.length]);
      pilots.push(pilot);
    }
    demo[side] = pilots;
    if (demo.at < until - maxAge) game.events.length = 0;
    demo.turn++;
    demo.at += 650;
    if (!demo.human.length && !demo.ai.length) break;
  }
  advance(game, until - game.elapsed);
}

function currentEffects(queue, state) {
  const cutoff = performance.now() - maxAge;
  const active = new Map(state.players.map(p => [p.id, p.life]));
  const current = (id, life) => !active.has(id) || active.get(id) === life;
  const events = [];
  for (const { time, event: e } of queue.values()) {
    if (time < cutoff) continue;
    if (e.type === 'attack' && (!current(e.from, e.fromLife) || !current(e.to, e.toLife))) continue;
    if (e.type === 'ko' && active.has(e.id)) continue;
    if (e.type === 'join' || e.type === 'level') {
      if (active.get(e.id) !== e.life) continue;
    }
    events.push(e);
  }
  return events;
}

// Gameplay settles immediately. Only transient effects share one bounded frame.
function presenter(draw) {
  const queue = new Map();
  let pending, round;
  return (game, state, immediate) => {
    if (game !== round) queue.clear();
    round = game;
    const time = performance.now();
    for (const event of game.events) {
      const key = event.type + (event.fromLife ?? event.life ?? '');
      const old = queue.get(key);
      const stronger = old && time - old.time <= maxAge && old.event.special > event.special;
      if (stronger && game.players.some(p => p.life === old.event.toLife)) continue;
      if (!old && queue.size >= 64) queue.delete(queue.keys().next().value);
      queue.set(key, { time, event });
    }
    game.events.length = 0;
    if (pending && !immediate) return;
    const render = () => {
      if (pending !== render) return;
      pending = null;
      const snapshot = state();
      const batch = currentEffects(queue, snapshot);
      queue.clear();
      draw(snapshot, batch);
    };
    pending = render;
    // Local join must arm the button before the next click or Space key.
    if (immediate) render();
    else frame(render);
  };
}

export function cleanName(name) {
  if (typeof name !== 'string') return '';
  const text = name.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, '').trim();
  return [...text].slice(0, 20).join('');
}

function inputs(sync, scene) {
  function comment(id, name, text, local = false) {
    const label = cleanName(name);
    if (typeof id !== 'string' || !id.trim() || id.length > 128 || !label) return 'invalid';
    if (typeof text !== 'string') return 'ignored';
    const game = sync();
    const result = join(game, id, label, text.trim().toLowerCase());
    if (result === 'joined' && (local || !game.selected)) game.selected = id;
    scene(local && result === 'joined');
    return result;
  }

  function boost(id, count = 1, select = false) {
    const game = sync();
    const result = tap(game, id, count);
    if (select && (result === 'tapped' || result === 'max')) game.selected = id;
    scene();
    return result;
  }

  return { comment, tap: boost };
}

function snapshot(game, round, demo) {
  const { status, winner, elapsed, players, selected } = game;
  return {
    round, status, winner, elapsed, demo: Boolean(demo), selected,
    players: players.map(p => ({ ...p })), ...scoreboard(game)
  };
}

export function createFeed(draw) {
  const present = presenter(draw);
  let round = 0;
  let game, demo, last, replayAt;

  const state = () => snapshot(game, round, demo);

  function scene(immediate = false) {
    if (game.selected && !game.players.some(p => p.id === game.selected)) {
      game.selected = demo ? game.players[0]?.id ?? null : null;
    }
    present(game, state, immediate);
  }

  function reset(showDemo = false) {
    round++;
    game = newMatch();
    demo = showDemo ? seed(game) : null;
    game.selected = game.players[0]?.id ?? null;
    replayAt = Infinity;
    last = performance.now();
    scene();
  }

  function sync() {
    const now = performance.now();
    if (demo) simulate(game, demo, now - last);
    else advance(game, now - last);
    last = now;
    if (demo && game.status === 'over' && replayAt === Infinity) replayAt = now + 6000;
    return game;
  }

  function tick() {
    if (game.status === 'over' && performance.now() >= replayAt) return reset(true);
    if (game.status !== 'playing') return;
    sync();
    scene();
  }

  function cooldown(id) {
    return Math.max(0, (game.cooldowns.get(id) ?? 0) - game.elapsed);
  }

  reset(true);
  return {
    state, reset, tick, cooldown, ...inputs(sync, scene),
    get selected() { return game.selected; },
    get demo() { return Boolean(demo); }
  };
}
