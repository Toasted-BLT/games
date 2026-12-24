// Checks the rules one at a time on a flat beach: every weapon and item, falling, wind, edges, tide, pearls and points.
// node low-tide-barrage/tests/rules.mjs
import { check, inBrowser, report } from '../../tests/kit.mjs';
import { init, open } from './lib/open.mjs';

const helpers = () => {
  const L = window.ltb;
  // A flat beach, no wind, and crabs where we want them. Crab 0 is to move.
  window.beach = ({ at = [200, 900], walls = 'open', rounds = 5 } = {}) => {
    seed(7); L.set({ cfg: { players: at.map((_, i) => ({ name: 'Crab ' + (i + 1), kind: 'human' })), rounds, walls, wind: 'calm' } }); L.newMatch(); L.newRound(); document.getElementById('veil').hidden = true;
    L.set({ H: Array(L.W).fill(400), wind: 0, cur: 0, lap: 0 }); L.P.forEach((p, i) => Object.assign(p, { x: at[i], y: 400, hp: 100, shield: 0, pearls: 0, bag: { pebble: Infinity } })); L.beginTurn(); L.blasts.length = 0;
  };
  window.settle = (n = 60 * 60) => { const c = L.cur; while (n-- > 0 && !(L.phase === 'aim' && (L.cur !== c || !L.shots.length)) && L.phase !== 'over') L.step(); return n > 0; };
  window.shoot = (id, ang = 60, pow = 50) => { const p = L.P[0]; p.bag[id] = p.bag[id] || 1; Object.assign(p, { sel: id, ang, pow }); const before = L.H.slice(); L.fire(); settle(); return { n: L.blasts.length, blasts: L.blasts.slice(), dug: before.filter((h, i) => L.H[i] > h + 1).length, raised: before.filter((h, i) => L.H[i] < h - 1).length, left: p.bag[id] }; };
};
await inBrowser([{ name: 'rules', init, run: async (page, url) => {
  await open(page, url); await page.evaluate(helpers); const run = (f, a) => page.evaluate(f, a);

  console.log('Weapons');
  const shot = {}; for (const id of ['pebble', 'coconut', 'urchin', 'skipper', 'ball', 'mole', 'bucket', 'gulls', 'puffer']) shot[id] = await run((k) => { beach({ at: [200, 60] }); return shoot(k); }, id);
  const crater = (id, n) => check(`${id}: ${n} blast${n > 1 ? 's' : ''}, and a crater`, shot[id].n === n && shot[id].dug > 0, `${shot[id].n} blasts, ${shot[id].dug} wide`);
  crater('pebble', 1); crater('coconut', 1); crater('urchin', 5); crater('skipper', 3); crater('ball', 1); crater('mole', 1); crater('gulls', 5); crater('puffer', 1);
  check('bigger blasts dig wider craters', shot.pebble.dug < shot.coconut.dug && shot.coconut.dug < shot.puffer.dug);
  check('the skipping stone moves on between blasts', shot.skipper.blasts.every((b, i, a) => !i || b.x > a[i - 1].x + 20));
  check('the beach ball rolls on after landing', shot.ball.blasts[0].x > shot.pebble.blasts[0].x + 20, `${Math.round(shot.ball.blasts[0].x - shot.pebble.blasts[0].x)} further than a pebble`);
  check('the mole shrimp bursts under the sand', shot.mole.blasts[0].y > 430, `${Math.round(shot.mole.blasts[0].y - 400)} deep`);
  check('the sand bucket makes a mound and does no harm', shot.bucket.n === 0 && shot.bucket.raised > 40 && shot.bucket.dug === 0);
  check('a shot uses up ammunition, but never pebbles', shot.coconut.left === 0 && shot.pebble.left === Infinity);
  const hit = await run(() => { const L = ltb, o = {}; beach(); const x = shoot('pebble').blasts[0].x; for (const w of L.WARES.filter((q) => !q.item && ['pebble', 'coconut'].includes(q.id))) { beach({ at: [200, x] }); shoot(w.id); o[w.id] = [L.P[1].hp, w.d, L.P[0].pearls]; } return o; });
  for (const [k, [hp, d, pearls]] of Object.entries(hit)) check(`${k}: a direct hit does its full damage`, 100 - hp >= d * 0.9, `${100 - hp}, listed as ${d}`) && check(`${k}: and earns a pearl for each 10`, pearls >= d * 0.09 && pearls <= (100 - hp) / 10 + 0.001, pearls.toFixed(1));
  check('a shot that lands far away does no harm', await run(() => { beach(); shoot('pebble'); return ltb.P.every((p) => p.hp === 100); }));

  console.log('Items');
  const item = await run(() => { const L = ltb, o = {}; const give = (id, x = {}) => { beach(); Object.assign(L.P[0], x); L.P[0].bag[id] = 1; L.useItem(id); return L.P[0]; };
    o.kelp = give('kelp', { hp: 40 }).hp; const f = give('kelp'); o.full = f.bag.kelp; o.legs = give('legs').fuel; const b = give('bubble'); L.hurt(b, 30, 1); o.soak = [b.hp, b.shield]; L.hurt(b, 30, 1); o.burst = [b.hp, b.shield];
    const falls = (parasol, from = 40, to = 160) => { let n = 0, hurt = 0, used = 0; for (let d = from; d <= to; d += 1.3) { beach({ at: [600, 900] }); const p = L.P[0]; if (parasol) p.bag.parasol = 1; p.y = 400 - d; L.set({ phase: 'settle' }); for (let i = 0; i < 400; i++) L.step(); n++; if (p.hp < 100) hurt++; if (parasol && !p.bag.parasol) used++; } return { n, hurt, used }; }; o.bare = falls(false); o.parasol = falls(true); o.short = falls(true, 2, 28); return o; });
  check('kelp restores 35 health', item.kelp === 75); check('kelp is kept when health is full', item.full === 1); check('quick legs add 120', item.legs === 180);
  check('a bubble soaks up 50 damage', item.soak.join() === '100,20' && item.burst.join() === '90,0', item.burst.join()); 
  check('every long fall hurts', item.bare.hurt === item.bare.n, `${item.bare.hurt} of ${item.bare.n}`); check('a parasol prevents the harm', item.parasol.hurt === 0); check('and is used up', item.parasol.used === item.parasol.n, `${item.parasol.used} of ${item.parasol.n} falls`); check('short drops do no harm', item.short.hurt === 0 && item.short.used === 0);

  console.log('Wind, edges and tide');
  const drift = await run(() => [-40, 0, 40].map((w) => { beach(); ltb.set({ wind: w }); return shoot('pebble', 90, 60).blasts[0]?.x; })); check('wind carries shots its way', drift[0] < drift[1] - 20 && drift[2] > drift[1] + 20, drift.map(Math.round).join(', '));
  const edge = await run(() => Object.fromEntries(['open', 'bounce', 'wrap'].map((walls) => { beach({ at: [60, 500], walls }); return [walls, shoot('pebble', 130, 50).blasts[0]?.x ?? null]; })));
  check('open edges let shots leave', edge.open === null); check('bouncy edges send them back', edge.bounce !== null && edge.bounce < 640, Math.round(edge.bounce)); check('wrap-round edges bring them in on the far side', edge.wrap > 640, Math.round(edge.wrap));
  const tide = await run(() => { const L = ltb; beach({ at: [300, 700] }); const start = L.tideTo, at = []; for (let i = 0; i < 5; i++) { L.set({ cur: 1 }); L.nextTurn(); at.push(start - L.tideTo); } beach({ at: [300, 700] }); L.set({ H: Array(L.W).fill(400).map((h, i) => (i < 400 ? 610 : h)), lap: 4, cur: 1 }); L.P[0].y = 610; L.nextTurn(); return { at, wet: L.P[0].hp, dry: L.P[1].hp }; });
  check('the tide starts to rise on the fourth lap, 16 at a time', tide.at.join() === '0,0,0,16,32', tide.at.join()); check('wet crabs lose 25 and dry ones nothing', tide.wet === 75 && tide.dry === 100, `${tide.wet}, ${tide.dry}`);
  check('steep sand slides', await run(() => { const L = ltb; beach(); const H = Array(L.W).fill(500); for (let i = 400; i < 440; i++) H[i] = 200; L.set({ H }); for (let i = 0; i < 3000; i++) L.step(); return L.H.every((h, i) => !i || Math.abs(h - L.H[i - 1]) < 4); }));

  console.log('Scoring');
  const score = await run(() => { const L = ltb; beach({ at: [200, 600, 900] }); L.hurt(L.P[1], 100, 0); L.set({ phase: 'settle' }); settle(); const ko = [L.P[0].kos, L.P[0].pts, L.P[0].pearls, L.P[1].on]; L.P[2].hp = 0; L.P[2].by = 2; L.set({ phase: 'settle' }); for (let i = 0; i < 2000 && L.phase !== 'over'; i++) L.step(); return { ko, end: [L.phase, L.P[0].wins, L.P[0].pts, L.P[0].pearls, L.P[1].pearls] }; });
  check('a knockout is worth 1 point and 8 pearls', score.ko.slice(0, 2).join() === '1,1' && score.ko[2] >= 18 && score.ko[2] < 19 && !score.ko[3], score.ko.join());
  check('winning the round is worth 3 points and 12 pearls', score.end.slice(0, 3).join() === 'over,1,4' && score.end[3] === Math.floor((score.ko[2] + 12 + 6) * 1.05), score.end.join()); check('everyone else gets 6 pearls and interest', score.end[4] === 6);
} }]);
report();
