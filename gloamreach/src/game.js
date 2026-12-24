// The world and its rules: heroes, towns, economy, visiting things, time passing. State is plain JSON.
import { RES, RARE, TERRAIN, ROAD_COST, FACTIONS, FKEYS, UNITS, FUNITS, SPELLS, KNACKS, RELICS, BUILDINGS, WEEKS, DIFFICULTY, MINE_YIELD, MINE_NAME, RES_NAME } from './data.js';
import { generate, N8 } from './mapgen.js';
import { rngFrom, Heap, clamp, sum } from './util.js';
import { createBattle, autoFight, survivors } from './battle.js';
export const MAXH = 8, HERO_COST = 2500, MAXKN = 5;
export const R = (S) => rngFrom(S);

// The screen (or a silent stand-in for tests and rivals) answers through this object.
export const silentIO = { battle: async (b) => autoFight(b), choose: async () => 0, note: async () => {}, fx: async () => {} };

export function newGame(opt) { // opt: scenario fields + diff, houses:[{f, ai, name}]
  const S = generate(opt, opt.houses.map((h) => h.f)); S.v = 1; S.opt = opt; S.day = 1; S.turn = 0; S.heroes = {}; S.hid = 1; S.over = null; S.stats = { battles: 0 }; S.weekFx = { id: 'plain' }; S.hist = [];
  const d = DIFFICULTY[opt.diff ?? 1];
  S.players = opt.houses.map((h, i) => {
    const g = h.ai ? d.ai : d.start; const res = Object.fromEntries(RES.map((r) => [r, r === 'coin' ? g.coin : RARE.includes(r) ? g.rare : g[r]]));
    return { i, f: h.f, ai: !!h.ai, name: h.name || FACTIONS[h.f].short, alive: true, res, seen: Array(S.W * S.H).fill(0), pool: [], noTown: 0 };
  });
  S.roster = FKEYS.flatMap((f) => FACTIONS[f].heroes.map((n) => ({ n, f }))); S.towns = {};
  for (const o of Object.values(S.obj)) if (o.t === 'town') {
    const t = (S.towns[o.id] = { id: o.id, f: o.f, name: o.name, x: o.x, y: o.y, owner: o.owner, built: ['hall', 'd1'], pool: [0, 0, 0, 0, 0, 0], gar: [null, null, null, null, null], did: false, spells: {} });
    if (o.owner < 0) { t.built.push('taproom', 'd2', 'exchange'); if (R(S).chance(0.6)) t.built.push('walls'); FUNITS[o.f].slice(0, 4).forEach((u, i) => (t.gar[i] = { u: u.id, n: Math.round(u.grow * [2.2, 2, 1.6, 1][i] * d.guard) })); }
    else { t.built.push('taproom', 'walls'); FUNITS[o.f].slice(0, 2).forEach((u, i) => (t.pool[i] = u.grow)); }
    if (o.owner >= 0) t.built.push('d2');
    for (let l = 1; l <= 4; l++) t.spells[l] = R(S).shuffle(Object.values(SPELLS).filter((s) => s.lv === l)).slice(0, l < 3 ? 3 : 2).map((s) => s.id);
  }
  for (const p of S.players) {
    refillPool(S, p); const t = townsOf(S, p.i)[0]; const h = makeHero(S, p.pool.shift() || S.roster[0], p.i); refillPool(S, p);
    h.x = t.x; h.y = t.y; h.army[2] = { u: FUNITS[p.f][2].id, n: 2 + (p.ai ? 0 : 1) }; h.mp = maxMp(S, h); h.oil = maxOil(h); learn(S, h, t); scout(S, p.i, t.x, t.y, 7); see(S, h);
  }
  return S;
}
export const ix = (S, x, y) => y * S.W + x;
export const inb = (S, x, y) => x >= 0 && y >= 0 && x < S.W && y < S.H;
export const heroesOf = (S, p) => Object.values(S.heroes).filter((h) => h.owner === p);
export const townsOf = (S, p) => Object.values(S.towns).filter((t) => t.owner === p);
export const heroAt = (S, x, y) => Object.values(S.heroes).find((h) => h.owner >= 0 && h.x === x && h.y === y);
export const townAt = (S, x, y) => { const o = S.obj[S.oid[ix(S, x, y)]]; return o && o.t === 'town' ? S.towns[o.id] : null; };
export const has = (t, b) => t.built.includes(b);
export const week = (S) => Math.floor((S.day - 1) / 7) + 1;
export const dateText = (S) => `Week ${week(S)}, day ${((S.day - 1) % 7) + 1}`;
export const armyPower = (a) => sum(a.filter(Boolean).map((s) => s.n * UNITS[s.u].pow));
export const armyCount = (a) => a.filter(Boolean).length;

/* heroes */
export function makeHero(S, r, owner) {
  const F = FACTIONS[r.f], k = R(S), id = S.hid++, a = FUNITS[r.f];
  S.roster = S.roster.filter((q) => q.n !== r.n);
  const h = { id, name: r.n, f: r.f, owner, x: -1, y: -1, ...F.lead, xp: k.i(0, 80), lvl: 1, knacks: { [r.kn || k.pick(F.knacks)]: 1 }, relics: [], spells: [], oil: 0, mp: 0, boat: false, blessed: {}, army: [{ u: a[0].id, n: k.i(12, 20) }, { u: a[1].id, n: k.i(4, 7) }, null, null, null] };
  if (r.old) Object.assign(h, r.old, { id, owner, army: h.army, blessed: {} });
  const st = { bramble: 'roots', orrery: 'sparkdart', hearth: 'shellskin', tide: 'quicken' }[r.f]; if (!h.spells.length) h.spells = [st === 'roots' ? 'sparkdart' : st];
  S.heroes[id] = h; return h;
}
export function refillPool(S, p) {
  while (p.pool.length < 2) { const own = S.roster.filter((r) => r.f === p.f && !inPool(S, r.n)), any = S.roster.filter((r) => !inPool(S, r.n)); const src = own.length && p.pool.length === 0 ? own : any; if (!src.length) break; const r = { ...R(S).pick(src) }; r.kn = R(S).pick(FACTIONS[r.f].knacks); p.pool.push(r); }
}
const inPool = (S, n) => S.players.some((p) => p.pool.some((r) => r.n === n));
export const relicSum = (h, k) => sum(h.relics.map((r) => RELICS[r].fx[k] || 0));
export const stat = (h, k) => h[k] + relicSum(h, k);
export const kn = (h, k) => h.knacks[k] || 0;
export const maxOil = (h) => Math.round((10 + stat(h, 'lore') * 10) * (1 + kn(h, 'oilkeeping') * 0.3) * (h.f === 'orrery' ? 1.25 : 1));
export const sight = (S, h) => Math.max(2, 5 + relicSum(h, 'sight') + [0, 1, 3][kn(h, 'farsight')] + (h.f === 'orrery' ? 2 : 0) + (S.weekFx.id === 'dark' ? -2 : S.weekFx.id === 'bright' ? 2 : 0));
export function maxMp(S, h) {
  const sp = Math.min(9, ...h.army.filter(Boolean).map((s) => UNITS[s.u].spd)); let m = h.boat ? 1700 + relicSum(h, 'sail') : 1240 + sp * 65 + relicSum(h, 'move') + (h.blessed.stable || 0);
  return Math.round(m * (1 + [0, 0.12, 0.25][kn(h, 'wayfaring')]) * (S.weekFx.id === 'road' ? 1.15 : 1));
}
export function heartOf(h) { const fs = new Set(h.army.filter(Boolean).map((s) => UNITS[s.u].f)); return clamp((h.f === 'hearth' ? 1 : 0) + relicSum(h, 'heart') + (h.blessed.heart || 0) + (fs.size === 1 ? 1 : fs.size > 2 ? 2 - fs.size : 0), -3, 3); }
export const luckOf = (h) => clamp(relicSum(h, 'luck') + (h.blessed.luck || 0), 0, 3);
export const xpFor = (l) => { let t = 0, s = 1000; for (let i = 1; i < l; i++) { t += Math.round(s / 100) * 100; s *= 1.22; } return t; };
export async function gainXp(S, h, n, io) {
  n = Math.round(n * (1 + kn(h, 'storying') * 0.15)); h.xp += n;
  while (h.xp >= xpFor(h.lvl + 1) && h.lvl < 30) {
    h.lvl++; const k = R(S), g = FACTIONS[h.f].grow, st = k.weighted(Object.entries(g)); h[st]++;
    const own = Object.keys(h.knacks), up = own.filter((q) => h.knacks[q] < 2), fresh = own.length < MAXKN ? Object.keys(KNACKS).filter((q) => !h.knacks[q]) : [];
    const offer = []; if (up.length) offer.push(k.pick(up)); const rest = k.shuffle([...fresh, ...up.filter((q) => !offer.includes(q))]); while (offer.length < 2 && rest.length) offer.push(rest.shift());
    let c = 0; if (offer.length) { c = await io.choose({ kind: 'level', hero: h, stat: st, offer }); h.knacks[offer[c]] = (h.knacks[offer[c]] || 0) + 1; }
  }
  return n;
}
export function giveRelic(h, r) { if (h.relics.length < 12) h.relics.push(r); }
export function learn(S, h, t) {
  const got = []; for (let l = 1; l <= 4; l++) if (has(t, 'lamp' + l)) for (const s of t.spells[l]) if (!h.spells.includes(s)) { h.spells.push(s); got.push(s); }
  if (has(t, 'cistern')) h.oil = Math.max(h.oil, maxOil(h)); return got;
}
export function addTroops(a, u, n) { const s = a.find((x) => x && x.u === u) || null; if (s) { s.n += n; return true; } const i = a.indexOf(null); if (i < 0) return false; a[i] = { u, n }; return true; }

/* light and fog */
export function scout(S, p, x, y, r) { if (p < 0) return; const e = S.players[p].seen, r2 = (r + 0.5) * (r + 0.5); for (let Y = Math.max(0, y - r); Y <= Math.min(S.H - 1, y + r); Y++) for (let X = Math.max(0, x - r); X <= Math.min(S.W - 1, x + r); X++) if ((X - x) ** 2 + (Y - y) ** 2 <= r2) e[ix(S, X, Y)] = 1; }
export const see = (S, h) => scout(S, h.owner, h.x, h.y, sight(S, h));

/* moving */
export const guardAt = (S, x, y) => { for (const [dx, dy] of N8) if (inb(S, x + dx, y + dy)) { const o = S.obj[S.oid[ix(S, x + dx, y + dy)]]; if (o && o.t === 'monster') return o; } return null; };
export function stepCost(S, h, i, diag) {
  let c; if (S.ter[i] === 0) c = 100; else if (S.road[i]) c = ROAD_COST; else { const e = TERRAIN[S.ter[i]].cost - 100, k = h.f === 'bramble' ? 0 : [1, 0.5, 0][kn(h, 'trailcraft')]; c = 100 + e * k; }
  return Math.round(c * (diag ? 1.41 : 1));
}
export function plan(S, h, { all = false, limit = 1e9 } = {}) {
  const N = S.W * S.H, D = new Float64Array(N).fill(Infinity), P = new Int32Array(N).fill(-1), q = new Heap(), s = ix(S, h.x, h.y), seen = S.players[h.owner].seen, occ = new Map();
  for (const o of Object.values(S.heroes)) if (o.owner >= 0 && o !== h) occ.set(ix(S, o.x, o.y), o);
  D[s] = 0; q.push(0, s);
  while (q.size) {
    const [d, i] = q.pop(); if (d > D[i] || d > limit) continue; const x = i % S.W, y = (i / S.W) | 0;
    const stop = i !== s ? stopTile(S, h, i, occ) : 0; if (stop === 1) continue;
    for (const [dx, dy] of N8) {
      const X = x + dx, Y = y + dy; if (!inb(S, X, Y)) continue; const j = ix(S, X, Y); if (stop === 2 && !S.oid[j]) continue; if (S.deco[j] || (!all && !seen[j])) continue;
      const w = S.ter[j] === 0, o = S.obj[S.oid[j]];
      if (!h.boat && w && !(o && o.t === 'boat') && !(occ.get(j) && occ.get(j).boat)) continue; if (h.boat && !w && o) continue;
      if (h.boat && !w && occ.has(j)) continue;
      const c = d + stepCost(S, h, j, dx && dy); if (c < D[j]) { D[j] = c; P[j] = i; q.push(c, j); }
    }
  }
  return { D, P, s };
}
function stopTile(S, h, i, occ) { // 1: the walk ends here; 2: watched by a guard, so only the guard or its charge can come next
  if (S.oid[i] || occ.has(i) || h.boat !== (S.ter[i] === 0)) return 1;
  return !h.boat && guardAt(S, i % S.W, (i / S.W) | 0) ? 2 : 0;
}
export function route(pl, to) { if (!Number.isFinite(pl.D[to]) || to === pl.s) return null; const p = []; for (let i = to; i !== pl.s; i = pl.P[i]) p.unshift(i); return p; }
export async function walk(S, h, path, io) { // follows the path as far as today allows; true if it arrived
  for (let k = 0; k < path.length; k++) {
    const i = path[k], x = i % S.W, y = (i / S.W) | 0, c = stepCost(S, h, i, x !== h.x && y !== h.y);
    if (k && io.stop && io.stop()) return false; if (h.mp < c && !(h.mp >= maxMp(S, h) - 1)) return false; if (S.deco[i]) return false;
    const o = S.obj[S.oid[i]], other = heroAt(S, x, y); h.mp = Math.max(0, h.mp - c);
    if (other && other !== h) {
      if (other.owner === h.owner) { await io.choose({ kind: 'meet', a: h, b: other }); return true; }
      const t = townAt(S, x, y); if (t) return await enterTown(S, h, t, io);
      return await fightHero(S, h, other, io);
    }
    if (o) {
      if (o.t === 'town') { const t = S.towns[o.id]; if (t.owner !== h.owner) return await enterTown(S, h, t, io); await stepTo(S, h, x, y, io); const l = learn(S, h, t); await io.fx({ t: 'enter', hero: h, town: t, learned: l }); return true; }
      if (o.t === 'boat' && !h.boat) { removeObj(S, o); h.boat = true; await stepTo(S, h, x, y, io); h.mp = 0; return true; }
      const g = o.t !== 'monster' && !h.boat && guardAt(S, x, y); if (g && !(await fightMonster(S, h, g, io))) return false; if (h.owner < 0 || S.over) return false; if (g) return false;
      await visit(S, h, o, io); return true;
    }
    if (h.boat && S.ter[i] !== 0) { const bx = h.x, by = h.y; h.boat = false; await stepTo(S, h, x, y, io); putObj(S, { t: 'boat', x: bx, y: by }); h.mp = 0; await io.fx({ t: 'refresh' }); }
    else await stepTo(S, h, x, y, io);
    if (!h.boat) { const g = guardAt(S, x, y); if (g && !(k < path.length - 1 && S.oid[path[k + 1]] === g.id)) { await fightMonster(S, h, g, io); return k === path.length - 1 && h.owner >= 0; } }
  }
  return true;
}
async function stepTo(S, h, x, y, io) { const from = [h.x, h.y]; h.x = x; h.y = y; see(S, h); await io.fx({ t: 'step', hero: h, from }); }
export function removeObj(S, o) { S.oid[ix(S, o.x, o.y)] = 0; delete S.obj[o.id]; }
export function putObj(S, o) { o.id = S.nid++; S.obj[o.id] = o; S.oid[ix(S, o.x, o.y)] = o.id; return o; }

/* fighting */
export function battleHero(S, h) { return { id: h.id, name: h.name, f: h.f, might: stat(h, 'might'), guard: stat(h, 'guard'), craft: stat(h, 'craft'), lore: stat(h, 'lore'), oil: h.oil, spells: h.spells.slice(), knacks: h.knacks, lvl: h.lvl }; }
export const heroSide = (S, h) => ({ name: h.name, player: h.owner, hero: battleHero(S, h), army: h.army.map((x) => x && { ...x }), heart: heartOf(h), luck: luckOf(h) });
async function runBattle(S, a, d, x, io) {
  S.stats.battles++; const B = createBattle({ sides: [a, d], seed: (S.rng ^ (S.day * 7919)) | 0, ...x }); R(S).f();
  const hum = [a, d].some((s) => s.player >= 0 && !S.players[s.player].ai); return hum ? await io.battle(B, S) : autoFight(B);
}
function spoils(B, side) { return sum(Object.entries(B.lost[1 - side]).map(([u, n]) => n * UNITS[u].cost)); }
async function afterWin(S, h, B, side, io, extra = {}) {
  h.army = survivors(B, side); h.oil = B.sides[side].hero.oil; delete h.blessed.heart; delete h.blessed.luck; const xp = Math.round(B.xp[side] * 0.55 + (extra.xp || 0));
  let coin = extra.coin || 0; if (h.f === 'tide') coin += Math.round(spoils(B, side) * 0.12 / 10) * 10; if (coin) S.players[h.owner].res.coin += coin;
  await io.note({ kind: 'won', hero: h, xp, coin, relics: extra.relics || [], B, side }); await gainXp(S, h, xp, io);
}
export function loseHero(S, h, how) { // fled heroes can be hired back with what they know
  const p = S.players[h.owner], old = { might: h.might, guard: h.guard, craft: h.craft, lore: h.lore, xp: h.xp, lvl: h.lvl, knacks: h.knacks, spells: h.spells, relics: how === 'rout' ? [] : h.relics };
  delete S.heroes[h.id]; const r = { n: h.name, f: h.f, old, kn: Object.keys(h.knacks)[0], army: how === 'yield' ? h.army : null };
  if (how === 'rout') { S.roster.push({ n: h.name, f: h.f }); } else { if (p.pool.length > 1) p.pool.pop(); p.pool.unshift(r); } h.owner = -1;
}
function battleLoss(S, h, B, side) { if (B.done.how === 'yield') { h.army = survivors(B, side); } loseHero(S, h, B.done.how === 'rout' || B.done.how === 'nightfall' && side === 1 ? 'rout' : B.done.how); }
export async function fightMonster(S, h, o, io) {
  const u = UNITS[o.u], pw = o.n * u.pow, ratio = armyPower(h.army) * (1 + (stat(h, 'might') + stat(h, 'guard')) * 0.03) / pw, k = R(S), sw = kn(h, 'sweettalk');
  if (!o.asked && ratio > 1.6 && k.chance([0.34, 0.22, 0.1, 0.02][o.mood] + sw * 0.16)) {
    const cost = Math.round((o.n * u.cost * (o.mood === 0 ? 0 : 0.8) * (sw > 1 ? 0.5 : 1)) / 10) * 10, p = S.players[h.owner];
    if (p.res.coin >= cost && (h.army.includes(null) || h.army.some((s) => s && s.u === o.u))) { const c = await io.choose({ kind: 'join', hero: h, mon: o, cost }); if (c === 0 && !(p.ai && cost > p.res.coin * 0.5)) { p.res.coin -= cost; addTroops(h.army, o.u, o.n); removeObj(S, o); await io.fx({ t: 'refresh' }); return true; } o.asked = 1; }
  } else if (!o.asked && ratio > 5 && k.chance(0.5)) { const c = await io.choose({ kind: 'runaway', hero: h, mon: o }); if (c === 1) { removeObj(S, o); await io.fx({ t: 'refresh' }); return true; } }
  const parts = clamp(Math.min(o.n, o.n * u.pow > 250 ? 4 : o.n > 12 ? 3 : 2), 1, 5), army = Array(5).fill(null); let left = o.n; for (let i = 0; i < parts; i++) { const n = Math.ceil(left / (parts - i)); if (n) army[i] = { u: o.u, n }; left -= n; }
  const B = await runBattle(S, heroSide(S, h), { name: u.plural, player: -1, hero: null, army, heart: 0, luck: 0 }, { terrain: S.ter[ix(S, h.x, h.y)] }, io);
  if (B.done.win === 0) { removeObj(S, o); await io.fx({ t: 'refresh' }); await afterWin(S, h, B, 0, io); return true; }
  o.n = Math.max(1, sum(survivors(B, 1).filter(Boolean).map((s) => s.n))); battleLoss(S, h, B, 0); await io.fx({ t: 'refresh' }); await io.note({ kind: 'lost', hero: h, B, side: 0 }); await checkEnd(S, io); return false;
}
async function resolveHeroes(S, h, e, B, io) {
  const [w, l, ws] = B.done.win === 0 ? [h, e, 0] : [e, h, 1]; let coin = 0;
  if (B.done.how === 'yield') { coin = yieldCost(B, 1 - ws); S.players[l.owner].res.coin -= coin; }
  const took = B.done.how === 'rout' || B.done.how === 'nightfall' ? l.relics.splice(0) : []; for (const r of took) giveRelic(w, r); const lo = l.owner; battleLoss(S, l, B, 1 - ws); await io.fx({ t: 'refresh' });
  await afterWin(S, w, B, ws, io, { coin, relics: took, xp: 300 + l.lvl * 60 }); await io.note({ kind: 'lost', hero: l, was: lo, B, side: 1 - ws }); return ws === 0;
}
export const yieldCost = (B, side) => Math.round(sum(B.stacks.filter((s) => s.side === side && s.n > 0).map((s) => s.n * UNITS[s.u].cost)) * 0.4 / 10) * 10;
export async function fightHero(S, h, e, io) { const B = await runBattle(S, heroSide(S, h), heroSide(S, e), { terrain: S.ter[ix(S, e.x, e.y)] || 1 }, io); const r = await resolveHeroes(S, h, e, B, io); await checkEnd(S, io); return r; }
function mergeGarrison(t, h) { for (let i = 0; i < 5; i++) { const s = t.gar[i]; if (s && addTroops(h.army, s.u, s.n)) t.gar[i] = null; } }
export const militia = (S, t) => 10 + week(S) * 5 + (has(t, 'walls') ? 10 : 0); // townsfolk who turn out when attacked, once a week
export async function enterTown(S, h, t, io) {
  const e = heroAt(S, t.x, t.y); if (e) mergeGarrison(t, e);
  if (t.owner >= 0 && t.mil !== week(S) && addTroops(e ? e.army : t.gar, FUNITS[t.f][0].id, militia(S, t))) t.mil = week(S);
  if (e || t.gar.some(Boolean)) {
    const d = e ? heroSide(S, e) : { name: t.name, player: t.owner, hero: null, army: t.gar.map((x) => x && { ...x }), heart: 0, luck: 0 }; if (has(t, 'taproom')) d.heart = clamp(d.heart + 1, -3, 3);
    const walls = has(t, 'walls'), siege = walls ? { walls: true, tower: 6 + t.built.length, f: t.f } : null; const B = await runBattle(S, heroSide(S, h), d, { terrain: S.ter[ix(S, t.x, t.y)], siege }, io);
    if (e) { if (!(await resolveHeroes(S, h, e, B, io))) { await checkEnd(S, io); return false; } }
    else if (B.done.win === 0) { t.gar = [null, null, null, null, null]; await afterWin(S, h, B, 0, io, { xp: 200 }); }
    else { t.gar = survivors(B, 1); battleLoss(S, h, B, 0); await io.fx({ t: 'refresh' }); await io.note({ kind: 'lost', hero: h, B, side: 0 }); if (t.owner >= 0) await io.note({ kind: 'held', town: t }); await checkEnd(S, io); return false; }
    t.gar = [null, null, null, null, null];
  }
  const was = t.owner; t.owner = S.obj[t.id].owner = h.owner; await stepTo(S, h, t.x, t.y, io); scout(S, h.owner, t.x, t.y, has(t, 'spyglass') ? 14 : 7); const l = learn(S, h, t); await io.note({ kind: 'took', hero: h, town: t, was }); await io.fx({ t: 'enter', hero: h, town: t, learned: l }); await checkEnd(S, io); return true;
}

/* things on the map */
export const SIGNS = ['Emberwick: that way. Mind the dark.', 'Lost: one shadow. Sentimental value only.', 'Lamp oil sold here. (There is nobody here.)', 'You are being watched by the hares. This is normal.', 'Beyond this point the road is only a suggestion.', 'Toll: one good story, or two coins.', 'If you can read this, your lamp is too bright.', 'The bridge is safe. The bridge is safe. The bridge', 'Do not feed the cairns. Do not NOT feed the cairns.', 'In memory of noon.'];
export async function visit(S, h, o, io) {
  const p = S.players[h.owner], k = R(S), name = objName(S, o), say = (text, x = {}) => io.note({ kind: 'visit', hero: h, obj: o, title: name, text, ...x }), gain = (r, n) => (p.res[r] += n), gone = async () => { removeObj(S, o); await io.fx({ t: 'take', obj: o }); };
  const t = o.t;
  if (t === 'monster') return void (await fightMonster(S, h, o, io));
  if (t === 'pile') { const n = o.res === 'coin' ? o.amt * 100 : o.amt; gain(o.res, n); await gone(); return say('', { got: { [o.res]: n }, brief: true }); }
  if (t === 'chest') { const c = [1000, 1500, 2000][o.tier], x = [500, 1000, 1500][o.tier]; const r = await io.choose({ kind: 'chest', hero: h, coin: c, xp: x }); await gone(); if (r === 0) { gain('coin', c); await say('', { got: { coin: c }, brief: true }); } else await gainXp(S, h, x, io); return; }
  if (t === 'camp') { const r = k.pick(RES.slice(1)), n = k.i(3, 6), c = k.i(4, 7) * 100; gain(r, n); gain('coin', c); await gone(); return say('Someone left in a hurry, and left everything.', { got: { coin: c, [r]: n } }); }
  if (t === 'relic') { giveRelic(h, o.r); await gone(); await io.note({ kind: 'relic', hero: h, r: o.r }); return checkEnd(S, io); }
  if (t === 'mine') { if (o.owner === h.owner) return say('Your people wave from the workings.', { brief: true }); o.owner = h.owner; scout(S, h.owner, o.x, o.y, 3); await io.fx({ t: 'refresh' }); return say(`Now yields ${MINE_YIELD[o.res]} ${RES_NAME[o.res].toLowerCase()} each day.`); }
  if (t === 'beacon') { if (o.owner === h.owner) return say('It burns steadily, and it is yours.', { brief: true }); o.owner = h.owner; scout(S, h.owner, o.x, o.y, 12); await io.fx({ t: 'refresh' }); await say('The beacon catches, and the country for miles around turns gold.'); return checkEnd(S, io); }
  if (t === 'oilspring') { if (h.oil >= maxOil(h)) return say('Your lamp is already full.', { brief: true }); h.oil = maxOil(h); return say('Clear oil wells up between the stones. Your lamp is full.'); }
  if (t.startsWith('stone_')) { const st = t.slice(6); if (o.by.includes(h.id)) return say('The stone has nothing more to teach this hero.', { brief: true }); o.by.push(h.id); h[st]++; return say(`${h.name} listens to the stone until it is finished. +1 ${st[0].toUpperCase() + st.slice(1)}.`); }
  if (t === 'teller') { if (o.by.includes(h.id)) return say('“You have heard that one,” says the teller.', { brief: true }); o.by.push(h.id); await say('An old woman tells you how it really happened. 1,000 experience.'); return void (await gainXp(S, h, 1000, io)); }
  if (t === 'shrine') { const s = SPELLS[o.sp]; if (h.spells.includes(s.id)) return say(`The lamp here teaches ${s.name}, which you know.`, { brief: true }); h.spells.push(s.id); return say(`A small lamp burns with no one tending it. You learn ${s.name}. ${s.text}`); }
  if (t === 'mill' || t === 'wheel') { if (o.wk === week(S)) return say('Nothing more until next week.', { brief: true }); o.wk = week(S); const got = {}; if (t === 'wheel') got.coin = 1000; else got[k.pick(RES.slice(1))] = k.i(3, 6); for (const r in got) gain(r, got[r]); return say(t === 'wheel' ? 'The keeper hands over the week’s takings.' : 'The miller will not say what the mill has been grinding.', { got }); }
  if (t === 'bonfire') { if (h.blessed.heart) return say('The songs are still in your ears.', { brief: true }); h.blessed.heart = 1; return say('There is singing, and soup. +1 Heart until your next battle.'); }
  if (t === 'harestone') { if (h.blessed.luck) return say('The hares have already looked you over.', { brief: true }); h.blessed.luck = 1; return say('Hares watch from the stones and seem to approve. +1 Luck until your next battle.'); }
  if (t === 'stables') { if (h.blessed.stable) return say('Your mounts are already fresh.', { brief: true }); h.blessed.stable = 300; h.mp += 300; return say('Fresh mounts. +300 movement each day until the week ends.'); }
  if (t === 'lookout') { scout(S, h.owner, o.x, o.y, 16); await io.fx({ t: 'refresh' }); return say('From the top you can see the edges of the dark.'); }
  if (t === 'sign') return say('“' + SIGNS[o.n % SIGNS.length] + '”');
  if (t === 'waygate') { const g = S.obj[o.to]; for (const [dx, dy] of [...N8].reverse()) { const x = g.x + dx, y = g.y + dy, i = inb(S, x, y) ? ix(S, x, y) : -1; if (i >= 0 && !S.deco[i] && !S.oid[i] && S.ter[i] && !heroAt(S, x, y)) { h.x = x; h.y = y; see(S, h); await io.fx({ t: 'jump', hero: h }); return; } } return say('Something is standing on the other side.'); }
  if (t === 'dwelling') { if (o.owner !== h.owner) { o.owner = h.owner; if (!o.n) o.n = UNITS[o.u].grow; await io.fx({ t: 'refresh' }); } await io.choose({ kind: 'dwelling', hero: h, obj: o }); return; }
  if (t === 'flotsam') { const r = k.pick(['timber', 'timber', ...RARE]), n = k.i(3, 7), c = k.i(0, 5) * 100; gain(r, n); gain('coin', c); await gone(); return say('Barrels, planks, and somebody’s hat.', { got: c ? { coin: c, [r]: n } : { [r]: n } }); }
  if (t === 'vault' || t === 'wreck') {
    if (o.open) return say('Already emptied.', { brief: true }); const pow = o.pow || 350, u = t === 'wreck' ? 'mudlark' : ['gloamling', 'cairn', 'fox'][o.id % 3], n = Math.max(2, Math.round(pow / UNITS[u].pow));
    if ((await io.choose({ kind: 'vault', hero: h, obj: o, u, n })) !== 0) return;
    const B = await runBattle(S, heroSide(S, h), { name: 'Vault wardens', player: -1, hero: null, army: [0, 1, 2, 3, 4].map((i) => { const m = Math.floor(n / 5) + (i < n % 5 ? 1 : 0); return m ? { u, n: m } : null; }), heart: 0, luck: 0 }, { terrain: h.boat ? 4 : 6 }, io);
    if (B.done.win !== 0) { battleLoss(S, h, B, 0); await io.fx({ t: 'refresh' }); await io.note({ kind: 'lost', hero: h, B, side: 0 }); return checkEnd(S, io); }
    o.open = true; const pool = Object.values(RELICS).filter((r) => r.rank === (pow > 550 ? 2 : 1)), r = k.pick(pool).id, c = Math.round(pow * 3 / 100) * 100; giveRelic(h, r); await afterWin(S, h, B, 0, io, { coin: c, relics: [r] }); return;
  }
}
export function objName(S, o) {
  const n = { pile: () => RES_NAME[o.res], chest: () => 'Strongbox', camp: () => 'Abandoned Camp', relic: () => RELICS[o.r].name, mine: () => MINE_NAME[o.res], beacon: () => 'Beacon', oilspring: () => 'Oil Spring', teller: () => 'The Storyteller', shrine: () => 'Untended Lamp', mill: () => 'Night Mill', wheel: () => 'Water Wheel', bonfire: () => 'Travellers’ Fire', harestone: () => 'Hare Stones', stables: () => 'Post Stables', lookout: () => 'Lookout', sign: () => 'Signpost', waygate: () => 'Waygate', dwelling: () => UNITS[o.u].name + ' Lair', flotsam: () => 'Flotsam', wreck: () => 'Drowned Wreck', vault: () => 'Sealed Vault', boat: () => 'Boat', town: () => o.name, monster: () => roughly(o.n) + ' ' + UNITS[o.u].plural }[o.t];
  return n ? n() : 'Standing Stone of ' + { might: 'Might', guard: 'Guard', craft: 'Craft', lore: 'Lore' }[o.t.slice(6)];
}
export const roughly = (n) => (n < 5 ? 'A few' : n < 10 ? 'Several' : n < 20 ? 'A pack of' : n < 50 ? 'A crowd of' : n < 100 ? 'A horde of' : 'A host of');

/* towns */
export const canPay = (r, c) => Object.entries(c).every(([k, v]) => r[k] >= v);
export const pay = (r, c, m = 1) => { for (const [k, v] of Object.entries(c)) r[k] -= v * m; };
export const isCoastal = (S, t) => dockTile(S, t) !== -1;
export function dockTile(S, t) { for (let r = 1; r < 5; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = t.x + dx, y = t.y + dy; if (inb(S, x, y) && S.ter[ix(S, x, y)] === 0 && !S.oid[ix(S, x, y)] && !heroAt(S, x, y) && N8.some(([a, b]) => inb(S, x + a, y + b) && S.ter[ix(S, x + a, y + b)] && !S.deco[ix(S, x + a, y + b)])) return ix(S, x, y); } return -1; }
export function buildState(S, t, id) { // ok | built | today | needs | cost | coast
  const b = BUILDINGS[t.f][id]; if (has(t, id)) return 'built'; if (id === 'dock' && !isCoastal(S, t)) return 'coast'; if (b.need.some((n) => !has(t, n))) return 'needs'; if (t.did) return 'today'; if (!canPay(S.players[t.owner].res, b.cost)) return 'cost'; return 'ok';
}
export function build(S, t, id) {
  if (buildState(S, t, id) !== 'ok') return false; pay(S.players[t.owner].res, BUILDINGS[t.f][id].cost); t.built.push(id); t.did = true;
  if (/^d\d/.test(id)) { const i = +id[1] - 1; t.pool[i] += growth(t, i); } if (id === 'spyglass') scout(S, t.owner, t.x, t.y, 14); const h = heroAt(S, t.x, t.y); if (h) learn(S, h, t); return true;
}
export const growth = (t, i) => (has(t, 'd' + (i + 1)) ? Math.floor((FUNITS[t.f][i].grow + (has(t, 'cistern') && i < 3 ? 2 : 0)) * (has(t, 'walls') ? 1.25 : 1)) || 1 : 0) + (i === 5 && has(t, 'd6') && has(t, 'walls') ? 1 : 0);
export const unitCost = (S, u, n = 1) => { const c = { coin: u.cost * n }; if (u.rare) c[u.f ? FACTIONS[u.f].rare : 'glass'] = u.rare * n; return c; };
export const maxHire = (S, p, u, avail) => Math.min(avail, ...Object.entries(unitCost(S, u)).map(([k, v]) => Math.floor(S.players[p].res[k] / v)));
export function hire(S, t, i, n) { const u = FUNITS[t.f][i], h = heroAt(S, t.x, t.y); n = Math.min(n, maxHire(S, t.owner, u, t.pool[i])); if (n <= 0) return false; const into = h && (h.army.includes(null) || h.army.some((s) => s && s.u === u.id)) ? h.army : t.gar; if (!addTroops(into, u.id, n)) return false; pay(S.players[t.owner].res, unitCost(S, u, n)); t.pool[i] -= n; return true; }
export function hireHero(S, t, k) {
  const p = S.players[t.owner], r = p.pool[k]; if (!r || p.res.coin < HERO_COST || heroAt(S, t.x, t.y) || heroesOf(S, p.i).length >= MAXH || !has(t, 'taproom')) return null;
  p.res.coin -= HERO_COST; p.pool.splice(k, 1); const h = makeHero(S, r, p.i); if (r.army) h.army = r.army; h.x = t.x; h.y = t.y; h.mp = maxMp(S, h); h.oil = maxOil(h); learn(S, h, t); refillPool(S, p); see(S, h); return h;
}
const VAL = { coin: 1, timber: 250, stone: 250, wax: 500, salt: 500, amber: 500, glass: 500 };
export function rate(S, p, give, get) { const n = clamp(townsOf(S, p).filter((t) => has(t, 'exchange')).length, 1, 8), eff = Math.min(0.95, 0.42 + n * 0.08); if (give === get) return null; const r = VAL[get] / (VAL[give] * (give === 'coin' ? eff : eff * 0.5)); return get === 'coin' ? { give: 1, get: Math.floor(1 / r) } : { give: Math.ceil(r), get: 1 }; }
export function trade(S, p, give, get, times) { const r = rate(S, p, give, get), q = S.players[p].res; if (!r || times < 1 || q[give] < r.give * times) return false; q[give] -= r.give * times; q[get] += r.get * times; return true; }
export function income(S, p) {
  const o = Object.fromEntries(RES.map((r) => [r, 0])); for (const t of townsOf(S, p)) o.coin += (has(t, 'hall2') ? 1000 : 500) * (S.weekFx.id === 'market' ? 1.5 : 1);
  for (const m of Object.values(S.obj)) if (m.t === 'mine' && m.owner === p) o[m.res] += MINE_YIELD[m.res]; for (const h of heroesOf(S, p)) o.coin += relicSum(h, 'coin') + [0, 150, 350][kn(h, 'tallying')]; if (S.players[p].ai) o.coin = Math.round(o.coin * DIFFICULTY[S.opt.diff ?? 1].bonus); return o;
}

/* hero spells on the map */
export async function castWorld(S, h, id, target, io) {
  const sp = SPELLS[id]; if (!h.spells.includes(id) || h.oil < sp.oil) return 'Not enough oil.'; const spend = () => (h.oil -= sp.oil);
  if (id === 'farlantern') { spend(); scout(S, h.owner, h.x, h.y, 11 + h.craft); await io.fx({ t: 'refresh' }); return ''; }
  if (id === 'secondwind') { if (h.wind === S.day) return 'Only once each day.'; spend(); h.wind = S.day; h.mp += 500; return ''; }
  if (id === 'ferry') { if (h.boat) return 'You are already afloat.'; for (const [dx, dy] of N8) { const x = h.x + dx, y = h.y + dy; if (inb(S, x, y) && S.ter[ix(S, x, y)] === 0 && !S.oid[ix(S, x, y)] && !heroAt(S, x, y)) { spend(); putObj(S, { t: 'boat', x, y }); await io.fx({ t: 'refresh' }); return ''; } } return 'The hero must stand beside open water.'; }
  if (id === 'homeward') { if (h.boat) return 'Not while afloat.'; const t = townsOf(S, h.owner).filter((q) => !heroAt(S, q.x, q.y)).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0]; if (!t) return 'No friendly town stands empty.'; spend(); h.x = t.x; h.y = t.y; see(S, h); learn(S, h, t); await io.fx({ t: 'jump', hero: h }); return ''; }
  if (id === 'wickway') { if (h.boat) return 'Not while afloat.'; if (target == null) return 'pick'; const x = target % S.W, y = (target / S.W) | 0; if (!S.players[h.owner].seen[target] || S.deco[target] || S.oid[target] || !S.ter[target] || heroAt(S, x, y) || Math.hypot(x - h.x, y - h.y) > 9.5) return 'Choose explored, open ground within 9 tiles.'; spend(); h.x = x; h.y = y; h.mp = Math.max(0, h.mp - 300); see(S, h); await io.fx({ t: 'jump', hero: h }); return ''; }
  return 'That spell is for battle.';
}

/* time */
export async function endTurn(S, io) { // moves on to the next living player; returns true when a new day began
  let nd = false; do { S.turn++; if (S.turn >= S.players.length) { S.turn = 0; nd = true; await newDay(S, io); if (S.over) return nd; } } while (!S.players[S.turn].alive);
  return nd;
}
async function newDay(S, io) {
  S.day++; const nw = (S.day - 1) % 7 === 0; if (nw) newWeek(S);
  for (const p of S.players) if (p.alive) { const inc = income(S, p.i); for (const r of RES) p.res[r] += inc[r]; if (townsOf(S, p.i).length) p.noTown = 0; else p.noTown++; }
  for (const t of Object.values(S.towns)) t.did = false;
  for (const h of Object.values(S.heroes)) { if (h.owner < 0) continue; if (nw) delete h.blessed.stable; h.mp = maxMp(S, h); h.oil = Math.min(Math.max(h.oil, maxOil(h)), h.oil + 2 + kn(h, 'oilkeeping') * 3 + relicSum(h, 'oil')); see(S, h); }
  if ((S.day - 1) % 7 === 0 || S.day === 2) S.hist.push({ d: S.day, p: S.players.map((p) => strength(S, p.i)) }); await checkEnd(S, io);
}
export const strength = (S, p) => Math.round(sum(heroesOf(S, p).map((h) => armyPower(h.army) * (1 + (h.might + h.guard) * 0.04))) + sum(townsOf(S, p).map((t) => armyPower(t.gar))));
function newWeek(S) {
  const k = R(S), w = k.weighted(WEEKS.map((q) => [q, q.w])); S.weekFx = { id: w.id, name: w.name, text: w.text };
  if (w.id === 'unit') { const u = k.pick(Object.values(UNITS).filter((q) => q.f && q.tier < 6)); S.weekFx = { id: 'unit', u: u.id, name: 'the ' + u.name, text: `${u.plural} are half as numerous again in towns this week.` }; }
  for (const t of Object.values(S.towns)) { FUNITS[t.f].forEach((u, i) => (t.pool[i] += Math.round(growth(t, i) * (S.weekFx.u === u.id ? 1.5 : 1)))); if (t.owner < 0 && week(S) < 9) for (const s of t.gar) if (s) s.n = Math.ceil(s.n * 1.1); }
  for (const o of Object.values(S.obj)) { if (o.t === 'monster' && o.n < 400) { o.n = Math.max(o.n + (k.chance(0.3) ? 1 : 0), Math.round(o.n * 1.07)); delete o.asked; } if (o.t === 'dwelling' && o.owner >= 0) o.n += UNITS[o.u].grow; }
  for (const p of S.players) { if (p.pool.length > 1 && !p.pool[1].old) p.pool.pop(); refillPool(S, p); }
}
export async function checkEnd(S, io) {
  if (S.over) return; for (const p of S.players) if (p.alive && ((!townsOf(S, p.i).length && !heroesOf(S, p.i).length) || p.noTown > 7)) { p.alive = false; for (const h of heroesOf(S, p.i)) delete S.heroes[h.id]; for (const o of Object.values(S.obj)) if (o.owner === p.i) o.owner = -1; for (const t of townsOf(S, p.i)) t.owner = -1; await io.note({ kind: 'fallen', p }); await io.fx({ t: 'refresh' }); }
  const up = S.players.filter((p) => p.alive), hum = up.filter((p) => !p.ai), end = (p, why) => (S.over = { win: p, why });
  if (up.length === 1) return end(up[0].i, 'conquest'); if (!hum.length && S.players.some((p) => !p.ai)) return end(up[0].i, 'fallen');
  if (S.opt.goal === 'beacons') { const b = Object.values(S.obj).filter((o) => o.t === 'beacon'); if (b.length && b[0].owner >= 0 && b.every((o) => o.owner === b[0].owner)) end(b[0].owner, 'beacons'); }
  if (S.opt.goal === 'hoard') for (const p of up) if (p.res.coin >= 100000) return end(p.i, 'hoard');
  if (S.opt.goal === 'splinter') for (const h of Object.values(S.heroes)) if (h.relics.includes('sunshard') && h.owner >= 0) return end(h.owner, 'splinter');
}
export const save = (S) => JSON.stringify({ ...S, players: S.players.map((p) => ({ ...p, seen: p.seen.join('') })), ter: S.ter.join(''), deco: S.deco.join(''), road: S.road.join('') });
export function load(txt) { const S = JSON.parse(txt), un = (s) => Array.from(s, Number); S.ter = un(S.ter); S.deco = un(S.deco); S.road = un(S.road); for (const p of S.players) p.seen = un(p.seen); return S; }
