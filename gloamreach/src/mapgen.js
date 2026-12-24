// Builds a map from a seed: zones around towns, sea and islands, roads, mines, guards and curiosities.
import { FACTIONS, UNITS, RELICS, SPELLS, SIZES, RARE, DIFFICULTY } from './data.js';
import { rngFrom, fbm, noise, Heap, clamp } from './util.js';
export const N8 = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];

export function generate(opt, houses) {
  const W = SIZES[opt.size] || opt.size, H = W, N = W * H, R0 = { rng: opt.seed | 0 }, R = rngFrom(R0), sd = opt.seed % 9973;
  const ix = (x, y) => y * W + x, inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const ter = Array(N).fill(1), deco = Array(N).fill(0), road = Array(N).fill(0), oid = Array(N).fill(0), zone = Array(N).fill(0), obj = {}; let nid = 1;
  const np = houses.length, nz = np + opt.neutral;
  // town sites: spread as far apart as possible
  const m = 6; let sites = [], bestS = -1;
  for (let t = 0; t < 400; t++) {
    const c = []; for (let i = 0; i < nz; i++) c.push([R.i(m, W - 1 - m), R.i(m + 1, H - 1 - m)]);
    let mn = 1e9; for (let i = 0; i < nz; i++) for (let j = i + 1; j < nz; j++) mn = Math.min(mn, Math.hypot(c[i][0] - c[j][0], c[i][1] - c[j][1]) * (i < np && j < np ? 0.75 : 1));
    if (mn > bestS) { bestS = mn; sites = c; }
  }
  // extra wild zones with no town
  const wild = []; for (let k = 0; k < Math.round(N / 520); k++) wild.push([R.i(3, W - 4), R.i(3, H - 4), R.pick([3, 5, 6, 5, 2, 4])]);
  const pool = R.shuffle([1, 2, 3, 4, 5, 6]), fk = Object.keys(FACTIONS);
  const zt = sites.map((_, i) => (i < np ? FACTIONS[houses[i]].terrain : pool[i % 6]));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const wx = x + (fbm(x / 7, y / 7, sd) - 0.5) * 9, wy = y + (fbm(x / 7, y / 7, sd + 50) - 0.5) * 9; let b = 1e9, z = 0;
    sites.forEach((s, i) => { const d = Math.hypot(wx - s[0], wy - s[1]) * (i < np ? 0.85 : 1); if (d < b) { b = d; z = i; } });
    let tt = zt[z]; for (const w of wild) if (Math.hypot(wx - w[0], wy - w[1]) * 1.6 < b) { tt = w[2]; }
    const i = ix(x, y); zone[i] = z; ter[i] = tt;
    const edge = Math.min(x, y, W - 1 - x, H - 1 - y), nearT = Math.min(...sites.map((s) => Math.hypot(x - s[0], y - s[1])));
    const sea = fbm(x / 10 + 90, y / 10, sd + 200) + (edge < 5 ? (5 - edge) * 0.045 : 0);
    if (sea > 0.78 - opt.sea * 0.26 && nearT > 6) ter[i] = 0;
    else if (nearT > 4) {
      const mt = fbm(x / 6, y / 6 + 40, sd + 300), fo = fbm(x / 4.5 + 20, y / 4.5, sd + 400);
      if (mt > 0.615) deco[i] = 2; else if (fo > 0.575) deco[i] = 1; else if (nearT > 5 && R.chance(0.035)) deco[i] = 1;
    }
  }
  // roads: join all towns, cutting through whatever is in the way
  const carve = (a, b) => {
    const D = new Float64Array(N).fill(1e9), P = new Int32Array(N).fill(-1), q = new Heap(), s = ix(...a), g = ix(...b); D[s] = 0; q.push(0, s);
    while (q.size) {
      const [d, i] = q.pop(); if (i === g) break; if (d > D[i]) continue; const x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of N8) {
        const X = x + dx, Y = y + dy; if (X < 1 || Y < 1 || X > W - 2 || Y > H - 2) continue; const j = ix(X, Y);
        const c = (ter[j] === 0 ? 9 : deco[j] === 2 ? 5 : deco[j] ? 2.5 : 1) * (road[j] ? 0.35 : 0.7 + noise(X / 2, Y / 2, sd + 9) * 0.9) * (dx && dy ? 1.41 : 1);
        if (d + c < D[j]) { D[j] = d + c; P[j] = i; q.push(d + c, j); }
      }
    }
    for (let i = g; i !== -1; i = P[i]) { road[i] = 1; deco[i] = 0; if (ter[i] === 0) ter[i] = zt[zone[i]]; const x = i % W, y = (i / W) | 0; for (const [dx, dy] of N8) if (inb(x + dx, y + dy) && R.chance(0.45)) deco[ix(x + dx, y + dy)] = 0; }
  };
  const gates = sites.map(([x, y]) => [x, y + 1]), inT = [0], out = gates.map((_, i) => i).slice(1), edges = [];
  while (out.length) { let b = null; for (const i of inT) for (const j of out) { const d = Math.hypot(gates[i][0] - gates[j][0], gates[i][1] - gates[j][1]); if (!b || d < b[0]) b = [d, i, j]; } edges.push([b[1], b[2]]); inT.push(b[2]); out.splice(out.indexOf(b[2]), 1); }
  for (let i = 0; i < nz; i++) for (let j = i + 1; j < nz; j++) if (!edges.some((e) => e.includes(i) && e.includes(j)) && R.chance(0.28)) edges.push([i, j]);
  for (const [i, j] of edges) carve(gates[i], gates[j]);
  // town plots
  const put = (t, x, y, x2 = {}) => { const o = { id: nid++, t, x, y, ...x2 }; obj[o.id] = o; oid[ix(x, y)] = o.id; return o; };
  const names = {}, towns = sites.map(([x, y], i) => {
    for (let dy = -2; dy <= 3; dy++) for (let dx = -2; dx <= 2; dx++) { const j = ix(x + dx, y + dy); deco[j] = 0; if (ter[j] === 0) ter[j] = zt[i]; }
    const f = i < np ? houses[i] : R.pick(fk); names[f] ||= R.shuffle(FACTIONS[f].towns);
    const o = put('town', x, y, { f, name: names[f].pop() || 'Farlight ' + i, owner: i < np ? i : -1 }); road[ix(x, y)] = 1;
    for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0]]) { deco[ix(x + dx, y + dy)] = 3; road[ix(x + dx, y + dy)] = 0; }
    return o;
  });
  // rivers: from high ground to the sea or the map's edge, with a bridge wherever a road crosses and every few steps besides
  for (let k = 0; k < Math.round(N / 620); k++) {
    let s = -1; for (let t = 0; t < 60 && s < 0; t++) { const i = R.i(0, N - 1), x = i % W, y = (i / W) | 0; if (deco[i] === 2 && Math.min(...sites.map((q) => Math.hypot(x - q[0], y - q[1]))) > 7) s = i; } if (s < 0) break;
    const D = new Float64Array(N).fill(1e9), P = new Int32Array(N).fill(-1), q = new Heap(); D[s] = 0; q.push(0, s); let g = -1;
    while (q.size) { const [d, i] = q.pop(); if (d > D[i]) continue; const x = i % W, y = (i / W) | 0; if (i !== s && (ter[i] === 0 || x === 0 || y === 0 || x === W - 1 || y === H - 1)) { g = i; break; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (!inb(X, Y)) continue; const j = ix(X, Y); if (oid[j] || deco[j] === 3 || Math.min(...sites.map((u) => Math.hypot(X - u[0], Y - u[1]))) < 6) continue; if (road[j] && road[i]) continue; const c = 0.4 + noise(X / 1.8, Y / 1.8, sd + 700 + k) * 3 + (road[j] ? 2 : 0); if (d + c < D[j]) { D[j] = d + c; P[j] = i; q.push(d + c, j); } } }
    if (g < 0) continue; const run = []; for (let i = g; i !== -1; i = P[i]) run.push(i); if (run.length < 6) continue; let since = 0;
    run.forEach((i, n) => { if (road[i]) { since = 0; return; } const a = run[n - 1], b = run[n + 1], straight = a !== undefined && b !== undefined && Math.abs(a - b) === 2 * Math.abs(a - i); if (++since > 5 && straight && ter[i] !== 0) { road[i] = 1; deco[i] = 0; since = 0; const v = Math.abs(a - i) === 1 ? W : 1; for (const j of [i - v, i + v]) if (j >= 0 && j < N && deco[j] !== 3) { deco[j] = 0; if (ter[j] === 0) ter[j] = ter[i]; } } else { ter[i] = 0; deco[i] = 0; } });
  }
  // keep only land that can be reached on foot, or real islands
  const comp = new Int32Array(N).fill(-1), size = [];
  const label = () => {
    comp.fill(-1); size.length = 0;
    for (let s = 0; s < N; s++) {
      if (comp[s] !== -1 || deco[s] || (oid[s] && obj[oid[s]].t !== 'town')) continue; const w = ter[s] === 0, q = [s], c = size.length; comp[s] = c; let n = 0;
      while (q.length) { const i = q.pop(); n++; const x = i % W, y = (i / W) | 0; for (const [dx, dy] of N8) if (inb(x + dx, y + dy)) { const j = ix(x + dx, y + dy); if (comp[j] === -1 && !deco[j] && (ter[j] === 0) === w && !(oid[j] && obj[oid[j]].t !== 'town')) { comp[j] = c; q.push(j); } } }
      size.push({ n, w });
    }
  };
  label(); const main = comp[ix(...gates[0])]; let bigSea = -1;
  size.forEach((s, c) => { if (s.w && s.n > 25 && (bigSea < 0 || s.n > size[bigSea].n)) bigSea = c; });
  const touches = (c) => { for (let i = 0; i < N; i++) if (comp[i] === c) { const x = i % W, y = (i / W) | 0; for (const [dx, dy] of N8) if (inb(x + dx, y + dy) && comp[ix(x + dx, y + dy)] === bigSea) return true; } return false; };
  const isles = []; size.forEach((s, c) => { if (s.w || c === main) return; if (s.n >= 5 && bigSea >= 0 && touches(c)) isles.push(c); else for (let i = 0; i < N; i++) if (comp[i] === c) deco[i] = 1; });
  const isMain = (i) => comp[i] === main;
  const free = (i) => !deco[i] && !oid[i] && !road[i];
  const canBlock = (i) => { // blocking this tile must not cut its surroundings in two
    const x = i % W, y = (i / W) | 0, ring = N8.map(([dx, dy]) => inb(x + dx, y + dy) && !deco[ix(x + dx, y + dy)] && (ter[ix(x + dx, y + dy)] === 0) === (ter[i] === 0) && !(oid[ix(x + dx, y + dy)] && obj[oid[ix(x + dx, y + dy)]].t !== 'monster'));
    const n = ring.filter(Boolean).length; if (!n) return false; if (n === 8) return true; let runs = 0; for (let k = 0; k < 8; k++) if (ring[k] && !ring[(k + 7) % 8]) runs++; return runs === 1;
  };
  // walking distance from each town
  const dist = towns.map((t) => { const D = new Int32Array(N).fill(9999), q = [ix(t.x, t.y)]; D[q[0]] = 0; for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i / W) | 0; for (const [dx, dy] of N8) if (inb(x + dx, y + dy)) { const j = ix(x + dx, y + dy); if (D[j] === 9999 && !deco[j] && ter[j]) { D[j] = D[i] + 1; q.push(j); } } } return D; });
  const homeD = (i) => Math.min(...dist.slice(0, np).map((d) => d[i]));
  const gmul = DIFFICULTY[opt.diff ?? 1].guard, kinds = Object.values(UNITS);
  const monster = (x, y, pow, x2) => {
    pow *= gmul * (0.85 + R.f() * 0.3); const c = kinds.filter((u) => pow / u.pow >= 2.6 && pow / u.pow <= 60 || (u.tier === 6 && pow / u.pow >= 1 && pow / u.pow < 9)), u = R.weighted((c.length ? c : [UNITS.gloamling]).map((k) => [k, k.f ? 1 : 2.2]));
    return put('monster', x, y, { u: u.id, n: Math.max(1, Math.round(pow / u.pow)), mood: R.i(0, 3), ...x2 });
  };
  const place = (t, x2, { z = null, lo = 0, hi = 999, guard = 0, isle = null, tries = 260, water = false } = {}) => {
    const c = []; for (let i = 0; i < N; i++) { if (!free(i)) continue; if (water ? comp[i] !== bigSea : isle !== null ? comp[i] !== isle : !isMain(i)) continue; if (z !== null && zone[i] !== z) continue; if (isle === null && !water) { const d = z !== null ? dist[z][i] : homeD(i); if (d < lo || d > hi) continue; } const y = (i / W) | 0, x = i % W; if (x < 1 || y < 1 || x > W - 2 || y > H - 2) continue; c.push(i); }
    for (let k = 0; k < tries && c.length; k++) {
      const i = R.pick(c), x = i % W, y = (i / W) | 0; if (!canBlock(i)) continue;
      if (N8.some(([dx, dy]) => { const o = oid[ix(x + dx, y + dy)]; return o && (guard || ['monster', 'town'].includes(obj[o].t) || !['pile', 'chest'].includes(obj[o].t)); })) continue;
      if (guard) {
        const g = N8.map(([dx, dy]) => [x + dx, y + dy]).filter(([X, Y]) => { const j = ix(X, Y); return free(j) && ter[j] && (isle === null || comp[j] === isle); }).sort((a, b) => (isle === null ? homeD(ix(...a)) - homeD(ix(...b)) : 0) || b[1] - a[1]);
        if (!g.length) continue; const o = put(t, x, y, x2); monster(g[0][0], g[0][1], guard); return o;
      }
      return put(t, x, y, x2);
    }
    return null;
  };
  const rel = (rank) => { const p = Object.values(RELICS).filter((r) => r.rank === rank && !used.has(r.id)); const r = R.pick(p.length ? p : Object.values(RELICS).filter((q) => q.rank === rank)); used.add(r.id); return r.id; }; const used = new Set();
  const spell = (lv) => R.pick(Object.values(SPELLS).filter((s) => s.lv === lv)).id;
  const pile = (o) => place('pile', { res: R.pick(['timber', 'stone', 'timber', 'stone', ...RARE]), amt: R.i(3, 7) }, o);
  // home zones are equal in what they offer; neutral zones are richer and better guarded
  for (let z = 0; z < nz; z++) {
    const home = z < np, own = home ? FACTIONS[houses[z]].rare : null, D = home ? {} : { z };
    if (home) {
      place('mine', { res: 'timber', owner: -1 }, { z, lo: 3, hi: 9, guard: 55 }) || place('mine', { res: 'timber', owner: -1 }, { z, lo: 2, hi: 30 });
      place('mine', { res: 'stone', owner: -1 }, { z, lo: 3, hi: 9, guard: 70 }) || place('mine', { res: 'stone', owner: -1 }, { z, lo: 2, hi: 30 });
      place('mine', { res: own, owner: -1 }, { z, lo: 7, hi: 18, guard: 230 }) || place('mine', { res: own, owner: -1 }, { z, lo: 3 });
      place('mine', { res: 'coin', owner: -1 }, { z, lo: 9, hi: 26, guard: 560 });
      for (let k = 0; k < 3; k++) pile({ z, lo: 3, hi: 9 });
      place('chest', { tier: R.i(0, 1) }, { z, lo: 3, hi: 10 }); place('camp', {}, { z, lo: 4, hi: 12, guard: 60 }); place('oilspring', {}, { z, lo: 4, hi: 14 });
      place('stone_' + R.pick(['might', 'guard', 'craft', 'lore']), { by: [] }, { z, lo: 4, hi: 16, guard: 110 });
      place('dwelling', { u: R.pick(kinds.filter((u) => u.f === houses[z] && u.tier < 3)).id, n: 0, owner: -1 }, { z, lo: 5, hi: 18, guard: 120 });
      place('shrine', { sp: spell(1), lv: 1 }, { z, lo: 4, hi: 16 });
      place(R.pick(['mill', 'wheel']), {}, { z, lo: 5, hi: 18 });
    } else {
      place('mine', { res: 'coin', owner: -1 }, { ...D, guard: 900 }); place('mine', { res: RARE[z % 4], owner: -1 }, { ...D, guard: 420 }); place('mine', { res: RARE[(z + 2) % 4], owner: -1 }, { ...D, guard: 420 });
      place('relic', { r: rel(2) }, { ...D, guard: 520 }); place('dwelling', { u: R.pick(kinds.filter((u) => u.tier === 4 || u.tier === 5)).id, n: 0, owner: -1 }, { ...D, guard: 800 });
    }
  }
  const spare = RARE.filter((r) => !houses.slice(0, np).some((f) => FACTIONS[f].rare === r)); for (const r of spare) place('mine', { res: r, owner: -1 }, { lo: 10, guard: 380 });
  const k = N / 1600, many = (n, fn) => { for (let i = 0; i < Math.round(n * k); i++) fn(i); };
  many(7, () => pile({ lo: 6 })); many(3, () => pile({ lo: 9, guard: 90 })); many(5, () => place('chest', { tier: R.i(0, 2) }, { lo: 7 })); many(2, () => place('chest', { tier: 2 }, { lo: 9, guard: 200 }));
  many(2, () => place('camp', {}, { lo: 8 })); many(1.4, () => place('relic', { r: rel(1) }, { lo: 8, guard: 170 })); many(0.8, () => place('relic', { r: rel(2) }, { lo: 11, guard: 420 })); many(0.45, () => place('relic', { r: rel(3) }, { lo: 12, guard: 1300 }));
  many(1.2, () => place('vault', { pow: R.i(3, 9) * 100, open: false }, { lo: 8 }));
  many(1.2, () => place('stone_' + R.pick(['might', 'guard', 'craft', 'lore']), { by: [] }, { lo: 8, guard: 170 })); many(0.8, () => place('teller', { by: [] }, { lo: 6 })); many(0.6, () => place('shrine', { sp: spell(2), lv: 2 }, { lo: 8, guard: 150 })); many(0.45, () => place('shrine', { sp: spell(3), lv: 3 }, { lo: 11, guard: 420 }));
  many(0.7, () => place('bonfire', {}, { lo: 6 })); many(0.6, () => place('harestone', {}, { lo: 6 })); many(0.5, () => place('oilspring', {}, { lo: 9 })); many(0.6, () => place('lookout', {}, { lo: 7 })); many(0.5, () => place(R.pick(['mill', 'wheel']), {}, { lo: 8 })); many(0.6, () => place('sign', { n: R.i(0, 9) }, { lo: 5 })); many(0.5, () => place('stables', {}, { lo: 7 }));
  many(4, () => { // sentries on open road and in passes
    const c = []; for (let i = 0; i < N; i++) if (isMain(i) && road[i] && !oid[i] && homeD(i) > 9) c.push(i); if (!c.length) return; const i = R.pick(c), x = i % W, y = (i / W) | 0; if (N8.some(([a, b]) => inb(x + a, y + b) && oid[ix(x + a, y + b)])) return; monster(x, y, 110 + homeD(i) * 13);
  });
  if (N > 2000) { const a = place('waygate', {}, { lo: 7 }), b = place('waygate', {}, { lo: 12 }); if (a && b) { a.to = b.id; b.to = a.id; } else for (const o of [a, b]) if (o) { delete obj[o.id]; oid[ix(o.x, o.y)] = 0; } }
  const nb = opt.goal === 'beacons' ? (W > 60 ? 6 : W > 45 ? 5 : 3) : Math.round(k * 0.9); for (let i = 0; i < nb; i++) place('beacon', { owner: -1 }, { lo: 9, guard: 380 }) || place('beacon', { owner: -1 }, { lo: 4 });
  if (opt.goal === 'splinter') { const mid = Array.from({ length: N }, (_, i) => i).filter((i) => isMain(i) && free(i) && canBlock(i) && homeD(i) > 11).sort((a, b) => Math.max(...dist.slice(0, np).map((d) => d[a])) - Math.max(...dist.slice(0, np).map((d) => d[b])))[0]; if (mid !== undefined) { const x = mid % W, y = (mid / W) | 0; put('relic', x, y, { r: 'sunshard' }); let g = 0; for (const [dx, dy] of N8) { const j = ix(x + dx, y + dy); if (g < 2 && free(j) && ter[j]) { put('monster', x + dx, y + dy, { u: g ? 'cairn' : 'hush', n: Math.round((g ? 22 : 8) * gmul), mood: 0 }); g++; } } } }
  // islands and the sea
  for (const c of isles) { const n = size[c].n; place('chest', { tier: 2 }, { isle: c }); if (n > 9) { place('relic', { r: rel(R.i(1, 2)) }, { isle: c, guard: n > 14 ? 330 : 0 }); pile({ isle: c }); } if (n > 22) { place('mine', { res: R.pick(['coin', ...RARE]), owner: -1 }, { isle: c, guard: 400 }); place('stone_' + R.pick(['might', 'guard', 'craft', 'lore']), { by: [] }, { isle: c }); } }
  if (bigSea >= 0) {
    const n = size[bigSea].n; for (let i = 0; i < Math.round(n / 45); i++) place(R.pick(['flotsam', 'flotsam', 'wreck']), { open: false }, { water: true });
    for (let b = 0; b < Math.max(1, Math.round(n / 170)); b++) { const c = []; for (let i = 0; i < N; i++) if (comp[i] === bigSea && !oid[i]) { const x = i % W, y = (i / W) | 0; if (N8.some(([dx, dy]) => inb(x + dx, y + dy) && isMain(ix(x + dx, y + dy)) && !oid[ix(x + dx, y + dy)])) c.push(i); } if (c.length) { const i = R.pick(c); put('boat', i % W, (i / W) | 0, {}); } }
  }
  return { W, H, ter, deco, road, oid, obj, nid, rng: R0.rng };
}
