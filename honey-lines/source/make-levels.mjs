// Makes very hard puzzles, each with exactly one answer, ready to paste into LEVELS in index.html.
//   node honey-lines/source/make-levels.mjs <recipe> [seed] [seconds]     recipe: a name from RECIPES below
// It draws a random route over a big board, covers it with clues, then takes away every clue it can while there is
// still only one answer. It keeps going until the time is up and prints the hardest puzzle inside the recipe's range.
import { fileURLToPath } from 'node:url';
const SIX = [0, 1, 2, 3, 4, 5];
export const steps = (r) => r % 2 ? [[0,1],[1,1],[1,0],[0,-1],[-1,0],[-1,1]] : [[0,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0]];
export const next = (L, i, d) => { const [a, b] = steps(i / L.cols | 0)[d], y = (i / L.cols | 0) + a, x = i % L.cols + b; return x < 0 || y < 0 || x >= L.cols || y >= L.rows ? -1 : y * L.cols + x; };
export const heading = (L, a, b) => SIX.find((d) => next(L, a, d) === b);

// Finds the answers, stopping after two. It looks ahead: it turns back as soon as a flower is cut off or can't be left.
// tries: how many moves it had to look at, the measure of difficulty used here.
export function solve(L, limit = 3e6) {
  const cells = L.path, N = cells.length, size = L.cols * L.rows, start = cells[0], home = cells[N - 1], on = new Uint8Array(size), been = new Uint8Array(size), out = [], into = [];
  for (const c of cells) on[c] = 1;
  for (let c = 0; c < size; c++) { out[c] = []; into[c] = []; }
  for (const c of cells) if (c !== home) for (const d of SIX) { if (L.wind[c] !== undefined && L.wind[c] !== d) continue; const m = next(L, c, d); if (m >= 0 && on[m] && m !== start) { out[c].push(m); into[m].push(c); } }
  const found = [], line = [start], stack = new Int32Array(size), seen = new Int32Array(size), far = new Int32Array(size); let tries = 0, stamp = 0;
  const hopeless = (at, order) => {
    let must = -1;
    for (const c of cells) {
      if (been[c]) continue; let ways = 0, ins = 0, outs = 0, only = -1;
      for (const m of into[c]) if (!been[m] || m === at) { ins++; only = m; }
      if (!ins) return true;
      if (ins === 1 && only === at) { if (must >= 0) return true; must = c; }
      if (c === home) continue;
      for (const m of out[c]) if (!been[m]) { outs++; if (!into[c].includes(m)) ways++; }
      if (!outs || ins + ways < 2) return true;
    }
    // everything left must be within reach, moonflowers in time
    stamp++; let head = 0, tail = 0, n = 0; stack[tail++] = at; seen[at] = stamp; far[at] = 0;
    while (head < tail) { const c = stack[head++]; for (const m of out[c]) if (!been[m] && seen[m] !== stamp) { seen[m] = stamp; far[m] = far[c] + 1; n++; if (L.time[m] !== undefined && line.length - 1 + far[m] > L.time[m]) return true; if (m !== home) stack[tail++] = m; } }
    return n < N - line.length;
  };
  (function go(at, order) {
    if (found.length > 1 || tries > limit) return; tries++;
    if (at === home) { if (line.length === N) found.push([...line]); return; }
    if (hopeless(at, order)) return;
    const near = out[at].filter((m) => !been[m] && (m !== home || line.length === N - 1) && (L.time[m] === undefined || line.length <= L.time[m]) && (!L.order[m] || L.order[m] === order + 1));
    if (near.length > 1) near.sort((a, b) => out[a].filter((m) => !been[m]).length - out[b].filter((m) => !been[m]).length);
    for (const m of near) { been[m] = 1; line.push(m); go(m, order + (L.order[m] ? 1 : 0)); line.pop(); been[m] = 0; }
  })((been[start] = 1, start), 0);
  return { found, tries, gaveUp: tries > limit };
}

// garden: 0 Clover Lawn, 1 Breezy Terrace, 2 Moonlight Bed. gaps: ponds and stones. The rest: how many clues to begin with.
// range: how hard. The four easier gardens in the game score between 43 and 107 on the same measure.
export const RECIPES = {
  clover1: { garden: 0, cols: 6, rows: 9, gaps: 11, order: 24, wind: 0, time: 0, range: [500, 3000] },
  breezy1: { garden: 1, cols: 6, rows: 10, gaps: 8, order: 0, wind: 26, time: 0, range: [1000, 6000] },
  moon1: { garden: 2, cols: 6, rows: 10, gaps: 8, order: 0, wind: 18, time: 8, range: [2000, 10000] },
  clover2: { garden: 0, cols: 7, rows: 11, gaps: 13, order: 24, wind: 14, time: 0, range: [4000, 20000] },
  breezy2: { garden: 1, cols: 7, rows: 11, gaps: 10, order: 6, wind: 26, time: 0, range: [8000, 40000] },
  moon2: { garden: 2, cols: 7, rows: 12, gaps: 12, order: 12, wind: 34, time: 9, range: [12000, 60000] },
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const recipe = RECIPES[process.argv[2]]; if (!recipe) throw new Error('Name a recipe: ' + Object.keys(RECIPES).join(', '));
  let s = Number(process.argv[3]) || 1; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32, dice = (n) => rnd() * n | 0;
  const shuffle = (a) => { for (let i = a.length; i > 1;) { const j = dice(i--); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const { garden, cols, rows, gaps, range } = recipe, B = { cols, rows }, size = cols * rows, near = Array.from({ length: size }, (_, i) => SIX.map((d) => next(B, i, d)).filter((m) => m >= 0));
  // A random route through every cell but the gaps. It grows at both ends, and re-ties itself when stuck.
  const route = () => {
    for (;;) {
      const gap = new Set(); while (gap.size < gaps) { const c = dice(size); if (near[c].filter((m) => gap.has(m)).length < 2) gap.add(c); }
      const want = size - gaps; let p = [dice(size)]; while (gap.has(p[0])) p = [dice(size)];
      for (let t = 0, extra = 0; t < 60000 && extra < 4000; t++) {
        if (rnd() < 0.5) p.reverse();
        const e = p[p.length - 1], m = near[e][dice(near[e].length)]; if (gap.has(m)) continue;
        const k = p.indexOf(m);
        if (k < 0) p.push(m); else if (k < p.length - 2) p = [...p.slice(0, k + 1), ...p.slice(k + 1).reverse()];
        if (p.length === want) extra++;
      }
      if (p.length === want && !near[p[0]].includes(p[want - 1])) return p;
    }
  };
  const stop = Date.now() + (Number(process.argv[4]) || 45) * 1000, budget = range[1]; let best = null, made = 0;
  while (Date.now() < stop) {
    const path = route(), L = { garden, cols, rows, path, order: {}, wind: {}, time: {} }, n = path.length;
    const pick = (many, a = 2, b = n - 2) => shuffle(Array.from({ length: b - a }, (_, i) => i + a)).slice(0, many).sort((x, y) => x - y);
    pick(recipe.time, 3, 21).forEach((k) => (L.time[path[k]] = k + dice(3)));
    pick(recipe.order).forEach((k) => { if (L.time[path[k]] === undefined) L.order[path[k]] = 1; });
    pick(recipe.wind).forEach((k) => { const c = path[k]; if (L.time[c] === undefined && !L.order[c]) L.wind[c] = heading(B, c, path[k + 1]); });
    const count = () => { let i = 0; for (const c of path) if (L.order[c]) L.order[c] = ++i; }; count();
    let r = solve(L, budget); if (r.found.length !== 1 || r.gaveUp) continue;
    for (const [kind, c] of shuffle(['order', 'wind', 'time'].flatMap((k) => Object.keys(L[k]).map((c) => [k, c])))) {
      if (Date.now() > stop + 5000) break;
      if (kind === 'time' && Object.keys(L.time).length <= 3) continue; // a moonlit garden keeps a few moonflowers
      const was = L[kind][c]; delete L[kind][c]; count(); const q = solve(L, budget);
      if (q.found.length === 1 && !q.gaveUp) r = q; else { L[kind][c] = was; count(); }
    }
    made++; if (r.tries >= range[0] && (!best || r.tries > best.tries)) best = { ...L, tries: r.tries };
  }
  console.error(`${process.argv[2]}: ${made} made, best ${best?.tries}`);
  if (best) { const { tries, ...L } = best; console.log(JSON.stringify(L)); }
}
