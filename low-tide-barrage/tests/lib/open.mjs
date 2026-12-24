// Opens the game with a peephole for the tests. The game keeps its workings private, so the page is changed
// on its way to the browser: one line is added at the end of the script. The game's own file isn't touched.
import { readFile } from 'node:fs/promises';

const PEEPHOLE = `
const blasts = [], realBoom = boom; boom = (x, y, r, d, by) => { blasts.push({ x, y, r, d, by }); realBoom(x, y, r, d, by); };
window.ltb = { blasts, WARES, step, fire, useItem, newMatch, newRound, beginTurn, nextTurn, endRound, hurt, carve, ground, menu, store, scuttle,
  get P() { return P; }, get H() { return H; }, get W() { return W; }, get phase() { return phase; }, get cur() { return cur; }, get round() { return round; }, get lap() { return lap; },
  get wind() { return wind; }, get tideTo() { return tideTo; }, get shots() { return shots; }, get cfg() { return cfg; }, get speed() { return speed; }, get mute() { return mute; }, get scale() { return [S, OX, OY, cv.width / cv.getBoundingClientRect().width]; },
  set(o) { if ('wind' in o) wind = o.wind; if ('cur' in o) cur = o.cur; if ('cfg' in o) cfg = o.cfg; if ('lap' in o) lap = o.lap; if ('H' in o) { H = o.H; slabs.clear(); } if ('phase' in o) phase = o.phase; } };
`;
// The game's clock only moves when pump() is called, so timing is exact however slow the computer is.
export const init = () => {
  let next = null, now = 1000; window.requestAnimationFrame = (f) => ((next = f), 1);
  window.pump = (seconds, until) => { for (let t = 0; t < seconds; t += 1 / 60) { const f = next; now += 1000 / 60; f(now); if (until && until()) return true; } return false; };
  // Repeatable chance: the same numbers every time
  window.seed = (n) => { Math.random = () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), n | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }; seed(1);
};
export async function open(page, url) {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8'), end = html.lastIndexOf('}\n</script>');
  if (end < 0) throw new Error('The end of the game script has moved: update tests/lib/open.mjs');
  const body = html.slice(0, end) + PEEPHOLE + html.slice(end);
  await page.route(url + 'low-tide-barrage/', (r) => r.fulfill({ body, contentType: 'text/html' }));
  await page.goto(url + 'low-tide-barrage/'); await page.waitForFunction(() => window.ltb); await page.evaluate(() => { pump(0.1); });
}
