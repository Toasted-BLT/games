// Battle rules on a hex field. No graphics here: act() changes the state and returns a list of events to play back.
import { UNITS, SPELLS, KNACKS } from './data.js';
import { rngFrom, clamp } from './util.js';
export const BW = 11, BH = 9, WALLC = 7, GATER = 4;
export const hid = (c, r) => r * BW + c;
export const hc = (h) => h % BW, hr = (h) => Math.floor(h / BW);
const inb = (c, r) => c >= 0 && r >= 0 && c < BW && r < BH;
const DIRS = [[[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]], [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]]];
export function neigh(h) {
  const c = hc(h), r = hr(h), o = [];
  for (const [dc, dr] of DIRS[r & 1]) if (inb(c + dc, r + dr)) o.push(hid(c + dc, r + dr));
  return o;
}
const cube = (h) => { const r = hr(h), q = hc(h) - ((r - (r & 1)) >> 1); return [q, r, -q - r]; };
export const hdist = (a, b) => { const A = cube(a), B = cube(b); return Math.max(Math.abs(A[0] - B[0]), Math.abs(A[1] - B[1]), Math.abs(A[2] - B[2])); };
function beyond(a, b) { // the hex directly behind b as seen from a (adjacent or distant)
  const A = cube(a), B = cube(b), d = hdist(a, b) || 1;
  const t = [B[0] + (B[0] - A[0]) / d, B[1] + (B[1] - A[1]) / d];
  let best = -1, bd = 9;
  for (const n of neigh(b)) { const N = cube(n), e = Math.abs(N[0] - t[0]) + Math.abs(N[1] - t[1]); if (e < bd && hdist(a, n) > d) { bd = e; best = n; } }
  return best;
}

// side = { name, player, color, hero: {might,guard,craft,lore,oil,knacks,spells,heart,luck,...}|null, army:[{u,n}|null x5] }
export function createBattle({ sides, terrain = 1, seed = 1, siege = null }) {
  const B = { v: 1, sides, terrain, rng: seed | 0, siege, round: 0, stacks: [], obst: [], done: null, cast: [false, false], xp: [0, 0], lost: [{}, {}], cur: -1, log: [] };
  const R = rngFrom(B);
  const rows = { 1: [4], 2: [2, 6], 3: [1, 4, 7], 4: [1, 3, 5, 7], 5: [0, 2, 4, 6, 8] };
  sides.forEach((s, side) => {
    const a = s.army.map((x, slot) => x && x.n > 0 ? { ...x, slot } : null).filter(Boolean);
    a.forEach((x, i) => {
      const u = UNITS[x.u], c = side ? (siege ? BW - 1 : BW - 1) : 0;
      B.stacks.push({ id: B.stacks.length, side, slot: x.slot, u: x.u, n: x.n, n0: x.n, hp: u.hp, h: hid(c, rows[a.length][i]), shots: u.shots, ret: 1, st: {}, acted: false, waited: false, def: false });
    });
  });
  if (siege) { B.walls = Array(BH).fill(siege.walls ? 2 : 0); }
  else {
    const n = R.i(4, 8);
    for (let k = 0; k < 60 && B.obst.length < n; k++) {
      const h = hid(R.i(2, BW - 3), R.i(0, BH - 1));
      if (!B.obst.includes(h)) { B.obst.push(h); if (!connected(B)) B.obst.pop(); }
    }
  }
  const ev = []; newRound(B, ev); B.opening = ev;
  return B;
}
function connected(B) {
  const seen = new Set([hid(0, 0)]), q = [hid(0, 0)];
  while (q.length) for (const n of neigh(q.pop())) if (!seen.has(n) && !B.obst.includes(n)) { seen.add(n); q.push(n); }
  return seen.size === BW * BH - B.obst.length;
}
export const alive = (B, side) => B.stacks.filter((s) => s.n > 0 && (side === undefined || s.side === side));
export const at = (B, h) => B.stacks.find((s) => s.n > 0 && s.h === h);
const U = (s) => UNITS[s.u], has = (s, a) => U(s).ab.includes(a);
export const knack = (hero, k) => (hero && hero.knacks && hero.knacks[k]) || 0;
export const speed = (B, s) => {
  if (s.st.root) return 0;
  let v = U(s).spd; if (s.st.quick) v += 3; if (s.st.mire) v = Math.max(1, Math.floor(v / 2)); return v;
};
const prio = (B, s) => { let v = U(s).spd; if (s.st.quick) v += 3; if (s.st.mire) v = v / 2; return v + (s.side === (B.round & 1 ? 0 : 1) ? 0.1 : 0) - s.slot * 0.01; };
export function heart(B, s) {
  const h = B.sides[s.side]; let v = h.heart || 0;
  if (B.stacks.some((e) => e.n > 0 && e.side !== s.side && has(e, 'dread'))) v--;
  return clamp(v, -3, 3);
}
export function order(B) {
  const a = alive(B).filter((s) => !s.acted);
  return a.filter((s) => !s.waited).sort((x, y) => prio(B, y) - prio(B, x)).concat(a.filter((s) => s.waited).sort((x, y) => prio(B, x) - prio(B, y)));
}
export const active = (B) => B.stacks[B.cur];
export const canShoot = (B, s) => has(s, 'shoot') && s.shots > 0 && !neigh(s.h).some((h) => { const e = at(B, h); return e && e.side !== s.side; });
const wallAt = (B, h) => B.walls && hc(h) === WALLC && B.walls[hr(h)] > 0;
export function passable(B, s, h) {
  if (B.obst.includes(h)) return false;
  if (wallAt(B, h) && !(s.side === 1 && hr(h) === GATER)) return false;
  return true;
}
export function reach(B, s) { // hex -> { d, from }
  const fly = has(s, 'fly'), v = speed(B, s), M = new Map([[s.h, { d: 0, from: -1 }]]), q = [s.h];
  while (q.length) {
    const h = q.shift(), d = M.get(h).d; if (d >= v) continue;
    for (const n of neigh(h)) {
      if (M.has(n)) continue;
      const o = at(B, n), ok = passable(B, s, n) && !(o && o !== s);
      if (!ok && !fly) continue;
      M.set(n, { d: d + 1, from: h, no: !ok }); q.push(n);
    }
  }
  for (const [k, x] of M) if (x.no) M.set(k, { ...x, stop: false });
  return M;
}
export const canStop = (M, h) => M.has(h) && !M.get(h).no;
export function pathTo(M, h) { const p = []; while (h !== -1) { p.unshift(h); h = M.get(h).from; } return p; }
const heroOf = (B, s) => B.sides[s.side].hero;

export function damage(B, a, d, { ranged = false, run = 0, luck = false, roll = null, from = a.h } = {}) {
  const A = U(a), D = U(d), ha = heroOf(B, a), hd = heroOf(B, d);
  let lo = A.lo, hi = A.hi; if (a.st.true) lo = hi; else if (a.st.dim) hi = lo;
  const per = roll === null ? (lo + hi) / 2 : roll === 'lo' ? lo : roll === 'hi' ? hi : lo + (hi - lo) * roll;
  let atk = A.atk + (ha ? ha.might : 0) + (a.st.fury ? 6 : 0) - (a.st.poison ? 3 : 0);
  let def = D.def + (hd ? hd.guard : 0) + (d.st.shellskin ? 5 : 0) + (d.def ? 2 + Math.floor(D.def * 0.2) : 0);
  const x = atk - def; let m = x >= 0 ? 1 + Math.min(x, 30) * 0.08 : Math.max(0.3, 1 + x * 0.04);
  if (ranged) {
    m *= 1 + knack(ha, 'bowcraft') * 0.15; if (has(d, 'shell')) m *= 0.5; if (d.st.still) m *= 0.25;
    if (B.walls && a.side === 0 && hc(d.h) > WALLC && B.walls[hr(d.h)] > 0) m *= 0.5;
  } else {
    m *= 1 + knack(ha, 'brawling') * 0.1; if (has(a, 'shoot')) m *= 0.5;
    if (has(a, 'charge')) m *= 1 + run * 0.07;
  }
  const bw = knack(hd, 'bulwark'); if (bw) m *= bw > 1 ? 0.85 : 0.92;
  if (luck) m *= 1.75;
  return Math.max(1, Math.round(a.n * per * m));
}
export const killsFor = (d, dmg) => { const tot = (d.n - 1) * U(d).hp + d.hp; return dmg >= tot ? d.n : d.n - Math.ceil((tot - dmg) / U(d).hp); };
export function preview(B, a, d, o = {}) {
  const lo = damage(B, a, d, { ...o, roll: 'lo' }), hi = damage(B, a, d, { ...o, roll: 'hi' });
  const t = has(a, 'twice') && !o.ranged ? 2 : 1; return { lo: lo * t, hi: hi * t, klo: killsFor(d, lo * t), khi: killsFor(d, hi * t) };
}
function hurt(B, d, dmg, ev, info) {
  const k = Math.min(d.n, killsFor(d, dmg)), tot = (d.n - 1) * U(d).hp + d.hp, left = Math.max(0, tot - dmg);
  d.n -= k; d.hp = d.n ? left - (d.n - 1) * U(d).hp : 0;
  if (d.st.blind && !info.keep) delete d.st.blind;
  B.xp[1 - d.side] += k * U(d).hp; B.lost[d.side][d.u] = (B.lost[d.side][d.u] || 0) + k;
  ev.push({ t: 'hit', to: d.id, dmg, kills: k, left: d.n, ...info });
  if (d.n <= 0) ev.push({ t: 'die', id: d.id });
  return Math.min(dmg, tot);
}
function strike(B, a, d, ev, o) {
  if (a.n <= 0 || d.n <= 0) return;
  const R = rngFrom(B), L = B.sides[a.side].luck || 0, luck = L > 0 && R.chance(L / 16);
  ev.push({ t: o.ranged ? 'shoot' : 'strike', id: a.id, to: d.id, luck, ret: !!o.ret });
  const targets = [d];
  if (!o.ranged && has(a, 'sweep') && !o.ret) for (const n of neigh(a.h)) { const e = at(B, n); if (e && e.side !== a.side && e !== d) targets.push(e); }
  if ((o.ranged && has(a, 'pierce')) || (!o.ranged && has(a, 'breath') && !o.ret)) { const b = beyond(a.h, d.h), e = b >= 0 && at(B, b); if (e && e !== a && (o.ranged ? e.side !== a.side : true)) targets.push(e); }
  let got = 0;
  for (const e of targets) got += hurt(B, e, damage(B, a, e, { ...o, luck, roll: R.f() }), ev, { by: a.id, ranged: !!o.ranged });
  if (has(a, 'drain') && got) heal(B, a, Math.round(got * 0.5), ev, true);
  if (has(d, 'prickle') && !o.ranged && a.n > 0) hurt(B, a, Math.max(1, Math.round(got * 0.2)), ev, { by: d.id, prickle: true });
  if (d.n > 0) {
    const put = (k, r) => { if (!d.st[k]) { d.st[k] = r; ev.push({ t: 'status', id: d.id, st: k, on: true }); } };
    if (has(a, 'burn') && !o.ret) put('burn', 2);
    if (has(a, 'poison') && o.ranged) put('poison', 2);
    if (has(a, 'snare') && !o.ret) put('root', 1);
    if (has(a, 'dazzle') && !o.ret && R.chance(0.25)) put('blind', 1);
  }
}
function heal(B, s, amt, ev, raise) {
  const u = U(s), cap = (raise ? s.n0 : s.n) * u.hp, tot = (s.n - 1) * u.hp + s.hp, now = Math.min(Math.max(cap, tot), tot + amt), n0 = s.n;
  s.n = Math.ceil(now / u.hp); s.hp = now - (s.n - 1) * u.hp;
  if (now > tot) ev.push({ t: 'heal', id: s.id, amt: now - tot, up: s.n - n0, n: s.n });
}
function check(B, ev) {
  if (B.done) return true;
  const a = alive(B, 0).length, d = alive(B, 1).length;
  if (a && d) return false;
  B.done = { win: a ? 0 : 1, how: 'rout' }; ev.push({ t: 'end', ...B.done }); return true;
}
function newRound(B, ev) {
  const R = rngFrom(B); B.round++; B.cast = [false, false];
  ev.push({ t: 'round', n: B.round });
  for (const s of alive(B)) {
    s.acted = s.waited = false; s.ret = has(s, 'endless') ? 99 : 1;
    if (s.st.burn) hurt(B, s, Math.max(1, Math.round(U(s).hp * 0.12 * Math.min(s.n, 12))), ev, { burn: true, keep: true });
    if (B.round > 1) for (const k of Object.keys(s.st)) if (--s.st[k] <= 0) { delete s.st[k]; ev.push({ t: 'status', id: s.id, st: k, on: false }); }
    if (s.n > 0 && has(s, 'regen') && s.hp < U(s).hp) heal(B, s, U(s).hp, ev, false);
  }
  if (check(B, ev)) return;
  if (B.walls && B.round > 1) {
    const k = knack(B.sides[0].hero, 'siegecraft');
    for (let i = 0; i < (k > 1 ? 2 : 1); i++) {
      const up = B.walls.map((w, r) => (w > 0 ? r : -1)).filter((r) => r >= 0); if (!up.length) break;
      const r = R.chance(0.4) && B.walls[GATER] > 0 ? GATER : R.pick(up), hit = R.chance(0.85);
      if (hit) B.walls[r] = Math.max(0, B.walls[r] - (k || R.chance(0.5) ? 2 : 1));
      ev.push({ t: 'ram', row: r, hit, hp: B.walls[r] });
    }
  }
  if (B.siege && B.siege.tower) {
    const e = alive(B, 0).sort((x, y) => y.n * U(y).pow - x.n * U(x).pow)[0];
    if (e) { ev.push({ t: 'tower', to: e.id }); hurt(B, e, Math.round(B.siege.tower * (0.7 + R.f() * 0.6) * (has(e, 'shell') ? 0.5 : 1)), ev, { ranged: true, tower: true }); if (check(B, ev)) return; }
  }
  if (B.round > 60) { B.done = { win: 1, how: 'nightfall' }; ev.push({ t: 'end', ...B.done }); return; }
  next(B, ev);
}
function next(B, ev) {
  for (;;) {
    if (check(B, ev)) return;
    const s = order(B)[0];
    if (!s) return newRound(B, ev);
    B.cur = s.id;
    if (s.st.blind) { s.acted = true; ev.push({ t: 'skip', id: s.id, why: 'blind' }); continue; }
    if (!s.waited) {
      s.def = false; const h = heart(B, s), R = rngFrom(B);
      if (h < 0 && R.chance(-h / 12)) { s.acted = true; ev.push({ t: 'skip', id: s.id, why: 'heart' }); continue; }
    }
    ev.push({ t: 'turn', id: s.id }); return;
  }
}
function finishTurn(B, s, ev, bonus = true) {
  if (check(B, ev)) return;
  if (bonus && s.n > 0 && !s.extra) {
    const h = heart(B, s);
    if (h > 0 && rngFrom(B).chance(h / 20)) { s.extra = true; ev.push({ t: 'heart', id: s.id }); ev.push({ t: 'turn', id: s.id }); return; }
  }
  s.extra = false; s.acted = true; next(B, ev);
}
export const craftOf = (h) => h.craft + knack(h, 'kindling') * 2;
export function spellAmount(hero, sp) { return Math.round((sp.base || 0) + (sp.per || 0) * craftOf(hero)); }
export function spellTargetOk(B, side, sp, h) {
  const s = at(B, h);
  if (sp.kind === 'area') return true; if (sp.kind === 'all') return true;
  if (sp.kind === 'raise') return !!(s && s.side === side && s.n < s.n0);
  if (!s) return false;
  return sp.kind === 'buff' || sp.kind === 'heal' ? s.side === side : s.side !== side;
}
export const canCast = (B, side, sp) => { const h = B.sides[side].hero; return !!(h && !B.cast[side] && sp.kind !== 'world' && h.spells.includes(sp.id) && h.oil >= sp.oil); };
function castSpell(B, side, id, h, ev) {
  const sp = SPELLS[id], hero = B.sides[side].hero, amt = spellAmount(hero, sp), dur = 3 + Math.floor(craftOf(hero) / 4);
  hero.oil -= sp.oil; B.cast[side] = true; const t = at(B, h);
  ev.push({ t: 'cast', side, sp: id, h, to: t ? t.id : -1 });
  const w = (e, x) => Math.round(has(e, 'ward') ? x / 2 : x), set = (e, k, r) => { e.st[k] = r; ev.push({ t: 'status', id: e.id, st: k, on: true }); };
  if (sp.kind === 'dmg') hurt(B, t, w(t, amt), ev, { spell: id });
  if (sp.kind === 'area') for (const x of [h, ...neigh(h)]) { const e = at(B, x); if (e) hurt(B, e, w(e, amt), ev, { spell: id }); }
  if (sp.kind === 'all') for (const e of alive(B, 1 - side)) hurt(B, e, w(e, amt), ev, { spell: id });
  if (sp.kind === 'chain') {
    let e = t, x = amt; const seen = [];
    for (let i = 0; i < 4 && e; i++) { hurt(B, e, w(e, x), ev, { spell: id }); seen.push(e.id); x /= 2; e = alive(B, 1 - side).filter((q) => !seen.includes(q.id)).sort((p, q) => hdist(p.h, e.h) - hdist(q.h, e.h))[0]; }
  }
  if (sp.kind === 'buff') { if (sp.st === 'quick') delete t.st.mire; if (sp.st === 'true') delete t.st.dim; set(t, sp.st, dur); }
  if (sp.kind === 'foe') { if (sp.base) hurt(B, t, w(t, amt), ev, { spell: id }); if (t.n > 0) { if (sp.st === 'mire') delete t.st.quick; if (sp.st === 'dim') delete t.st.true; set(t, sp.st, sp.st === 'blind' || sp.st === 'root' ? 2 : dur); } }
  if (sp.kind === 'heal') { for (const k of ['mire', 'dim', 'blind', 'root', 'burn', 'poison']) if (t.st[k]) { delete t.st[k]; ev.push({ t: 'status', id: t.id, st: k, on: false }); } heal(B, t, amt, ev, false); }
  if (sp.kind === 'raise') heal(B, t, amt, ev, true);
}
// a: {k:'move',h} {k:'attack',to,from} {k:'shoot',to} {k:'wait'} {k:'defend'} {k:'cast',sp,h} {k:'flee'} {k:'yield'}
export function act(B, a) {
  const ev = [], s = active(B); if (B.done) return ev;
  const go = (M, h) => { if (h === s.h) return 0; const p = pathTo(M, h); s.h = h; ev.push({ t: 'move', id: s.id, path: p, fly: has(s, 'fly') }); return p.length - 1; };
  if (a.k === 'cast') {
    const sp = SPELLS[a.sp]; if (!canCast(B, s.side, sp) || !spellTargetOk(B, s.side, sp, a.h)) return ev;
    castSpell(B, s.side, a.sp, a.h, ev);
    if (check(B, ev)) return ev;
    if (s.n <= 0 || s.st.blind) { s.acted = true; next(B, ev); }
    return ev;
  }
  if (a.k === 'flee' || a.k === 'yield') { B.done = { win: 1 - s.side, how: a.k }; ev.push({ t: 'end', ...B.done }); return ev; }
  if (a.k === 'wait') { if (s.waited) return ev; s.waited = true; ev.push({ t: 'wait', id: s.id }); next(B, ev); return ev; }
  if (a.k === 'defend') { s.def = true; ev.push({ t: 'defend', id: s.id }); finishTurn(B, s, ev, false); return ev; }
  if (a.k === 'move') { const M = reach(B, s); if (a.h === s.h || !canStop(M, a.h)) return ev; go(M, a.h); finishTurn(B, s, ev); return ev; }
  const d = B.stacks[a.to]; if (!d || d.n <= 0 || d.side === s.side) return ev;
  if (a.k === 'shoot') { if (!canShoot(B, s)) return ev; s.shots--; strike(B, s, d, ev, { ranged: true }); finishTurn(B, s, ev); return ev; }
  if (a.k === 'attack') {
    const M = reach(B, s); if (!canStop(M, a.from) || hdist(a.from, d.h) !== 1) return ev;
    const run = go(M, a.from); strike(B, s, d, ev, { run });
    if (d.n > 0 && s.n > 0 && d.ret > 0 && !has(s, 'noret') && !d.st.blind) { d.ret--; strike(B, d, s, ev, { ret: true }); }
    if (has(s, 'twice') && s.n > 0 && d.n > 0) strike(B, s, d, ev, { run: 0 });
    finishTurn(B, s, ev); return ev;
  }
  return ev;
}
const worth = (s, k) => k * U(s).pow;
export function aiAction(B, { spells = true } = {}) {
  const s = active(B), foes = alive(B, 1 - s.side);
  if (spells) { const c = aiSpell(B, s.side); if (c) return c; }
  const val = (d, o) => { const x = damage(B, s, d, o) * (has(s, 'twice') && !o.ranged ? 2 : 1), tot = (d.n - 1) * U(d).hp + d.hp; let v = worth(d, Math.min(1, x / tot) * d.n); if (x >= tot) v *= 1.25; if (has(d, 'shoot')) v *= 1.3; if (d.st.blind) v *= 0.25; return v; };
  if (canShoot(B, s)) { let b = null, bv = -1; for (const d of foes) { const v = val(d, { ranged: true }); if (v > bv) { bv = v; b = d; } } return { k: 'shoot', to: b.id }; }
  const M = reach(B, s); let best = null, bv = -1e9;
  for (const d of foes) for (const n of neigh(d.h)) {
    if (!canStop(M, n)) continue;
    let v = val(d, { run: M.get(n).d });
    if (d.ret > 0 && !has(s, 'noret') && !d.st.blind) { const left = d.n - Math.min(d.n, killsFor(d, damage(B, s, d, { run: M.get(n).d }))); if (left) v -= 0.6 * worth(s, Math.min(s.n, killsFor(s, damage(B, { ...d, n: left }, s)))); }
    if (has(s, 'sweep')) v += 0.6 * neigh(n).filter((x) => { const e = at(B, x); return e && e.side !== s.side && e !== d; }).length * U(s).pow * s.n * 0.3;
    v -= M.get(n).d * 0.01; if (v > bv) { bv = v; best = { k: 'attack', to: d.id, from: n }; }
  }
  if (best && (bv > -worth(s, s.n) * 0.25)) return best;
  if (B.walls && s.side === 1 && !has(s, 'fly') && B.walls.some((w) => w > 0) && B.round < 12) return { k: 'defend' };
  // advance: take the step that most shortens the way to a foe, going round obstacles
  const D = flood(B, s, foes.map((f) => f.h)); let h = s.h, hv = D.get(s.h) ?? 99;
  for (const [k] of M) if (canStop(M, k)) { const v = (D.get(k) ?? 99) + (D.has(k) ? 0 : hdist(k, foes[0].h)); if (v < hv) { hv = v; h = k; } }
  if (h !== s.h) return { k: 'move', h };
  return { k: 'defend' };
}
function flood(B, s, starts) {
  const D = new Map(starts.map((h) => [h, 0])), q = starts.slice(), fly = has(s, 'fly');
  while (q.length) { const h = q.shift(); for (const n of neigh(h)) if (!D.has(n) && (fly || passable(B, s, n))) { D.set(n, D.get(h) + 1); q.push(n); } }
  return D;
}
function aiSpell(B, side) {
  const hero = B.sides[side].hero; if (!hero || B.cast[side] || !hero.spells.length) return null;
  const mine = alive(B, side), foes = alive(B, 1 - side); let best = null, bv = 0;
  const dv = (e, x) => { x = has(e, 'ward') ? x / 2 : x; const tot = (e.n - 1) * U(e).hp + e.hp; return worth(e, Math.min(1, x / tot) * e.n); };
  const total = (a) => a.reduce((t, x) => t + worth(x, x.n), 0), scale = total(mine) + total(foes);
  const add = (sp, h, v) => { v /= Math.sqrt(sp.oil); if (v > bv) { bv = v; best = { k: 'cast', sp: sp.id, h }; } };
  for (const id of hero.spells) {
    const sp = SPELLS[id]; if (!canCast(B, side, sp)) continue; const amt = spellAmount(hero, sp);
    if (sp.kind === 'dmg' || (sp.kind === 'foe' && sp.base)) for (const e of foes) add(sp, e.h, dv(e, amt) + (sp.st === 'root' && !has(e, 'shoot') ? worth(e, e.n) * 0.1 : 0));
    if (sp.kind === 'chain') for (const e of foes) add(sp, e.h, dv(e, amt) + (foes.length > 1 ? dv(e, amt) * 0.5 : 0));
    if (sp.kind === 'all') add(sp, foes[0].h, foes.reduce((t, e) => t + dv(e, amt), 0));
    if (sp.kind === 'area') for (const e of foes) for (const c of [e.h, ...neigh(e.h)]) add(sp, c, [c, ...neigh(c)].reduce((t, x) => { const q = at(B, x); return q ? t + dv(q, amt) * (q.side === side ? -1.3 : 1) : t; }, 0));
    if (sp.kind === 'buff') for (const e of mine) if (!e.st[sp.st]) { let k = { quick: B.round < 3 ? 0.13 : 0.04, true: 0.15, shellskin: 0.12, fury: 0.2, still: foes.some((f) => has(f, 'shoot')) ? 0.1 : 0 }[sp.st]; if (e.acted) k *= 0.5; add(sp, e.h, worth(e, e.n) * k); }
    if (sp.kind === 'foe' && !sp.base) for (const e of foes) if (!e.st[sp.st]) { const k = { mire: B.round < 4 ? 0.13 : 0.05, dim: 0.13, blind: foes.length > 1 ? 0.32 : 0.12 }[sp.st]; add(sp, e.h, worth(e, e.n) * k); }
    if (sp.kind === 'raise') for (const e of mine) add(sp, e.h, worth(e, Math.min(e.n0 - e.n, amt / U(e).hp)));
    if (sp.kind === 'heal') for (const e of mine) add(sp, e.h, worth(e, Math.min(U(e).hp - e.hp, amt) / U(e).hp) + (e.st.blind ? worth(e, e.n) * 0.2 : 0));
  }
  return best && bv > scale * 0.006 ? best : null;
}
export function autoFight(B, max = 4000) { let i = 0; while (!B.done && i++ < max) act(B, aiAction(B)); if (!B.done) B.done = { win: 1, how: 'nightfall' }; return B; }
export function survivors(B, side) { // back to 5 army slots
  const a = [null, null, null, null, null]; for (const s of B.stacks) if (s.side === side && s.n > 0) a[s.slot] = { u: s.u, n: Math.min(s.n, s.n0) }; return a;
}
export { KNACKS };
