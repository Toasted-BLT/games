// Plays the game through its own menus and controls in a real browser: mouse, keyboard, touch, and three whole rounds.
// node crooked-cup/tests/play.mjs
import { readFileSync } from 'node:fs';
import { DESKTOP, PHONE, check, inBrowser, noSideScroll, report } from '../../tests/kit.mjs';
import { init, open } from './lib/open.mjs';
const solved = JSON.parse(readFileSync(new URL('./lib/solutions.json', import.meta.url)));
const pump = (page, s) => page.evaluate((q) => pump(q), s);
const look = (page) => page.evaluate(() => ({ mode: cc.mode, ang: cc.ang, power: cc.power, strokes: cc.strokes, x: cc.b.x, y: cc.b.y, hole: cc.round?.hole, who: cc.who, scores: cc.round?.players.map((p) => [...p.scores]) }));
const place = (page, x, y) => page.evaluate(([x, y]) => { const r = document.getElementById('cv').getBoundingClientRect(), [a, b] = cc.toScreen(x, y); return [a + r.left, b + r.top]; }, [x, y]);
const settled = (page) => page.evaluate(() => pump(30, () => cc.mode === 'aim' || cc.mode === 'between'));
const story = (page, id, shots) => page.evaluate(async ([shots]) => { for (const [a, p, t] of shots) { cc.shoot(a, p, t); pump(30, () => cc.mode === 'aim' || cc.mode === 'between' || cc.mode === 'wait'); } pump(3, () => cc.mode === 'between'); }, [shots]);
const round = (id) => ({ name: `whole round, ${id}`, view: DESKTOP, init, async run(page, url) {
  await open(page, url); await page.click(`[data-c=${id}]`); await page.click('#start'); let total = 0;
  for (let n = 1; n <= 18; n++) { const s = solved[`${id}:${n}`]; await story(page, id, s); total += s.length; const got = await look(page); if (got.scores[0][n - 1] !== s.length) { check(`${id} ${n}: the same shots give the same score`, false, `${got.scores[0][n - 1]}, not ${s.length}`); return; } if (n < 18) await page.click('#next'); }
  check(`${id}: 18 holes, then the final card`, /Round complete/.test(await page.textContent('#card')) && (await page.locator('.nine').count()) === 2, `${total} strokes`);
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('crooked-cup'))); check(`${id}: best round is saved and the unfinished one cleared`, s.best[id].score === total && s.round === null);
  await page.click('#close'); check(`${id}: the menu shows it`, (await page.textContent(`[data-c=${id}]`)).includes(`Best ${total}`));
} });
await inBrowser([
  { name: 'mouse', view: DESKTOP, init, async run(page, url) {
    await open(page, url); await noSideScroll(page, 'menu');
    await page.fill('#n0', 'Ada <b>'); await page.click('[data-i="0"][data-j="5"]'); await page.click('#add'); await page.fill('#n1', 'Bo'); await page.click('[data-i="1"][data-j="5"]');
    let s = await page.evaluate(() => cc.save.players.map((p) => p.col)); check('two players never share a colour', s[0] !== s[1] && s[1] === 5, s.join());
    await page.click('#add'); await page.click('#add'); check('up to four players', (await page.locator('.p').count()) === 4 && !(await page.isVisible('#add'))); await page.click('[data-x="3"]'); await page.click('[data-x="2"]');
    await page.click('#start'); await pump(page, 0.2); check('names are shown as typed', (await page.textContent('#name')) === 'Ada <b>');
    let q = await look(page); const [bx, by] = await place(page, q.x, q.y);
    await page.mouse.move(bx + 300, by + 100); await page.mouse.down(); await page.mouse.move(bx + 400, by + 130, { steps: 4 }); q = await look(page); const near = q.power; check('dragging anywhere aims the way you drag', Math.abs(q.ang - Math.atan2(30, 100)) < 0.02 && q.mode === 'aim' && !q.strokes, q.ang.toFixed(2));
    await page.mouse.move(bx + 500, by + 160, { steps: 4 }); q = await look(page); const far = q.power; check('dragging further adds power', far > near + 0.2 && near > 0, `${near.toFixed(2)}, then ${far.toFixed(2)}`); await pump(page, 0.1); if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/drag.png' });
    await page.mouse.move(bx + 400, by + 130, { steps: 4 }); q = await look(page); check('coming back takes it away', Math.abs(q.power - near) < 0.01); await page.mouse.move(bx + 900, by + 100, { steps: 4 }); q = await look(page); check('power stops at full', q.power === 1);
    await page.mouse.move(bx + 310, by + 100, { steps: 3 }); await page.mouse.up(); q = await look(page); check('letting go where you pressed cancels', q.mode === 'aim' && q.strokes === 0 && q.power === 0);
    await page.mouse.click(bx + 300, by); q = await look(page); check('a click alone does nothing', q.mode === 'aim' && q.strokes === 0);
    await page.mouse.move(bx, by); await page.mouse.down(); await page.mouse.move(bx + 120, by, { steps: 5 }); await page.mouse.up(); await settled(page); q = await look(page); check('letting go putts', q.strokes === 1 || q.who === 'Bo', `${q.strokes} stroke, ball at ${q.x.toFixed(0)}`);
    if (q.who !== 'Bo') { await story(page, '', [[Math.PI, 0.01, 0]]); await page.evaluate(() => { while (cc.who !== 'Bo') { cc.shoot(Math.PI, 0.1, 0); pump(30, () => cc.mode === 'aim' || cc.mode === 'wait'); pump(3, () => cc.mode === 'aim'); } }); }
    q = await look(page); check('eight strokes at most, then the next player', q.scores[0][0] <= 8 && q.who === 'Bo' && q.strokes === 0, `Ada took ${q.scores[0][0]}`);
    await story(page, '', solved['garden:1']); check('both scores on the card', /Hole 1 done/.test(await page.textContent('#card')) && /Hole in one/.test(await page.textContent('#card')));
    await page.click('#next'); q = await look(page); check('best score on the last hole goes first', q.who === 'Bo' && q.hole === 1);
    await page.click('#bCard'); check('scorecard', (await page.locator('td u').count()) === 2); await page.click('#close');
    await page.reload(); await page.waitForFunction(() => window.cc); await page.evaluate(() => pump(0.1)); await page.click('#resume'); q = await look(page); check('a round can be carried on after closing the page', q.hole === 1 && q.scores[1][0] === 1);
  } },
  { name: 'keyboard', view: DESKTOP, init, async run(page, url) {
    await open(page, url); await page.click('#start'); await page.keyboard.down('ArrowRight'); await pump(page, 0.6); await page.keyboard.up('ArrowRight'); let q = await look(page); check('right arrow aims', q.ang > 0.1, q.ang.toFixed(2));
    await page.keyboard.down('ArrowUp'); await pump(page, 0.8); await page.keyboard.up('ArrowUp'); q = await look(page); check('up arrow adds power', q.power > 0.3); await page.keyboard.press('Escape'); q = await look(page); check('Escape cancels without a stroke', q.power === 0 && q.mode === 'aim');
    await page.keyboard.down('ArrowUp'); await pump(page, 0.5); await page.keyboard.up('ArrowUp'); await page.keyboard.press('Space'); await settled(page); q = await look(page); check('Space putts', q.strokes === 1);
    await page.keyboard.press('m'); check('M turns the sound off, and it is remembered', await page.evaluate(() => JSON.parse(localStorage.getItem('crooked-cup')).sound === false && document.getElementById('bMute').textContent === 'Muted'));
    await page.keyboard.press('Escape'); await page.click('#quit'); check('back to the menu', await page.isVisible('#courses'));
  } },
  { name: 'touch, phone', view: PHONE, init, async run(page, url) {
    await open(page, url); await noSideScroll(page, 'phone menu'); await page.tap('#practise'); await page.tap('[data-h="0"]'); await pump(page, 0.2); await noSideScroll(page, 'phone play');
    const cdp = await page.context().newCDPSession(page), touch = async (type, x, y) => { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); await page.waitForTimeout(80); }; // the browser hands touches over once a frame
    let q = await look(page); const [bx, by] = await place(page, q.x, q.y), [cx, cy] = await place(page, q.x + 100, q.y); check('the hole runs up a tall screen', Math.abs(cx - bx) < 1 && cy < by);
    await touch('touchStart', bx + 60, by - 200); await touch('touchMove', bx + 60, by - 260); await touch('touchMove', bx + 60, by - 310); q = await look(page); check('a finger aims and sets the power', Math.abs(q.ang) < 0.03 && q.power > 0.3, `${q.ang.toFixed(2)}, ${q.power.toFixed(2)}`); await pump(page, 0.1); if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/touch.png' });
    await touch('touchMove', bx + 160, by - 200); q = await look(page); check('dragging right aims right', Math.abs(q.ang - Math.PI / 2) < 0.03, q.ang.toFixed(2)); await touch('touchMove', bx + 60, by - 320);
    await touch('touchEnd'); await settled(page); q = await look(page); check('letting go putts', q.strokes === 1 || q.mode === 'between');
  } },
  { name: 'every hole draws', view: PHONE, init, async run(page, url) {
    await open(page, url); const n = await page.evaluate(() => { let n = 0; for (const c of cc.COURSES) for (let i = 0; i < 18; i++) { cc.startRound(c.id, [{ name: 'A', col: 2 }], i); pump(0.15); cc.shoot(0.2, 0.8, 1); pump(0.5); n++; } return n; }); check('all 54 holes drawn and played', n === 54);
  } },
  round('garden'), round('clock'), round('space'),
]);
report();
