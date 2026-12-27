import { blit, type } from 'cloudcanvas';
import { createEffects } from './effects.js';

const $ = selector => document.querySelector(selector);
const formation = [
  [682, 632, 176], [480, 879, 188], [546, 390, 161], [148, 624, 176],
  [750, 894, 188], [260, 385, 161], [408, 630, 176], [194, 888, 188]
];

export function position({ slot, team }) {
  const [column, feet, height] = formation[slot];
  const face = team === 'ai' ? -1 : 1;
  const center = 960 + (column - 960) * face;
  return { x: center - 120, y: feet - height - 55, center, feet, height, face };
}

export function clock(ms) {
  const t = Math.floor(ms / 1000);
  return [Math.floor(t / 60), t % 60].map(v => String(v).padStart(2, '0')).join(':');
}

// Paint once, with repeatable stars, valley slopes and city lights.
function landscape(c) {
  let seed = 138;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const gradient = (y, h, colors) => {
    const g = c.createLinearGradient(0, y, 0, y + h);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  };
  const rect = (color, ...args) => { c.fillStyle = color; c.fillRect(...args); };
  const glow = (x, y, r, color) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'transparent');
    rect(g, x-r, y-r, r*2, r*2);
  };
  rect(gradient(0, 410, ['#0c0b31', '#322868', '#9661ac', '#ffe0c5']), 0, 0, 1920, 410);
  glow(200, 350, 860, '#ff993f'); glow(1730, 350, 670, '#328aff');
  for (let i = 0; i < 360; i++) {
    const x = random()*1920, y = random()*370;
    rect('#ffffffa5', x, y, 2, 2);
    if (i%17 === 0) glow(x, y, 11, '#ffd6f6');
  }
  glow(960, 312, 322, '#f7b3ff');
  c.beginPath(); c.arc(960, 315, 147, 0, Math.PI*2);
  c.fillStyle = gradient(168, 230, ['#fffedb', '#ffcfb8', '#ff96b3']); c.fill();
  for (let i = 0; i < 75; i++) {
    rect(i%2 ? '#ffdbe458' : '#b77fd45a', random()*1920, 225+random()*155, random()*220, random()*8);
  }
  for (let i = 0; i < 3; i++) skyline(rect, random, i);
  spire(c, glow);
  deck(c, rect, glow, gradient, random);
}

function spire(c, glow) {
  c.save(); c.translate(1191, 252);
  glow(0, -13, 123, '#62e4ff7a');
  c.fillStyle = '#192054';
  c.fill(new Path2D('M-51 102L-24 55-10-16 0-94 11-17 23 55 49 102Z'));
  c.fillStyle = '#62f6ff';
  c.fill(new Path2D('M-17 91L0-89 3-12ZM7 10L27 91H20Z'));
  c.shadowBlur = 14; c.shadowColor = '#44e6ff';
  for (const r of [51, 87]) {
    c.strokeStyle = r === 51 ? '#ff9cf4' : '#80faff'; c.lineWidth = 5;
    c.beginPath(); c.ellipse(0, r-72, r, r*.22, -.22, 0, 2*Math.PI); c.stroke();
  }
  glow(0, -86, 18, '#efffff'); c.restore();
}

function valley(c, gradient, random) {
  const paint = (color, d) => { c.fillStyle = color; c.fill(new Path2D(d)); };
  c.save(); c.beginPath(); c.rect(0, 120, 960, 870); c.clip();
  paint('#cc6b65', 'M0 180L214 287 353 177 486 288 561 226 677 290 767 218 941 333 960 330V390H0Z');
  paint('#ffba79', 'M257 252L353 177 341 223 312 212ZM695 276L767 218 753 256 735 249Z');
  paint('#a64a47', 'M0 150H86L108 177 129 243 281 326 364 296 457 307 553 260 788 334 911 348 960 350V400H0Z');
  paint('#f88f56', 'M15 169L86 150 108 177 129 243 163 271 69 214 92 219 56 179ZM55 243L189 290 140 284Z');
  paint('#795d47', 'M0 261L201 322 399 347 656 342 960 375V425H0Z');
  for (let x = -10; x < 945; x += 12 + random()*40) {
    const h = 30 + random() * (133 - x*.1);
    const y = 355 + random()*25;
    c.save(); c.translate(x, y); c.scale(h/100, h/100);
    paint('#263d3e', 'M0-100L17-58H10L27-30H18L35 0H-35L-18-30H-26L-10-58H-18Z');
    paint('#74883c', 'M0-100L17-58H10L27-30 9-42 7-68 2-62Z'); c.restore();
  }
  paint(gradient(350,600,['#b1ae45','#8b8e3e','#676438','#403540']), 'M0 344Q314 380 500 354T960 371V980H0Z');
  paint('#f5cc5145', 'M0 459L545 422 891 449 565 445 330 469ZM960 666L384 649 90 688 445 674 960 702Z');
  paint('#db914444', 'M0 540Q356 470 676 541T965 570V636Q433 558 0 655ZM0 842Q374 768 785 821L960 848V893Q295 839 0 924Z');
  for (let i = 0; i < 215; i++) {
    const x = random()*960, y = 377+random()*560;
    const size = .5+((y-360)/550)*random();
    c.save(); c.translate(x,y); c.scale(size,size);
    paint('#493e367a','M-13 2L-16-2 16-3 25 1 7 3Z');
    if (i%3) paint(i%2 ? '#c5e35594' : '#f7d6658f', 'M-10-2L-15-10-6-6-6-16 1-7 10-13 6-2Z');
    else paint('#ffc18c7a', 'M-2-7L4-10 13-6 7-3Z');
    c.restore();
  }
  c.restore();
}

function skyline(rect, random, layer) {
  const color = ['#7d518998', '#482f6d', '#241f4d'][layer];
  for (let x = 960; x < 1920; x += 36 + random()*42) {
    const top = 345 + layer*34 - random()*(55+Math.abs(x-960)*.18);
    const w = 28 + random()*70;
    const light = random() > .78 ? '#fa7aff' : '#60d9ff';
    rect(color, x+w/2, top-42, 3, 44); rect(light, x+w/2, top-43, 4, 4);
    rect(color, x+5, top-8, w*.55, 10); rect(color, x, top, w, 425-top);
    rect('#100d3f55', x, top, w*.38, 425-top);
    if (random() > .55) rect(light, x+w-8, top+3, 3, 60);
    for (let y = top+9; y < 410; y += 12) {
      if (random() > .51) rect(light+'91', x+6, y, w*.28, 3);
    }
  }
}

function deck(c, rect, glow, gradient, random) {
  rect(gradient(370, 580, ['#584d78','#28264b','#35305b','#161935']), 0, 370, 1920, 710);
  glow(1800, 650, 860, '#1359bdab');
  for (let i = 0; i <= 6; i++) {
    c.beginPath(); c.moveTo(960+i*121, 370); c.lineTo(960+i*425, 970);
    c.strokeStyle = '#0a0e2999'; c.lineWidth = 5; c.stroke();
    c.strokeStyle = '#4cdffd85'; c.lineWidth = 2; c.stroke();
  }
  for (const y of [370, 439, 531, 665, 853]) {
    rect('#090e29ad', 0, y, 1920, 7); rect('#998dcb66', 0, y+7, 1920, 2);
  }
  rect('#11122d', 960, 353, 960, 22); rect('#56eaff', 960, 355, 960, 4);
  for (let i = 0; i < 12; i++) rect('#56eaffad', 960+80*i, 365, 58, 3);
  valley(c, gradient, random);
  rect('#56eaffad', 962, 375, 6, 600); rect('#ffcd61', 952, 375, 6, 600);
  c.save(); c.translate(960, 588); c.scale(1, .56);
  for (const radius of [197, 183, 143]) {
    c.beginPath(); c.arc(0, 0, radius, 0, Math.PI*2);
    c.fillStyle = '#242246'; c.fill(); c.strokeStyle = '#8276b3';
    c.lineWidth = radius === 183 ? 14 : 3; c.stroke(); c.setLineDash([26,12]);
  }
  c.restore();
}

function fitStage(stage) {
  const scale = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.transform = 'translate(-50%,-50%) scale(' + scale + ')';
}

function mount() {
  const stage = $('#stage');
  fitStage(stage);
  window.addEventListener('resize', () => fitStage(stage));
  landscape($('#world').getContext('2d'));
  type('fighter', { html: `
    <button class="unit">
      <span class="plate"><b data-slot="level"></b><span class="name" data-slot="name"></span></span>
      <span class="hp"><i></i></span>
      <span class="rig"><span class="shadow"></span><span class="armor"><span class="sprite"></span></span></span>
    </button>` });
  $('#replay').onclick = () => document.dispatchEvent(new Event('replay'));
  return blit('#battle');
}

function spawn(root, p) {
  const { x, y, height, face } = position(p);
  const unit = root.blit({ type: 'fighter', x, y, team: p.team, w: 240, h: height+55, fill: { name: p.name } });
  unit.el.className = 'fighter ' + p.team;
  unit.el.dataset.id = p.id;
  unit.el.dataset.life = p.life;
  unit.el.style.setProperty('--face', face);
  unit.el.style.setProperty('--delay', -(p.slot * .41 + face + 1) + 's');
  unit.el.querySelector('button').title = p.name;
  unit.on('click', () => document.dispatchEvent(new CustomEvent('selectfighter', { detail: p.id })));
  return unit;
}

function update(unit, p, selected) {
  const changed = unit.el.dataset.level !== String(p.level);
  if (changed) {
    unit.set({ level: p.level, fill: { level: p.level } });
    unit.el.style.setProperty('--tier', (p.level-1)*25 + '%');
    unit.el.style.setProperty('--aura', (p.level*4 + 4) + 'px');
  }
  const bar = unit.el.querySelector('.hp i');
  if (changed || bar.style.width !== p.hp + '%') {
    bar.style.width = p.hp + '%';
    const team = p.team === 'human' ? 'Human' : 'Robot';
    unit.el.querySelector('button').setAttribute('aria-label', `${p.name}, ${team} level ${p.level}, ${p.hp} health`);
  }
  unit.el.classList.toggle('selected', selected);
}

function set(target, key, value) {
  if (target[key] !== value) target[key] = value;
}

function write(el, value, title) {
  set(el, 'textContent', String(value));
  if (title !== undefined) set(el, 'title', title);
}

// Static HUD nodes belong to this mount; only the roster and effects come and go.
function bindTeam(team, score) {
  const head = $('.team.' + team), panel = $('#' + team + 'Leader');
  const prompt = head.querySelector('.prompt'), total = head.querySelector('.kills');
  const name = head.querySelector('.leader span'), level = head.querySelector('.leader b');
  const identity = panel.querySelector('.identity'), tier = panel.querySelector('.tier');
  const frags = panel.querySelector('.frags'), progress = panel.querySelector('.progress');
  const meter = panel.querySelector('.meter i'), portrait = panel.querySelector('.portrait');
  let previousLevel, previousXP;
  return ({ leader, kills }, count) => {
    write(score, count);
    write(prompt, count === 8 ? 'Wait to join' : 'Type ' + team + ' to join');
    write(total, kills + (kills === 1 ? ' kill' : ' kills'));
    write(name, leader?.name ?? '—', leader?.name ?? '');
    write(identity, leader?.name ?? 'No leader', leader?.name ?? '');
    write(frags, leader ? leader.kills + (leader.kills === 1 ? ' kill' : ' kills') : '');
    set(portrait, 'hidden', !leader);
    const rank = leader?.level ?? 0;
    if (rank !== previousLevel) {
      const label = rank ? 'LV ' + rank : '';
      write(level, label);
      write(tier, label);
      if (rank) portrait.style.setProperty('--tier', (rank-1)*25 + '%');
    }
    if (rank !== previousLevel || leader?.xp !== previousXP) {
      const xp = leader ? leader.xp + ' / ' + leader.next + ' XP' : '—';
      write(progress, rank === 5 ? 'MAX LEVEL' : xp);
      meter.style.width = (leader ? leader.xp / leader.next * 100 : 0) + '%';
      previousLevel = rank;
      previousXP = leader?.xp;
    }
  };
}

function bindPilot() {
  const pilot = $('#pilot'), name = $('#pilotName'), rank = $('#rank'), progress = $('#progress');
  const tap = $('#tap'), charge = $('#charge');
  return ({ status, elapsed }, player) => {
    write(name, player?.name ?? 'Select a fighter');
    write(rank, player ? 'LV ' + player.level : '');
    const xp = player?.level === 5 ? 'Max' : player?.xp + '/' + player?.next + ' XP';
    write(progress, player ? xp + ' · ' + player.likes + ' likes' : 'Tap a fighter to boost');
    const stats = player ? `${player.name} · ${player.power} power · ${player.rate} shots/s · ${player.multiplier}× XP` : 'Select a fighter';
    set(pilot, 'title', stats);
    if (pilot.getAttribute('aria-label') !== stats) pilot.setAttribute('aria-label', stats);
    const remaining = Math.max(0, (player?.readyAt ?? 0) - elapsed);
    const playing = status === 'playing' && Boolean(player);
    set(tap, 'disabled', !player || status === 'over');
    set(tap.dataset, 'ready', String(playing && !remaining));
    const label = remaining ? 'Reload ' + (Math.ceil(remaining/100)/10).toFixed(1) + 's' : 'Ready';
    write(charge, playing ? label : 'Tap for XP');
  };
}

function bindHud() {
  const humans = bindTeam('human', $('#humans')), robots = bindTeam('ai', $('#robots'));
  const streakName = $('#streak strong'), streakCount = $('#streak b');
  const mode = $('#mode'), time = $('time'), waiting = $('#waiting');
  const result = $('#result'), winner = $('#result strong'), pilot = bindPilot();
  return (state, player) => {
    let count = 0;
    for (const p of state.players) if (p.team === 'human') count++;
    humans(state.teams.human, count);
    robots(state.teams.ai, state.players.length - count);
    const { streak } = state.leaders;
    const seconds = streak && Math.ceil((streak.until - state.elapsed) / 1000);
    write(streakName, seconds > 0 ? streak.name : '—', streak?.name ?? '');
    write(streakCount, seconds > 0 ? streak.streak + '× · ' + seconds + 's' : '');
    write(mode, state.demo ? 'Demo' : state.status === 'playing' ? 'Battle' : state.status);
    write(time, clock(state.elapsed));
    set(waiting, 'hidden', state.status !== 'waiting');
    if (!waiting.hidden) {
      const left = state.players.length === 0 ? 50 : count ? 75 : 25;
      set(waiting.style, 'left', left + '%');
      write(waiting, left === 50 ? 'Waiting for players' : 'Waiting for ' + (count ? 'robots' : 'humans'));
    }
    set(result, 'hidden', state.status !== 'over');
    if (state.winner) write(winner, state.winner === 'human' ? 'Humans win!' : 'Robots win!');
    pilot(state, player);
  };
}

export function createArena() {
  const root = mount();
  const hud = bindHud();
  const units = new Map();
  const effects = createEffects(root);
  let round;
  return (state, batch = []) => {
    let selected;
    const departed = new Map();
    const live = new Set(state.players.map(p => p.life));
    for (const [id, { unit, player, pose }] of units) {
      if (round === state.round && live.has(player.life)) continue;
      if (round === state.round) departed.set(player.life, pose);
      unit.remove(); units.delete(id);
    }
    round = state.round;
    for (const player of state.players) {
      const entry = units.get(player.id) ?? { unit: spawn(root, player), pose: position(player) };
      if (state.selected === player.id) selected = player;
      const focus = selected === player;
      if (entry.player?.hp !== player.hp || entry.player?.level !== player.level || entry.focus !== focus) {
        update(entry.unit, player, focus);
      }
      entry.player = player;
      entry.focus = focus;
      units.set(player.id, entry);
    }
    effects(state, units, departed, batch);
    hud(state, selected);
  };
}
