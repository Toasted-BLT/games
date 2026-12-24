// Plays the game through its own menus and controls in a real browser: mouse, keyboard, touch and two players.
// node park-tennis/tests/play.mjs
import { DESKTOP, PHONE, check, inBrowser, noSideScroll, report } from '../../tests/kit.mjs';

// The game's clock only moves when pump() is called, so timing is exact however slow the computer is.
const init = () => {
  let next = null, now = 1000; window.requestAnimationFrame = (f) => ((next = f), 1);
  // Every frame runs in full, but most aren't painted, which keeps this quick without a graphics card.
  let paint = true; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) { const real = WebGL2RenderingContext.prototype[k]; WebGL2RenderingContext.prototype[k] = function (...a) { if (paint) real.apply(this, a); }; }
  const frame = () => { const f = next; now += 1000 / 60; f(now); };
  window.pump = (seconds, until) => { let met = false; paint = false; for (let t = 0; t < seconds && !met; t += 1 / 60) { frame(); met = !!until && !!until(); } paint = true; return met; };
  window.draw = () => frame();
};
const state = (page) => page.evaluate(() => { const { g, players, ball } = parkTennis; return { screen: g.screen, state: g.state, server: g.server, paused: g.paused, winner: g.winner, last: g.last, x: players.map((p) => p.x), aim: players.map((p) => p.aim.x), pts: players.map((p) => p.pts), games: players.map((p) => p.games), swing: players.map((p) => !!p.swing), ball: ball.on }; });
const pump = (page, s) => page.evaluate((q) => { pump(q); draw(); }, s);
const until = (page, want, s = 6) => page.evaluate(([w, q]) => pump(q, () => parkTennis.g.state === w), [want, s]);
const open = async (page, url) => { await page.goto(url + 'park-tennis/'); await page.waitForFunction(() => window.parkTennis); await pump(page, 0.1); };
const winGame = (page, who) => page.evaluate((w) => { for (let i = 0; i < 4; i++) { parkTennis.point(w, 'Test'); pump(3.2, () => parkTennis.g.state !== 'point' || parkTennis.g.screen !== 'play'); } }, who);
async function serve(page, name, hit) {
  check(`${name}: ready to serve`, await until(page, 'ready')); await hit();
  check(`${name}: the ball is tossed`, (await state(page)).state === 'toss'); await pump(page, 0.45); await hit(); await pump(page, 0.12);
  const s = await state(page); check(`${name}: the serve is hit`, s.state === 'rally' && s.ball, s.state);
}

await inBrowser([
  { name: 'mouse', view: DESKTOP, init, run: async (page, url) => {
    await open(page, url); await noSideScroll(page, 'title screen');
    await page.click('#games [data-v="1"]'); await page.click('#start'); await page.fill('#name', 'Tester'); await page.click('#outfit button:nth-child(4)'); await pump(page, 0.1); await noSideScroll(page, 'character screen'); await page.click('#go');
    check('the match starts', (await state(page)).screen === 'play' && (await page.textContent('#n0')) === 'Tester');
    await page.mouse.move(420, 260); await serve(page, 'mouse', () => page.mouse.click(420, 260));
    const left = (await state(page)).aim[0]; await page.mouse.move(700, 260); await pump(page, 0.05); check('the mouse moves the target', (await state(page)).aim[0] > left);
    // return a shot: wait for the ball, then click
    let returned = false;
    for (let i = 0; i < 12 && !returned; i++) {
      await page.evaluate(() => { const { g, players, predict } = parkTennis, me = players[0]; pump(12, () => { if (g.state === 'rally' && g.last === 1 && me.plan) { me.x = me.plan.x; me.z = me.plan.z; const c = predict(me, 0.6); return c && c.d < 1.7 && c.t < 0.16; } return g.state === 'ready' && g.server === 0; }); });
      const s = await state(page); await page.mouse.click(550, 260); if (s.state === 'ready') { await pump(page, 0.45); await page.mouse.click(550, 260); await pump(page, 0.1); continue; }
      returned = await page.evaluate(() => pump(0.4, () => parkTennis.g.last === 0 && parkTennis.g.rally > 1));
    }
    check('a click returns the ball', returned);
    await page.click('#pauseBtn'); check('the Pause button pauses', (await state(page)).paused);
    const frozen = await page.evaluate(() => { const t = parkTennis.g.time; pump(0.5); return parkTennis.g.time === t; }); check('nothing moves while paused', frozen);
    await page.click('#pause .mute'); check('sound turns off', (await page.textContent('#pause .mute')) === 'Sound: off'); await page.click('#resume');
    await page.keyboard.press('Escape'); check('Escape pauses', (await state(page)).paused); await page.keyboard.press('Escape'); check('Escape resumes', !(await state(page)).paused);
    await page.evaluate(() => { parkTennis.begin(); }); await winGame(page, 0); await pump(page, 0.1);
    check('a one-game match ends', (await state(page)).screen === 'end'); check('the winner is named', (await page.textContent('#endTitle')) === 'Tester wins!', await page.textContent('#endTitle')); check('the score is shown', (await page.textContent('#endScore')) === '1 – 0'); await noSideScroll(page, 'results screen');
    await page.click('#again'); let s = await state(page); check('Play again starts afresh', s.screen === 'play' && s.games.join() === '0,0' && s.winner === null);
    await page.click('#pauseBtn'); await page.click('#quit'); check('Main menu goes back', (await state(page)).screen === 'title');
    await page.reload(); await page.waitForFunction(() => window.parkTennis);
    const kept = await page.evaluate(() => { const v = parkTennis.save; return [v.looks[0].name, v.looks[0].outfit, v.games, v.muted].join(); }); check('choices are remembered', kept === 'Tester,3,1,true', kept);
  } },
  { name: 'keyboard, two players', view: DESKTOP, init, run: async (page, url) => {
    await open(page, url); await page.click('#mode [data-v="two"]'); await page.click('#games [data-v="3"]'); await page.click('#start'); await page.fill('#name', 'Ann'); await page.click('#go'); check('player 2 chooses next', (await page.textContent('#who')) === 'Player 2'); await page.fill('#name', 'Bo'); await page.click('#go');
    await until(page, 'ready'); let a = await state(page);
    await page.keyboard.press('Enter'); check('Enter does not serve for player 1', (await state(page)).state === 'ready');
    await page.keyboard.down('ArrowRight'); await pump(page, 0.3); await page.keyboard.up('ArrowRight'); let b = await state(page); check('the arrows move only player 2', Math.abs(b.x[1] - a.x[1]) > 0.5 && b.x[0] === a.x[0]);
    await serve(page, 'player 1, Space', () => page.keyboard.press('Space'));
    a = await state(page); await page.keyboard.down('KeyD'); await pump(page, 0.4); await page.keyboard.up('KeyD'); b = await state(page); check('D moves player 1 to the right', b.x[0] - a.x[0] > 0.5);
    await page.evaluate(() => { const { players } = parkTennis, p = players[1]; players[0].x = 0; pump(3, () => { if (!p.plan) return false; p.x = p.plan.x; p.z = p.plan.z; const c = parkTennis.predict(p, 0.6); return c && c.t < 0.3; }); }); await page.keyboard.down('Enter'); await pump(page, 0.1); await page.keyboard.up('Enter'); check('letting go of Enter swings for player 2', (await state(page)).swing[1]);
    await page.evaluate(() => { parkTennis.begin(); }); await winGame(page, 1); b = await state(page); check('a game is scored and the serve changes', b.games.join() === '0,1' && b.server === 1, `${b.games}, server ${b.server + 1}`);
    await serve(page, 'player 2, Enter', () => page.keyboard.press('Enter'));
    await page.evaluate(() => { const { players, point } = parkTennis; parkTennis.begin(); const next = (w) => { point(w, 'Test'); pump(3.2, () => parkTennis.g.state !== 'point'); }; [0, 0, 0, 1, 1, 1, 0].forEach(next); window.adv = players.map((p) => p.pts + ':' + p.games).join(); next(1); window.deuce = players.map((p) => p.pts - 0).join(); next(1); next(1); window.won = players.map((p) => p.games).join(); });
    const d = await page.evaluate(() => [adv, deuce, won].join(' ')); check('deuce and advantage work', d === '4:0,3:0 4,4 0,1', d);
  } },
  { name: 'phone, touch', view: PHONE, init, run: async (page, url) => {
    await open(page, url); await noSideScroll(page, 'phone title screen'); await page.tap('#level [data-v="medium"]'); await page.tap('#start'); await pump(page, 0.1); await noSideScroll(page, 'phone character screen'); await page.tap('#go');
    await serve(page, 'touch', () => page.touchscreen.tap(300, 600));
    const cdp = await page.context().newCDPSession(page), send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const a = await state(page); await send('touchStart', 90, 650); await send('touchMove', 145, 650); await pump(page, 0.4); check('the thumb stick is shown', await page.isVisible('#stick')); await send('touchEnd'); const b = await state(page); check('the left thumb runs', b.x[0] - a.x[0] > 0.5, (b.x[0] - a.x[0]).toFixed(2));
    await noSideScroll(page, 'phone match'); await page.tap('#pauseBtn'); check('the match pauses', (await state(page)).paused);
  } },
]);
report();
