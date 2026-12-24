// Plays the game through its own menus and controls in a real browser, at desktop and phone size.
// node the-lantern-road/tests/play.mjs
import { DESKTOP, PHONE, check, inBrowser, noSideScroll, report } from '../../tests/kit.mjs';

// Light graphics and quick animations, so this doesn't need a graphics card. The desktop run also tries Full.
// The game runs every frame as usual, but the scene is only painted about three times a second.
const init = () => {
  let paint = true, last = 0; const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => raf((t) => { paint = t - last > 350; if (paint) last = t; try { f(t); } finally { paint = true; } });
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) { const real = WebGL2RenderingContext.prototype[k]; WebGL2RenderingContext.prototype[k] = function (...a) { if (paint) real.apply(this, a); }; }
  if (!localStorage.getItem('gloam:opts')) localStorage.setItem('gloam:opts', JSON.stringify({ speed: 4, music: false, sound: false, gfx: 'light' }));
};
const press = (page, sel) => page.locator(sel).first().click();
const wait = (page, fn, arg) => page.waitForFunction(fn, arg);
const quiet = (page) => wait(page, () => gloam.state().mode === 'map' && !gloam.state().busy);

// Presses through messages until the wanted thing is true
async function settle(page, done, limit = 40) {
  for (let i = 0; i < limit; i++) {
    if (await page.evaluate(done)) return true;
    const b = page.locator('#dlg .veil:last-child .go'); if (await b.count()) await b.first().click({ timeout: 2000 }).catch(() => {}); else await page.waitForTimeout(250);
  }
  return page.evaluate(done);
}
const onMap = () => gloam.state().mode === 'map' && !gloam.state().busy && !document.querySelector('#dlg').children.length;

async function begin(page, two = false) {
  await wait(page, () => window.gloam && document.querySelector('#menu')); await press(page, '[data-m="scen"]'); await press(page, '#dlg .card'); if (two) await page.selectOption('#a1', '0'); await press(page, '#gogo'); await quiet(page);
}
// Taps a point of the 3D scene
async function tapScene(page, phone, spot) { const [x, y] = spot; phone ? await page.touchscreen.tap(x, y) : await page.mouse.click(x, y); }

async function tour(page, url, phone) {
  const n = phone ? 'phone' : 'desktop';
  await page.goto(url + 'the-lantern-road/'); await wait(page, () => window.gloam && document.querySelector('#menu')); await noSideScroll(page, `${n} menu`);
  if (!phone) for (const g of ['full', 'light']) { await press(page, '[data-m="set"]'); await press(page, `[data-g="${g}"]`); await press(page, '#dlg .go'); await page.waitForTimeout(500); check(`${g} graphics can be chosen`, (await page.evaluate(() => gloam.app.opts.gfx)) === g); }
  await begin(page); check(`${n}: a single map starts`, await page.evaluate(() => gloam.app.S.day === 1 && !!gloam.app.sel)); await noSideScroll(page, `${n} map`);

  // march: tap a free tile near the hero twice
  const from = await page.evaluate(() => { const { app, G, map } = gloam, S = app.S, h = app.sel, pl = G.plan(S, h); let to = -1; for (let i = 0; i < pl.D.length; i++) if (pl.D[i] > 150 && pl.D[i] < 500 && !S.oid[i] && !G.guardAt(S, i % S.W, (i / S.W) | 0) && (to < 0 || pl.D[i] > pl.D[to])) to = i; window.goal = to; map.center(to % S.W, (to / S.W) | 0, true); return [h.x, h.y].join(); });
  await page.waitForTimeout(600);
  const spot = () => page.evaluate(() => { const { app, map } = gloam, S = app.S, v = map.look.clone().set((goal % S.W) + 0.5, 0, ((goal / S.W) | 0) + 0.5).project(map.cam); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]; });
  await tapScene(page, phone, await spot()); check(`${n}: a march can be planned`, await page.evaluate(() => gloam.state().path?.to === goal)); await tapScene(page, phone, await spot());
  await page.waitForTimeout(300); await settle(page, onMap); check(`${n}: the hero marches there`, await page.evaluate(() => { const { app } = gloam, h = app.sel; return !!h && h.y * app.S.W + h.x === goal; }), `from ${from}`);

  // town: build and recruit
  await press(page, '#tl [data-t]'); await wait(page, () => gloam.state().mode === 'town'); await noSideScroll(page, `${n} town`);
  const purse = () => page.evaluate(() => { const S = gloam.app.S, t = gloam.G.townsOf(S, 0)[0]; return { built: t.built.length, coin: S.players[0].res.coin, troops: t.gar.reduce((a, s) => a + (s ? s.n : 0), 0) }; });
  const a = await purse(); await press(page, '#town [data-b].go'); const b = await purse(); check(`${n}: a building goes up and is paid for`, b.built === a.built + 1 && b.coin < a.coin);
  await press(page, '#town [data-t="hire"]'); await press(page, '#town [data-all]'); const c = await purse(); check(`${n}: troops can be recruited`, c.troops > b.troops && c.coin < b.coin, `${c.troops - b.troops} hired`);
  for (const t of ['army', 'tap']) await press(page, `#town [data-t="${t}"]`); await press(page, '#town [data-x]'); await quiet(page);

  // battle: against the weakest guard on the map, with an army that should win
  await page.evaluate(() => { const { app, G, io } = gloam, S = app.S, h = app.sel || G.heroesOf(S, 0)[0], m = Object.values(S.obj).filter((o) => o.t === 'monster').sort((p, q) => p.n - q.n)[0]; h.army = [{ u: 'bellram', n: 40 }, { u: 'coalslinger', n: 40 }, { u: 'stork', n: 10 }, null, null]; h.spells = ['sparkdart']; h.oil = 30; m.asked = 1; window.mon = m.id; window.foughtBy = h.id; window.battleDone = false; G.fightMonster(S, h, m, io).then((w) => (window.battleDone = { won: w })); });
  const myTurn = () => { const v = gloam.app.battle, b = v.B, q = b && document.querySelector('#bb [data-a="defend"]'); return !!q && !q.disabled && !b.done; };
  await wait(page, myTurn); await noSideScroll(page, `${n} battle`);
  await press(page, '#bb [data-a="cast"]'); await press(page, '#dlg [data-r="sparkdart"]');
  const hexSpot = (kind) => page.evaluate(async (k) => { // where on the screen to tap for an enemy, or for a hex to move to
    const B = await import('./src/battle.js'), v = gloam.app.battle, b = v.B, s = B.active(b), M = B.reach(b, s); const foe = b.stacks.find((e) => e.n > 0 && e.side === 1);
    const h = k === 'foe' ? foe.h : [...M.keys()].filter((q) => q !== s.h && B.canStop(M, q)).sort((p, q) => B.hdist(p, foe.h) - B.hdist(q, foe.h))[0]; const [x, z] = gloam.app.hexPos(h), p = v.cam.position.clone().set(x, 0.03, z).project(v.cam); return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight];
  }, kind);
  const act = async (kind) => { const p = await hexSpot(kind); await tapScene(page, phone, p); if (phone) { await page.waitForTimeout(150); await tapScene(page, phone, p); } };
  await act('foe'); await wait(page, () => gloam.app.battle.B.cast[0] || gloam.app.battle.B.round > 1).catch(() => {}); check(`${n}: a spell is cast at an enemy`, await page.evaluate(() => gloam.app.battle.B.sides[0].hero.oil < 30));
  let over = await settle(page, myTurn, 40);
  if (over) { const was = await page.evaluate(() => { const b = gloam.app.battle.B, s = b.stacks[b.cur]; return [s.id, s.h, s.shots]; }); await act(await page.evaluate(async () => { const B = await import('./src/battle.js'), b = gloam.app.battle.B; return B.canShoot(b, B.active(b)) ? 'foe' : 'hex'; })); await page.waitForTimeout(600); check(`${n}: a troop does as it is told`, await page.evaluate(([i, h, k]) => { const s = gloam.app.battle.B.stacks[i]; return s.h !== h || s.shots !== k; }, was)); }
  await settle(page, () => !!window.battleDone || !document.querySelector('#bb [data-a="finish"]')?.disabled); if (!(await page.evaluate(() => !!window.battleDone))) await press(page, '#bb [data-a="finish"]').catch(() => {});
  await settle(page, () => !!window.battleDone && !document.querySelector('#dlg').children.length); check(`${n}: the battle is won and the guard is gone`, await page.evaluate(() => battleDone.won === true && !gloam.app.S.obj[mon]));

  // end the day, save, reload and load
  await quiet(page); await press(page, '[data-c="end"]'); check(`${n}: the rival moves and a new day begins`, await settle(page, () => gloam.app.S.day === 2 && gloam.state().mode === 'map' && !gloam.state().busy && !document.querySelector('#dlg').children.length, 120));
  const facts = () => page.evaluate(() => { const S = gloam.app.S, h = S.heroes[Object.keys(S.heroes)[0]]; return JSON.stringify([S.day, S.players.map((p) => p.res), h.name, h.x, h.y, h.army, Object.keys(S.obj).length]); });
  const before = await facts(); await press(page, '[data-c="menu"]'); await press(page, '#dlg [data-r="save"]'); await press(page, '#dlg [data-r="s1"]'); await page.reload();
  await wait(page, () => window.gloam && document.querySelector('#menu')); check(`${n}: the menu offers to continue`, (await page.locator('[data-m="cont"]').count()) === 1); await press(page, '[data-m="load"]'); await press(page, '#dlg [data-r="s1"]'); await quiet(page); check(`${n}: a saved game loads as it was`, (await facts()) === before);
}

await inBrowser([
  { name: 'desktop', view: DESKTOP, init, run: (page, url) => tour(page, url, false) },
  { name: 'phone', view: PHONE, init, run: (page, url) => tour(page, url, true) },
  { name: 'two people', view: DESKTOP, init, run: async (page, url) => {
    await page.goto(url + 'the-lantern-road/'); await begin(page, true); check('two people: player 1 goes first', await page.evaluate(() => gloam.map.viewer === 0 && !gloam.app.S.players[1].ai));
    const turn = async (viewer, day) => { await press(page, '[data-c="end"]'); await wait(page, () => document.querySelector('#dlg h2')); if (await page.locator('#dlg h2', { hasText: 'End the day?' }).count()) await press(page, '#dlg .go'); await page.click('text=Light the lamp'); await wait(page, ([v, d]) => gloam.map.viewer === v && gloam.app.S.day === d, [viewer, day]); await settle(page, onMap); };
    await turn(1, 1); check('two people: the turn passes to player 2', await page.evaluate(() => gloam.app.sel?.owner === 1)); await turn(0, 2); check('two people: and back, on a new day', await page.evaluate(() => gloam.app.sel?.owner === 0));
  } },
]);
report();
