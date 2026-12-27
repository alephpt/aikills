// Run the actual static site, including installed CloudCanvas, even on hosts
// where opening a local listening socket is disabled.
async function serve(route) {
  const path = new URL(route.request().url()).pathname.slice(1);
  const game = /^(src\/[a-z]+\.(js|css)|art\/(human|ai)\.svg)$/;
  const engine = /^node_modules\/cloudcanvas\/(?:[\w-]+\/)*[\w-]+\.js$/;
  if (path === 'index.html' || game.test(path) || engine.test(path)) return route.fulfill({ path });
  return route.fulfill({ status: 404 });
}

function check(condition, message) {
  if (!condition) throw new Error(message);
}

const paint = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())));

async function opening(page, width) {
  await page.waitForSelector('.fighter');
  await page.waitForTimeout(1300);
  const fit = await page.evaluate(() => {
    const bounds = document.querySelector('#stage').getBoundingClientRect();
    const units = [...document.querySelectorAll('.fighter')];
    const fits = unit => {
      const { left, right, top, bottom } = unit.getBoundingClientRect();
      return left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight;
    };
    return units.length === 16 && units.every(fits) && Math.abs(bounds.width - innerWidth) < .5
      && Math.abs(bounds.height - innerHeight) < .5 && window.arena.state().elapsed > 0;
  });
  check(fit, 'The complete 8v8 stage should fill the viewport');
  const before = await page.evaluate(() => arena.state().players[0]);
  check(before.shot > 0 && before.level === 1, 'The demo taps without instantly upgrading');
  await page.screenshot({ path: '.qa/arena-' + width + '.png' });
  await page.click('#tap');
  check((await page.evaluate(() => arena.state().players[0].xp)) > before.xp, 'First tap');
  await page.click('.fighter[data-id="demo-Bolt"] button');
  await page.keyboard.press('Space');
  const selected = await page.evaluate(() => arena.state().players.find(p => p.id === arena.state().selected));
  check(selected.name === 'Bolt' && selected.xp >= 3, 'Select a fighter and tap with Space');
}

async function controls(page) {
  const enter = async (name, team) => {
    await page.click('#menu');
    await page.fill('#name', name);
    await page.click('#panel [value="' + team + '"]');
  };
  await enter('Zed', 'human');
  check((await page.textContent('#feedback')).includes('full'), 'Capacity feedback');
  await page.click('#fresh');
  await enter('Zed', 'human');
  await page.keyboard.press('Space');
  check(await page.evaluate(() => arena.state().players[0].xp === 1), 'Space after local join');
  await enter('zed', 'ai');
  check((await page.textContent('#feedback')).includes('Already'), 'Team lock feedback');
  await page.keyboard.press('Escape');
  await enter('Iris', 'ai');
  check(await page.evaluate(() => arena.state().status === 'playing'), 'Both teams start play');
  await page.click('#tap');
  await page.waitForSelector('.shot[data-weapon="spark"][data-special="0"]', { state: 'attached' });
  await page.evaluate(() => arena.tap('local-iris', 24));
  await page.waitForSelector('.shot[data-special="25"]', { state: 'attached' });
  await page.click('#menu');
  await page.click('#demo');
  check(await page.evaluate(() => arena.state().players.length === 16), 'Exhibition restart');
}

async function channels(page) {
  await page.evaluate(() => {
    arena.reset();
    for (let i = 0; i < 8; i++) arena.comment('human' + i, 'Red' + i, 'human');
  });
  await paint(page);
  check(/wait to join/i.test(await page.textContent('.team.human .prompt')), 'Full side waits');
  check(/type ai to join/i.test(await page.textContent('.team.ai .prompt')), 'Other side still open');
  await page.evaluate(() => {
    for (let i = 0; i < 8; i++) arena.comment('ai' + i, 'Blue' + i, 'ai');
  });
  await paint(page);
  check(/wait to join/i.test(await page.textContent('.team.ai .prompt')), 'Both sides full');
  await page.clock.fastForward(60000);
  const ok = await page.evaluate(() => {
    if (!arena.state().players.every(p => !p.shot && p.hp === 100)) return false;
    if (arena.comment('extra', 'Max', 'ai') !== 'full') return false;
    if (arena.comment('human0', 'Alias', 'ai') !== 'locked') return false;
    for (const taps of [60, 100, 160, 240]) {
      const before = arena.state().players[0];
      arena.tap('human0', taps);
      const after = arena.state().players[0];
      if (!['rate', 'power', 'multiplier', 'level'].every(k => after[k] > before[k])) return false;
    }
    arena.tap('ai0');
    const players = arena.state().players;
    return players[1].xp === 0 && players[0].shot === 4 && players[8].shot === 1;
  });
  check(ok && await page.locator('.fighter').count() === 16, '8v8, locks and level progression');
  await page.clock.fastForward(60000);
  check(await page.evaluate(() => arena.state().players[0].shot === 4), 'No delayed fire');
  await page.click('#tap');
  check(await page.evaluate(() => arena.state().players[0].shot === 5), 'Max tier can still fire');
  check((await page.textContent('#humanLeader .identity')).includes('Red0'), 'Active leader');
  check(await page.textContent('#humanLeader .progress') === 'MAX LEVEL', 'Max tier display');
}

async function volley(page, id, shots) {
  for (let i = 0; i < shots; i++) {
    await page.clock.fastForward(1500);
    await page.evaluate(shooter => arena.tap(shooter), id);
  }
}

async function earnKills(page, id, count) {
  for (let i = 0; i < 45; i++) {
    const kills = await page.evaluate(() => arena.state().teams.human.kills);
    if (kills === count) return;
    await volley(page, id, 1);
  }
  throw new Error('Expected ' + count + ' KOs');
}

async function duel(page, seed = 0) {
  await page.evaluate(seed => {
    arena.reset();
    // Only the extra timed-streak trial needs repeatable target draws.
    if (seed) Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    arena.comment('red', 'Red', 'human');
    for (let i = 0; i < 3; i++) arena.comment('blue' + i, 'Blue' + i, 'ai');
    arena.tap('red', 560);
  }, seed);
  await earnKills(page, 'red', 2);
  return page.evaluate(() => arena.state());
}

async function streak(page) {
  const mid = await duel(page, 1);
  await paint(page);
  check(mid.leaders.streak?.streak === 2 && mid.teams.human.kills === 2, 'Two quick KOs');
  check((await page.textContent('#streak')).includes('Red'), 'Streak visible');
  await page.clock.fastForward(15010);
  await paint(page);
  check(await page.evaluate(() => !arena.state().leaders.streak), 'Streak expires during idle');
  check(!(await page.textContent('#streak')).includes('Red'), 'Streak cleared');
}

async function lastSide(page) {
  const mid = await duel(page);
  await page.click('#menu');
  const survivor = mid.players.find(p => p.team === 'ai').id;
  await page.evaluate(id => arena.tap(id, 560), survivor);
  await volley(page, survivor, 14);
  await paint(page);
  const win = await page.evaluate(() => arena.state());
  check(win.status === 'over' && win.players.every(p => p.team === win.winner), 'Victory');
  check(win.winner === 'ai' && win.teams.ai.kills < win.teams.human.kills, 'Trailing side wins');
  check(win.leaders.kills.name === 'Red', 'Round leader survives elimination');
  check(await page.locator('#panel').isHidden(), 'Victory closes local panel');
  check(await page.evaluate(() => arena.comment('late', 'Late', 'ai') === 'over'), 'End lock');
  await page.click('#replay');
  check(await page.evaluate(() => arena.state().status === 'waiting'), 'Play again');
}

async function respawn(page) {
  const roster = await page.evaluate(() => {
    for (const team of ['human', 'ai']) {
      for (let i = 0; i < 2; i++) arena.comment('local-' + team + i, team + i, team);
    }
    arena.tap('local-human0', 560);
    return arena.state().players;
  });
  await earnKills(page, 'local-human0', 1);
  const living = await page.evaluate(() => arena.state().players.map(p => p.id));
  const dead = roster.find(p => !living.includes(p.id));
  check(dead, 'KO in a real match');
  const replaced = await page.evaluate(({ id, name, team, slot }) => {
    const blocked = arena.comment(id, name, team) === 'cooldown';
    arena.comment('sub', 'New', team);
    return blocked && arena.state().players.at(-1).slot === slot;
  }, dead);
  check(replaced, 'Immediate slot release, only the eliminated viewer waits');
  const other = dead.team === 'ai' ? 'human' : 'ai';
  await page.click('#menu');
  await page.fill('#name', dead.name);
  await page.click('#panel [value="' + other + '"]');
  await page.waitForFunction(() => /Rejoin in [123]s/.test(document.querySelector('#feedback').textContent));
  await page.clock.fastForward(3100);
  check((await page.textContent('#feedback')).includes('rejoin now'), 'Cooldown feedback expires');
  await page.click('#panel [value="' + other + '"]');
  const p = await page.evaluate(() => arena.state().players.at(-1));
  check(p.id === dead.id && p.level === 1 && p.team === other && p.life !== dead.life, 'New life after KO');
  await paint(page);
  check(!await page.locator('.fighter[data-life="' + dead.life + '"]').count(), 'No ghost fighter');
}

async function churn(page) {
  const sample = await page.evaluate(async () => {
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    arena.reset();
    let serial = 0, taps = 0, missing = 0, peak = 0, peakBursts = 0, peakActors = 0;
    const stream = p => {
      for (let n = 0; n < 8; n++) {
        const result = arena.tap(p.id);
        if (result === 'tapped' || result === 'max') taps++;
        else if (result === 'missing' && !arena.state().players.some(a => a.life === p.life)) missing++;
        else throw new Error('Dropped live input: ' + result);
      }
    };
    const add = team => arena.comment('id' + serial, 'P' + serial++, team);
    for (let i = 0; i < 16; i++) add(i % 2 ? 'human' : 'ai');
    const latency = [];
    for (let i = 0; i < 40; i++) {
      const current = arena.state().players;
      const start = performance.now();
      current.forEach(stream);
      const alive = arena.state().players;
      for (const p of current) {
        const a = alive.find(pilot => pilot.life === p.life);
        if (!a) { add(p.team); continue; }
        if (a.likes !== p.likes + 8 || a.level < p.level) throw new Error('Lost live likes');
        const earned = p.xp + 8 * p.multiplier + (a.kills - p.kills) * (p.next / 5);
        if (a.level === p.level && a.level < 5 && a.xp !== earned) throw new Error('Lost XP');
      }
      await frame();
      latency.push(performance.now() - start);
      peak = Math.max(peak, document.querySelectorAll('.shot').length);
      peakActors = Math.max(peakActors, document.querySelectorAll('.attacking').length);
      peakBursts = Math.max(peakBursts, document.querySelectorAll('.burst').length);
      if (document.querySelectorAll('.fighter').length !== 16) throw new Error('Roster drift');
    }
    const { teams } = arena.state();
    if (teams.human.kills + teams.ai.kills !== serial - 16) throw new Error('KO drift');
    arena.reset();
    await frame();
    if (document.querySelector('.fighter,.shot,.burst')) throw new Error('Reset ghosts');
    return { attempts: taps + missing, taps, missing, swaps: serial - 16, peak, peakActors, peakBursts,
      p95ms: latency.sort((a,b) => a-b)[37] };
  });
  check(sample.attempts === 5120 && sample.swaps > 2 && sample.peak <= 1 &&
    sample.peakActors <= 1 && sample.peakBursts <= 3, 'Churn');
  return sample;
}

export default async function exercise(page) {
  const results = [];
  for (const [width, height] of [[814, 458], [1920, 1080]]) {
    const context = await page.context().browser().newContext({ viewport: { width, height } });
    try {
      const p = await context.newPage();
      const errors = [];
      p.setDefaultTimeout(5000);
      p.on('pageerror', error => errors.push(error.message));
      p.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
      await p.route('http://arena.test/**', serve);
      await p.goto('http://arena.test/index.html');
      await opening(p, width);
      results.push(await churn(p));
      await p.clock.install();
      await p.goto('http://arena.test/index.html');
      await p.waitForSelector('.fighter');
      await controls(p);
      await channels(p);
      await lastSide(p);
      await respawn(p);
      await streak(p);
      await p.emulateMedia({ reducedMotion: 'reduce' });
      await p.goto('http://arena.test/index.html?clean');
      await p.waitForSelector('.fighter');
      check(await p.locator('#menu').isHidden(), 'Broadcast view');
      const clean = await p.evaluate(() => {
        arena.reset();
        arena.comment('a', 'A', 'human');
        arena.comment('b', 'B', 'ai');
        arena.tap('a', 60);
        return arena.state();
      });
      check(clean.status === 'playing' && clean.players[0].level === 2, 'Clean feed API');
      await p.clock.fastForward(30000);
      check(await p.evaluate(() => arena.state().players[1].hp === 90), 'Clean feed never auto-fires');
      check(!await p.locator('.shot').count(), 'Reduced motion omits shots');
      check(!errors.length, errors.join(', '));
      results.push(width + '×' + height + ' passed');
    } finally {
      await context.close();
    }
  }
  return results;
}

if (import.meta.main) {
  const { mkdirSync, mkdtempSync, rmSync } = await import('node:fs');
  const { resolve } = await import('node:path');
  mkdirSync('.qa', { recursive: true });
  const temp = mkdtempSync(resolve('.qa/browser-'));
  Object.assign(process.env, { TMPDIR: temp, TMP: temp, TEMP: temp });
  try {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
    try { console.log(await exercise(await browser.newPage())); }
    finally { await browser.close(); }
  } finally { rmSync(temp, { recursive: true, force: true }); }
}
