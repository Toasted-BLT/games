// Computer crabs play whole matches by themselves, with nothing drawn: every kind of edge and wind, and each skill against the others.
// node low-tide-barrage/tests/matches.mjs [--matches=24]   (for each pair of skills)
import { check, inBrowser, option, pct, report } from '../../tests/kit.mjs';
import { init, open } from './lib/open.mjs';

const MATCHES = option('matches', 24);
// The share of rounds the better crab should win. Change these when you change the computer's aim on purpose.
const SKILL = { 'mid,easy': [0.7, 0.99], 'hard,mid': [0.6, 0.92], 'hard,easy': [0.75, 1] };

function play({ kinds, rounds, walls, wind, matches, first }) { // runs inside the page
  const L = window.ltb, out = { rounds: 0, wins: {}, draws: 0, laps: 0, longest: 0, turns: 0, faults: [], used: {} }, bad = (t) => { if (out.faults.length < 5 && !out.faults.includes(t)) out.faults.push(t); };
  const whole = (n) => Number.isInteger(n) && n >= 0;
  const look = () => {
    if (L.H.length !== L.W || L.H.some((h) => !(h >= 0 && h <= 620))) bad('sand out of range');
    for (const p of L.P) {
      if (!(p.x >= 0 && p.x < L.W) || !Number.isFinite(p.y)) bad(`${p.kind} crab at ${p.x}, ${p.y}`);
      if (!(p.hp >= 0 && p.hp <= 100)) bad(`health ${p.hp}`); if (!(p.pearls >= 0)) bad(`pearls ${p.pearls}`); if (!(p.shield >= 0 && p.shield <= 50)) bad(`bubble ${p.shield}`);
      for (const k in p.bag) if (k !== 'pebble' && !whole(p.bag[k])) bad(`${p.bag[k]} of ${k}`);
    }
    if (L.phase !== 'over' && L.P.reduce((t, p) => t + p.pts, 0) !== L.P.reduce((t, p) => t + p.wins * 3 + p.kos, 0)) bad('points do not add up');
  };
  for (let m = 0; m < matches; m++) {
    window.seed(first + m * 101); const order = m % 2 ? kinds.slice().reverse() : kinds;
    L.set({ cfg: { players: order.map((kind, i) => ({ name: kind + i, kind })), rounds, walls, wind } }); L.newMatch();
    for (let r = 0; r < rounds; r++) {
      let phase = L.phase, n = 0; const before = L.P.map((p) => p.wins);
      while (L.phase !== 'over' && n++ < 60 * 1800) { L.step(); if (L.phase !== phase) { if (L.phase === 'fly') { out.turns++; const id = L.P[L.cur].sel; out.used[id] = (out.used[id] || 0) + 1; } phase = L.phase; look(); } }
      if (L.phase !== 'over') { bad(`round ${r + 1} did not end in half an hour`); return out; }
      out.rounds++; out.laps += L.lap; out.longest = Math.max(out.longest, L.lap); look();
      const w = L.P.findIndex((p, i) => p.wins > before[i]); if (w < 0) out.draws++; else { const k = L.P[w].kind; out.wins[k] = (out.wins[k] || 0) + 1; }
      if (r < rounds - 1) document.getElementById('cGo').click();
    }
    if (L.store.get('save') !== null) bad('a finished match is still saved');
  }
  return out;
}

const ware = {}, jobs = [];
for (const walls of ['open', 'bounce', 'wrap']) jobs.push([`${walls} edges`, async (run) => {
  for (const [i, wind] of ['calm', 'breezy', 'gale'].entries()) {
    const kinds = [['easy', 'mid', 'hard', 'mid'], ['hard', 'easy'], ['mid', 'easy', 'hard', 'mid', 'easy', 'hard']][i], r = await run({ kinds, rounds: 3, walls, wind, matches: 2, first: 900 + i });
    for (const k in r.used) ware[k] = (ware[k] || 0) + r.used[k];
    check(`${walls} edges, ${wind} wind, ${kinds.length} crabs: every match finishes properly`, !r.faults.length, r.faults.join('; ') || `${r.rounds} rounds, ${r.turns} shots, longest ${r.longest} laps`);
  }
}]);
for (const pair of Object.keys(SKILL)) jobs.push([pair, async (run) => {
  const [a, b] = pair.split(','), r = await run({ kinds: [a, b], rounds: 3, walls: 'open', wind: 'breezy', matches: MATCHES, first: 5000 }), share = (r.wins[a] || 0) / (r.rounds - r.draws), [lo, hi] = SKILL[pair];
  check(`${a} crabs beat ${b} crabs`, !r.faults.length && share >= lo && share <= hi, r.faults.join('; ') || `${pct(share)} of ${r.rounds - r.draws} rounds, expected ${pct(lo)} to ${pct(hi)}; ${(r.laps / r.rounds).toFixed(1)} laps a round`);
}]);
await inBrowser(jobs.map(([name, job]) => ({ name, init, run: async (page, url) => { await open(page, url); await job((o) => page.evaluate(play, o)); } })));
const never = ['pebble', 'coconut', 'urchin', 'skipper', 'ball', 'mole', 'gulls', 'puffer'].filter((k) => !ware[k]);
check('the computer uses every weapon it should', !never.length, never.length ? 'never used: ' + never.join(', ') : ''); check('and never the sand bucket', !ware.bucket);
report();
