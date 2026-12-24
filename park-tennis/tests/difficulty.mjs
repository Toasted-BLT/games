// How hard is each level? An automated player with human-like reactions, timing and aim plays whole matches.
// Its habits were set so that its results are close to the ones recorded in NOTES.md when the game was made.
// node park-tennis/tests/difficulty.mjs [--matches=12]
import { check, inBrowser, option, pct, report } from '../../tests/kit.mjs';

const MATCHES = option('matches', 12);
// The share of points the automated player should win. Change these when you change the difficulty on purpose.
const EXPECT = { easy: [0.75, 0.97], medium: [0.55, 0.85], hard: [0.2, 0.5] };

// The game's own clock is held still and stepped by hand, so matches take moments and nothing is drawn.
const init = () => { window.requestAnimationFrame = () => 0; };
const results = {};

function playMatches({ level, matches }) { // runs inside the page
  const P = window.parkTennis, { g, players, save } = P, me = players[0], DT = 1 / 120;
  const REACTION = 0.45, SPREAD = 0.55, WIDE = 2.8; // seconds before moving, how uneven the timing is, how near the lines it aims
  const total = { points: [0, 0], games: [0, 0], wins: 0, unfinished: 0, best: 0, shots: 0, rallies: 0, aces: 0, seconds: 0 };
  let seed = 1; const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), seed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Math.random = random; // the same matches every time
  const wobble = () => (random() + random() + random() - 1.5) / 1.5, held = new Set();
  const hold = (want) => { for (const k of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) if (want.has(k) !== held.has(k)) { dispatchEvent(new KeyboardEvent(want.has(k) ? 'keydown' : 'keyup', { code: k, cancelable: true })); want.has(k) ? held.add(k) : held.delete(k); } };
  Object.assign(save, { mode: 'cpu', level, games: 3, muted: true });
  for (let m = 0; m < matches; m++) {
    seed = 5000 + m * 101; P.play(); g.input = 'touch'; // the aim is then left where this player puts it
    let shot = null, seen = 0, state = '', wait = 0, end = 0, last = -1;
    const start = g.time;
    while (g.screen === 'play' && g.time - start < 3600) {
      if (g.state !== state) { if (g.state === 'point') { total.rallies++; total.shots += g.rally; } if (g.state === 'ready') wait = g.time + 0.3; if (g.state === 'toss') end = g.tossAt + 0.47 + wobble() * 0.12; state = g.state; }
      if (g.last !== last) { shot = null; last = g.last; seen = g.time; }
      const go = new Set();
      if (g.server === 0 && g.state === 'ready' && g.time > wait) { me.aim.x += wobble(); P.press(me, false); }
      else if (g.server === 0 && g.state === 'toss' && g.time > end) P.press(me, false);
      else if (g.state === 'rally' && g.time - seen > REACTION) {
        const coming = g.last === 1, tx = coming && me.plan ? me.plan.x : 0, tz = coming && me.plan ? me.plan.z : 12.4;
        if (Math.abs(tx - me.x) > 0.12) go.add(tx > me.x ? 'KeyD' : 'KeyA'); if (Math.abs(tz - me.z) > 0.12) go.add(tz > me.z ? 'KeyS' : 'KeyW');
        if (coming && !me.swing) {
          shot ||= { lead: 0.17 + wobble() * SPREAD, x: (random() < 0.5 ? -1 : 1) * (1 + random() * WIDE), z: -(7 + random() * 3.5) };
          me.aim.x = shot.x; me.aim.z = shot.z; const c = P.predict(me, 0.6); if (c && c.d < 2 && c.t <= Math.max(0.01, shot.lead)) P.press(me, false);
        }
      }
      hold(go); P.step(DT);
    }
    hold(new Set()); total.seconds += g.time - start;
    if (g.winner === null) total.unfinished++; else if (g.winner === 0) total.wins++;
    for (const i of [0, 1]) { total.points[i] += g.stats[i].points; total.games[i] += players[i].games; total.aces += g.stats[i].aces; }
    total.best = Math.max(total.best, g.best);
  }
  return total;
}
await inBrowser(Object.keys(EXPECT).map((level) => ({ name: level, init, run: async (page, url) => {
  await page.goto(url + 'park-tennis/'); await page.waitForFunction(() => window.parkTennis);
  results[level] = await page.evaluate(playMatches, { level, matches: MATCHES });
} })));
const share = {};
for (const [level, [lo, hi]] of Object.entries(EXPECT)) {
  const r = results[level]; if (!r) continue; share[level] = r.points[0] / (r.points[0] + r.points[1]);
  console.log(`\n${level}: won ${r.wins} of ${MATCHES} matches, ${r.points[0]} points to ${r.points[1]}. Rallies averaged ${(r.shots / r.rallies).toFixed(1)} shots, the longest ${r.best}. ${r.aces} aces. A match took about ${(r.seconds / MATCHES / 60).toFixed(1)} minutes of play`);
  check(`${level} is as hard as it should be`, share[level] >= lo && share[level] <= hi, `won ${pct(share[level])} of points, expected ${pct(lo)} to ${pct(hi)}`);
  check(`${level}: every match finished`, !r.unfinished);
}
console.log('');
check('each level is harder than the last', share.easy > share.medium && share.medium > share.hard);
report();
