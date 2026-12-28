// Plays the game through its own controls in a real browser: mouse, keyboard, touch, saving and every garden.
// node honey-lines/tests/play.mjs
import { DESKTOP, PHONE, check, inBrowser, noSideScroll, report } from '../../tests/kit.mjs';
import { open } from './lib/open.mjs';
const look = (page) => page.evaluate(() => ({ at: hl.at, line: hl.line, won: hl.won, helped: hl.helped, say: hl.say, path: hl.LEVELS[hl.at].path }));
const spots = (page, list) => page.evaluate((l) => l.map((i) => hl.spot(i)), list);
const drag = async (page, list) => { const s = await spots(page, list); await page.mouse.move(...s[0]); await page.mouse.down(); for (const p of s.slice(1)) await page.mouse.move(...p, { steps: 2 }); };
// Is anything overlapping or off the screen?
const fits = async (page, name) => { const bad = await page.evaluate(() => {
  const out = [], box = (e) => e.getBoundingClientRect(), hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1, stage = box(document.getElementById('stage')), t = document.createRange(); t.selectNodeContents(document.querySelector('h1'));
  if (hit(t.getBoundingClientRect(), box(document.getElementById('mute')))) out.push('title and sound button');
  for (let k = 0; k < hl.LEVELS.length; k++) { hl.load(k);
    for (const b of document.querySelectorAll('button')) { const r = box(b); if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight || r.height < 43) out.push((k + 1) + ' button ' + b.textContent + b.id); }
  if (hit(box(document.getElementById('top')), box(document.getElementById('foot')))) out.push((k + 1) + ' text and buttons');
  for (const i of hl.LEVELS[k].path) { const [x, y] = hl.spot(i), h = hl.size * 0.5; if (x - h < stage.left - 1 || x + h > stage.right + 1 || y - h < stage.top - 1 || y + h > stage.bottom + 1) { out.push('board ' + (k + 1)); break; } } if (hl.size < 34) out.push('tiny board ' + (k + 1)); }
  hl.load(0); return out; }); check(`${name}: everything fits`, !bad.length, bad.join(', ')); await noSideScroll(page, name); };

await inBrowser([
  { name: 'mouse', view: DESKTOP, async run(page, url) {
    await open(page, url); let q = await look(page); check('starts at garden 1', q.at === 0 && q.line.length === 1);
    for (let k = 0; k < 10; k++) {
      await page.click(`[data-k="${k}"]`); q = await look(page); await drag(page, q.path.slice(0, 6)); let r = await look(page); const out = r.line.length === 6;
      const [back] = await spots(page, [q.path[3]]); await page.mouse.move(...back); r = await look(page); const returned = r.line.length === 4;
      for (const s of await spots(page, q.path.slice(4))) await page.mouse.move(...s, { steps: 2 }); await page.mouse.up(); r = await look(page);
      check(`garden ${k + 1}: drag out, back and home`, out && returned && r.won && r.line.join() === q.path.join());
    }
    check('all ten are marked as finished', (await page.locator('#beds .done').count()) === 10); check('and the message says so', /Every garden/.test((await look(page)).say));
    await page.click('#show'); check('after the last garden comes the first', (await look(page)).at === 0);
  } },
  { name: 'rules', view: DESKTOP, async run(page, url) {
    await open(page, url); const r = await page.evaluate(() => {
      const out = {}, go = (k, n) => { hl.load(k); for (const m of hl.LEVELS[k].path.slice(1, n)) hl.visit(m); };
      // from every point on every route, look for one example of each refusal
      hl.LEVELS.forEach((l, k) => { for (let n = 1; n < l.path.length - 1; n++) { go(k, n); const before = hl.line.length; for (let m = 0; m < l.cols * l.rows; m++) { if (hl.line.includes(m)) continue; const no = hl.why(m); if (!no) continue; hl.visit(m); if (hl.line.length !== before) out.broken = [k, n, m]; out[no.replace(/\d/, 'N')] = no === 'no' || hl.say === no; } } });
      // then wander off the route, the only way to meet a moonflower that has closed
      hl.LEVELS.forEach((l, k) => { for (let t = 0; t < 60; t++) { hl.load(k); for (;;) { const near = Array.from({ length: l.cols * l.rows }, (_, m) => m).filter((m) => !hl.line.includes(m)); near.forEach((m) => { const no = hl.why(m); if (/closed/.test(no)) { hl.visit(m); out[no] = hl.say === no; } }); const ok = near.filter((m) => !hl.why(m)); if (!ok.length) break; hl.visit(ok[Math.random() * ok.length | 0]); } if (hl.won !== (hl.line.join() === l.path.join())) out.broken = ['won wrongly', k]; } });
      go(0, 4); hl.undo(); out.undo = hl.line.length === 3; for (let i = 0; i < 9; i++) hl.undo(); out.floor = hl.line.length === 1; return out; });
    for (const [name, say] of [['the breeze', 'The breeze only blows one way here.'], ['home too early', 'Every flower first, then home.'], ['a closed moonflower', 'That moonflower has closed. Go back a little.'], ['numbers out of order', 'Find bloom N first.'], ['far away', 'no']]) check(`refused, and explained: ${name}`, r[say] === true);
    check('no refused move ever counts', !r.broken, String(r.broken || '')); check('undo steps back, and stops at the start', r.undo && r.floor);
  } },
  { name: 'keyboard and saving', view: DESKTOP, async run(page, url) {
    await open(page, url); for (const k of ['w', 'a', 'a', 'z']) await page.keyboard.press(k); let q = await look(page); check('W, A and Z fly the bee', q.line.length > 2, q.line.join()); const n = q.line.length;
    await page.keyboard.press('Backspace'); q = await look(page); check('Backspace goes back', q.line.length === n - 1);
    await page.keyboard.press('m'); check('M mutes', (await page.getAttribute('#mute', 'aria-label')) === 'Turn sound on');
    await page.reload(); await page.waitForFunction(() => window.hl); const s = await look(page); check('the line and the sound choice are kept', s.line.join() === q.line.join() && (await page.getAttribute('#mute', 'aria-label')) === 'Turn sound on'); await page.click('#mute'); check('the sound button turns it back on', await page.evaluate(() => hl.saved().sound === true));
    for (const bad of ['{"v":1,"at":99,"done":"x","line":[5,900,"a"]}', '{"v":1,"at":3,"done":[1],"line":[1,2,3,4]}', 'nonsense']) { await page.evaluate((b) => localStorage.setItem('honey-lines', b), bad); await page.reload(); await page.waitForFunction(() => window.hl); check(`survives a damaged save: ${bad.slice(0, 22)}`, (await look(page)).line.length === 1); }
  } },
  { name: 'show me', view: DESKTOP, async run(page, url) {
    await open(page, url); await page.click('#show'); await page.waitForFunction(() => hl.won, null, { timeout: 20000 }); const q = await look(page); check('shows the answer', q.line.join() === q.path.join());
    check('but does not count it as finished', (await page.locator('#beds .done').count()) === 0 && /yourself/.test(q.say)); await page.click('#again'); await page.evaluate(() => hl.LEVELS[0].path.slice(1).forEach(hl.visit)); check('solving it yourself afterwards does', (await page.locator('#beds .done').count()) === 1);
  } },
  { name: 'touch, phone', view: PHONE, async run(page, url) {
    await open(page, url); await fits(page, 'phone'); await page.tap('[data-k="4"]'); const q = await look(page), s = await spots(page, q.path), cdp = await page.context().newCDPSession(page), touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
    await touch('touchStart', s[0]); for (const p of s.slice(1)) { await touch('touchMove', p); await page.waitForTimeout(30); } await touch('touchEnd'); check('a finger can draw the whole line', (await look(page)).won);
  } },
  ...[['small phone', 360, 640], ['phone held sideways', 844, 390], ['small phone held sideways', 667, 375], ['beside a chat', 720, 900], ['short laptop', 1280, 600], ['desktop', 1440, 900], ['tablet', 1024, 1366]].map(([name, width, height]) => ({ name, view: { viewport: { width, height } }, async run(page, url) { await open(page, url); await fits(page, name); } })),
  { name: 'reduced motion', view: { ...DESKTOP, reducedMotion: 'reduce' }, async run(page, url) { await open(page, url); await page.evaluate(() => hl.LEVELS[0].path.slice(1).forEach(hl.visit)); await page.waitForTimeout(200); check('plays with reduced motion', (await look(page)).won); } },
]);
report();
