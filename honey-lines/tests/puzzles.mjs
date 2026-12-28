// Checks every puzzle: a sensible board, and exactly one answer.   node honey-lines/tests/puzzles.mjs
import { check, report } from '../../tests/kit.mjs';
import { heading, solve } from '../source/make-levels.mjs';
import { levels } from './lib/open.mjs';
const all = await levels();
check('ten puzzles', all.length === 10);
check('no two are the same', new Set(all.map((l) => l.path.join())).size === all.length);
all.forEach((l, k) => {
  const p = l.path, flowers = new Set(p.slice(1, -1).map(String)), joined = p.every((c, i) => !i || heading(l, p[i - 1], c) !== undefined);
  check(`${k + 1}: the route is unbroken and visits nothing twice`, joined && new Set(p).size === p.length && p.every((c) => c >= 0 && c < l.cols * l.rows));
  check(`${k + 1}: twists are only on flowers`, [l.order, l.wind, l.time].every((t) => Object.keys(t).every((c) => flowers.has(c))));
  const r = solve(l); check(`${k + 1}: exactly one answer`, !r.gaveUp && r.found.length === 1 && r.found[0].join() === p.join(), `${p.length - 2} flowers, ${r.tries} moves searched`);
});
report();
