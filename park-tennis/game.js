// Rules, ball physics, input, computer player, cameras and menus.
{
const $ = id => document.getElementById(id), T = THREE, V = (x, y, z) => new T.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = a => a[Math.random() * a.length | 0], gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / .75;
const G = 9.8, BR = .075, REACH = 1.75, HIT_H = 2.5, IDEAL = .74, DT = 1 / 120;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- saved choices ---------- */
const NAMES = ['Mila', 'Otto', 'Priya', 'Kenji', 'Rosa', 'Felix', 'Amara', 'Theo', 'Ingrid', 'Mateo', 'Suki', 'Bruno'];
const defaults = [{ name: '', gender: 'woman', outfit: 2, skin: 1, hair: 0, hairColor: 1 }, { name: '', gender: 'man', outfit: 3, skin: 3, hair: 0, hairColor: 0 }];
const save = { looks: defaults, mode: 'cpu', level: 'easy', games: 3, muted: false };
try { const s = JSON.parse(localStorage.getItem('park-tennis') || '{}'); Object.assign(save, s); if (save.looks?.length !== 2) save.looks = defaults; } catch {}
const store = () => { try { localStorage.setItem('park-tennis', JSON.stringify(save)); } catch {} };

/* ---------- sound ---------- */
let ac = null, noiseBuf;
const audio = () => { if (ac) { ac.resume?.(); return; } try { ac = new (window.AudioContext || window.webkitAudioContext)(); noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch {} };
const env = (node, t, peak, dur) => { const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + dur); node.connect(g).connect(ac.destination); };
const tone = (f0, f1, dur, vol, type = 'sine', at = 0) => { if (!ac || save.muted) return; const t = ac.currentTime + at, o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); env(o, t, vol, dur); o.start(t); o.stop(t + dur + .02); };
const hiss = (freq, q, dur, vol, at = 0) => { if (!ac || save.muted) return; const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; s.connect(f); env(f, t, vol, dur); s.start(t, Math.random() * .5, dur + .05); };
const sfx = {
  hit(p) { tone(p ? 620 : 470, 170, .13, .35, 'triangle'); hiss(1500, .8, .07, .35); if (p) tone(1240, 1560, .16, .07, 'sine', .02); },
  bounce() { tone(230, 95, .1, .22); hiss(600, 1, .05, .12); }, swish() { hiss(900, 1.2, .16, .12); }, net() { hiss(320, .8, .2, .3); },
  clap(n) { for (let i = 0; i < n; i++) hiss(1100 + Math.random() * 1100, 1.6, .045, .05 + Math.random() * .06, Math.random() * n * .022 + .05); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .28, .14, 'triangle', i * .11)); }, lose() { tone(330, 220, .3, .12, 'triangle'); }, ui() { tone(700, 940, .07, .1, 'triangle'); },
  bird() { const b = 2300 + Math.random() * 1400, n = 2 + Math.random() * 3 | 0; for (let i = 0; i < n; i++) tone(b, b * 1.25, .08, .016, 'sine', i * .13); },
};

/* ---------- scene ---------- */
let renderer;
try { renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('load').textContent = 'This game needs WebGL, which this browser has turned off.'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.setScissorTest(true);
let ratio = Math.min(devicePixelRatio || 1, 2);
const scene = new T.Scene(), world = buildWorld(scene), cams = [0, 1].map(() => new T.PerspectiveCamera(45, 1, .1, 600));
const ballMesh = new T.Mesh(new T.SphereGeometry(.105, 20, 14), new T.MeshStandardMaterial({ color: 0xe4ff3a, emissive: 0x8fae00, emissiveIntensity: .55, roughness: .7 })); ballMesh.castShadow = true; scene.add(ballMesh);
const trail = [...Array(14)].map((_, i) => { const m = new T.Mesh(new T.SphereGeometry(.095, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .34 * (1 - i / 14), depthWrite: false })); m.scale.setScalar(1 - i / 18); scene.add(m); return m; }), hist = [];
const flat = (g, c, o = 1) => { const m = new T.Mesh(g.rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.position.y = .02; m.visible = false; m.renderOrder = 2; scene.add(m); return m; };

// a small crowd and an umpire
const crowd = [[-8.05, -5.5], [-8.05, -4.4], [-8.05, 4.9], [8.05, -5.2], [8.05, 4.4], [8.05, 5.5], [-6.9, 0]].map(([x, z], i) => {
  const c = makeCharacter({ gender: i % 2 ? 'man' : 'woman', outfit: (i * 5 + 1) % 6, skin: (i * 2 + 1) % 6, hair: i % 4, hairColor: (i * 3) % 6 }, { noRacket: true });
  const ump = i === 6; c.root.position.set(x, ump ? 1.27 : .03, z); c.root.rotation.y = x < 0 ? -Math.PI / 2 : Math.PI / 2; c.sitting = true; c.base = 'sit'; scene.add(c.root); return c; });
let cheer = 0;

/* ---------- players ---------- */
const players = [0, 1].map(i => ({
  i, s: i ? -1 : 1, x: 0, z: 0, vx: 0, vz: 0, cpu: true, name: '', char: null, swing: null, recover: 0, holding: false, holdKey: false, aim: { x: 0, z: 0 }, plan: null, ai: {}, games: 0, pts: 0,
  marker: (() => { const g = new T.Group(); const a = flat(new T.RingGeometry(.42, .56, 40), 0xffffff, .95), b = flat(new T.CircleGeometry(.17, 24), 0xff4d2e, 1), c = flat(new T.CircleGeometry(.42, 36), 0xff4d2e, .35); a.visible = b.visible = c.visible = true; a.position.y = b.position.y = c.position.y = .03; g.add(c, a, b); g.visible = false; scene.add(g); return g; })(),
  spot: flat(new T.CircleGeometry(.62, 36), 0xffe23a, .5), timing: flat(new T.RingGeometry(.9, 1, 48), 0xffffff, .95), base: flat(new T.RingGeometry(.62, .72, 48), 0xffffff, .55),
}));
const setChar = (p, look) => { p.char?.dispose(); p.char = makeCharacter(look); scene.add(p.char.root); };

/* ---------- state ---------- */
const g = { screen: 'title', time: 0, state: 'idle', timer: 0, server: 0, second: false, serveNo: 0, last: 0, bounces: 0, serveLive: false, tossAt: 0, paused: false, rally: 0, best: 0, stats: null, demo: true, input: 'mouse', winner: null };
const ball = { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, on: false };
const netH = COURT.net + .03;

function stepBall(b, dt) { // returns 'bounce' | 'net' | null
  const z0 = b.z; b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  let ev = null;
  if (z0 * b.z < 0 && b.y < netH && Math.abs(b.x) < 5.8) { b.z = z0; b.vz *= -.12; b.vx *= .3; ev = 'net'; }
  if (b.y < BR && b.vy < 0) { b.y = BR; b.vy *= -.76; b.vx *= .74; b.vz *= .74; if (b.vy < .5) b.vy = 0; ev = 'bounce'; }
  if (Math.abs(b.z) > 18.2 && b.y < 1.2) { b.z = Math.sign(b.z) * 18.2; b.vz *= -.25; }
  if (Math.abs(b.x) > 9 && b.y < 1.2) { b.x = Math.sign(b.x) * 9; b.vx *= -.25; }
  return ev;
}
function launch(target, speed, clear) {
  const dx = target.x - ball.x, dz = target.z - ball.z, dist = Math.hypot(dx, dz); let t = Math.max(.32, dist / speed), vy = 0;
  for (let i = 0; i < 90; i++) { vy = (BR - ball.y + .5 * G * t * t) / t; const tn = t * Math.abs(ball.z / dz), y = ball.y + vy * tn - .5 * G * tn * tn; if (y > netH + clear) break; t *= 1.03; }
  ball.vx = dx / t; ball.vz = dz / t; ball.vy = vy; ball.on = true;
}
// When and where does the ball pass closest to a player standing at (x, z)?
function predict(p, horizon = 1.1) {
  if (g.state !== 'rally' || g.last === p.i) return null;
  const b = { ...ball }; let n = g.bounces, best = null; const h = 1 / 90;
  for (let t = 0; t < horizon; t += h) {
    if (b.z * p.s > 0 && b.y < HIT_H && b.y > .1 && (n > 0 || !g.serveLive)) { const d = Math.hypot(b.x - p.x, b.z - p.z + p.s * .35); if (!best || d < best.d) best = { t, d, x: b.x, y: b.y, z: b.z }; }
    const e = stepBall(b, h); if (e === 'net') break; if (e === 'bounce' && ++n > 1) break;
  }
  return best;
}
// The best place to stand to meet the incoming ball
function plan(p, speed) {
  const b = { ...ball }; let n = g.bounces, best = null; const h = 1 / 60;
  for (let t = 0; t < 4; t += h) {
    const e = stepBall(b, h); if (e === 'net') break; if (e === 'bounce' && ++n > 1) break;
    if (b.z * p.s < .8 || Math.abs(b.z) > 17.3 || b.y > 1.9 || b.y < .35 || n < 1) continue;
    const side = b.x * p.s > p.x * p.s - .25 ? 1 : -1; // forehand if the ball is on the right
    const x = b.x - side * p.s * IDEAL, z = b.z + p.s * .35, run = Math.hypot(x - p.x, z - p.z), spare = t - run / speed;
    const cost = (spare < .1 ? (0.1 - spare) * 12 : 0) + Math.abs(b.y - .95) * .7 + Math.abs(Math.abs(z) - 12) * .06;
    if (!best || cost < best.cost) best = { cost, x, z, t: g.time + t, spare };
  }
  return best;
}

/* ---------- scoring ---------- */
const PT = ['0', '15', '30', '40'];
const opp = i => 1 - i;
function scoreText() {
  const a = players[g.server].pts, b = players[opp(g.server)].pts;
  if (a >= 3 && b >= 3) return a === b ? 'Deuce' : `Advantage ${players[a > b ? g.server : opp(g.server)].name}`;
  return a === b ? `${PT[a]} all` : `${PT[a]} – ${PT[b]}`;
}
function hud() {
  players.forEach((p, i) => {
    const q = players[opp(i)]; $('n' + i).textContent = p.name; $('g' + i).textContent = p.games;
    $('p' + i).textContent = p.pts >= 3 && q.pts >= 3 ? (p.pts > q.pts ? 'Ad' : '40') : PT[Math.min(3, p.pts)];
    $('r' + i).classList.toggle('serving', g.server === i);
  });
}
let callTimer = 0;
function call(big, small = '', ms = 1700) { if (g.demo) return; $('callBig').textContent = big; $('callSmall').textContent = small; $('call').className = 'on'; clearTimeout(callTimer); callTimer = setTimeout(() => $('call').className = '', ms); }
function pop(p, text, cls) {
  if (g.demo || p.cpu) return; const e = document.createElement('b'); e.textContent = text; e.className = 'pop ' + cls;
  const r = view(p.i), q = V(p.x, 2.7, p.z).project(cams[split() ? p.i : 0]); e.style.left = r.x + (q.x + 1) / 2 * r.w + 'px'; e.style.top = r.y + (1 - q.y) / 2 * r.h + 'px';
  $('pops').append(e); setTimeout(() => e.remove(), 850);
}
function point(w, why) {
  if (g.state === 'point') return;
  g.state = 'point'; g.timer = 2.3; const W = players[w], L = players[opp(w)]; W.pts++; g.best = Math.max(g.best, g.rally); g.stats[w].points++;
  if (why === 'Ace!') g.stats[w].aces++; if (why === 'Winner!') g.stats[w].winners++;
  W.char.mood = 1; L.char.mood = -1; cheer = g.time + 1.8; if (!g.demo) { sfx.clap(g.rally > 6 ? 46 : 26); if (!W.cpu) tone(660, 990, .2, .1, 'triangle', .1); }
  let small;
  if (W.pts >= 4 && W.pts - L.pts >= 2) {
    W.games++; W.pts = L.pts = 0; g.server = opp(g.server); g.timer = 3; small = `Game, ${W.name}`;
    if (W.games >= save.games && !g.demo) { g.winner = w; g.timer = 2.6; small = `Game and match, ${W.name}`; }
  } else small = scoreText();
  call(why, small, g.timer * 850); hud();
}
function fault(why) {
  if (g.second) return point(opp(g.server), 'Double fault');
  g.second = true; g.state = 'fault'; g.timer = 1.4; call(why, 'Second serve', 1200);
}

/* ---------- serving ---------- */
const deuce = () => (players[0].pts + players[1].pts) % 2 === 0;
function setupServe() {
  const S = players[g.server], R = players[opp(g.server)], side = deuce() ? 1 : -1;
  for (const p of players) { p.vx = p.vz = 0; p.swing = null; p.recover = 0; p.holding = false; p.plan = null; p.char.mood = 0; p.char.base = 'ready'; p.char.hold = null; }
  g.from = [[players[0].x, players[0].z], [players[1].x, players[1].z]];
  g.to = []; g.to[S.i] = [S.s * side * 1.15, S.s * 12.15]; g.to[R.i] = [-S.s * side * 3.3, R.s * 12.7];
  g.state = 'walk'; g.timer = .75; ball.on = false; g.serveLive = false; g.bounces = 0; g.rally = 0; hist.length = 0;
  S.aim.x = -S.s * side * COURT.hw * .5; S.aim.z = -S.s * 5; S.ai = { at: g.time + 1.9 + Math.random() * .5 };
}
const handBall = S => V(S.x - S.s * .12, 1.25, S.z - S.s * .5);
function toss(S) { if (g.state !== 'ready') return; const h = handBall(S); Object.assign(ball, { x: h.x + S.s * .28, y: 1.25, z: h.z + S.s * .1, vx: 0, vz: 0, vy: 5.25, on: true }); g.state = 'toss'; g.tossAt = g.time; S.char.hold = 'sback'; if (S.i === 0 || !S.cpu) hint(); }
function strike(S) {
  const t = g.time - g.tossAt; if (g.state !== 'toss' || t < .2 || S.swing) return;
  S.swing = { kind: 's', at: g.time, contact: g.time + .07, off: Math.abs(t + .07 - .54) }; S.char.hold = null; S.char.swing('s', g.time - .06, g.time + .07, V(ball.x, ball.y, ball.z));
}
function serveHit(S) {
  const off = S.swing.off, q = off < .075 ? 'perfect' : off < .18 ? 'good' : 'weak', e = q === 'perfect' ? .05 : q === 'good' ? .4 : 1.25;
  const tg = { x: S.aim.x + gauss() * e, z: S.aim.z + gauss() * e * .8 - (q === 'weak' ? S.s * .5 : 0) };
  launch(tg, { perfect: 27, good: 22, weak: 16 }[q] * (S.cpu ? S.pow : 1), .1);
  g.state = 'rally'; g.last = S.i; g.bounces = 0; g.serveLive = true; g.rally = 1; g.wasServe = true; onHit(S, q); pop(S, q === 'perfect' ? 'Perfect!' : q === 'good' ? 'Good' : off && g.time - g.tossAt < .54 ? 'Early' : 'Late', q);
}

/* ---------- rally strokes ---------- */
function tapSwing(p) {
  if (p.swing || g.time < p.recover || g.state !== 'rally' || g.last === p.i) return;
  const c = predict(p, .72); const f = p.s;
  if (!c || c.d > REACH + .75) { // nothing to hit: an air swing
    const near = c && c.d < 5 ? c : null, kind = near && (near.x - p.x) * f < 0 ? 'b' : 'f';
    p.swing = { kind, at: g.time, contact: g.time + .16, miss: true }; p.char.swing(kind, g.time, g.time + .16, null); if (!g.demo) sfx.swish(); return;
  }
  const lat = (c.x - p.x) * f, kind = lat >= -.05 ? 'f' : 'b', lead = c.t, contact = g.time + Math.max(.06, lead);
  const q = lead >= .07 && lead <= .24 ? 'perfect' : lead >= .02 && lead <= .38 ? 'good' : lead > .38 ? 'early' : 'late';
  const want = c.x - (kind === 'f' ? 1 : -1) * f * IDEAL, slide = clamp(want - p.x, -1.05, 1.05), zslide = clamp(c.z + f * .35 - p.z, -.5, .5), T0 = Math.max(.06, lead);
  p.swing = { kind, at: g.time, contact, q, vx: clamp(slide / T0, -7, 7), vz: clamp(zslide / T0, -5, 5) }; p.char.swing(kind, g.time, contact, V(c.x, c.y, c.z));
}
function contact(p) {
  const w = p.swing, d = Math.hypot(ball.x - p.x, ball.z - p.z); w.done = true;
  if (w.miss || d > REACH || ball.y > HIT_H + .3 || g.state !== 'rally' || g.last === p.i || (g.serveLive && !g.bounces)) { p.recover = g.time + .3; if (!w.miss && g.state === 'rally') { sfx.swish(); pop(p, 'Missed', 'weak'); } return; }
  let q = w.q; const f = p.s, away = (w.kind === 'f' ? 1 : -1) * f; // direction of the hitting side
  if (p.cpu) q = p.ai.q;
  const e = { perfect: 0, good: .38, early: .85, late: .85 }[q], pull = q === 'early' ? -away * 1.0 : q === 'late' ? away * 1.0 : 0, stretch = Math.max(0, d - 1.35) * .8;
  const tg = { x: p.aim.x + pull + gauss() * (e + stretch), z: p.aim.z + gauss() * (e + stretch) * .9 };
  tg.z = -f * Math.max(1.2, Math.abs(tg.z));
  const slip = p.cpu && p.ai.miss; if (slip === 'long') tg.z = -f * (COURT.hl + .4 + Math.random() * 1.3); if (slip === 'wide') tg.x = Math.sign(tg.x || 1) * (COURT.hw + .3 + Math.random());
  launch(tg, { perfect: 25.5, good: 19, early: 15, late: 15 }[q] * (p.cpu ? p.pow : 1), q === 'perfect' ? .16 : .32);
  if (slip === 'net') { const tn = Math.abs(ball.z / ball.vz); ball.vy = (.55 - ball.y + .5 * G * tn * tn) / tn; }
  g.last = p.i; g.bounces = 0; g.serveLive = false; g.wasServe = false; g.rally++; onHit(p, q);
  pop(p, { perfect: 'Perfect!', good: 'Good', early: 'Early', late: 'Late' }[q], q === 'perfect' || q === 'good' ? q : 'weak');
}
function onHit(p, q) {
  p.power = q === 'perfect'; p.holding = false; p.plan = null; p.char.hold = null; if (!g.demo) sfx.hit(p.power); trail.forEach(m => m.material.color.set(p.power ? 0xffd23f : 0xffffff));
  const o = players[opp(p.i)]; o.plan = plan(o, o.cpu ? o.spd : 5.9); if (!o.holding) { o.aim.x = 0; o.aim.z = -o.s * 9; }
  if (o.cpu) thinkShot(o); p.ai.base = (Math.random() - .5) * .8; hint();
}

/* ---------- computer player ---------- */
// err: chance of a plain mistake on each shot, higher when rushed or facing a perfect hit
const LEVELS = { easy: { spd: 3.6, pow: .76, react: .4, perfect: .05, bad: .28, edge: .35, err: .12 }, medium: { spd: 4.6, pow: .89, react: .28, perfect: .2, bad: .13, edge: .65, err: .075 }, hard: { spd: 5.6, pow: 1.08, react: .15, perfect: .6, bad: .04, edge: .92, err: .035 } };
function setLevel(p, l) { p.lv = LEVELS[l]; p.spd = p.lv.spd; p.pow = p.lv.pow; }
function thinkShot(p) {
  const L = p.lv, o = players[opp(p.i)], r = Math.random(), open = Math.abs(o.x) > .8 ? -Math.sign(o.x) : pick([-1, 1]);
  p.ai.go = g.time + L.react * (.6 + Math.random() * .8); p.ai.lead = .13 + Math.random() * .1;
  p.ai.q = r < L.perfect ? 'perfect' : r > 1 - L.bad ? pick(['early', 'late']) : 'good';
  const risk = L.err * (1 + (o.power ? .7 : 0) + (p.plan && p.plan.spare < .3 ? 1.2 : 0)); p.ai.miss = Math.random() < risk ? pick(['net', 'long', 'wide']) : '';
  const smart = Math.random() < L.edge; p.ai.tx = (smart ? open : pick([-1, 1])) * (smart ? 1.6 + Math.random() * 2 * L.edge : Math.random() * 2.2);
  p.ai.tz = -p.s * (Math.random() < .08 * L.edge + .02 ? 3.6 : 7.4 + Math.random() * 3.4);
}
function runCpu(p) {
  if (g.server === p.i && (g.state === 'ready' || g.state === 'toss')) {
    if (g.state === 'ready' && g.time > p.ai.at) { const side = -p.s * (deuce() ? 1 : -1); p.aim.x = side * (Math.random() < .5 ? .7 + Math.random() : 2.6 + Math.random() * .9); p.aim.z = -p.s * (4.4 + Math.random() * 1.3); p.ai.hitAt = .47 + gauss() * (.03 + p.lv.bad * (g.second ? .2 : .55)); toss(p); }
    if (g.state === 'toss' && g.time - g.tossAt > p.ai.hitAt) strike(p); return [0, 0];
  }
  if (g.state !== 'rally') return [0, 0];
  let tx, tz;
  if (g.last !== p.i && p.plan) { if (g.time < p.ai.go) return [0, 0]; tx = p.plan.x; tz = p.plan.z; p.aim.x = p.ai.tx; p.aim.z = p.ai.tz;
    if (!p.swing) { const c = predict(p, .5); if (c && c.t <= p.ai.lead && c.d < REACH + .5) tapSwing(p); } }
  else { tx = p.ai.base || 0; tz = p.s * 12.4; }
  const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), k = Math.min(1, d / .35) / (d || 1); return [dx * k, dz * k];
}

/* ---------- input ---------- */
const keys = new Set(), mouse = { x: 0, y: 0, moved: false }, stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, drag = { id: null };
const split = () => g.screen === 'play' && !players[0].cpu && !players[1].cpu;
const humanServing = p => g.server === p.i && (g.state === 'ready' || g.state === 'toss');
function press(p, viaKey) {
  if (g.screen !== 'play' || g.paused || p.cpu) return; p.downAt = g.time; p.holdKey = viaKey;
  if (humanServing(p)) { if (g.state === 'ready') toss(p); else strike(p); return; }
  if (viaKey) { p.holding = true; if (g.state === 'rally' && g.last !== p.i) { p.aim.x = 0; p.aim.z = -p.s * 9; } } else tapSwing(p);
}
function release(p) {
  if (g.screen !== 'play' || g.paused || p.cpu) return;
  if (g.server === p.i && g.state === 'toss' && g.time - p.downAt > .25) { strike(p); return; }
  if (p.holding) { p.holding = false; tapSwing(p); }
}
const MOVE = [{ KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }, { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }];
const hitter = code => split() ? (code === 'Space' ? 0 : code === 'Enter' || code === 'NumpadEnter' ? 1 : -1) : (code === 'Space' || code === 'Enter' ? 0 : -1);
addEventListener('keydown', e => {
  if (g.screen !== 'play' || e.target.closest?.('input')) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) pause(!g.paused); return; }
  if (g.paused) return; const known = e.code in MOVE[0] || e.code in MOVE[1] || hitter(e.code) >= 0; if (known) e.preventDefault(); if (e.repeat) return;
  keys.add(e.code); const h = hitter(e.code); if (h >= 0) { if (g.input !== 'keys') { g.input = 'keys'; hint(); } press(players[h], true); }
});
addEventListener('keyup', e => { keys.delete(e.code); const h = hitter(e.code); if (h >= 0) release(players[h]); });
addEventListener('blur', () => { keys.clear(); players.forEach(p => p.holding = false); if (g.screen === 'play') pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && g.screen === 'play') pause(true); });
const cv = $('view');
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  if (g.screen === 'setup') { drag.id = e.pointerId; drag.x = e.clientX; return; }
  if (g.screen !== 'play' || g.paused || split()) return; audio();
  if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; g.input = 'mouse'; press(players[0], false); return; }
  if (g.input !== 'touch') { g.input = 'touch'; hint(); }
  if (e.clientX < innerWidth * .45 && stick.id === null) { Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }); $('stick').style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; $('knob').style.transform = ''; }
  else if (drag.id === null) { drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; press(players[0], true); }
});
addEventListener('pointermove', e => {
  if (g.screen === 'setup' && drag.id === e.pointerId) { spin += (e.clientX - drag.x) * .012; drag.x = e.clientX; return; }
  if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; if (g.screen === 'play' && g.input !== 'mouse' && Math.hypot(e.movementX, e.movementY) > 3 && !players[0].holding && !split()) { g.input = 'mouse'; hint(); } return; }
  if (e.pointerId === stick.id) { let x = e.clientX - stick.ox, y = e.clientY - stick.oy; const d = Math.hypot(x, y), m = 52; if (d > m) { x *= m / d; y *= m / d; } stick.x = x / m; stick.y = y / m; $('knob').style.transform = `translate(${x}px,${y}px)`; }
  else if (e.pointerId === drag.id && g.screen === 'play') { const p = players[0]; p.aim.x += (e.clientX - drag.x) * .045; p.aim.z += (e.clientY - drag.y) * .07; drag.x = e.clientX; drag.y = e.clientY; clampAim(p); }
});
const lift = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('stick').style.display = 'none'; } if (e.pointerId === drag.id) { drag.id = null; if (g.screen === 'play') release(players[0]); } else if (e.pointerType === 'mouse' && g.screen === 'play' && !split()) release(players[0]); };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);

function clampAim(p) {
  if (humanServing(p)) { const sg = -p.s * (deuce() ? 1 : -1), a = clamp(p.aim.x * sg, .35, COURT.hw - .3); p.aim.x = a * sg; p.aim.z = -p.s * clamp(-p.s * p.aim.z, 2.6, COURT.svc - .4); }
  else { p.aim.x = clamp(p.aim.x, -COURT.hw + .28, COURT.hw - .28); p.aim.z = -p.s * clamp(-p.s * p.aim.z, 2.2, COURT.hl - .4); }
}
const ray = new T.Raycaster(), ground = new T.Plane(V(0, 1, 0), 0), hitPt = V();
function runHuman(p, dt) {
  let x = 0, y = 0; const sets = split() ? [MOVE[p.i]] : MOVE;
  for (const m of sets) for (const k in m) if (keys.has(k)) { x += m[k][0]; y += m[k][1]; }
  if (!split()) { x += stick.x; y += stick.y; } const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
  const byKeys = p.holding && g.input !== 'touch', serving = humanServing(p);
  if (!split() && g.input === 'mouse') { ray.setFromCamera({ x: mouse.x / innerWidth * 2 - 1, y: 1 - mouse.y / innerHeight * 2 }, cams[0]); if (ray.ray.intersectPlane(ground, hitPt)) { p.aim.x = hitPt.x; p.aim.z = Math.min(hitPt.z, -1); } else { p.aim.z = -COURT.hl; p.aim.x = ray.ray.direction.x * 25; } }
  else if (byKeys || (serving && g.input !== 'touch')) { p.aim.x += x * p.s * 9.5 * dt; p.aim.z += y * p.s * 11 * dt; }
  clampAim(p);
  if (serving || g.state === 'toss' || g.state === 'ready') return g.server === p.i ? [0, 0] : [x * p.s, y * p.s];
  if (p.holding && g.last !== p.i && p.plan) { // shuffle toward the ball while lining up the shot
    const dx = p.plan.x - p.x, dz = p.plan.z - p.z, q = Math.hypot(dx, dz), k = Math.min(.62, q) / (q || 1); if (byKeys) return [dx * k, dz * k]; if (d < .1) return [dx * k, dz * k]; }
  return [x * p.s, y * p.s];
}

/* ---------- simulation ---------- */
function step(dt) {
  g.time += dt; const t = g.time;
  if (g.state === 'walk') { g.timer -= dt; const k = clamp(1 - g.timer / .75, 0, 1); players.forEach((p, i) => { const nx = g.from[i][0] + (g.to[i][0] - g.from[i][0]) * k, nz = g.from[i][1] + (g.to[i][1] - g.from[i][1]) * k; p.vx = clamp((nx - p.x) / dt, -7, 7); p.vz = clamp((nz - p.z) / dt, -7, 7); p.x = nx; p.z = nz; }); if (g.timer <= 0) { players.forEach(p => p.vx = p.vz = 0); g.state = 'ready'; hint(); } return; }
  for (const p of players) {
    let [mx, mz] = p.cpu ? runCpu(p) : runHuman(p, dt); if (g.state === 'point' || g.state === 'fault') mx = mz = 0;
    const sp = p.cpu ? p.spd : 5.9;
    if (p.swing) { const w = p.swing; if (!w.done && t >= w.contact) w.kind === 's' ? (w.done = true, serveHit(p)) : contact(p); if (!w.done && w.vx !== undefined) { p.vx = w.vx; p.vz = w.vz; } else { p.vx *= 1 - 9 * dt; p.vz *= 1 - 9 * dt; } if (w.done && t > w.contact + .2) p.swing = null; }
    else { const k = 1 - Math.exp(-dt * 13); p.vx += (mx * sp - p.vx) * k; p.vz += (mz * sp - p.vz) * k; }
    p.x = clamp(p.x + p.vx * dt, -7.3, 7.3); p.z = p.s * clamp(p.s * (p.z + p.vz * dt), .9, 17.6);
    if (g.server === p.i && (g.state === 'ready' || g.state === 'toss')) p.vx = p.vz = 0;
  }
  if (g.state === 'ready') { const h = handBall(players[g.server]); ball.x = h.x; ball.y = h.y; ball.z = h.z; }
  else if (g.state === 'toss') { stepBall(ball, dt); if (ball.y < 1.05 && ball.vy < 0 && !players[g.server].swing) { g.state = 'ready'; const S = players[g.server]; S.char.hold = null; S.ai.at = t + .6; hint(); } }
  else if (ball.on) {
    const ev = stepBall(ball, dt);
    if (ev === 'net') { sfx[g.demo ? 'none' : 'net']?.(); g.netted = true; }
    if (ev === 'bounce') { if (Math.abs(ball.vy) > 1 && !g.demo) sfx.bounce(); puff(ball.x, ball.z); if (g.state === 'rally') bounced(); }
  }
  if (g.state === 'point') { g.timer -= dt; if (g.timer <= 0) { g.second = false; if (g.winner !== null) finish(); else setupServe(); } }
  if (g.state === 'fault') { g.timer -= dt; if (g.timer <= 0) setupServe(); }
}
function bounced() {
  const h = players[g.last], o = opp(g.last), m = BR + .04, x = ball.x, z = ball.z; g.bounces++;
  if (g.bounces === 1) {
    const over = z * h.s < 0;
    if (g.serveLive) { const sg = -h.s * (deuce() ? 1 : -1); if (!over) return fault('Net'); if (Math.abs(z) > COURT.svc + m || x * sg < -m || x * sg > COURT.hw + m) return fault('Fault'); return; }
    if (!over) return point(o, 'Net!'); if (Math.abs(x) > COURT.hw + m || Math.abs(z) > COURT.hl + m) return point(o, 'Out!');
  } else point(g.last, g.wasServe ? 'Ace!' : 'Winner!');
}
const puffs = [...Array(4)].map(() => flat(new T.RingGeometry(.1, .15, 24), 0xffffff, 0)); let pi = 0;
function puff(x, z) { const m = puffs[pi++ % 4]; m.position.set(x, .025, z); m.visible = true; m.userData.t = g.time; }

/* ---------- on-screen help ---------- */
function hint() {
  const p = players[0], el = $('hint'); if (g.screen !== 'play' || g.demo) return el.textContent = '';
  let s = ''; const early = g.stats && g.stats.shown < 9; const i = g.input;
  if (split()) { if (g.state === 'ready') s = `${players[g.server].name} to serve: tap ${g.server ? 'Enter' : 'Space'} to toss, tap again at the top`; else if (early && g.state === 'rally') s = 'Hold your swing key to aim, let go to hit when the ring turns green'; }
  else if (g.state === 'ready' && g.server === 0) s = i === 'mouse' ? 'Your serve: aim with the mouse, click to toss, click again at the top' : i === 'keys' ? 'Your serve: steer the target, Space to toss, Space again at the top' : 'Your serve: tap the right side to toss, tap again at the top';
  else if (g.state === 'toss' && g.server === 0) s = 'Hit it when the ring turns green';
  else if (g.state === 'rally' && early && g.last === 1) s = i === 'mouse' ? 'Run to the yellow spot, point at your target, click when the ring turns green' : i === 'keys' ? 'Run to the yellow spot, hold Space to aim, let go when the ring turns green' : 'Run to the yellow spot, drag on the right to aim, let go when the ring turns green';
  if (g.state === 'rally' && g.stats) g.stats.shown++; el.textContent = s;
}

/* ---------- drawing ---------- */
const view = i => { const w = innerWidth, h = innerHeight; if (!split()) return { x: 0, y: 0, w, h }; return w >= h ? { x: i * w / 2, y: 0, w: w / 2, h } : { x: 0, y: (1 - i) * h / 2, w, h: h / 2 }; };
const camAt = [V(0, 6, 22), V(0, 6, -22)], look = [V(0, 0, 0), V(0, 0, 0)], want = V(), wantL = V(); let spin = 0, snap = true, setupIdx = 0;
function aimCamera(i, dt, aspect) {
  const c = cams[i], p = players[i], s = p.s; let fov = 44;
  if (g.screen === 'play') { const tall = aspect < 1 ? (1 - aspect) : 0; want.set(p.x * (.62 + tall * .25), 5.4 + tall * 2.4, s * (Math.max(Math.abs(p.z), 9.5) + 8.8 + tall * 1.6)); wantL.set(p.x * (.4 + tall * .3), .2, -s * .6 + p.z * .1); fov = aspect < 1 ? 44 + tall * 22 : 44; }
  else if (g.screen === 'setup' || g.screen === 'end') { want.set(0, 1.5, g.screen === 'end' ? 17 : 15.8); wantL.set(0, 1.08, 12); fov = 38; }
  else { const a = calm ? .3 : .3 + Math.sin(g.wall * .09) * .28; want.set(Math.sin(a) * 19, 6.2, Math.cos(a) * 21); wantL.set(0, 1.2, -1); fov = aspect < 1 ? 58 : 42; }
  const k = snap || g.screen !== 'play' && g.screen !== 'title' ? 1 : 1 - Math.exp(-dt * (g.screen === 'play' ? 5 : 2)); camAt[i].lerp(want, k); look[i].lerp(wantL, k);
  c.position.copy(camAt[i]); c.lookAt(look[i]); c.fov = fov; c.aspect = aspect; c.clearViewOffset();
  if (g.screen === 'setup') { const w = innerWidth, h = innerHeight, r = $('setup').getBoundingClientRect(); if (w >= 640) c.setViewOffset(w, h, r.width / 2 + 8, 0, w, h); else c.setViewOffset(w, h * 1, 0, r.height / 2 - 6, w, h); c.fov = w >= 640 ? 38 : 66; }
  if (g.screen === 'end') innerWidth >= 640 ? c.setViewOffset(innerWidth, innerHeight, $('endCard').offsetWidth / 2, 0, innerWidth, innerHeight) : c.setViewOffset(innerWidth, innerHeight, 0, $('endCard').offsetHeight / 2 + innerHeight * .02, innerWidth, innerHeight), c.fov = innerWidth >= 640 ? 44 : 66;
  c.updateProjectionMatrix();
}
function markers(p, only) {
  const show = g.screen === 'play' && !p.cpu && (only === undefined || only === p.i), t = g.time, S = humanServing(p), incoming = g.state === 'rally' && g.last !== p.i;
  p.base.visible = show; p.base.position.set(p.x, .022, p.z);
  p.marker.visible = show && (S || (g.state === 'rally' && (incoming || (g.input === 'mouse' && !split()))) || (g.input === 'mouse' && !split() && g.state === 'ready' && g.server !== p.i)); p.marker.position.set(p.aim.x, 0, p.aim.z); const pulse = 1 + Math.sin(t * 7) * .05; p.marker.scale.set(pulse, 1, pulse);
  p.spot.visible = show && incoming && !!p.plan && t < p.plan.t + .1; if (p.plan) p.spot.position.set(p.plan.x, .021, p.plan.z);
  let lead = null, ok = false;
  if (S && g.state === 'toss') { lead = .47 - (t - g.tossAt); ok = Math.abs(lead) < .085; } else if (incoming && !p.swing) { const c = p.c; if (c && c.d < REACH + .6) { lead = c.t; ok = lead <= .24 && lead >= .07; } }
  p.timing.visible = show && lead !== null && lead > -.2; if (p.timing.visible) { const r = .75 + clamp(lead - .05, 0, 1) * 2.6; p.timing.position.set(p.x, .024, p.z); p.timing.scale.set(r, 1, r); p.timing.material.color.set(ok ? 0x39e65c : 0xffffff); }
  p.base.material.color.set(ok && show ? 0x39e65c : 0xffffff); p.base.material.opacity = ok ? 1 : .55;
}
const tmp = V();
let acc = 0, prev = 0, slow = 0, frames = 0, nextBird = 3; g.wall = 0;
function resize() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); $('app').classList.toggle('split', split()); $('app').classList.toggle('tall', innerWidth < innerHeight); }
addEventListener('resize', resize);
function advance(dt) { acc += dt; while (acc >= DT) { acc -= DT; if (g.screen !== 'setup' && g.screen !== 'end') step(DT); else g.time += DT; } }
function frame(ms) {
  requestAnimationFrame(frame); const raw = (ms - prev) / 1000, dt = clamp(raw, 0, .05); prev = ms; g.wall += dt;
  if (++frames > 40 && raw < .2) { slow = slow * .97 + raw * .03; if (slow > .026 && ratio > 1) { ratio = Math.max(1, ratio - .5); slow = .016; frames = 0; resize(); } }
  if (!g.paused) advance(dt);
  const t = g.time, sdt = g.paused ? 0 : dt; world.update(g.wall);
  if (g.wall > nextBird) { nextBird = g.wall + 2.5 + Math.random() * 5; sfx.bird(); }
  for (const p of players) {
    const c = p.char, setup = g.screen === 'setup', here = !setup || p.i === setupIdx; c.root.visible = here;
    if (setup) { c.root.position.set(0, 0, 12); c.root.rotation.y = spin; c.base = 'idle'; c.hold = null; c.mood = g.time < p.yay ? 1 : 0; c.update(sdt, t, 0, 0); continue; }
    if (g.screen === 'end') { const w = p.i === g.winner; c.root.position.set(w ? -.45 : .75, 0, w ? 12.3 : 10.8); c.root.rotation.y = Math.PI + (w ? .15 : -.25); c.hold = null; c.update(sdt, t, 0, 0); continue; }
    c.root.position.set(p.x, 0, p.z); const ry = p.s > 0 ? 0 : Math.PI, turn = g.state === 'rally' ? clamp(-Math.atan2((ball.x - p.x) * p.s, Math.max(4, Math.abs(ball.z - p.z))) * .5, -.35, .35) : 0; c.root.rotation.y = ry + (p.swing ? 0 : turn);
    p.c = g.state === 'rally' && !p.swing ? predict(p) : null;
    if (g.state === 'rally' && !p.swing) c.hold = p.c && p.c.d < REACH + 1.4 && p.c.t < .75 ? ((p.c.x - p.x) * p.s >= -.05 ? 'fback' : 'bback') : null;
    if (p.swing && !p.swing.done && !p.swing.miss) { c.root.updateMatrixWorld(); if (p.swing.contact - t < .09) c.aimContact(tmp.set(ball.x, ball.y, ball.z)); }
    c.update(sdt, t, p.vx * p.s, p.vz * p.s);
  }
  for (const c of crowd) { c.base = t < cheer ? 'clap' : 'sit'; c.update(sdt, t + c.root.position.z, 0, 0); if (ball.on) c.head.rotation.y = clamp((c.root.position.x < 0 ? 1 : -1) * (c.root.position.z - ball.z) * -.09, -.9, .9) * -1; }
  ballMesh.visible = g.screen !== 'setup' && g.screen !== 'end' && g.state !== 'walk'; ballMesh.position.set(ball.x, ball.y + .03, ball.z);
  if (sdt) { if (g.state === 'rally') hist.unshift([ball.x, ball.y + .03, ball.z]); else hist.pop(); if (hist.length > 15) hist.length = 15; }
  trail.forEach((m, i) => { const h = hist[i + 1]; m.visible = !!h && ballMesh.visible; if (h) m.position.set(...h); });
  puffs.forEach(m => { const a = (t - m.userData.t) / .4; m.visible = a >= 0 && a < 1; if (m.visible) { m.scale.set(1 + a * 3, 1, 1 + a * 3); m.material.opacity = (1 - a) * .8; } });
  const n = split() ? 2 : 1;
  for (let i = 0; i < n; i++) { const v = view(i); aimCamera(i, dt, v.w / v.h); players.forEach(p => markers(p, n > 1 ? i : undefined)); const y = innerHeight - v.y - v.h; renderer.setViewport(v.x, y, v.w, v.h); renderer.setScissor(v.x, y, v.w, v.h); renderer.shadowMap.autoUpdate = i === 0; renderer.render(scene, cams[i]); }
  snap = false;
}

/* ---------- menus ---------- */
const fresh = () => { g.winner = null; g.second = false; g.server = 0; g.best = 0; g.stats = [0, 1].map(() => ({ points: 0, aces: 0, winners: 0 })); g.stats.shown = 0; players.forEach(p => { p.pts = p.games = 0; p.x = 0; p.z = p.s * 12; p.yay = 0; }); };
function show(s) { const was = g.screen; g.screen = s; $('app').dataset.screen = s; for (const id of ['title', 'setup', 'end']) $(id).hidden = id !== s; $('hud').hidden = s !== 'play'; if (s !== was) snap = true; pause(false); resize(); }
function title() { g.demo = true; players.forEach((p, i) => { p.cpu = true; p.name = ''; setLevel(p, 'medium'); const l = randomLook(); l.outfit = i ? 3 : 2; l.gender = i ? 'man' : 'woman'; setChar(p, l); }); fresh(); show('title'); setupServe(); $('call').className = ''; hint(); }
function setup(i) { setupIdx = i; g.demo = true; show('setup'); spin = Math.PI + .3; $('who').textContent = save.mode === 'two' ? `Player ${i + 1}` : 'Your player'; $('name').value = save.looks[i].name; $('go').textContent = save.mode === 'two' && i === 0 ? 'Next: player 2' : 'Play'; setChar(players[i], save.looks[i]); drawSetup(); }
const L = () => save.looks[setupIdx];
const chips = (id, items, key, make) => { const box = $(id); box.replaceChildren(...items.map((it, k) => { const b = document.createElement('button'), v = key === 'gender' ? it.v : k; b.type = 'button'; b.setAttribute('aria-pressed', String(L()[key] === v)); make(b, it); b.onclick = () => { if (key === 'gender' && L().gender !== v) L().hair = 0; L()[key] = v; sfx.ui(); store(); setChar(players[setupIdx], L()); players[setupIdx].yay = g.time + .7; drawSetup(); $(id).children[k].focus(); }; return b; })); };
function drawSetup() {
  const text = (b, s) => b.textContent = s, sw = (names) => (b, c) => { b.className = 'dot'; b.style.setProperty('--c', c); b.setAttribute('aria-label', names); };
  chips('gender', [{ v: 'woman', n: 'Woman' }, { v: 'man', n: 'Man' }], 'gender', (b, it) => text(b, it.n));
  chips('outfit', OUTFITS, 'outfit', (b, it) => { b.className = 'kit'; const i = document.createElement('i'); i.style.background = `linear-gradient(${it.top} 0 52%, ${it.trim} 52% 62%, ${it.bottom} 62%)`; const s = document.createElement('span'); s.textContent = it.name; b.append(i, s); });
  chips('hair', HAIRS[L().gender], 'hair', text); chips('hairColor', HAIR_COLORS, 'hairColor', sw('Hair colour')); chips('skin', SKINS, 'skin', sw('Skin tone'));
}
function play() {
  const two = save.mode === 'two'; g.demo = false; g.input = matchMedia('(pointer: coarse)').matches ? 'touch' : two ? 'keys' : 'mouse';
  players.forEach((p, i) => { p.cpu = !two && i === 1; setLevel(p, save.level); });
  if (!two) { let l; do l = randomLook(); while (l.outfit === save.looks[0].outfit); setChar(players[1], l); players[1].name = pick(NAMES.filter(n => n !== save.looks[0].name)); } else players[1].name = save.looks[1].name || 'Player 2';
  players[0].name = save.looks[0].name || (two ? 'Player 1' : 'You'); setChar(players[0], save.looks[0]); if (two) setChar(players[1], save.looks[1]);
  begin();
}
function begin() { g.demo = false; fresh(); keys.clear(); show('play'); hud(); setupServe(); call('Play!', save.games === 1 ? 'One game' : `First to ${save.games} games`, 1500); $('view').focus(); }
function finish() {
  const w = players[g.winner], l = players[opp(g.winner)], two = save.mode === 'two'; show('end'); ball.on = false; w.char.mood = 1; l.char.mood = -1; cheer = g.time + 6;
  if (two || !w.cpu) { sfx.win(); sfx.clap(60); } else sfx.lose();
  $('endTitle').textContent = w.name === 'You' ? 'You win!' : `${w.name} wins!`; $('endScore').textContent = `${w.games} – ${l.games}`;
  const rows = [['Points won', 'points'], ['Winners', 'winners'], ['Aces', 'aces']]; $('stats').replaceChildren(...[['', players[0].name, players[1].name], ...rows.map(([n, k]) => [n, g.stats[0][k], g.stats[1][k]])].map((r, i) => { const tr = document.createElement('tr'); r.forEach((c, j) => { const d = document.createElement(i && j ? 'td' : 'th'); d.textContent = c; tr.append(d); }); return tr; }));
  $('best').textContent = `Longest rally: ${g.best} shots`;
}
function pause(on) { g.paused = on; $('pause').hidden = !on; if (on) $('resume').focus(); }
const seg = (id, key) => { const all = [...$(id).children], draw = () => { all.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(save[key])))); $('levelRow').classList.toggle('off', save.mode === 'two'); }; all.forEach(b => b.onclick = () => { save[key] = key === 'games' ? +b.dataset.v : b.dataset.v; store(); audio(); sfx.ui(); draw(); }); draw(); };
seg('mode', 'mode'); seg('level', 'level'); seg('games', 'games');
$('start').onclick = () => { audio(); sfx.ui(); setup(0); };
$('back').onclick = () => { sfx.ui(); setupIdx ? setup(0) : title(); };
$('name').oninput = e => { L().name = e.target.value.trim(); store(); };
$('shuffle').onclick = () => { const n = L().name; save.looks[setupIdx] = { ...randomLook(), name: n }; store(); sfx.ui(); setChar(players[setupIdx], L()); players[setupIdx].yay = g.time + .7; drawSetup(); };
$('form').onsubmit = e => { e.preventDefault(); audio(); sfx.ui(); $('name').blur(); save.mode === 'two' && setupIdx === 0 ? setup(1) : play(); };
$('pauseBtn').onclick = () => pause(true); $('resume').onclick = () => { pause(false); $('view').focus(); };
$('restart').onclick = begin; $('again').onclick = begin; $('quit').onclick = title; $('menu').onclick = title;
const drawMute = () => document.querySelectorAll('.mute').forEach(b => b.textContent = save.muted ? 'Sound: off' : 'Sound: on');
document.querySelectorAll('.mute').forEach(b => b.onclick = () => { save.muted = !save.muted; store(); audio(); drawMute(); sfx.ui(); }); drawMute();

title(); $('load').remove(); requestAnimationFrame(frame);
window.parkTennis = { g, players, ball, step, save, setLevel, press, release, predict, begin, play, setup, title, point }; // handy in the console
}
