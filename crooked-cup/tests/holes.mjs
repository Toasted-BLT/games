// Checks all 54 holes without a browser: the maps, that each can be played in par, and that no shot breaks the physics.
// node crooked-cup/tests/holes.mjs [--shots=150]   (wild shots for each hole)
// If you change a hole or the physics on purpose, run lib/solve.mjs first to find new solutions.
import { readFileSync } from 'node:fs';
import { check, option, report } from '../../tests/kit.mjs';
import { physics } from './lib/open.mjs';
const S = await physics(), { DT } = S, solved = JSON.parse(readFileSync(new URL('./lib/solutions.json', import.meta.url))), SHOTS = option('shots', 150);
check('three courses', S.COURSES.length === 3);
for (const c of S.COURSES) {
  console.log(c.name); const pars = c.holes.map((h) => h.p), wrong = [], unsolved = [], faults = []; let longest = 0;
  check('18 holes', c.holes.length === 18); check('pars run from 1 to 3', pars[0] === 1 && pars[17] === 3 && pars.every((p) => [1, 2, 3].includes(p)), `total ${pars.reduce((a, b) => a + b)}`);
  c.holes.forEach((h, i) => {
    const H = S.buildHole(h, c.id), n = i + 1;
    if (!H.tee || !H.cup || (h.m.match(/T/g) || []).length !== 1 || (h.m.match(/H/g) || []).length !== 1 || /[^\sabcdTH.,~o<>^v#]/.test(h.m)) wrong.push(n);
    let at = H.tee, r = ''; const list = solved[`${c.id}:${n}`] || [];
    for (const [a, p, t0] of list) { const b = S.newBall(at); S.strike(H, b, a, p); let t = t0; r = ''; while (!r) { r = S.step(H, b, t); t += DT; } at = { x: b.x, y: b.y }; if (r === 'lost') break; }
    if (r !== 'cup' || list.length > h.p) unsolved.push(n);
    for (let k = 0; k < SHOTS; k++) {
      const b = S.newBall(at === H.tee || k % 2 ? H.tee : at); S.strike(H, b, Math.random() * 7, Math.random()); let t = Math.random() * 60, e = '', s = 0;
      while (!e && s++ < 20 / DT) { e = S.step(H, b, t); t += DT; if (!Number.isFinite(b.x + b.y + b.vx + b.vy)) e = 'nonsense'; }
      if (e === 'rest' && !H.inside(b.x, b.y)) e = 'through a wall'; longest = Math.max(longest, b.age);
      if (!['cup', 'lost', 'rest'].includes(e)) faults.push(`hole ${n}: ${e || 'never stopped'}`);
    }
  });
  check('every map is complete', !wrong.length, wrong.join(', ')); check('every hole can be played in par', !unsolved.length, unsolved.length ? 'not ' + unsolved.join(', ') : '');
  check('wild shots always end sensibly', !faults.length, faults.slice(0, 3).join('; ') || `longest ${longest.toFixed(1)} seconds`);
}
report();
