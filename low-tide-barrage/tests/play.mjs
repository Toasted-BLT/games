// Plays the game through its own menus and controls in a real browser: mouse, keyboard and touch.
// node low-tide-barrage/tests/play.mjs
import { DESKTOP, PHONE, check, inBrowser, noSideScroll, report } from '../../tests/kit.mjs';
import { init, open } from './lib/open.mjs';

const pump = (page, s) => page.evaluate((q) => { pump(q); }, s);
const look = (page) => page.evaluate(() => { const L = ltb, p = L.P[L.cur]; return { phase: L.phase, cur: L.cur, round: L.round, name: p?.name, x: p?.x, ang: p?.ang, pow: p?.pow, sel: p?.sel, fuel: p?.fuel, bag: { ...p?.bag }, pearls: p?.pearls }; });
const setUp = async (page, kinds) => { while ((await page.locator('#rows .row').count()) > kinds.length) await page.locator('[data-del]').last().click(); for (const [i, k] of kinds.entries()) await page.selectOption('#k' + i, k); };
const human = (page) => page.evaluate(() => pump(200, () => ltb.phase === 'over' || (ltb.phase === 'aim' && ltb.P[ltb.cur].kind === 'human')) && ltb.phase === 'aim');
async function drag(page, dx, dy) { // from the crab to a point beside it
  const [x, y] = await page.evaluate(() => { const L = ltb, p = L.P[L.cur], [S, ox, oy, k] = L.scale, r = document.getElementById('cv').getBoundingClientRect(); return [r.left + (p.x * S + ox) / k, r.top + ((p.y - 21) * S + oy) / k]; });
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 3 }); await page.mouse.up();
}

await inBrowser([
  { name: 'mouse', view: DESKTOP, init, run: async (page, url) => {
    await open(page, url); await noSideScroll(page, 'menu');
    const rows = () => page.locator('#rows .row').count(), had = await rows(); await page.click('#cAdd'); check('a crab can be added', (await rows()) === had + 1); await setUp(page, ['human', 'easy']); check('and removed, down to two', (await rows()) === 2 && (await page.locator('[data-del]').first().isDisabled()));
    await page.fill('#n0', '<b>Shelly'); await page.selectOption('#oR', '1'); await page.selectOption('#oE', 'bounce'); await page.click('#cGo');
    check('the shop opens, with the name shown as typed', (await page.textContent('#card h2')).startsWith('<b>Shelly’s shop: 15 pearls')); await noSideScroll(page, 'shop');
    await page.click('[data-buy="coconut"]'); let s = await page.evaluate(() => [ltb.P[0].pearls, ltb.P[0].bag.coconut]); check('buying works', s.join() === '8,3', s.join()); await page.click('[data-back="coconut"]'); s = await page.evaluate(() => [ltb.P[0].pearls, ltb.P[0].bag.coconut]); check('returning works', s.join() === '15,1', s.join()); check('what you cannot afford is greyed out', await page.isDisabled('[data-buy="puffer"]'));
    await page.click('[data-buy="kelp"]'); await page.click('#cGo'); check('the round starts and your turn comes', await human(page)); await noSideScroll(page, 'match');
    await drag(page, 120, -120); let a = await look(page); check('dragging aims', a.ang > 35 && a.ang < 55 && a.pow > 20, `${a.ang}°, power ${a.pow}`); await page.click('#aL'); await page.click('#pU'); let b = await look(page); check('the small buttons fine-tune', b.ang === a.ang + 1 && b.pow === a.pow + 1);
    await page.click('#bag [data-id="coconut"]'); check('ammunition can be chosen', (await look(page)).sel === 'coconut'); await page.evaluate(() => { ltb.P[ltb.cur].hp = 50; }); await page.click('#bag [data-id="kelp"]'); check('an item can be used', await page.evaluate(() => ltb.P[ltb.cur].hp === 85));
    await page.click('#bMute'); check('sound turns off', (await page.textContent('#bMute')) === 'Sound off'); await page.click('#bSpeed'); check('the speed button works', (await page.textContent('#bSpeed')) === '2×' && (await page.evaluate(() => ltb.speed)) === 2);
    await page.click('#fire'); check('Fire! fires', (await look(page)).phase === 'fly'); check('the controls lock while a shot flies', await page.isDisabled('#fire')); check('the turn passes', await page.evaluate(() => { const c = ltb.cur; return pump(60, () => ltb.phase === 'over' || (ltb.phase === 'aim' && ltb.cur !== c)); }));
    await page.evaluate(() => { const L = ltb; pump(60, () => L.phase === 'aim' || L.phase === 'over'); if (L.phase !== 'over') { L.P[1].hp = 0; L.set({ phase: 'settle' }); pump(20, () => L.phase === 'over'); } }); const head = await page.textContent('#card h2'); check('the last round names a winner', /rules? the sandbar/.test(head), head); await page.click('#cSet'); check('Change setup returns to the menu', await page.isVisible('#rows')); check('a finished match cannot be continued', (await page.locator('#cCon').count()) === 0);
    await page.reload(); await page.waitForFunction(() => window.ltb); check('setup choices are remembered', (await page.inputValue('#n0')) === '<b>Shelly' && (await page.inputValue('#oE')) === 'bounce' && (await page.inputValue('#oR')) === '1' && (await rows()) === 2);
  } },
  { name: 'keyboard, two people', view: DESKTOP, init, run: async (page, url) => {
    await open(page, url); await setUp(page, ['human', 'human']); await page.fill('#n0', 'Ann'); await page.fill('#n1', 'Bo'); await page.click('#cGo'); check('Ann shops first', (await page.textContent('#card h2')).startsWith('Ann’s')); await page.click('#cGo'); check('then Bo', (await page.textContent('#card h2')).startsWith('Bo’s')); await page.click('#cGo'); await human(page);
    const a = await look(page); for (const k of ['ArrowLeft', 'ArrowUp', 'ArrowUp', 'Shift+ArrowUp']) await page.keyboard.press(k); let b = await look(page); check('the arrow keys aim', b.ang === a.ang + 1 && b.pow === a.pow + 7, `${b.ang}°, power ${b.pow}`); await page.keyboard.press('e'); b = await look(page); check('E changes ammunition', b.sel === 'coconut'); await page.keyboard.press('q'); check('Q changes it back', (await look(page)).sel === 'pebble');
    await page.evaluate(() => { ltb.set({ H: Array.from({ length: ltb.W }, (_, i) => 380 + i / 20) }); ltb.P.forEach((p) => (p.y = ltb.ground(p.x))); }); const x = (await look(page)).x, key = x < 500 ? 'd' : 'a'; await page.keyboard.down(key); await pump(page, 0.4); await page.keyboard.up(key); b = await look(page); check('A and D scuttle, using up legs', Math.abs(b.x - x) > 10 && b.fuel < 60, `${Math.round(b.x - x)}`);
    await page.keyboard.press('Space'); check('Space fires', (await look(page)).phase === 'fly'); await human(page); b = await look(page); check('then it is the other person’s turn', b.cur !== a.cur && b.phase === 'aim', b.name);
    const facts = () => page.evaluate(() => { const L = ltb; return JSON.stringify([L.cur, L.round, L.lap, L.wind, L.tideTo, L.W, L.H.map((h) => Math.round(h * 10) / 10), L.P.map((p) => [p.name, p.hp, p.x, p.pearls, p.pts, p.on, Object.entries(p.bag).filter(([k]) => k !== 'pebble').sort()])]); });
    const before = await facts(); await page.reload(); await page.waitForFunction(() => window.ltb); await page.click('#cCon'); check('a saved match continues where it was', (await facts()) === before); check('and can be played on', await human(page) && (await page.isEnabled('#fire')));
    await page.click('#bMenu'); check('Menu keeps the match', (await page.locator('#cCon').count()) === 1);
  } },
  { name: 'phone, touch', view: PHONE, init, run: async (page, url) => {
    await open(page, url); await noSideScroll(page, 'phone menu'); await setUp(page, ['human', 'easy']); await page.tap('#cGo'); await noSideScroll(page, 'phone shop'); await page.tap('[data-buy="bubble"]'); await page.tap('#cGo'); check('phone: your turn comes', await human(page)); await noSideScroll(page, 'phone match');
    const box = await page.locator('#fire').boundingBox(); check('phone: Fire! is on the screen', box.x >= 0 && box.x + box.width <= 390 && box.y + box.height <= 844);
    await page.tap('#bag [data-id="bubble"]'); check('phone: an item can be used', await page.evaluate(() => ltb.P[ltb.cur].shield === 50));
    const cdp = await page.context().newCDPSession(page), send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const [x, y] = await page.evaluate(() => { const L = ltb, p = L.P[L.cur], [S, ox, oy, k] = L.scale, r = document.getElementById('cv').getBoundingClientRect(); return [r.left + (p.x * S + ox) / k, r.top + ((p.y - 21) * S + oy) / k]; });
    await send('touchStart', x, y); await send('touchMove', x, y - 90); await send('touchEnd'); const a = await look(page); check('phone: a finger aims', a.ang > 80 && a.ang < 100 && a.pow > 10, `${a.ang}°, power ${a.pow}`);
    await page.tap('#fuel'); // the browser drops the first tap after a pretend drag, on any page
    await page.tap('#fire'); check('phone: Fire! fires', (await look(page)).phase === 'fly');
  } },
]);
report();
