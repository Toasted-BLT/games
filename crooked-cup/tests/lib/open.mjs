// Opens the game with a peephole for the tests: one line is added at the end of the script on its way to the
// browser, so the tests can look inside. The game's own file isn't touched.
import { readFile } from 'node:fs/promises';
const FILE = new URL('../../index.html', import.meta.url);
const PEEPHOLE = `
window.cc = { COURSES, save, startRound, menu, toScreen, get H() { return H; }, get b() { return b; }, get mode() { return mode; }, get ang() { return ang; }, get power() { return power; }, get strokes() { return strokes; }, get round() { return round; }, get clock() { return clock; }, get who() { return round && round.players[round.order[turn]].name; },
  shoot(a, p, t) { clock = t; debt = 0; ang = a; power = p; hit(); } };
`;
// The game's clock only moves when pump() is called, so timing is exact however slow the computer is.
export const init = () => {
  let next = null, now = 1000; window.requestAnimationFrame = (f) => ((next = f), 1);
  window.pump = (seconds, until) => { for (let t = 0; t < seconds; t += 1 / 60) { if (until && until()) return true; const f = next; now += 1000 / 60; f(now); } return !!(until && until()); };
};
export async function open(page, url) {
  const html = await readFile(FILE, 'utf8'), end = html.lastIndexOf('}\n</script>');
  if (end < 0) throw new Error('The end of the game script has moved: update tests/lib/open.mjs');
  await page.route(url + 'crooked-cup/', (r) => r.fulfill({ body: html.slice(0, end) + PEEPHOLE + html.slice(end), contentType: 'text/html' }));
  await page.goto(url + 'crooked-cup/'); await page.waitForFunction(() => window.cc); await page.evaluate(() => { if (window.pump) pump(0.1); });
}
// The physics and the holes on their own, without a browser
export async function physics() {
  const html = await readFile(FILE, 'utf8'), a = html.indexOf('/* ---------- physics (sim:start)'), z = html.indexOf('/* ---------- sim:end');
  if (a < 0 || z < 0) throw new Error('The sim:start and sim:end comments have moved: update tests/lib/open.mjs');
  return (0, eval)(html.slice(a, z) + ';({ buildHole, strike, step, newBall, COURSES, T, DT, LIMIT })');
}
