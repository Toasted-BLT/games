// The adventure map on screen: ground, water, scenery, landmarks, heroes, fog, camera.
import { T, MAT, fog, material, Sculpt, inked, rigged } from './sculpt.js';
import { unitGeo, heroGeo, boatGeo, UNIT_SCALE } from './creatures.js';
import { objGeo, objKey, treeGeo, mountainGeo, clutterGeo, bridgeGeo } from './scenery.js';
import { UNITS, PLAYER_COLORS } from './data.js';
import { ix, sight, heroesOf, townsOf } from './game.js';
import { fbm, noise, hash2, clamp } from './util.js';
const TC = [[0x2a7f8a, 0x3b9d98], [0x528a3c, 0x8bab4e], [0xb0587e, 0xdc8fa0], [0xe0b872, 0xf4dca0], [0x4a7a50, 0x7c9a4e], [0xc4d2e6, 0xf6f8ff], [0xb07850, 0xd6a468]].map((a) => a.map((c) => new T.Color(c)));
const ROAD = new T.Color(0xd2a468), SAND = new T.Color(0xf0d698);
const unitGeos = {}; export const pieceGeo = (id, col) => (unitGeos[id + col] ||= unitGeo(id, col, UNITS[id].tier));
const heroGeos = {}; export const heroPiece = (f, col) => (heroGeos[f + col] ||= heroGeo(f, col)); const boats = {}; const boatPiece = (c) => (boats[c] ||= boatGeo(c));
const objGeos = {}; const landmark = (o, col) => (objGeos[objKey(o) + col] ||= objGeo(o, col));
export const colorOf = (S, p) => (p >= 0 ? PLAYER_COLORS[p].hex : null);

export class MapView {
  constructor() {
    this.scene = new T.Scene(); this.scene.background = fog.col.value; this.cam = new T.PerspectiveCamera(34, 1, 1, 160); this.look = new T.Vector3(10, 0, 10); this.goal = this.look.clone(); this.zoom = 17; this.zoomGoal = 17;
    this.scene.add(new T.HemisphereLight(0xd4e6ff, 0x80603c, 1.75)); const s = (this.sun = new T.DirectionalLight(0xffe6b4, 3.1)); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.04; this.scene.add(s, s.target);
    this.root = new T.Group(); this.scene.add(this.root); this.objs = new Map(); this.heroes = new Map(); this.t = 0; this.pathG = new T.Group(); this.scene.add(this.pathG);
    const m = new Sculpt(); m.ring(0.5, 0.05, [0, 0.12, 0], 0xffd76a, { r: [1.57, 0, 0], e: 0.8 }); this.cursor = new T.Mesh(m.geo(), MAT.piece); this.cursor.visible = false; this.scene.add(this.cursor);
    const h = new Sculpt(); h.ring(0.66, 0.05, [0, 0, 0], 0xffdf8a, { r: [1.57, 0, 0], e: 0.75 }); this.halo = new T.Mesh(h.geo(), MAT.piece); this.halo.visible = false; this.scene.add(this.halo);
    const dot = new Sculpt(); dot.ball(0.12, [0, 0.16, 0], 0xffe08a, { g: 8, e: 1.2 }); this.dotG = dot.geo(); const d2 = new Sculpt(); d2.ball(0.1, [0, 0.16, 0], 0x9b86b4, { g: 8, e: 0.4 }); this.dotFar = d2.geo(); const x = new Sculpt(); x.both((s) => x.box([0.62, 0.1, 0.13], [0, 0.18, 0], 0xff8a5c, { r: [0, s * 0.785, 0], e: 1.1 })); this.crossG = x.geo();
    this.lamp = new T.PointLight(0xffb85a, 4, 7, 1.3); this.scene.add(this.lamp); this.lamp.visible = false;
  }
  height(x, y) { const S = this.S, i = clamp(Math.floor(x), 0, S.W - 1), j = clamp(Math.floor(y), 0, S.H - 1); return S.ter[ix(S, i, j)] === 0 ? -0.16 : 0.02; }
  load(S) {
    this.S = S; this.root.clear(); this.objs.clear(); this.heroes.clear(); fog.size.value.set(S.W, S.H);
    this.fogD = new Uint8Array(S.W * S.H * 4); this.fogTex = new T.DataTexture(this.fogD, S.W, S.H); this.fogTex.magFilter = this.fogTex.minFilter = T.LinearFilter; fog.tex.value = this.fogTex;
    this.ground(); this.water(); this.scatter(); this.sync();
  }
  ground() {
    const S = this.S, k = S.W > 60 ? 3 : 4, W = S.W * k + 1, H = S.H * k + 1, P = new Float32Array(W * H * 3), C = new Float32Array(W * H * 3), E = new Float32Array(W * H), I = [], c = new T.Color(), q = new T.Color(), at = (x, y) => ix(S, clamp(x, 0, S.W - 1), clamp(y, 0, S.H - 1));
    const isR = (x, y) => x >= 0 && y >= 0 && x < S.W && y < S.H && S.road[ix(S, x, y)], lanes = {};
    for (let y = 0; y < S.H; y++) for (let x = 0; x < S.W; x++) if (isR(x, y)) { const l = (lanes[ix(S, x, y)] = []); for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1], [-1, 0], [0, -1], [-1, -1], [1, -1]]) if (isR(x + dx, y + dy) && !(dx && dy && (isR(x + dx, y) || isR(x, y + dy)))) l.push([x + 0.5, y + 0.5, dx, dy]); }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = i / k, y = j / k, n = j * W + i, nx = x + (noise(x * 1.7, y * 1.7, 5) - 0.5) * 0.7, ny = y + (noise(x * 1.7, y * 1.7, 9) - 0.5) * 0.7; let land = 0, tot = 0, rd = 0; c.setRGB(0, 0, 0);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const tx = Math.floor(nx) + a, ty = Math.floor(ny) + b, w = Math.max(0, 1.15 - Math.hypot(tx + 0.5 - nx, ty + 0.5 - ny)); if (!w) continue; const id = at(tx, ty), t = S.ter[id]; tot += w; if (t) { land += w; q.copy(TC[t][0]).lerp(TC[t][1], clamp(fbm(x / 2.2, y / 2.2, 3) * 1.6 - 0.3, 0, 1)); c.r += q.r * w; c.g += q.g * w; c.b += q.b * w; } }
      const wx = x + (noise(x * 1.1, y * 1.1, 31) - 0.5) * 0.5, wy = y + (noise(x * 1.1, y * 1.1, 37) - 0.5) * 0.5, ci = Math.floor(x), cj = Math.floor(y); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) for (const l of lanes[(cj + b) * S.W + ci + a] || []) { if (ci + a < 0 || ci + a >= S.W) continue; const [ax, ay, dx, dy] = l, t = clamp(((wx - ax) * dx + (wy - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); rd = Math.max(rd, clamp(1.2 - Math.hypot(ax + dx * t - wx, ay + dy * t - wy) * 1.95, 0, 1)); }
      const f = land / (tot || 1); if (land) c.multiplyScalar(1 / land); else c.copy(TC[0][0]); if (f < 0.72 && land) c.lerp(SAND, clamp((0.72 - f) * 2.4, 0, 0.9)); if (rd > 0) c.lerp(ROAD, clamp(rd * 1.25, 0, 0.9)); c.multiplyScalar(0.93 + noise(x * 5, y * 5, 2) * 0.12);
      const h = f < 0.5 ? -0.5 + f * 0.7 : -0.15 + Math.min(1, (f - 0.5) * 4) * 0.16 + (rd ? 0 : (noise(x * 1.3, y * 1.3, 8) - 0.5) * 0.1); P.set([x, h, y], n * 3); C.set([c.r, c.g, c.b], n * 3); if (i < W - 1 && j < H - 1) I.push(n, n + W, n + 1, n + 1, n + W, n + W + 1);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('emi', new T.BufferAttribute(E, 1)); g.setAttribute('kind', new T.BufferAttribute(new Float32Array(W * H).fill(8), 1)); g.setIndex(I); g.computeVertexNormals(); const m = new T.Mesh(g, MAT.map); m.receiveShadow = true; this.root.add(m);
    const s = new Sculpt(); s.box([S.W + 90, 0.1, S.H + 90], [S.W / 2, -1.2, S.H / 2], 0x2a5f78); this.root.add(new T.Mesh(s.geo(), MAT.map));
  }
  water() { // the emi channel carries nearness to the shore, which the shader turns into foam
    const S = this.S, k = 3, g = new T.PlaneGeometry(S.W, S.H, S.W * k, S.H * k); g.rotateX(-Math.PI / 2); g.translate(S.W / 2, -0.2, S.H / 2); const n = g.attributes.position.count, C = new Float32Array(n * 3), F = new Float32Array(n), a = new T.Color(0x35b0b0), b = new T.Color(0x1f6f9c), c = new T.Color();
    for (let i = 0; i < n; i++) { const x = g.attributes.position.getX(i), y = g.attributes.position.getZ(i); let l = 0, t = 0, wide = 0, wt = 0; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) { const X = Math.floor(x) + p, Y = Math.floor(y) + q, d = Math.hypot(X + 0.5 - x, Y + 0.5 - y), land = X >= 0 && Y >= 0 && X < S.W && Y < S.H && S.ter[ix(S, X, Y)] !== 0, w = Math.max(0, 1.25 - d), u = Math.max(0, 2.6 - d); if (land) { l += w; wide += u; } t += w; wt += u; } F[i] = clamp((l / (t || 1)) * 1.25, 0, 0.98); c.copy(b).lerp(a, clamp((wide / wt) * 1.7 + (noise(x / 3, y / 3, 4) - 0.5) * 0.5, 0, 1)); C.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('emi', new T.BufferAttribute(F, 1)); g.setAttribute('kind', new T.BufferAttribute(new Float32Array(n).fill(7), 1));
    this.sea = new T.Mesh(g, (this.seaMat ||= material({ map: true, transparent: true, opacity: 0.9 }))); this.sea.receiveShadow = true; this.root.add(this.sea);
  }
  scatter() { // woods, ridges, bridges and undergrowth, batched by kind and by district so only what is near gets drawn
    const S = this.S, B = {}, Z = 10, add = (k, x, y, z, s, r) => (B[k + '|' + ((x / Z) | 0) + '|' + ((z / Z) | 0)] ||= []).push([x, y, z, s, r]), dk = (x, y) => (x < 0 || y < 0 || x >= S.W || y >= S.H ? -1 : S.deco[ix(S, x, y)]), wet = (x, y) => x >= 0 && y >= 0 && x < S.W && y < S.H && S.ter[ix(S, x, y)] === 0;
    for (let i = 0; i < S.ter.length; i++) { const d = S.deco[i], t = S.ter[i], x = i % S.W, y = (i / S.W) | 0, h = (n) => hash2(x, y, n);
      if (d === 2) { let n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && dk(x + a, y + b) === 2) n++; const core = n > 5; add(`m${t}_${core ? (h(1) < 0.6 ? 2 : 0) : (h(1) * 2) | 0}`, x + 0.5 + (h(5) - 0.5) * 0.16, -0.05, y + 0.5 + (h(6) - 0.5) * 0.16, 0.92 + h(2) * 0.22 + n * 0.028, h(3) * 6.3); if (t && n < 6 && h(7) < 0.7) add(`t${t}_${h(8) < 0.5 ? 1 : 0}`, x + 0.14 + h(9) * 0.72, 0, y + 0.8 + h(10) * 0.16, 0.42 + h(11) * 0.2, h(12) * 6.3); }
      else if (d === 1 && t) { let n = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (dk(x + a, y + b) === 1) n++; const c = 3 + ((h(4) * 1.6) | 0), kind = noise(x / 3.2, y / 3.2, 77); for (let k = 0; k < c; k++) { const a = (k / c) * 6.28 + h(5) * 6, q = 0.2 + h(8 + k) * 0.13, w = h(20 + k); add(`t${t}_${w < 0.62 ? (kind > 0.5 ? 1 : 0) : w < 0.8 ? 3 : w < 0.92 ? (kind > 0.5 ? 0 : 1) : 2}`, x + 0.5 + Math.cos(a) * q, 0, y + 0.5 + Math.sin(a) * q, 0.68 + h(14 + k) * 0.32 + n * 0.035, h(17 + k) * 6.3); } }
      else if (S.road[i] && t && !S.oid[i]) { const we = wet(x - 1, y) && wet(x + 1, y), ns = wet(x, y - 1) && wet(x, y + 1); if (we || ns) add('b0_0', x + 0.5, 0, y + 0.5, 1, we ? Math.PI / 2 : 0); }
      else if (!d && t && !S.oid[i] && !S.road[i]) { if (h(20) < 0.1) add(`t${t}_2`, x + 0.2 + h(21) * 0.6, 0, y + 0.2 + h(22) * 0.6, 0.34 + h(23) * 0.24, h(24) * 6.3); const n = (h(30) * 3.2) | 0; for (let k = 0; k < n; k++) add(`c${t}_${(h(31 + k) * h(41 + k) * 4) | 0}`, x + 0.1 + h(34 + k) * 0.8, 0.01, y + 0.1 + h(37 + k) * 0.8, 0.75 + h(44 + k) * 0.6, h(47 + k) * 6.3); } }
    const M = new T.Matrix4(), q = new T.Quaternion(), u = new T.Vector3(0, 1, 0), G = (this.geos ||= {}); this.inks = [];
    for (const key in B) { const k = key.split('|')[0], t = +k[1], v = +k[3], L = B[key], g = (G[k] ||= { m: mountainGeo, t: treeGeo, c: clutterGeo, b: bridgeGeo }[k[0]](t, v)), im = new T.InstancedMesh(g, MAT.map, L.length); L.forEach(([x, y, z, s, r], i) => im.setMatrixAt(i, M.compose(new T.Vector3(x, y, z), q.setFromAxisAngle(u, r), new T.Vector3(s, s, s)))); im.computeBoundingSphere(); im.castShadow = k[0] !== 'c'; im.receiveShadow = true; this.root.add(im);
      if (k[0] !== 'c') { const o = new T.InstancedMesh(g, MAT.mapInk, L.length); o.instanceMatrix = im.instanceMatrix; o.boundingSphere = im.boundingSphere; this.inks.push(o); this.root.add(o); } }
  }
  sync() { // match the pieces on the table to the state
    const S = this.S, seen = new Set();
    for (const o of Object.values(S.obj)) {
      const col = o.owner !== undefined ? colorOf(S, o.owner) : null, key = o.t === 'monster' ? o.u : objKey(o) + col + (o.owner ?? ''); seen.add(o.id); let m = this.objs.get(o.id);
      if (m && m.userData.key === key) { m.position.set(o.x + 0.5, this.height(o.x, o.y), o.y + 0.5); continue; } if (m) this.root.remove(m);
      { const mo = o.t === 'monster', fl = mo && UNITS[o.u].ab.includes('fly'); m = inked(new T.Mesh(mo ? pieceGeo(o.u, 0x8a7a94) : landmark(o, col), mo ? (fl ? MAT.mapFly : MAT.mapIdle) : MAT.map), mo ? (fl ? MAT.flyInk : MAT.idleInk) : MAT.mapInk); m.receiveShadow = !mo; } m.position.set(o.x + 0.5, this.height(o.x, o.y), o.y + 0.5); m.castShadow = true; m.userData = { key, o };
      if (o.t === 'monster') { m.rotation.y = -0.9 + hash2(o.x, o.y, 1) * 0.6; m.scale.setScalar(0.92); } else if (o.t === 'town') m.scale.setScalar(1.12); this.root.add(m); this.objs.set(o.id, m);
    }
    for (const [id, m] of this.objs) if (!seen.has(id)) { this.root.remove(m); this.objs.delete(id); }
    const hs = new Set();
    for (const h of Object.values(S.heroes)) if (h.owner >= 0) { hs.add(h.id); const key = h.f + h.owner + h.boat; let m = this.heroes.get(h.id); if (!m || m.userData.key !== key) { const r = m ? m.rotation.y : -0.7; if (m) this.root.remove(m); m = rigged(h.boat ? boatPiece(colorOf(S, h.owner)) : heroPiece(h.f, colorOf(S, h.owner)), true, false); m.rotation.y = r; m.userData = { key }; this.root.add(m); this.heroes.set(h.id, m); } if (!m.userData.anim) this.seat(m, h); }
    for (const [id, m] of this.heroes) if (!hs.has(id)) { this.root.remove(m); this.heroes.delete(id); }
    this.light();
  }
  seat(m, h) { const t = this.S.obj[this.S.oid[ix(this.S, h.x, h.y)]]; m.position.set(h.x + 0.5, this.height(h.x, h.y), h.y + (t && t.t === 'town' ? 1.05 : 0.5)); }
  light() { // fog texture for whoever is looking
    const S = this.S, p = this.viewer; if (p == null) return; const e = S.players[p].seen, D = this.fogD, src = [...heroesOf(S, p).map((h) => [h.x, h.y, sight(S, h)]), ...townsOf(S, p).map((t) => [t.x, t.y, 5]), ...Object.values(S.obj).filter((o) => o.owner === p && (o.t === 'beacon' || o.t === 'mine')).map((o) => [o.x, o.y, o.t === 'beacon' ? 8 : 2])];
    for (let i = 0; i < e.length; i++) { D[i * 4] = e[i] ? 255 : 0; D[i * 4 + 1] = 0; D[i * 4 + 3] = 255; }
    for (const [x, y, r] of src) for (let b = -r - 1; b <= r + 1; b++) for (let a = -r - 1; a <= r + 1; a++) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= S.W || Y >= S.H) continue; const v = clamp((r + 1 - Math.hypot(a, b)) / 2, 0, 1) * 255, i = ix(S, X, Y) * 4 + 1; if (v > D[i]) D[i] = v; }
    this.fogTex.needsUpdate = true; for (const [id, m] of this.heroes) { const h = S.heroes[id]; if (h) m.visible = !!e[ix(S, h.x, h.y)]; } for (const [id, m] of this.objs) { const o = S.obj[id]; if (o) m.visible = !!e[ix(S, o.x, o.y)] || (o.t === 'town' && !!e[ix(S, o.x, Math.min(S.H - 1, o.y + 1))]); }
  }
  select(h) { this.sel = h || null; const m = h && this.heroes.get(h.id); this.halo.visible = this.lamp.visible = !!m; }
  showPath(h, p, costs) { this.pathG.clear(); if (!p) return; let mp = h.mp; p.forEach((i, k) => { mp -= costs[k]; const x = i % this.S.W, y = (i / this.S.W) | 0, m = new T.Mesh(k === p.length - 1 ? this.crossG : mp >= 0 ? this.dotG : this.dotFar, MAT.piece); m.position.set(x + 0.5, this.height(x, y), y + 0.5); if (k === p.length - 1 && mp < 0) m.scale.setScalar(0.8); this.pathG.add(m); }); }
  popPath() { if (this.pathG.children.length) this.pathG.remove(this.pathG.children[0]); }
  center(x, y, snap) { this.goal.set(x + 0.5, 0, y + 0.5); if (snap) this.look.copy(this.goal); }
  pan(dx, dy) { this.goal.x = clamp(this.goal.x + dx, 0, this.S.W); this.goal.z = clamp(this.goal.z + dy, 0, this.S.H); }
  zoomBy(f) { this.zoomGoal = clamp(this.zoomGoal * f, 9, 34); }
  pick(nx, ny) { const r = (this.rc ||= new T.Raycaster()); r.setFromCamera(new T.Vector2(nx, ny), this.cam); const o = r.ray.origin, d = r.ray.direction, t = -o.y / d.y, x = Math.floor(o.x + d.x * t), y = Math.floor(o.z + d.z * t); return x >= 0 && y >= 0 && x < this.S.W && y < this.S.H ? { x, y, i: ix(this.S, x, y) } : null; }
  hover(t) { this.cursor.visible = !!t; if (t) this.cursor.position.set(t.x + 0.5, this.height(t.x, t.y), t.y + 0.5); }
  step(h, from, ms) { // slide a hero one tile with a small hop
    const m = this.heroes.get(h.id); if (!m) return Promise.resolve(); if (!m.visible && !this.S.players[this.viewer].seen[ix(this.S, h.x, h.y)]) { this.seat(m, h); return Promise.resolve(); }
    const a = m.position.clone(); this.seat(m, h); const b = m.position.clone(); m.position.copy(a); m.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x); m.visible = true; if (ms <= 0) { m.position.copy(b); return Promise.resolve(); }
    return new Promise((r) => { m.userData.anim = { a, b, t: 0, ms, r, boat: h.boat }; });
  }
  update(dt, asp) {
    this.t += dt; fog.time.value = this.t; const k = 1 - Math.exp(-dt * 9); this.look.lerp(this.goal, k); this.zoom += (this.zoomGoal - this.zoom) * k; const z = this.zoom * (asp < 0.8 ? 1.15 : 1);
    this.cam.aspect = asp; this.cam.position.set(this.look.x, z * 0.8, this.look.z + z * 0.68); this.cam.lookAt(this.look.x, 0, this.look.z); this.cam.updateProjectionMatrix();
    const s = this.sun, e = Math.min(26, z * 0.8 * Math.max(1, asp * 0.8)); s.target.position.copy(this.look); s.position.set(this.look.x - 9, 18, this.look.z + 5); const c = s.shadow.camera; if (Math.abs(c.right - e) > 1) { c.left = -e; c.right = e; c.top = e; c.bottom = -e; c.near = 1; c.far = 50; c.updateProjectionMatrix(); }
    for (const [, m] of this.heroes) { const a = m.userData.anim; if (!a) { m.rig.uWalk.value = Math.max(0, m.rig.uWalk.value - dt * 6); continue; } a.t += (dt * 1000) / a.ms; const t = Math.min(1, a.t); m.position.lerpVectors(a.a, a.b, t); if (!a.boat) { m.rig.uWalk.value = Math.min(1, m.rig.uWalk.value + dt * 9); m.rig.uPh.value += dt * 17; } if (t >= 1) { m.userData.anim = null; a.r(); } }
    if (this.sel) { const m = this.heroes.get(this.sel.id); if (m) { this.halo.visible = m.visible; this.halo.position.copy(m.position); this.halo.position.y += 0.1 + Math.sin(this.t * 3) * 0.03; this.lamp.position.set(m.position.x + 0.7, 2, m.position.z + 0.9); this.lamp.intensity = 1.5 + Math.sin(this.t * 7) * 0.15; } }
    if (this.sea) this.sea.position.y = Math.sin(this.t * 0.8) * 0.025; for (const m of this.pathG.children) m.position.y = 0.02 + Math.sin(this.t * 4 + m.position.x * 2) * 0.03;
    for (const [id, m] of this.objs) { const o = this.S.obj[id]; if (o && m.visible && (o.t === 'boat' || o.t === 'flotsam')) m.scale.y = m.scale.x * (1 + Math.sin(this.t * 2.2 + id) * 0.025); }
  }
}
void UNIT_SCALE;
