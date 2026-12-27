import { type } from 'cloudcanvas';

const rounds = {
  human: ['rock', 'arrow', 'ball', 'blast', 'solar'],
  ai: ['spark', 'pulse', 'bolt', 'shell', 'plasma']
};

export function weapon(team, level, shot) {
  const round = rounds[team]?.[level - 1];
  return round === 'rock' && shot % 2 === 0 ? 'spear' : round;
}

export function live(units, { from, to, fromLife, toLife }) {
  return units.get(from)?.player.life === fromLife && units.get(to)?.player.life === toLife;
}

// No backlog: prefer specials, alternating teams within that class before comparing power.
export function focus(attacks, units, last) {
  let best, rank = -1;
  for (const a of attacks) {
    const alternate = last && units.get(a.from).player.team !== last;
    const score = (a.special ? 400 : 0) + (alternate ? 200 : 0) + a.special;
    if (score > rank) { best = a; rank = score; }
  }
  return best;
}

const cast = 180;
const duration = 620;
const stride = 52;

function step(rig, direction) {
  const lean = (offset, x, y, scale, angle = 0) => ({
    offset, transform: `translate(${x*direction}px,${y}px) scale(${scale}) rotate(${angle*direction}deg)`
  });
  return rig.animate([
    lean(0, 0, 0, 1), lean(.13, -17, 1, .95, -6),
    lean(.23, 24, -11, 1.04), lean(cast/duration, stride, 0, 1.04),
    lean(.44, stride-8, 0, 1.04, -3), lean(.74, stride-6, 0, 1.03),
    lean(.88, 16, -5, 1.02), lean(1, 0, 0, 1)
  ], { duration, easing: 'linear' });
}

// Offsets in the 224 × 180 sprite frames, measured at the projectile hand/barrel.
const muzzle = {
  human: [[157, 106], [184, 107], [213, 94], [201, 108], [205, 105]],
  ai: [[182, 101], [169, 107], [200, 110], [213, 56], [201, 110]]
};

function fire(root, event, a, b) {
  const motion = step(a.unit.el.querySelector('.rig'), a.pose.face);
  let hit, shot;
  a.unit.el.classList.add('attacking');
  const stop = () => {
    motion.onfinish = null;
    motion.cancel(); hit?.cancel(); shot?.remove();
    a.unit.el.classList.remove('attacking');
  };
  // A finishing move belongs only to its attacker: never target the vacated slot.
  if (!b) return { event, motion, stop, finishing: true };
  const { level, special } = event;
  const { team } = a.player;
  const kind = weapon(team, level, event.shot);
  const flight = special ? 290 : ({ rock: 310, spear: 305, arrow: 265, shell: 260 }[kind] ?? 220);
  const { face, height, feet, center } = a.pose;
  const [u, v] = muzzle[team][level-1];
  const x = center + (stride + 10 + (u-112)*height/180)*face;
  const y = feet - (180-v)*height/180;
  const dx = b.pose.center - x, dy = b.pose.feet - 83 - y;
  shot = root.blit({ type: 'shot', team, weapon: kind, special, x, y, w: Math.hypot(dx, dy) });
  shot.el.className = 'shot ' + team;
  shot.el.style.setProperty('--flight', flight + 'ms');
  shot.el.style.setProperty('--cast', cast + 'ms');
  shot.el.style.setProperty('--size', 1 + .09*(level-1));
  shot.el.style.setProperty('--dx', dx + 'px');
  shot.el.style.setProperty('--dy', dy + 'px');
  shot.el.firstElementChild.style.rotate = Math.atan2(dy, dx) + 'rad';
  hit = b.unit.el.querySelector('.armor').animate([
    { filter: 'brightness(2.2)' }, { filter: 'none' }
  ], { duration: 125, delay: cast + flight });
  return { event, motion, stop };
}

function burst(root, notices, pose, knockout) {
  const key = pose.center;
  notices.get(key)?.remove();
  if (notices.size >= 3) notices.values().next().value.remove();
  const effect = knockout ? 'KO!' : 'LEVEL UP!';
  const fx = root.blit({ type: 'burst', x: pose.center-150, y: pose.feet-145, w: 300, fill: { effect } });
  fx.el.className = 'burst' + (knockout ? ' ko' : '');
  notices.set(key, fx);
  fx.on('remove', () => notices.delete(key));
  fx.on('animationend', () => fx.remove());
}

function reactions(root, notices, units, departed, events, selected) {
  const levels = new Set();
  for (const { type, id, life } of events) {
    if (type === 'level' && units.get(id)?.player.life === life) levels.add(id);
    const pose = type === 'ko' && departed.get(life);
    if (pose) burst(root, notices, pose, true);
  }
  for (const id of levels) {
    const { unit, pose } = units.get(id);
    if (selected === id) burst(root, notices, pose, false);
    else unit.el.querySelector('.plate').animate([{ background: '#af7929' }, {}], 350);
  }
}

export function createEffects(root) {
  type('shot', { html: '<div><i></i><b></b></div>' });
  type('burst', { html: '<span data-slot="effect"></span>' });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const notices = new Map();
  let active, last, round;
  const stop = () => { active?.stop(); active = null; };
  const clear = () => {
    stop(); last = null;
    for (const fx of notices.values()) fx.remove();
  };
  document.addEventListener('visibilitychange', clear);
  reduced.addEventListener('change', clear);

  return (state, units, departed, events) => {
    if (round !== state.round) { clear(); round = state.round; }
    if (document.hidden) return;
    const shooterAlive = e => units.get(e.from)?.player.life === e.fromLife;
    if (active && !(active.finishing ? shooterAlive(active.event) : live(units, active.event))) stop();
    if (!events.length && !notices.size) return;
    for (const pose of departed.values()) notices.get(pose.center)?.remove();
    for (const { pose } of units.values()) {
      const fx = notices.get(pose.center);
      if (fx?.el.classList.contains('ko')) fx.remove();
      departed.forEach((p, life) => { if (pose.center === p.center) departed.delete(life); });
    }
    if (!events.length) return;
    reactions(root, notices, units, departed, events, state.selected);
    const attacks = events.filter(a => a.type === 'attack' && shooterAlive(a)
      && (live(units, a) || departed.has(a.toLife)));
    const candidate = reduced.matches ? null : focus(attacks, units, last);
    const chosen = candidate && (!active || candidate.special > active.event.special) ? candidate : null;
    if (chosen) {
      stop();
      const a = units.get(chosen.from);
      last = a.player.team;
      active = fire(root, chosen, a, live(units, chosen) ? units.get(chosen.to) : null);
      active.motion.onfinish = e => { if (active?.motion === e.target) stop(); };
    }
    const hits = new Set(attacks.filter(a => a !== chosen && live(units,a)).map(a => a.to));
    for (const id of hits) {
      const entry = units.get(id);
      entry.pulse?.cancel();
      entry.pulse = entry.unit.el.querySelector('.armor').animate([{ opacity: .64 }, { opacity: 1 }], 140);
    }
  };
}
