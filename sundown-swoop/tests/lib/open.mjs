// Opens the game with a peephole for the tests: one line is added at the end of the script on its way to the
// browser, so the tests can look inside. The game's own file isn't touched.
import { readFile } from 'node:fs/promises';
const PEEPHOLE = `
window.sds = { ghost, rivalDay, boards, stopwatch, get track() { return track; }, get steps() { return steps; }, get rival() { return rival; }, BIRDS, TRAITS, EVEN, ROUTES, POWERS, STEP, step, pilot, ground, slope, begin, reset, grab, save, drawBird, newPose, animate,
  get bird() { return bird; }, get pts() { return pts; }, get things() { return things; }, get route() { return route; }, get state() { return state; }, get paused() { return paused; }, get day() { return day; }, get left() { return left; }, get combo() { return combo; }, get volleys() { return volleys; }, get cherries() { return cherries; }, get tail() { return tail; }, get cushion() { return cushion; }, get holding() { return holding; }, get longest() { return longest; }, get zones() { return zones; }, get puddles() { return puddles; }, get storms() { return storms; }, get cows() { return cows; }, get beams() { return beams; }, get moos() { return moos; }, get feel() { return feel; }, get pull() { return pull; }, get heft() { return heft; }, get heftLeft() { return heftLeft; }, get marks() { return marks; }, choose, get hits() { return hits; }, WEATHER,
  set(o) { if ('holding' in o) holding = o.holding; if ('day' in o) day = o.day; if ('state' in o) state = o.state; if ('cushion' in o) cushion = o.cushion; } };
`;
// The game's clock only moves when pump() is called, so timing is exact however slow the computer is.
export const init = () => {
  let next = null, now = 1000; window.requestAnimationFrame = (f) => ((next = f), 1);
  window.pump = (seconds, each) => { for (let t = 0; t < seconds; t += 1 / 60) { if (each && each()) return true; const f = next; now += 1000 / 60; f(now); } return false; };
};
export async function open(page, url) {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8'), end = html.lastIndexOf('}\n</script>');
  if (end < 0) throw new Error('The end of the game script has moved: update tests/lib/open.mjs');
  await page.route(url + 'sundown-swoop/', (r) => r.fulfill({ body: html.slice(0, end) + PEEPHOLE + html.slice(end), contentType: 'text/html' }));
  await page.route(url + 'sundown-swoop/board.js', async (r) => r.fulfill({ body: await readFile(new URL('./pretend-board.js', import.meta.url), 'utf8'), contentType: 'text/javascript' })); // never the real scores
  await page.goto(url + 'sundown-swoop/'); await page.waitForFunction(() => window.sds); await page.evaluate(() => { if (window.pump) pump(0.1); });
}
