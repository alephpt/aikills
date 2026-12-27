import { createFeed, cleanName } from './events.js';

const messages = {
  invalid: 'Enter a player name.',
  full: 'Team full. Wait for a knockout or start fresh.',
  over: 'Match over. Start a new match.',
  cooldown: 'Knocked out.',
  locked: 'Already in the arena. Select your fighter to tap.'
};

function localId(name) {
  return 'local-' + cleanName(name).normalize('NFKC').toLowerCase();
}

export function localJoin(feed, name, team) {
  return messages[feed.comment(localId(name), name, team, true)] ?? '';
}

function bindPanel(feed) {
  const panel = document.querySelector('#panel');
  const field = document.querySelector('#name');
  const feedback = document.querySelector('#feedback');
  const menu = document.querySelector('#menu');
  const tap = document.querySelector('#tap');
  let retry = '';

  function toggle(open) {
    panel.hidden = !open;
    menu.setAttribute('aria-expanded', String(open));
    feedback.textContent = '';
    retry = '';
    if (open) field.focus();
    else menu.blur();
  }

  menu.onclick = () => toggle(panel.hidden);
  tap.onclick = () => feed.tap(feed.selected);
  field.oninput = () => { feedback.textContent = retry = ''; };
  panel.onsubmit = event => {
    event.preventDefault();
    const error = localJoin(feed, field.value, event.submitter?.value || 'human');
    retry = error === messages.cooldown ? localId(field.value) : '';
    if (error) feedback.textContent = error;
    else toggle(false);
  };
  for (const mode of ['fresh', 'demo']) {
    document.getElementById(mode).onclick = () => {
      feed.reset(mode === 'demo');
      toggle(false);
    };
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') toggle(false);
    if (!panel.hidden || event.code !== 'Space' || event.target === menu) return;
    event.preventDefault();
    if (!event.repeat) tap.click();
  });

  return (reset = false) => {
    if (panel.hidden) return;
    if (reset) return toggle(false);
    if (!retry) return;
    const seconds = Math.ceil(feed.cooldown(retry) / 1000);
    const text = seconds ? 'Knocked out. Rejoin in ' + seconds + 's.' : 'You can rejoin now.';
    if (text !== feedback.textContent) feedback.textContent = text;
    if (!seconds) retry = '';
  };
}

function start(createArena) {
  const params = new URLSearchParams(location.search);
  const clean = params.has('clean'), debug = params.has('debug');
  document.body.classList.toggle('clean', clean);
  const draw = createArena();
  let updatePanel;
  const feed = createFeed((state, events) => {
    if (debug && events.length) console.debug('arena', events);
    if (state.status === 'over') updatePanel?.(true);
    draw(state, events);
  });
  if (!clean) updatePanel = bindPanel(feed);
  window.arena = Object.freeze({
    state: feed.state,
    comment: (id, name, text) => feed.comment(id, name, text),
    tap: (id, count) => feed.tap(id, count),
    reset: () => { feed.reset(); updatePanel?.(true); }
  });
  if (!updatePanel) return setInterval(feed.tick, 50);
  document.addEventListener('selectfighter', e => feed.tap(e.detail, 1, true));
  document.addEventListener('replay', () => feed.reset(feed.demo));
  setInterval(() => {
    feed.tick();
    updatePanel();
  }, 50);
}

if (typeof document !== 'undefined') {
  const { createArena } = await import('./arena.js');
  start(createArena);
}
