// Plays the game through its own menus and controls in a real browser: mouse, keyboard and touch.
// node sundown-swoop/tests/play.mjs
import { DESKTOP, PHONE, check, inBrowser, noSideScroll, report } from '../../tests/kit.mjs';
import { init, open } from './lib/open.mjs';
const get = (page, what) => page.evaluate((w) => sds[w], what), pump = (page, s) => page.evaluate((q) => { pump(q); }, s);
const autopilot = (page, s) => page.evaluate((q) => pump(q, () => { sds.set({ holding: sds.pilot() }); return sds.state === 'done'; }), s);
const wide = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true };
await inBrowser([
  { name: 'mouse', view: DESKTOP, init, run: async (page, url) => {
    await open(page, url); await noSideScroll(page, 'menu'); check('the menu starts with the routes', (await page.isVisible('#routes')) && !(await page.isVisible('#birds'))); await page.click('[data-route=barley]'); check('then the birds', (await page.isVisible('#birds')) && !(await page.isVisible('#routes'))); await noSideScroll(page, 'birds'); check('there are seven birds', (await page.locator('[data-bird]').count()) === 7 && (await page.evaluate(() => Object.keys(sds.BIRDS).length)) === 7);
    for (const id of await page.evaluate(() => Object.keys(sds.BIRDS).filter((b) => !sds.BIRDS[b].only))) { await page.click(`[data-bird=${id}]`); await pump(page, .3); check(`${id} can be chosen`, (await page.evaluate(() => sds.save.bird)) === id && (await page.getAttribute(`[data-bird=${id}]`, 'aria-pressed')) === 'true'); }
    check('the ratings follow the chosen bird', (await page.locator('#about li').count()) === 6 && (await page.textContent('#about p')).startsWith('Springs')); check('every bird has its own traits', await page.evaluate(() => new Set(Object.values(sds.TRAITS).map((t) => JSON.stringify(t))).size === 7));
    await page.click('#bGo'); check('Fly starts the day', (await get(page, 'state')) === 'fly' && (await get(page, 'day')) === 0); await pump(page, .3);
    await page.mouse.move(500, 300); await page.mouse.down(); await pump(page, .4); check('holding the mouse dives and tucks the wings', await page.evaluate(() => sds.bird.dive && sds.bird.pose.fold > .9)); await page.mouse.up(); await pump(page, .6); check('letting go opens them', await page.evaluate(() => !sds.bird.dive && sds.bird.pose.fold < .5));
    await page.click('#bPause'); const d = await get(page, 'day'); await pump(page, 1); check('pausing stops the day', (await get(page, 'day')) === d && (await page.isVisible('#cOn'))); await page.click('#cOn'); await pump(page, .5); check('and it carries on', (await get(page, 'day')) > d);
    await autopilot(page, 120); const v = await get(page, 'volleys'); check('perfect volleys happen', v > 4, v); check('the route can be finished', (await page.textContent('#card h2')) === 'Home before dark'); check('the best time is kept', await page.evaluate(() => JSON.parse(localStorage['sds-save']).best.barley.left > 0));
    await page.click('#cNext'); check('Next route moves on', (await page.evaluate(() => sds.route.id)) === 'violet' && (await get(page, 'state')) === 'fly');
    await page.evaluate(() => { sds.set({ day: sds.route.day - .5 }); }); await pump(page, 1); check('sunset ends the flight', (await get(page, 'state')) === 'night'); await pump(page, 4); check('and says so', (await page.textContent('#card h2')) === 'The sun has set'); await page.click('#cMenu'); check('back to the menu', await page.isVisible('#routes'));
    const barley = await page.textContent('[data-route=barley]'); check('a played route shows its description and its best time', barley.includes('Gentle hills') && /Best \d:\d\d with Florence/.test(barley), barley);
    await page.reload(); await page.waitForFunction(() => window.sds); check('bird and route are remembered', (await page.evaluate(() => sds.save.bird + sds.save.route)) === 'florenceviolet');
  } },
  { name: 'rules', view: DESKTOP, init, run: async (page, url) => {
    await open(page, url); await page.click('[data-route=barley]'); await page.click('#bGo');
    const r = await page.evaluate(() => {
      const S = sds, o = {}; S.TRAITS.pip = { ...S.EVEN }; S.begin(); for (let i = 0; i < 1200; i++) S.step(); const t = (kind) => ({ x: S.bird.x, y: S.bird.y, kind });
      let d = S.day; S.grab(t('sundrop')); o.sundrop = d - S.day; d = S.day; S.grab(t('cherry')); o.cherry = d - S.day; const run = (gust) => { S.begin(); if (gust) S.grab(t('tailwind')); for (let i = 0; i < 300; i++) S.step(); return S.bird.x; }; o.tailwind = run(true) - run(false); S.grab(t('thermal')); o.thermal = S.bird.vy; S.grab(t('cushion')); o.cushion = S.cushion;
      // the same launch with and without the bonus: a perfect volley must leave the hill faster
      S.begin(); const b = S.bird; let before = 0, gain = 0, n = 0; while (S.state === 'fly' && n < 5) { S.set({ holding: S.pilot() }); before = Math.hypot(b.vx, b.vy); const c = S.volleys; S.step(); if (S.volleys > c) { gain += S.bird.speed - before; n++; } } o.gain = gain / n;
      o.kinds = [...new Set(S.things.map((q) => q.kind))].length; const L = S.pts.slice(2, -2), hi = L.map((p, i) => i ? Math.abs(p.y - L[i - 1].y) : 0).slice(1), wi = L.map((p, i) => i ? p.x - L[i - 1].x : 0).slice(1); o.h = [Math.min(...hi), Math.max(...hi)]; o.w = [Math.min(...wi), Math.max(...wi)]; return o;
    });
    check('a sundrop adds 6 seconds', Math.abs(r.sundrop - 6) < .01); check('20 cherries add a second', Math.abs(r.cherry - .05) < .001); check('a tailwind takes you further in the same time', r.tailwind > 100, Math.round(r.tailwind)); check('a thermal lifts you', r.thermal < -500); check('a cushion lasts', r.cushion > 8);
    check('a perfect volley adds speed', r.gain > 60, `${Math.round(r.gain)} on average`); check('every power-up is on the route', r.kinds === 5); check('hills vary in height and length', r.h[1] > r.h[0] * 1.5 && r.w[1] > r.w[0] * 1.5, `${r.h.map(Math.round)} high, ${r.w.map(Math.round)} long`);
  } },
  { name: 'weather', view: DESKTOP, init, run: async (page, url) => {
    await open(page, url); check('there are seven routes', (await page.locator('[data-route]').count()) === 7);
    const r = await page.evaluate(() => {
      const S = sds, o = {}; S.TRAITS.pip = { ...S.EVEN }; const go = (id) => { S.save.route = id; S.begin(); return S.bird; }, zone = (k) => S.zones.find((z) => z.kind === k), steps = (n) => { for (let i = 0; i < n; i++) S.step(); };
      go('barley'); o.calm = S.zones.length + S.puddles.length + S.storms.length;
      const fly = (k, hold) => { const b = go('whistle'), z = zone(k), x = z ? z.x0 + 300 : 0; b.x = x; b.y = S.ground(x) - 1500; b.vx = 700; b.vy = 0; b.air = 1; S.set({ holding: hold }); steps(30); return b.vx; };
      o.headOpen = fly('head', false); o.headTucked = fly('head', true); o.tailOpen = fly('tail', false); o.tailTucked = fly('tail', true);
      const pool = (hold, cushion) => { const b = go('puddle'), q = S.puddles[0]; b.x = q.a + 2; b.y = S.ground(b.x); b.vx = 700; b.vy = 0; b.air = 0; S.set({ holding: hold, cushion }); while (b.x < q.b - 4) S.step(); return [b.speed, S.hits]; };
      o.splash = pool(true, 0); o.skim = pool(false, 0); o.safe = pool(true, 9);
      let b = go('puddle'), z = zone('rain'); b.x = z.x0 + 50; b.y = S.ground(b.x) - 3000; b.vx = 120; b.vy = 0; b.air = 1; steps(120); o.wet = b.wet;
      const zap = (cushion) => { b = go('thunder'); const c = S.storms[0]; b.x = c.x - 60; b.y = c.y + 19; b.vx = 800; b.vy = 0; b.air = 1; S.set({ holding: true, cushion }); steps(2); return [b.speed, S.hits, b.dive]; }; o.zap = zap(0); o.saved = zap(9); return o;
    });
    check('the first routes stay calm', r.calm === 0); check('a headwind slows open wings', r.headOpen < 560, Math.round(r.headOpen)); check('tucking in cuts through it', r.headTucked > r.headOpen + 60, Math.round(r.headTucked)); check('wind behind carries open wings', r.tailOpen > r.tailTucked + 30, `${Math.round(r.tailOpen)} against ${Math.round(r.tailTucked)}`);
    check('diving through a puddle costs speed', r.splash[0] < r.skim[0] * .75 && r.splash[1] === 1, `${Math.round(r.splash[0])} against ${Math.round(r.skim[0])}`); check('skimming it is free', r.skim[1] === 0); check('a cushion protects from puddles', r.safe[1] === 0); check('rain soaks the wings', r.wet > .1, r.wet.toFixed(2));
    check('a thundercloud zaps', r.zap[0] < 400 && r.zap[1] === 1 && !r.zap[2]); check('a cushion takes the shock instead', r.saved[0] > 700 && r.saved[1] === 0);
  } },
  { name: 'keyboard', view: DESKTOP, init, run: async (page, url) => {
    await open(page, url); await page.focus('[data-route=barley]'); await page.keyboard.press('Enter'); check('Enter picks a route', await page.isVisible('#birds')); await page.keyboard.press('Escape'); check('Escape goes back', await page.isVisible('#routes')); await page.keyboard.press('Enter'); check('Fly is ready', await page.evaluate(() => document.activeElement.id === 'bGo')); await page.keyboard.press('Enter'); await pump(page, .3); await page.keyboard.down('Space'); await pump(page, .2); check('Space dives', await page.evaluate(() => sds.bird.dive)); await page.keyboard.up('Space'); await pump(page, .1); check('and lets go', await page.evaluate(() => !sds.bird.dive));
    await page.keyboard.press('KeyP'); check('P pauses', await get(page, 'paused')); await page.keyboard.press('KeyP'); check('P carries on', !(await get(page, 'paused'))); await page.keyboard.press('KeyM'); check('M turns the sound off', (await page.getAttribute('#bMute', 'aria-pressed')) === 'false');
  } },
  ...[['phone', PHONE], ['phone sideways', wide]].map(([name, view]) => ({ name, view, init, run: async (page, url) => {
    await open(page, url); await noSideScroll(page, name + ' menu'); const last = await page.locator('[data-route=wobble]').boundingBox(); check(`${name}: every route is on the screen`, last.y + last.height <= view.viewport.height, Math.round(last.y + last.height)); await page.tap('[data-route=barley]'); await noSideScroll(page, name + ' birds'); const box = await page.locator('#bGo').boundingBox(); check(`${name}: Fly is on the screen`, box.y + box.height <= view.viewport.height); await page.tap('[data-bird=gus]'); await page.tap('#bGo'); await noSideScroll(page, name + ' flight'); await pump(page, .3);
    const cdp = await page.context().newCDPSession(page), send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p }); await send('touchStart', [{ x: 200, y: 250 }]); await pump(page, .3); check(`${name}: a held finger dives`, await page.evaluate(() => sds.bird.dive)); await send('touchEnd', []); await pump(page, .1); check(`${name}: lifting it soars`, await page.evaluate(() => !sds.bird.dive));
    await autopilot(page, 120); check(`${name}: finishes`, (await get(page, 'state')) === 'done'); await noSideScroll(page, name + ' results'); const c = await page.locator('#cMenu').boundingBox(); check(`${name}: the buttons fit`, c.y + c.height <= view.viewport.height);
  } })),
]);
report();
