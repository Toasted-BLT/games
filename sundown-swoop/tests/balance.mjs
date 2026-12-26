// Flies every route with four kinds of player, without drawing, and checks the day is the right length.
// node sundown-swoop/tests/balance.mjs
import { DESKTOP, check, inBrowser, report } from '../../tests/kit.mjs';
import { init, open } from './lib/open.mjs';
const PLAYERS = {
  blind: 'like human, but ignores the weather',
  sharp: 'reads the landing perfectly', human: 'reads the landing, but a sixth of a second late', casual: 'only watches the ground: holds on every downhill, a sixth of a second late', never: 'never touches the screen', always: 'holds the whole time' };
await inBrowser([{ name: 'balance', view: DESKTOP, init, run: async (page, url) => {
  await open(page, url); await page.evaluate(() => { sds.save.mute = true; sds.save.bird = 'pip'; sds.TRAITS.pip = { ...sds.EVEN }; }); // an ordinary bird: birds.mjs compares the real ones
  const all = await page.evaluate((names) => ['barley', 'violet', 'copper', 'whistle', 'puddle', 'thunder'].flatMap((id) => names.map((who) => {
    const S = sds; S.save.route = id; S.begin(); const late = []; let top = 0, high = 0, sum = 0, n = 0;
    while (S.state === 'fly') { const b = S.bird, want = who === 'sharp' || who === 'human' ? S.pilot() : who === 'blind' ? S.pilot(true) : who === 'casual' ? S.slope(b.x) > .08 : who === 'always'; late.push(want); S.set({ holding: late.length > 20 && who !== 'sharp' ? late[late.length - 20] : want }); S.step(); top = Math.max(top, b.speed); high = Math.max(high, S.ground(b.x) - b.y); sum += b.speed; n++; }
    return { id, who, won: S.state === 'home', left: +(S.route.day - S.day).toFixed(1), took: +(n * S.STEP).toFixed(1), way: Math.round(S.bird.x / S.route.end * 100), volleys: S.volleys, hits: S.hits, cherries: S.cherries, avg: Math.round(sum / n), top: Math.round(top), high: Math.round(high), hills: S.pts.length >> 1 };
  })), Object.keys(PLAYERS));
  console.table(all); const get = (id, who) => all.find((a) => a.id === id && a.who === who);
  for (const id of ['barley', 'violet', 'copper']) {
    const s = get(id, 'sharp'); check(`${id}: a sharp player wins with time to spare`, s.won && s.left > 15, `${s.left} s left`);
    check(`${id}: never diving loses`, !get(id, 'never').won, `${get(id, 'never').way}%`); check(`${id}: holding all the time loses`, !get(id, 'always').won, `${get(id, 'always').way}%`);
  }
  check('barley: a casual player gets home', get('barley', 'casual').won, `${get('barley', 'casual').left} s left`);
} }]);
await inBrowser([{ name: 'weather', view: DESKTOP, init, run: async (page, url) => { // many flights each, with uneven reactions, so one lucky run can't mislead
  await open(page, url); await page.evaluate(() => { sds.save.mute = true; sds.save.bird = 'pip'; sds.TRAITS.pip = { ...sds.EVEN }; }); // an ordinary bird: birds.mjs compares the real ones
  const all = await page.evaluate(() => ['barley', 'violet', 'copper', 'whistle', 'puddle', 'thunder'].flatMap((id) => [true, false].map((blind) => {
    const S = sds, N = 24, o = { id, player: blind ? 'ignores the weather' : 'reacts to it', won: 0, spare: 0, hits: 0, volleys: 0 }; let seed = 5; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < N; k++) { S.save.route = id; S.begin(); const past = []; let lag = 20; while (S.state === 'fly') { if (past.length % 60 === 0) lag = 12 + Math.floor(R() * 22); past.push(S.pilot(blind)); S.set({ holding: past[Math.max(0, past.length - lag)] }); S.step(); } o.won += S.state === 'home' ? 1 : 0; o.spare += S.route.day - S.day - (1 - Math.min(1, S.bird.x / S.route.end)) * S.route.day; o.hits += S.hits; o.volleys += S.volleys; }
    o.won = Math.round(o.won / N * 100); for (const q of ['spare', 'hits', 'volleys']) o[q] = +(o[q] / N).toFixed(1); return o;
  })));
  console.table(all); for (const id of ['whistle', 'puddle', 'thunder']) { const [a, b] = all.filter((q) => q.id === id); check(`${id}: reacting to the weather pays`, b.spare > a.spare + 5 && b.won >= 75, `${b.spare} s against ${a.spare} s to spare`); check(`${id}: ignoring it often loses`, a.won <= { whistle: 80, puddle: 30, thunder: 60 }[id], `${a.won}% win`); }
} }]);
report();
