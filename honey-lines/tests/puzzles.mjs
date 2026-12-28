// Checks every puzzle: a sensible board, and exactly one answer.   node honey-lines/tests/puzzles.mjs
import { check, report } from '../../tests/kit.mjs';
import { heading, next, solve } from '../source/make-levels.mjs';
import { levels } from './lib/open.mjs';
const all = await levels();
check('ten puzzles', all.length === 10);
check('no two are the same', new Set(all.map((l) => l.path.join())).size === all.length);
all.forEach((l, k) => {
  const p = l.path, flowers = new Set(p.slice(1, -1).map(String)), joined = p.every((c, i) => !i || heading(l, p[i - 1], c) !== undefined);
  check(`${k + 1}: the route is unbroken and visits nothing twice`, joined && new Set(p).size === p.length && p.every((c) => c >= 0 && c < l.cols * l.rows));
  check(`${k + 1}: twists are only on flowers`, [l.order, l.wind, l.time].every((t) => Object.keys(t).every((c) => flowers.has(c))));
  const r = solve(l); if (k > 3) check(`${k + 1}: very hard`, r.tries > 2500, `${r.tries} moves searched`); else check(`${k + 1}: a warm-up`, r.tries < 200);
  check(`${k + 1}: exactly one answer`, !r.gaveUp && r.found.length === 1 && r.found[0].join() === p.join(), `${p.length - 2} flowers, ${r.tries} moves searched`);
});
// The solver above takes shortcuts, so check it against one that simply tries everything, on small random boards.
{
  let s = 3; const dice = (n) => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32) * n | 0; let wrong = 0, one = 0, many = 0;
  const plain = (l) => { let n = 0; const on = new Set(l.path), been = new Set([l.path[0]]), home = l.path[l.path.length - 1];
    (function go(at, order) { if (n > 1) return; if (at === home) { n += been.size === on.size; return; } for (let d = 0; d < 6; d++) { const m = next(l, at, d); if (!on.has(m) || been.has(m) || (l.wind[at] !== undefined && l.wind[at] !== d) || been.size > (l.time[m] ?? 99) || (l.order[m] && l.order[m] !== order + 1)) continue; been.add(m); go(m, order + (l.order[m] ? 1 : 0)); been.delete(m); } })(l.path[0], 0); return n; };
  for (let t = 0; t < 1500; t++) {
    const l = { cols: 4, rows: 5, path: [dice(20)], order: {}, wind: {}, time: {} };
    for (let k = 0; k < 60; k++) { const m = next(l, l.path[l.path.length - 1], dice(6)); if (m >= 0 && !l.path.includes(m)) l.path.push(m); }
    let n = 0; l.path.slice(1, -1).forEach((c, k) => { const r = dice(9); if (r === 0) l.order[c] = ++n; else if (r < 3) l.wind[c] = heading(l, c, l.path[k + 2]); else if (r === 3) l.time[c] = k + 1 + dice(3); });
    const a = plain(l), b = solve(l).found.length; if (a !== b) wrong++; a === 1 ? one++ : many++;
  }
  check('the solver agrees with trying everything', !wrong && one > 100 && many > 100, `${one} boards with one answer, ${many} with more`);
}
report();
