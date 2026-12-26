// Every bird flies every route many times, with a skilled and a clumsy player, to check that no bird is best at everything.
// node sundown-swoop/tests/birds.mjs [--flights=30]
import { DESKTOP, check, inBrowser, option, report } from '../../tests/kit.mjs';
import { init, open } from './lib/open.mjs';
const N = option('flights', 30), ROUTES = ['barley', 'violet', 'copper', 'whistle', 'puddle', 'thunder'], IDS = ['pip', 'biscuit', 'mabel', 'mango', 'gus', 'florence'], all = [];
const fly = ([id, N]) => [true, false].flatMap((skilled) => ['barley', 'violet', 'copper', 'whistle', 'puddle', 'thunder'].map((route) => {
  const S = sds; let seed = 5, spare = 0, won = 0, speed = 0, height = 0, n = 0; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647; S.save.mute = true; S.save.bird = id; S.save.route = route;
  for (let k = 0; k < N; k++) {
    S.begin(); const past = []; let lag = 20; while (S.state === 'fly') { if (past.length % 60 === 0) lag = 12 + Math.floor(R() * 22); past.push(past.length % 4 ? past[past.length - 1] : skilled ? S.pilot() : S.slope(S.bird.x) > .08); S.set({ holding: past[Math.max(0, past.length - lag)] }); S.step(); speed += S.bird.speed; height += S.ground(S.bird.x) - S.bird.y; n++; }
    if (S.state === 'home') won++; spare += S.route.day - S.day - (1 - Math.min(1, S.bird.x / S.route.end)) * S.route.day; // short of the nest counts as less than nothing
  }
  return { id, skilled, route, spare: spare / N, won: won / N * 100, speed: speed / n, height: height / n };
}));
await inBrowser(IDS.map((id) => ({ name: id, view: DESKTOP, init, run: async (page, url) => { await open(page, url); all.push(...await page.evaluate(fly, [id, N])); } })));
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, get = (skilled, id, route) => all.find((q) => q.skilled === skilled && q.id === id && q.route === route);
for (const skilled of [true, false]) { console.log(`\nSeconds to spare, ${skilled ? 'skilled' : 'clumsy'} player`); console.table(Object.fromEntries(IDS.map((id) => [id, { ...Object.fromEntries(ROUTES.map((r) => [r, +get(skilled, id, r).spare.toFixed(1)])), average: +mean(ROUTES.map((r) => get(skilled, id, r).spare)).toFixed(1), won: Math.round(mean(ROUTES.map((r) => get(skilled, id, r).won))) }]))); }
const best = ROUTES.map((r) => IDS.slice().sort((a, b) => get(true, b, r).spare - get(true, a, r).spare)[0]), averages = IDS.map((id) => mean(ROUTES.map((r) => get(true, id, r).spare)));
console.log('Best on each route:', ROUTES.map((r, i) => `${r} ${best[i]}`).join(', '));
check('no bird is best on more than two routes', IDS.every((id) => best.filter((b) => b === id).length <= 2)); check('at least five birds are the best somewhere', new Set(best).size >= 5, new Set(best).size);
check('the birds are close overall', Math.max(...averages) - Math.min(...averages) < 4, `${(Math.max(...averages) - Math.min(...averages)).toFixed(1)} s between best and worst average`);
const calm = (what) => IDS.map((id) => [id, Math.round(mean(ROUTES.slice(0, 3).map((r) => get(true, id, r)[what])))]).sort((a, b) => b[1] - a[1]);
check('Mango really is the fastest', calm('speed')[0][0] === 'mango', calm('speed').join(' ')); check('Mabel really flies highest', calm('height')[0][0] === 'mabel', calm('height').join(' '));
check('a skilled player can win every route with every bird', IDS.every((id) => ROUTES.every((r) => get(true, id, r).won >= 60)), `lowest ${Math.min(...all.filter((q) => q.skilled).map((q) => q.won)).toFixed(0)}% win`);
report();
