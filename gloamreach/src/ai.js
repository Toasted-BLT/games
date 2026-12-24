// Rival houses: spend, recruit, then send each hero after whatever is worth most for the distance.
import { UNITS, FUNITS, BUILDINGS, RES, RARE, FACTIONS } from './data.js';
import * as G from './game.js';
const ORDER = ['taproom', 'd2', 'd3', 'exchange', 'hall2', 'd4', 'walls', 'cistern', 'lamp1', 'd5', 'd6', 'lamp2', 'spyglass', 'lamp3', 'lamp4'];
const heroPow = (S, h) => G.armyPower(h.army) * (1 + (G.stat(h, 'might') + G.stat(h, 'guard')) * 0.045 + Math.min(1, h.oil / 40) * G.stat(h, 'craft') * 0.03);
const townPow = (S, t) => { const e = G.heroAt(S, t.x, t.y); return (G.armyPower(t.gar) + (e ? heroPow(S, e) : 0)) * (G.has(t, 'walls') ? 1.45 : 1.05) + (t.owner >= 0 && t.mil !== G.week(S) ? G.militia(S, t) * 14 : 0); };

function spend(S, p) {
  const pl = S.players[p], ts = G.townsOf(S, p);
  for (const t of ts) {
    const want = ORDER.filter((b) => !G.has(t, b)); const b = want.find((q) => G.buildState(S, t, q) === 'ok');
    const next = want.find((q) => !['needs', 'coast', 'built'].includes(G.buildState(S, t, q)));
    if (b && (b === next || pl.res.coin > 3500 || want.indexOf(b) - want.indexOf(next) < 2)) G.build(S, t, b);
    else if (next && G.has(t, 'exchange') && !t.did) { // swap spare goods for whatever is missing
      const c = BUILDINGS[t.f][next].cost; if (pl.res.coin >= (c.coin || 0) * 1.2) for (const r of RES.slice(1)) while ((c[r] || 0) > pl.res[r]) { const from = RES.slice(1).filter((q) => q !== r && pl.res[q] > (c[q] || 0) + 8)[0] || (pl.res.coin > (c.coin || 0) + 1500 ? 'coin' : null); if (!from || !G.trade(S, p, from, r, 1)) break; }
      if (G.buildState(S, t, next) === 'ok') G.build(S, t, next);
    }
  }
  const hs = G.heroesOf(S, p), cap = Math.min(5, 1 + ts.length + (G.week(S) > 1 ? 1 : 0)); if (hs.length < cap && pl.res.coin >= G.HERO_COST + (hs.length ? 1200 : 0)) { const t = ts.find((q) => G.has(q, 'taproom') && !G.heroAt(S, q.x, q.y)); if (t) G.hireHero(S, t, 0); }
  for (const t of ts) for (let i = 5; i >= 0; i--) if (t.pool[i] > 0 && G.has(t, 'd' + (i + 1))) { const u = FUNITS[t.f][i]; let n = G.maxHire(S, p, u, t.pool[i]); if (n > 0) G.hire(S, t, i, n); }
}
function tidy(S, h, t) { // take the best five troops from garrison and hero together
  const all = {}; for (const s of [...h.army, ...t.gar]) if (s) all[s.u] = (all[s.u] || 0) + s.n; const l = Object.entries(all).map(([u, n]) => ({ u, n })).sort((a, b) => b.n * UNITS[b.u].pow - a.n * UNITS[a.u].pow);
  const stay = []; if (S.day > 6) for (const x of l) if (UNITS[x.u].tier < 4 && x.n > 9) { const k = Math.floor(x.n * 0.3); x.n -= k; stay.push({ u: x.u, n: k }); }
  for (let i = 0; i < 5; i++) { h.army[i] = l[i] || null; t.gar[i] = null; } for (const x of [...l.slice(5), ...stay]) if (!G.addTroops(t.gar, x.u, x.n)) G.addTroops(h.army, x.u, x.n);
}
function objValue(S, h, o, mine) {
  const p = h.owner, r = S.players[p].res;
  switch (o.t) {
    case 'pile': return 380 + (r[o.res] < 6 ? 250 : 0); case 'chest': return 900; case 'camp': return 800; case 'flotsam': return 500; case 'relic': return o.r === 'sunshard' && S.opt.goal === 'splinter' ? 9000 : 1500;
    case 'mine': return o.owner === p ? 0 : o.res === 'coin' ? 3000 : o.res === 'timber' || o.res === 'stone' ? 1700 : 1300;
    case 'beacon': return o.owner === p ? 0 : S.opt.goal === 'beacons' ? 2600 : 250; case 'teller': return o.by.includes(h.id) ? 0 : 800;
    case 'shrine': return h.spells.includes(o.sp) ? 0 : 420; case 'mill': case 'wheel': return o.wk === G.week(S) ? 0 : 650; case 'oilspring': return h.oil < G.maxOil(h) * 0.3 ? 300 : 0;
    case 'vault': return !o.open && mine > (o.pow || 350) * 2.2 ? 1300 : 0; case 'dwelling': return (o.owner !== p ? 600 : 0) + Math.min(o.n * UNITS[o.u].cost, r.coin) * 0.5; case 'lookout': return S.players[p].seen[G.ix(S, o.x, o.y)] && o['l' + p] ? 0 : 150;
  }
  return o.t.startsWith('stone_') && !o.by.includes(h.id) ? 900 : 0;
}
function choose(S, h, claimed) {
  const pl = G.plan(S, h, { all: true, limit: 9000 }), mine = heroPow(S, h), best = { v: 0, to: -1 }, day = G.maxMp(S, h), at = (x, y) => pl.D[G.ix(S, x, y)];
  const add = (x, y, v, key) => { const d = at(x, y); if (!(d < Infinity) || v <= 0) return; let s = v / (0.35 + d / day); if (claimed.has(key)) s *= 0.12; if (s > best.v) { best.v = s; best.to = G.ix(S, x, y); best.key = key; } };
  const risk = (e) => mine / Math.max(1, e);
  for (const o of Object.values(S.obj)) {
    if (o.t === 'town' || o.t === 'boat') continue;
    if (o.t === 'monster') { const e = o.n * UNITS[o.u].pow, k = risk(e); if (k > 1.5) add(o.x, o.y, 260 + e * 1.1 + (k > 3 ? 150 : 0), o.id); continue; }
    const v = objValue(S, h, o, mine); if (!v) continue; const D = at(o.x, o.y); if (!(D < Infinity)) continue; // would the approach wake a guard we cannot beat?
    const prev = pl.P[G.ix(S, o.x, o.y)], g = G.guardAt(S, o.x, o.y) || (prev >= 0 && prev !== pl.s && G.guardAt(S, prev % S.W, (prev / S.W) | 0)); if (g && risk(g.n * UNITS[g.u].pow) < 1.5) continue; add(o.x, o.y, v, o.id);
  }
  for (const t of Object.values(S.towns)) {
    if (t.owner === h.owner) { const g = G.armyPower(t.gar); if (g > mine * 0.45 && !G.heroAt(S, t.x, t.y)) add(t.x, t.y, 250 + g * 2.4, 't' + t.id); const lv = [1, 2, 3, 4].some((l) => G.has(t, 'lamp' + l) && t.spells[l].some((s) => !h.spells.includes(s))); if (lv) add(t.x, t.y, 700, 't' + t.id); continue; }
    const k = risk(townPow(S, t)); const bold = t.owner < 0 ? 1 : Math.min(1, Math.max(0.05, (S.day - [21, 14, 10, 7][S.opt.diff ?? 1]) / 14)); if (k > 1.25) add(t.x, t.y, 6500 * bold, 't' + t.id);
  }
  for (const e of Object.values(S.heroes)) if (e.owner >= 0 && e.owner !== h.owner && !G.townAt(S, e.x, e.y)) { const k = risk(heroPow(S, e)); if (k > 1.25 && S.day > 5) add(e.x, e.y, 2200 + e.lvl * 150, 'h' + e.id); }
  // stay out of reach of stronger foes: go home if one is close
  const foe = Object.values(S.heroes).find((e) => e.owner >= 0 && e.owner !== h.owner && Math.hypot(e.x - h.x, e.y - h.y) < 7 && heroPow(S, e) > mine * 1.35);
  if (foe && best.v < 2500) { const t = G.townsOf(S, h.owner).filter((q) => !G.heroAt(S, q.x, q.y)).sort((a, b) => at(a.x, a.y) - at(b.x, b.y))[0]; if (t && at(t.x, t.y) < Infinity) return { pl, to: G.ix(S, t.x, t.y), key: 't' + t.id }; }
  return best.to >= 0 ? { pl, ...best } : null;
}
export async function aiTurn(S, p, io) {
  if (!G.heroesOf(S, p).length) { const t = G.townsOf(S, p).find((q) => !G.heroAt(S, q.x, q.y)); if (t && S.players[p].res.coin >= G.HERO_COST) G.hireHero(S, t, 0); else if (t && G.armyPower(t.gar) > 300) return; }
  spend(S, p); const claimed = new Set();
  const aio = { ...io, choose: async (q) => (q.kind === 'dwelling' ? (aiDwell(S, q), 0) : q.kind === 'meet' ? (swap(q.a, q.b), 0) : q.kind === 'chest' ? (S.players[p].res.coin < 6000 ? 0 : 1) : q.kind === 'runaway' ? (UNITS[q.mon.u].pow * q.mon.n > 60 ? 0 : 1) : 0) };
  for (const h of G.heroesOf(S, p).sort((a, b) => heroPow(S, b) - heroPow(S, a))) {
    for (let k = 0; k < 14 && h.owner === p && S.heroes[h.id] && !S.over; k++) {
      const t = G.townAt(S, h.x, h.y); if (t && t.owner === p) { tidy(S, h, t); for (const s of G.learn(S, h, t)) void s; }
      const c = choose(S, h, claimed); if (!c) break; claimed.add(c.key); const path = G.route(c.pl, c.to); if (!path) break; const mp = h.mp, x = h.x, y = h.y; await G.walk(S, h, path, aio); if (h.mp === mp && x === h.x && y === h.y) break; if (h.mp < 70) break;
    }
    if (S.over) return;
  }
  spend(S, p);
}
const swap = (a, b) => { const [s, w] = G.armyPower(a.army) >= G.armyPower(b.army) ? [a, b] : [b, a]; for (let i = 0; i < 5; i++) { const x = w.army[i]; if (x && w.army.filter(Boolean).length > 1 && G.addTroops(s.army, x.u, x.n)) w.army[i] = null; } };
function aiDwell(S, { hero, obj }) { const u = UNITS[obj.u], n = G.maxHire(S, hero.owner, u, obj.n); if (n > 0 && G.addTroops(hero.army, u.id, n)) { G.pay(S.players[hero.owner].res, G.unitCost(S, u, n)); obj.n -= n; } }
void RARE; void FACTIONS;
