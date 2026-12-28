// Works out how hard every hole is, and finds a way to play each one in par. Takes about five minutes.
// node crooked-cup/tests/lib/solve.mjs                 every hole, and rewrites solutions.json
// node crooked-cup/tests/lib/solve.mjs garden:3 clock  only these, keeping the others
// It hits a ball in every direction from every tile a ball can stop on. "average" is what a very good player with slightly
// shaky hands would take. People take more. "one" is the share of all possible tee shots that go straight in.
import { fork } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { physics } from './open.mjs';
const S = await physics(), { T, DT } = S, FILE = new URL('./solutions.json', import.meta.url);
// The average moves by a few tenths between runs on holes with moving parts, so the ranges are wide.
export const RANGE = { 1: [1, 1.7], 2: [1.1, 2.7], 3: [1.45, 3.7] };

function play(H, p, a, power, t) { const b = S.newBall(p); S.strike(H, b, a, power); let r = ''; while (!r) { r = S.step(H, b, t); t += DT; } return { r, b, t }; }
function solve(ci, hi) {
  const c = S.COURSES[ci], H = S.buildHole(c.holes[hi], c.id), NA = 120, NP = 8, tiles = new Map(), queue = [];
  const key = (p) => `${Math.floor(p.x / T)},${Math.floor(p.y / T)}`, angle = (a) => (a * Math.PI * 2) / NA;
  const add = (p) => { const k = key(p); if (!tiles.has(k)) { tiles.set(k, { x: p.x, y: p.y, out: [] }); queue.push(k); } return k; };
  const tee = add(H.tee);
  while (queue.length) { const p = tiles.get(queue.shift()); for (let a = 0; a < NA; a++) for (let i = 0; i < NP; i++) { const q = play(H, p, angle(a), (i + 1) / NP, Math.random() * 60); p.out.push(q.r === 'rest' ? add(q.b) : q.r); } }
  const mean = new Map([...tiles.keys()].map((k) => [k, 8]));
  for (let n = 0; n < 25; n++) for (const [k, p] of tiles) {
    let best = 9; const v = (a, i) => { const o = p.out[((a + NA) % NA) * NP + Math.min(NP - 1, Math.max(0, i))]; return o === 'cup' ? 0 : o === 'lost' ? 1 + mean.get(k) : mean.get(o); };
    for (let a = 0; a < NA; a++) for (let i = 0; i < NP; i++) best = Math.min(best, 1 + (2 * v(a, i) + v(a - 1, i) + v(a + 1, i) + v(a, i - 1) + v(a, i + 1)) / 6);
    mean.set(k, Math.min(8, best));
  }
  // an exact list of shots that gets round in par, for holes.mjs to replay: [angle, power, clock]
  const few = new Map([...tiles.keys()].map((k) => [k, 99]));
  for (let n = 0; n < 9; n++) for (const [k, p] of tiles) for (const o of p.out) if (o === 'cup') few.set(k, 1); else if (o !== 'lost') few.set(k, Math.min(few.get(k), 1 + few.get(o)));
  const find = (p, n, first) => {
    const next = [];
    for (let w = 0; w < 6; w++) for (let a = 0; a < NA * 2; a++) for (let i = 0; i < 12; i++) {
      const shot = [+(angle(a) / 2).toFixed(4), +((i + 1) / 12).toFixed(3), +(w * 0.7).toFixed(1)], q = play(H, p, ...shot);
      if (q.r === 'cup') return [shot];
      if (n > 1 && q.r === 'rest' && next.length < 60 && (few.get(key(q.b)) ?? 9) < n) next.push([shot, { x: q.b.x, y: q.b.y }]);
    }
    for (const [shot, at] of next.sort((x, y) => mean.get(key(x[1])) - mean.get(key(y[1]))).slice(0, 12)) { const rest = find(at, n - 1); if (rest) return [shot, ...rest]; }
    return null;
  };
  const t = tiles.get(tee).out;
  return { id: `${c.id}:${hi + 1}`, name: H.name, par: H.par, mean: mean.get(tee), one: t.filter((o) => o === 'cup').length / t.length, stuck: [...few].filter(([, n]) => n > 6).length, shots: find(H.tee, H.par) };
}
if (process.send) process.on('message', ([c, h]) => process.send(solve(c, h)));
else {
  const only = process.argv.slice(2), jobs = S.COURSES.flatMap((c, i) => c.holes.map((_, j) => [i, j])).filter(([i, j]) => !only.length || only.includes(S.COURSES[i].id) || only.includes(`${S.COURSES[i].id}:${j + 1}`)), order = jobs.map(([i, j]) => `${S.COURSES[i].id}:${j + 1}`), done = {};
  await Promise.all(cpus().map(() => new Promise((ok, no) => { const w = fork(fileURLToPath(import.meta.url)); const next = () => { const j = jobs.shift(); if (j) w.send(j); else { w.kill(); ok(); } }; w.on('message', (r) => { done[r.id] = r; next(); }); w.on('error', no); w.on('exit', (code) => code && no(new Error('a worker stopped'))); next(); })));
  const all = existsSync(FILE) ? JSON.parse(readFileSync(FILE)) : {}; let bad = 0;
  for (const id of order) { const r = done[id], [lo, hi] = RANGE[r.par], ok = r.mean >= lo && r.mean <= hi && r.shots && !r.stuck; if (!ok) bad++; if (r.shots) all[id] = r.shots; console.log(`${ok ? 'ok  ' : 'LOOK'} ${id.padEnd(10)} ${r.name.padEnd(22)} par ${r.par}, average ${r.mean.toFixed(2)}, one ${(r.one * 100).toFixed(1)}%, solution ${r.shots ? r.shots.length : 'NONE'}${r.stuck ? `, ${r.stuck} places to get stuck` : ''}`); }
  const sorted = S.COURSES.flatMap((c) => c.holes.map((_, j) => `${c.id}:${j + 1}`)).filter((k) => all[k]);
  writeFileSync(FILE, '{\n' + sorted.map((k) => `"${k}": ${JSON.stringify(all[k])}`).join(',\n') + '\n}\n'); process.exitCode = bad ? 1 : 0;
}
