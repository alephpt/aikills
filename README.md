# AIkills · Humans vs Robots

An editable browser game for two teams of up to eight players. The ZIP contains source, not an installed game. There's no build step; the first install needs access to npm and GitHub.

## Start

Extract the ZIP and open a terminal in `AIkills/`. Use Node.js 26 (or 24.15+ in the 24.x line), npm 12 and Python 3 available as `python3`. Run:

```sh
npm ci --ignore-scripts --allow-remote=root
npm start
```

Open [the local game](http://127.0.0.1:4173/). If this folder is already being served, use its existing URL. If another app uses that port, run `python3 -m http.server 4174 --bind 127.0.0.1` instead and open [port 4174](http://127.0.0.1:4174/). Stop your server with Ctrl+C. Edit and refresh to see changes; run `npm start` again on subsequent launches.

The arena uses [CloudCanvas 0.7.1](https://github.com/CloudsEcosys/cloudcanvas/tree/1f3df607968c3e14e74869434fd44332fbfe5af4) by NeoTec, LLC and Richard Christopher (MIT; see `node_modules/cloudcanvas/LICENSE` after installation). The npm flag permits the pinned GitHub archive in `package.json`. The 1920×1080 stage scales to fit, including at 814×458.

## Play

The opening **Demo** sends alternating batches of taps for its 16 starting fighters, never their replacements. Pick a fighter to give them a tap. Press **Tap to fire** or Space to keep tapping with that fighter.

For viewer-driven combat, choose **Join → New match**, then **Join**, enter a name and pick Human or AI. Matches hold up to eight fighters per side. A full side reopens as soon as someone is knocked out.

- **No tap, no shot.** A tap fires once if the weapon is ready and an opponent is alive. Ordinary taps during reload earn XP but never queue a shot. Keep tapping at level five to fire.
- **Milestones:** 25, 50 and 100 likes in each hundred fire a special even during reload. These add 2, 3 or 4 times the current level to base damage. There is no bonus at 75. A batch crossing several milestones fires once at the strongest milestone crossed.
- **Level up:** 60, 100, 160 and 240 additional likes advance the four tiers (560 total before KO bonuses). Each tap earns the current level's XP multiplier. A KO adds 20% of the tier's XP cost, carrying excess XP forward without adding likes or triggering another shot.
- **One team per life.** A knockout breaks the streak. Wait three seconds, then join either open team at level one. Local player identity comes from the name.
- **Last side standing wins**, even if it scored fewer KOs. Each KO stays with the team that scored it. A viewer's individual KO count follows their ID across lives and team changes.

Each team's leader is its highest-level living fighter, breaking ties by XP, then kills, then earliest active join. A streak appears at two KOs within 15 seconds; each additional KO renews the timer.

## Viewer events

No TikTok connection is bundled. Send events to the game page from a trusted local adapter. Use a stable string ID per viewer, not the display name. Call reset once before the first live round, then again to open a new match after victory.

```js
window.arena.reset();
window.arena.comment('viewer-1', 'Kai', 'human');
window.arena.comment('viewer-2', 'Vega', 'ai');
window.arena.tap('viewer-1', 25); // positive integer delta; 25 likes and one special
window.arena.state(); // isolated snapshot of the current match
```

Only plain `human` and `ai` join (case and outer spaces ignored). Comments return `joined`, `locked`, `full`, `cooldown`, `over`, `invalid` or `ignored`. Add `?clean` to hide local controls or `?debug` to log combat events.

Send per-viewer increments, never cumulative totals. Match state changes immediately. Visuals merge within each frame so rapid likes cannot queue stale shots. Use `state().round` and a player's `life` to distinguish new rounds and respawns.

## Edit, test and share

- Rules and scoring: `src/match.js`. Viewer input and demo timing: `src/events.js`. Local controls: `src/controls.js`.
- Arena and animation: `index.html`, `src/arena.js`, `src/effects.js`, `src/game.css` and `art/{human,ai}.svg`.
- Run `npm test` for unit and packaging checks. For browser trials, install Chromium once with `npx playwright install chromium` or set `CHROMIUM` to an existing executable. Run `npm run test:browser` for both viewport sizes. Screenshots go to `.qa/`.
- Run `npm run release` to recreate `build/AIkills.zip`. It includes the game files above, this README, `.gitignore`, `package.json`, `package-lock.json`, `tools/release.mjs`, `tests/browser.js` and the six `tests/*.test.js` files. Dependencies and generated files stay out.
