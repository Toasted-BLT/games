// Makes new puzzles, each with exactly one answer, and prints them ready to paste into LEVELS in index.html.
//   node honey-lines/source/make-levels.mjs [seed]
// The recipes at the bottom made levels 1, 2, 3, 5, 6, 8 and 10. Levels 4, 7 and 9 came from an earlier version of this script.
import { fileURLToPath } from 'node:url';
export const steps = (r) => r % 2 ? [[0,1],[1,1],[1,0],[0,-1],[-1,0],[-1,1]] : [[0,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0]];
export const next = (L, i, d) => { const [a, b] = steps(i / L.cols | 0)[d], y = (i / L.cols | 0) + a, x = i % L.cols + b; return x < 0 || y < 0 || x >= L.cols || y >= L.rows ? -1 : y * L.cols + x; };
const SIX = [0, 1, 2, 3, 4, 5];
export const heading = (L, a, b) => SIX.find((d) => next(L, a, d) === b);

// Finds the answers, stopping after two. tries: how many moves were looked at, a rough measure of difficulty.
export function solve(L, limit = 3e6) {
  const all = new Set(L.path), N = L.path.length, been = new Set([L.path[0]]), home = L.path[N - 1], found = [], line = [L.path[0]]; let tries = 0;
  (function go(at, order) {
    if (found.length > 1 || ++tries > limit) return;
    if (at === home) { found.push([...line]); return; }
    for (const d of SIX) {
      if (L.wind[at] !== undefined && L.wind[at] !== d) continue;
      const m = next(L, at, d); if (m < 0 || !all.has(m) || been.has(m) || (m === home && line.length !== N - 1)) continue;
      if (L.time[m] !== undefined && line.length > L.time[m]) continue;
      if (L.order[m] && L.order[m] !== order + 1) continue;
      been.add(m); line.push(m); go(m, order + (L.order[m] ? 1 : 0)); line.pop(); been.delete(m);
    }
  })(L.path[0], 0);
  return { found, tries, gaveUp: tries > limit };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let s = Number(process.argv[2]) || 23; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const shuffle = (a) => { for (let i = a.length; i > 1;) { const j = rnd() * i-- | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const walk = (cols, rows, len) => {
    const L = { cols, rows };
    for (;;) {
      const p = [rnd() * cols * rows | 0], been = new Set(p), free = (q) => SIX.map((d) => next(L, q, d)).filter((m) => m >= 0 && !been.has(m));
      while (p.length < len) { const o = shuffle(free(p[p.length - 1])).sort((a, b) => free(a).length - free(b).length); if (!o.length) break; const n = rnd() < 0.65 ? o[0] : o[o.length - 1]; p.push(n); been.add(n); }
      if (p.length === len && heading(L, p[0], p[len - 1]) === undefined) return p;
    }
  };
  // no long straight runs, and every row and column used, so the board fills its frame
  const lively = ({ cols, rows, path }) => { let run = 1, long = 0; for (let i = 2; i < path.length; i++) { run = heading({ cols, rows }, path[i - 1], path[i]) === heading({ cols, rows }, path[i - 2], path[i - 1]) ? run + 1 : 1; if (run > 2) long++; } return long < 2 && new Set(path.map((i) => i % cols)).size === cols && new Set(path.map((i) => i / cols | 0)).size === rows; };
  const make = (garden, cols, rows, len, twist) => {
    let kept = null;
    for (let t = 0; t < 6000; t++) {
      const L = { garden, cols, rows, path: walk(cols, rows, len), order: {}, wind: {}, time: {} }; if (!lively(L)) continue;
      const pick = (n, from = 2, to = len - 2) => shuffle(Array.from({ length: to - from }, (_, i) => i + from)).slice(0, n).sort((a, b) => a - b);
      twist({ number: (n) => pick(n).forEach((k, i) => (L.order[L.path[k]] = i + 1)), blow: (n, a, b) => pick(n, a, b).forEach((k) => { if (L.time[L.path[k]] === undefined) L.wind[L.path[k]] = heading(L, L.path[k], L.path[k + 1]); }), wilt: (n, to) => pick(n, 2, to).forEach((k) => (L.time[L.path[k]] = k + (rnd() * 2 | 0))) });
      const r = solve(L, 60000); if (r.found.length === 1 && !r.gaveUp) { kept = L; break; }
    }
    if (!kept) throw new Error('No puzzle found: try another seed, more twists or fewer flowers');
    console.log('  ' + JSON.stringify(kept) + ',');
  };
  make(0, 3, 4, 10, () => {});
  make(0, 4, 5, 15, (t) => t.number(2));
  make(0, 5, 6, 21, (t) => t.number(4));
  make(1, 4, 5, 15, (t) => t.blow(3));
  make(1, 5, 6, 22, (t) => t.blow(5));
  make(2, 4, 6, 18, (t) => t.wilt(4, 10));
  make(2, 5, 7, 29, (t) => { t.wilt(3, 11); t.blow(4, 11); t.number(3); });
}
