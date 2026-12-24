// Are the four houses evenly matched? Fights thousands of battles, then plays whole games, with no graphics.
// node the-lantern-road/tests/balance.mjs [--battles=100] [--maps=20]
//   battles: for each pairing, side and week. maps: each is played four times, so every house has every seat.
// The limits below are set around the results of December 2026. They catch changes; they don't prove the game is fair.
import * as G from '../src/game.js';
import { aiTurn } from '../src/ai.js';
import { createBattle, autoFight, alive } from '../src/battle.js';
import { FKEYS, FACTIONS, FUNITS, KNACKS, SPELLS, UNITS } from '../src/data.js';
import { rngFrom } from '../src/util.js';
import { check, option, pct, report } from '../../tests/kit.mjs';

const BATTLES = option('battles', 100), MAPS = option('maps', 20);
const OVERALL = [0.4, 0.6], PAIR = [0.35, 0.65], GAMES = [0.08, 0.42];
const R = rngFrom({ rng: 77 }); // the same battles every time
const tally = () => Object.fromEntries(FKEYS.map((f) => [f, 0]));
const within = (x, [lo, hi]) => x >= lo && x <= hi;

// Results depend heavily on which troops are present, so armies vary: each is what a town could have raised
// by that week, with some dwellings missing, led by a hero of about the right level.
function army(f, week) {
  const raised = FUNITS[f].filter((u) => u.tier <= 2 || (u.tier <= week + 2 && R.chance(0.8)));
  return raised.map((u) => ({ u: u.id, n: Math.max(1, Math.round(u.grow * week * (0.6 + R.f() * 0.6))) })).sort((a, b) => b.n * UNITS[b.u].pow - a.n * UNITS[a.u].pow).slice(0, 5);
}
function hero(f, week) {
  const F = FACTIONS[f], h = { ...F.lead, knacks: { [R.pick(F.knacks)]: 1 }, spells: [{ bramble: 'sparkdart', orrery: 'sparkdart', hearth: 'shellskin', tide: 'quicken' }[f]] };
  for (let i = 0; i < week * 2; i++) { h[R.weighted(Object.entries(F.grow))]++; const k = R.pick(Object.keys(KNACKS)); h.knacks[k] = Math.min(2, (h.knacks[k] || 0) + 1); }
  for (const s of Object.values(SPELLS)) if (s.lv <= 1 + week / 2 && R.chance(0.45) && !h.spells.includes(s.id)) h.spells.push(s.id);
  h.oil = Math.round((10 + h.lore * 10) * (f === 'orrery' ? 1.25 : 1) * (1 + 0.3 * (h.knacks.oilkeeping || 0))); return h;
}
const side = (f, week) => ({ name: f, player: -1, hero: hero(f, week), army: army(f, week), heart: f === 'hearth' ? 2 : 1, luck: 0 });

{
  const won = tally(), fought = tally(), pair = {}; let count = 0, rounds = 0, late = 0, bad = 0;
  for (const a of FKEYS) for (const b of FKEYS) if (a !== b) for (let week = 1; week <= 6; week++) for (let i = 0; i < BATTLES; i++) {
    const B = autoFight(createBattle({ sides: [side(a, week), side(b, week)], seed: R.i(1, 1e9) })), w = B.done.win ? b : a, k = [a, b].sort();
    won[w]++; fought[a]++; fought[b]++; count++; rounds += B.round; if (B.done.how === 'nightfall') late++;
    pair[k] ||= [0, 0]; pair[k][1]++; if (w === k[0]) pair[k][0]++;
    if ((B.done.how === 'rout' && alive(B, 1 - B.done.win).length) || B.stacks.some((s) => !Number.isInteger(s.n) || s.n < 0 || s.n > s.n0 || (s.n && (s.hp <= 0 || s.hp > UNITS[s.u].hp)))) bad++;
  }
  console.log(`Battles: ${count}, averaging ${(rounds / count).toFixed(1)} rounds. A fair share is 50%`);
  for (const f of FKEYS) check(`${FACTIONS[f].short} against everyone`, within(won[f] / fought[f], OVERALL), pct(won[f] / fought[f]));
  for (const [k, [w, n]] of Object.entries(pair)) { const [a, b] = k.split(',').map((f) => FACTIONS[f].short); check(`${a} against ${b}`, within(w / n, PAIR), `${pct(w / n)} to ${pct(1 - w / n)}`); }
  check('battles finish before nightfall', late / count < 0.01, `${late} did not`);
  check('no impossible troop counts', !bad);
}
{
  const won = tally(), seat = [0, 0, 0, 0]; let done = 0; const n = MAPS * 4;
  for (let m = 0; m < MAPS; m++) for (let turn = 0; turn < 4; turn++) {
    const S = G.newGame({ name: 'Balance', size: 'small', players: 4, neutral: 1, goal: 'conquest', sea: 0.3, diff: 1, seed: 100 + m * 311, houses: [0, 1, 2, 3].map((i) => ({ f: FKEYS[(i + turn) % 4], ai: true })) });
    while (!S.over && S.day <= 200) { await aiTurn(S, S.turn, G.silentIO); if (!S.over) await G.endTurn(S, G.silentIO); }
    if (S.over) { done++; won[S.players[S.over.win].f]++; seat[S.over.win]++; }
  }
  console.log(`\nWhole games between four computer houses: ${n}. A fair share is 25%`);
  if (MAPS >= 15) for (const f of FKEYS) check(FACTIONS[f].short, within(won[f] / n, GAMES), pct(won[f] / n));
  else console.log('  Too few games to judge the houses: use --maps=15 or more');
  check('every game had a winner', done === n, `${done} of ${n}`);
  console.log(`  For information, wins by seat, first to fourth: ${seat.map((s) => pct(s / n)).join(', ')}`);
}
report();
