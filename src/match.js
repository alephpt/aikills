// The same simulation consumes individual button presses and batched viewer events.
// Each price is paid at the current tier's XP multiplier.
const costs = [60, 100 * 2, 160 * 3, 240 * 4, 100];
const slots = Array.from({ length: 8 }, (_, i) => i);

export function newMatch() {
  return {
    status: 'waiting', winner: null, elapsed: 0, players: [],
    scores: { human: 0, ai: 0 }, kills: new Map(), topKiller: null,
    cooldowns: new Map(), events: [], lives: 0
  };
}

function stats(level) {
  return {
    level, next: costs[level - 1], multiplier: level,
    power: level + 2, rate: (45 + 8 * (level - 1)) / 100
  };
}

export function join(game, id, name, team, loadout = 1) {
  if (game.status === 'over') return 'over';
  if (team !== 'human' && team !== 'ai') return 'ignored';
  if (game.players.some(p => p.id === id)) return 'locked';
  if (game.cooldowns.has(id)) return 'cooldown';
  const squad = game.players.filter(p => p.team === team);
  const slot = slots.find(n => !squad.some(p => p.slot === n));
  if (slot === undefined) return 'full';

  const player = {
    id, name, team, slot, hp: 100, xp: loadout === costs.length ? costs.at(-1) : 0,
    kills: game.kills.get(id) ?? 0, streak: 0, until: 0,
    life: ++game.lives, likes: 0, readyAt: game.elapsed, shot: 0, ...stats(loadout)
  };
  if (game.topKiller?.id === id) game.topKiller.name = name;
  game.players.push(player);
  game.events.push({ type: 'join', id, life: player.life });
  if (game.players.length > squad.length + 1) game.status = 'playing';
  return 'joined';
}

// A partial last tap carries XP forward. Only unspent taps get the next rate.
function progress(game, p, amount, likes = false) {
  while (amount > 0 && p.level < costs.length) {
    const rate = likes ? p.multiplier : 1;
    const spend = Math.min(amount, Math.ceil((p.next - p.xp) / rate));
    p.xp += spend * rate;
    amount -= spend;
    if (p.xp < p.next) break;
    p.xp -= p.next;
    Object.assign(p, stats(p.level + 1));
    if (p.level === costs.length) p.xp = p.next;
    game.events.push({ type: 'level', id: p.id, life: p.life });
  }
}

export function tap(game, id, count) {
  if (game.status === 'over') return 'over';
  if (!Number.isSafeInteger(count) || count < 1) return 'ignored';
  const p = game.players.find(player => player.id === id);
  if (!p) return 'missing';
  if (!Number.isSafeInteger(p.likes + count)) return 'ignored';
  const capped = p.level === costs.length;
  const offset = p.likes % 100;
  const special = [100, 50, 25].find(n => offset < n && offset + count >= n) ?? 0;
  p.likes += count;
  progress(game, p, count, true);
  if (game.status === 'playing' && (special || game.elapsed >= p.readyAt)) {
    shoot(game, p, special);
    return 'tapped';
  }
  return capped ? 'max' : 'tapped';
}

function eliminate(game, victim, killer) {
  killer.streak++;
  killer.until = game.elapsed + 15000;
  const { id, name } = killer;
  const kills = ++killer.kills;
  game.kills.set(id, kills);
  game.scores[killer.team]++;
  progress(game, killer, killer.next / 5);
  if (kills > (game.topKiller?.kills ?? 0)) game.topKiller = { id, name, kills };
  game.players.splice(game.players.indexOf(victim), 1);
  game.cooldowns.set(victim.id, game.elapsed + 3000);
  game.events.push({ type: 'ko', id: victim.id, life: victim.life });
  if (game.players.some(player => player.team === victim.team)) return;
  game.winner = game.players[0].team;
  game.status = 'over';
  game.events.push({ type: 'end', winner: game.winner });
}

function shoot(game, from, special) {
  const targets = game.players.filter(p => p.team !== from.team);
  const target = targets[Math.floor(Math.random() * targets.length)];
  const bonus = { 0: 0, 25: 2, 50: 3, 100: 4 }[special];
  const damage = Math.min(target.hp, from.power + from.level * bonus);
  target.hp -= damage;
  from.readyAt = game.elapsed + 1000 / from.rate;
  game.events.push({
    type: 'attack', from: from.id, to: target.id, damage, level: from.level, shot: ++from.shot,
    fromLife: from.life, toLife: target.life, special
  });
  if (!target.hp) eliminate(game, target, from);
}

export function advance(game, ms) {
  if (game.status !== 'playing' || !Number.isFinite(ms) || ms <= 0) return;
  game.elapsed += ms;
  for (const player of game.players) {
    if (player.until && player.until <= game.elapsed) player.streak = player.until = 0;
  }
  for (const [id, ready] of game.cooldowns) {
    if (ready <= game.elapsed) game.cooldowns.delete(id);
  }
}

function highest(players, field) {
  let best = null;
  for (const player of players) {
    const tied = best && field === 'level' && player.level === best.level;
    const ahead = tied && (player.xp - best.xp || player.kills - best.kills) > 0;
    if (!best || player[field] > best[field] || ahead) best = player;
  }
  if (!best || (field === 'streak' && best.streak < 2)) return null;
  const { id, name, team, level, xp, next, kills, streak, until } = best;
  return field === 'level' ? { id, name, team, level, xp, next, kills } : { id, name, streak, until };
}

export function scoreboard(game) {
  const teams = {};
  for (const team of ['human', 'ai']) {
    const squad = game.players.filter(p => p.team === team);
    teams[team] = { kills: game.scores[team], leader: highest(squad, 'level') };
  }
  const leaders = {
    level: highest(game.players, 'level'),
    kills: game.topKiller && { ...game.topKiller },
    streak: highest(game.players, 'streak')
  };
  return { teams, leaders };
}
