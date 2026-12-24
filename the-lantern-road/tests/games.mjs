// Plays whole games, computer against computer, with no graphics: every map, the campaign and random maps.
// node the-lantern-road/tests/games.mjs [--random=24]
import * as G from '../src/game.js';
import { aiTurn } from '../src/ai.js';
import { N8 } from '../src/mapgen.js';
import { CAMPAIGN, DIFFICULTY, FKEYS, GOALS, RELICS, RES, SCENARIOS, SPELLS, UNITS } from '../src/data.js';
import { check, option, report } from '../../tests/kit.mjs';

const RANDOM = option('random', 24), LAST_DAY = 200;
const houses = (n, turn = 0) => Array.from({ length: n }, (_, i) => ({ f: FKEYS[(i + turn) % 4], ai: true }));
const whole = (n) => Number.isInteger(n);

function faults(S) { // anything that should never be true, whatever happens in a game
  const e = [];
  for (const p of S.players) for (const r of RES) if (!whole(p.res[r]) || p.res[r] < 0) e.push(`${p.name} has ${p.res[r]} ${r}`);
  const troops = (a, who) => { if (a.length !== 5) e.push(`${who} has ${a.length} places`); for (const s of a) if (s && (!UNITS[s.u] || !whole(s.n) || s.n < 1)) e.push(`${who} leads ${s.n} ${s.u}`); };
  const spots = new Set();
  for (const h of Object.values(S.heroes)) {
    troops(h.army, h.name); if (!h.army.some(Boolean)) e.push(`${h.name} has no army`);
    if (!G.inb(S, h.x, h.y) || S.deco[G.ix(S, h.x, h.y)]) e.push(`${h.name} stands where nobody can`);
    if (h.boat !== (S.ter[G.ix(S, h.x, h.y)] === 0)) e.push(`${h.name} is ${h.boat ? 'sailing on land' : 'walking on water'}`);
    const k = h.x + ',' + h.y; if (spots.has(k)) e.push(`two heroes at ${k}`); spots.add(k);
    if (h.oil < 0 || h.mp < 0) e.push(`${h.name} has negative oil or movement`);
    if (h.spells.some((s) => !SPELLS[s]) || h.relics.some((r) => !RELICS[r])) e.push(`${h.name} has an unknown spell or relic`);
  }
  for (const t of Object.values(S.towns)) { troops(t.gar, t.name); if (t.pool.some((n) => !whole(n) || n < 0)) e.push(`${t.name} offers ${t.pool}`); if (S.obj[t.id]?.owner !== t.owner) e.push(`${t.name} has two owners`); }
  for (const o of Object.values(S.obj)) if (S.oid[G.ix(S, o.x, o.y)] !== o.id) e.push(`${o.t} ${o.id} is not where the map says`);
  return e;
}
function townsJoined(S) { // can you walk between all towns without a boat?
  const t = Object.values(S.towns), start = G.ix(S, t[0].x, t[0].y), seen = new Set([start]), q = [start];
  while (q.length) { const i = q.pop(), x = i % S.W, y = (i / S.W) | 0; for (const [a, b] of N8) if (G.inb(S, x + a, y + b)) { const j = G.ix(S, x + a, y + b); if (!seen.has(j) && S.ter[j] && !S.deco[j]) { seen.add(j); q.push(j); } } }
  return t.every((q) => seen.has(G.ix(S, q.x, q.y)));
}
async function play(S, reloadOn = 0) {
  const bad = new Set(faults(S));
  while (!S.over && S.day <= LAST_DAY) {
    if (reloadOn && S.day === reloadOn && S.turn === 0) { S = G.load(G.save(S)); reloadOn = 0; }
    await aiTurn(S, S.turn, G.silentIO); for (const f of faults(S)) bad.add(f);
    if (!S.over) await G.endTurn(S, G.silentIO);
  }
  return { S, bad: [...bad] };
}
const days = [];
async function game(name, opt) {
  const S = G.newGame(structuredClone(opt)), joined = townsJoined(S);
  const { S: end, bad } = await play(S); days.push(end.day);
  const ok = !!end.over && joined && !bad.length;
  check(name, ok, [end.over ? `${end.players[end.over.win].name} by ${end.over.why} on day ${end.day}` : `nobody had won by day ${LAST_DAY}`, joined ? '' : 'a town cannot be reached', ...bad.slice(0, 3)].filter(Boolean).join('; '));
  return end;
}

console.log('Single maps');
for (const s of SCENARIOS) await game(s.name, { ...s, diff: 1, houses: houses(s.players) });
console.log('Campaign');
for (const c of CAMPAIGN) await game(c.name, { ...c, houses: houses(c.players) });
console.log('Random maps');
const sizes = ['small', 'medium', 'large'], goals = Object.keys(GOALS), seas = [0, 0.35, 0.6];
for (let i = 0; i < RANDOM; i++) {
  const o = { name: 'Random map', size: sizes[i % 6 === 5 ? 2 : i % 2], players: 2 + (i % 3), neutral: 1 + (i % 3), goal: goals[i % 4], sea: seas[(i >> 1) % 3], diff: i % DIFFICULTY.length, seed: 1000 + i * 137 };
  await game(`number ${o.seed}: ${o.size}, ${o.players} houses, ${o.goal}, ${DIFFICULTY[o.diff].name}`, { ...o, houses: houses(o.players, i) });
}
days.sort((a, b) => a - b); console.log(`Games lasted ${days[0]} to ${days.at(-1)} days, ${days[days.length >> 1]} in the middle`);

console.log('Saving');
for (const s of SCENARIOS.slice(0, 3)) {
  const fresh = () => G.newGame(structuredClone({ ...s, diff: 1, houses: houses(s.players) }));
  const a = await play(fresh()), b = await play(fresh(), 8);
  check(`${s.name}: saving and loading on day 8 changes nothing`, G.save(a.S) === G.save(b.S), `day ${a.S.day} and day ${b.S.day}`);
}
report();
