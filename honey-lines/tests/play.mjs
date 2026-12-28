// Plays the game through its own controls in a real browser: mouse, keyboard, touch, saving and every garden.
// node honey-lines/tests/play.mjs
import { DESKTOP, PHONE, check, inBrowser, noSideScroll, report } from '../../tests/kit.mjs';
import { open } from './lib/open.mjs';
const look = (page) => page.evaluate(() => ({ at: hl.at, line: hl.line, won: hl.won, marked: hl.marked, say: hl.say, path: hl.LEVELS[hl.at].path }));
const spots = (page, list) => page.evaluate((l) => l.map((i) => hl.spot(i)), list);
const drag = async (page, list) => { const s = await spots(page, list); await page.mouse.move(...s[0]); await page.mouse.down(); for (const p of s.slice(1)) await page.mouse.move(...p, { steps: 2 }); };
const play = (page, k) => page.evaluate((k) => { hl.load(k); hl.show(false); }, k);
// Does the menu fit the width, and does every garden fill the window without covering a button?
const fits = async (page, name) => { await noSideScroll(page, `${name}, menu`); const r = await page.evaluate(() => {
  const out = [], sizes = [], box = (e) => e.getBoundingClientRect(), menu = document.getElementById('menu'); let least = 1;
  if (menu.scrollWidth > menu.clientWidth) out.push('menu too wide');
  for (let k = 0; k < hl.LEVELS.length; k++) {
    hl.load(k); hl.show(false); const stage = box(document.getElementById('stage')), s = hl.size, xs = [], ys = []; sizes.push(s | 0);
    for (const b of document.querySelectorAll('#bar button')) { const r = box(b); if (r.width && (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight || r.height < 43)) out.push(`${k + 1} button ${b.id}`); }
    const w = box(document.getElementById('where')); if (w.bottom > innerHeight || w.right > innerWidth) out.push(`${k + 1} label`);
    for (const i of hl.LEVELS[k].path) { const [x, y] = hl.spot(i); xs.push(x); ys.push(y); }
    const wide = Math.max(...xs) - Math.min(...xs) + s, tall = Math.max(...ys) - Math.min(...ys) + s;
    if (Math.min(...xs) - s / 2 < stage.left - 1 || Math.max(...xs) + s / 2 > stage.right + 1 || Math.min(...ys) - s / 2 < stage.top - 1 || Math.max(...ys) + s / 2 > stage.bottom + 1) out.push(`board ${k + 1}`);
    least = Math.min(least, s >= 189 ? 1 : Math.max(wide / innerWidth, tall / innerHeight));
  }
  return { out, least, sizes }; });
  check(`${name}: everything fits`, !r.out.length, r.out.join(', ')); check(`${name}: every garden fills the window one way`, r.least > 0.8, `at least ${(r.least * 100).toFixed(0)}%, cells ${Math.min(...r.sizes)} to ${Math.max(...r.sizes)} px`); check(`${name}: cells are big enough for a finger`, Math.min(...r.sizes) >= 42); await noSideScroll(page, name); };

await inBrowser([
  { name: 'mouse', view: DESKTOP, async run(page, url) {
    await open(page, url); let q = await look(page); check('opens on the menu, at garden 1', q.at === 0 && q.line.length === 1 && await page.isVisible('#menu') && (await page.locator('#warm button').count()) === 4 && (await page.locator('#hard button').count()) === 6);
    for (let k = 0; k < 10; k++) {
      await page.click(k % 2 ? '#onward' : `[data-k="${k}"]`); q = await look(page); await drag(page, q.path.slice(0, 6)); let r = await look(page); const out = r.line.length === 6;
      const [back] = await spots(page, [q.path[3]]); await page.mouse.move(...back); r = await look(page); const returned = r.line.length === 4;
      for (const s of await spots(page, q.path.slice(4))) await page.mouse.move(...s, { steps: 2 }); await page.mouse.up(); r = await look(page);
      check(`garden ${k + 1}: drag out, back and home`, out && returned && r.won && r.line.join() === q.path.join()); await page.waitForSelector('#next:not([hidden])'); if (k % 2) await page.click('#back');
    }
    check('all ten are marked as finished', (await page.locator('.beds small:text("In bloom")').count()) === 10); check('and the message says so', /Every garden/.test(q.say || '') || /Every garden/.test((await look(page)).say)); check('after the last garden comes the first', (await look(page)).at === 0);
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
    await open(page, url); await page.keyboard.press('q'); check('keys do nothing behind the menu', (await look(page)).line.length === 1); await page.click('#go'); let q = await look(page);
    const keys = async (names) => { const l = (await spots(page, q.path.slice(0, 7))), out = []; for (let i = 1; i < 7; i++) { const a = Math.round(Math.atan2(l[i][1] - l[i - 1][1], l[i][0] - l[i - 1][0]) * 180 / Math.PI + 360) % 360; await page.keyboard.press(names[a]); } return (await look(page)).line.join() === q.path.slice(0, 7).join(); };
    check('Q W E A S D fly the bee on a wide window', await keys({ 30: 'd', 90: 's', 150: 'a', 210: 'q', 270: 'w', 330: 'e' })); await page.setViewportSize({ width: 600, height: 900 }); await page.waitForTimeout(100); await page.click('#again'); check('W E A D Z X on a tall one', await keys({ 0: 'd', 60: 'x', 120: 'z', 180: 'a', 240: 'w', 300: 'e' })); await page.setViewportSize(DESKTOP.viewport); q = await look(page); const n = q.line.length;
    await page.keyboard.press('Backspace'); q = await look(page); check('Backspace goes back', q.line.length === n - 1);
    await page.keyboard.press('m'); check('M mutes', (await page.getAttribute('#mute', 'aria-label')) === 'Turn sound on');
    await page.reload(); await page.waitForFunction(() => window.hl); const s = await look(page); check('the line and the sound choice are kept', s.line.join() === q.line.join() && (await page.getAttribute('#mute', 'aria-label')) === 'Turn sound on'); check('and the menu offers to carry on', /Carry on/.test(await page.textContent('#go'))); await page.click('#mute'); check('the sound button turns it back on', await page.evaluate(() => hl.saved().sound === true));
    await page.keyboard.press('Escape'); const a = await page.isVisible('#menu'); await page.keyboard.press('Escape'); check('Escape opens and closes the menu', a !== await page.isVisible('#menu'));
    await page.evaluate(() => localStorage.setItem('honey-lines', JSON.stringify({ v: 1, sound: false, at: 6, done: [0, 3, 5, 8, 9], line: hl.LEVELS[1].path.slice(0, 5) }))); await page.reload(); await page.waitForFunction(() => window.hl); q = await look(page);
    check('progress from the first version moves to the right gardens', await page.evaluate(() => { const s = hl.saved(); return s.v === 2 && s.done.join() === '0,2,3' && s.sound === false; }) && q.at === 1 && q.line.length === 5);
    for (const bad of ['{"v":2,"at":99,"done":"x","line":[5,900,"a"]}', '{"v":2,"at":3,"done":[1],"line":[1,2,3,4]}', '{"v":1}', 'nonsense']) { await page.evaluate((b) => localStorage.setItem('honey-lines', b), bad); await page.reload(); await page.waitForFunction(() => window.hl); check(`survives a damaged save: ${bad.slice(0, 22)}`, (await look(page)).line.length === 1); }
  } },
  { name: 'check my line', view: DESKTOP, async run(page, url) {
    await open(page, url); await page.click('#go'); await page.click('#ask'); check('help lists the rules', (await page.locator('#list li').count()) === 2); await page.click('#look'); let q = await look(page); check('nothing to check at the start', !q.marked && /Draw some/.test(q.say));
    await play(page, 9); q = await look(page); await drag(page, q.path.slice(0, 9)); await page.mouse.up(); await page.click('#check'); let r = await look(page); check('a correct line is marked all the way', r.marked === 9 && /All correct/.test(r.say) && r.line.length === 9);
    await page.evaluate(() => hl.visit(hl.LEVELS[9].path[9])); check('and the marks go at the next move', (await look(page)).marked === 0);
    // in every garden, step off the route wherever that is allowed, wander on, and check
    const wrong = await page.evaluate(() => { const bad = []; let tried = 0;
      hl.LEVELS.forEach((l, k) => { for (let n = 1; n < l.path.length - 1; n++) { hl.load(k); l.path.slice(1, n).forEach(hl.visit); const all = () => Array.from({ length: l.cols * l.rows }, (_, m) => m).filter((m) => !hl.line.includes(m) && !hl.why(m)); const off = all().filter((m) => m !== l.path[n]); if (!off.length) continue;
        hl.visit(off[0]); for (let t = 0; t < 5 && all().length; t++) hl.visit(all()[0]); const before = hl.line.join(); hl.check(); tried++;
        if (hl.marked !== n || hl.line.join() !== before || !/mistake/.test(hl.say)) bad.push([k, n]);
        while (hl.line.length > n + 1) { hl.undo(); if (hl.marked !== n) bad.push([k, n, 'lost']); } hl.undo(); if (hl.marked || hl.line.length !== n) bad.push([k, n, 'stayed']); } }); return { bad, tried }; });
    check('finds the first mistake, and keeps it marked until it is undone', !wrong.bad.length && wrong.tried > 150, `${wrong.tried} mistakes tried ${wrong.bad.slice(0, 3).join(' | ')}`);
    await play(page, 4); await page.evaluate(() => { const l = hl.LEVELS[4]; l.path.slice(1, 3).forEach(hl.visit); const m = Array.from({ length: 54 }, (_, m) => m).find((m) => m !== l.path[3] && !hl.line.includes(m) && !hl.why(m)); hl.visit(m); }); await page.keyboard.press('h'); r = await look(page); const [tick] = await spots(page, [r.line[r.marked - 1]]); await page.mouse.click(...tick); const t = await look(page); check('H checks too, and tapping the tick goes back to it', r.marked === 3 && t.line.length === 3 && t.marked === 0);
    await play(page, 0); await page.evaluate(() => hl.LEVELS[0].path.slice(1).forEach(hl.visit)); check('a finished garden counts, hints or not', (await page.evaluate(() => hl.saved().done.join())) === '0');
  } },
  { name: 'touch, phone', view: PHONE, async run(page, url) {
    await open(page, url); await fits(page, 'phone'); await play(page, 0); await page.tap('#home'); await page.tap('[data-k="9"]'); const q = await look(page), s = await spots(page, q.path), cdp = await page.context().newCDPSession(page), touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
    await touch('touchStart', s[0]); for (const p of s.slice(1)) { await touch('touchMove', p); await page.waitForTimeout(16); } await touch('touchEnd'); check('a finger can draw the whole line', (await look(page)).won);
  } },
  ...[['small phone', 360, 640], ['phone held sideways', 844, 390], ['small phone held sideways', 667, 375], ['beside a chat', 720, 900], ['short laptop', 1280, 600], ['desktop', 1440, 900], ['large screen', 1920, 1080], ['tablet', 1024, 1366]].map(([name, width, height]) => ({ name, view: { viewport: { width, height } }, async run(page, url) { await open(page, url); await fits(page, name); } })),
  { name: 'reduced motion', view: { ...DESKTOP, reducedMotion: 'reduce' }, async run(page, url) { await open(page, url); await page.evaluate(() => hl.LEVELS[0].path.slice(1).forEach(hl.visit)); await page.waitForTimeout(200); check('plays with reduced motion', (await look(page)).won); } },
]);
report();
