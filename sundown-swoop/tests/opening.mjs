// The first hills must get a new player into the air: beginners who only watch the ground, react late and wobble.
// node sundown-swoop/tests/opening.mjs
import { DESKTOP, check, inBrowser, report } from '../../tests/kit.mjs';
import { init, open } from './lib/open.mjs';
await inBrowser([{ name: 'opening', view: DESKTOP, init, run: async (page, url) => {
  await open(page, url); await page.evaluate(() => { sds.save.mute = true; sds.save.bird = 'pip'; sds.TRAITS.pip = { ...sds.EVEN }; }); // an ordinary bird: birds.mjs compares the real ones
  const all = await page.evaluate(() => ['barley', 'violet', 'copper', 'whistle', 'puddle', 'thunder', 'wobble'].map((id) => {
    const o = { id, air: 0, flights: 0, volleys: 0, big: 0, sinceAir: 0, days: 0, left: 0 }, N = 30; let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < N; k++) {
      S0: { const S = sds; S.save.route = id; S.begin(); const past = [], stop = S.pts[10].x; let lag = 24, air = 0, n = 0, top = 0, was = false, counted = false, grounded = 0, worst = 0;
        while (S.state === 'fly') { const b = S.bird; past.push(S.slope(b.x) > .08); if (n % 60 === 0) lag = 14 + Math.floor(R() * 26); // 0.12 to 0.33 seconds late, changing twice a second
          S.set({ holding: past[Math.max(0, past.length - lag)] }); S.step(); n++;
          if (b.x < stop) { if (b.air > .1) { air++; grounded = 0; top = Math.max(top, S.ground(b.x) - b.y); if (!was) o.flights++; } else worst = Math.max(worst, ++grounded); was = b.air > .1; } else if (!counted) { counted = true; o.air += air / n; o.volleys += S.volleys; o.big += top; o.sinceAir += worst / 120; } }
        if (S.state === 'home') { o.days++; o.left += S.left; } }
    }
    for (const q of ['air', 'flights', 'volleys', 'big', 'sinceAir']) o[q] = +(o[q] / N).toFixed(2); o.left = +(o.left / (o.days || 1)).toFixed(1); o.days = Math.round(o.days / N * 100); return o;
  }));
  console.table(all);
  for (const o of all) { check(`${o.id}: a beginner spends the first four hills mostly flying`, o.air > .5, `${Math.round(o.air * 100)}% in the air`); check(`${o.id}: and takes off from nearly every hill`, o.flights >= 3.5, `${o.flights} flights`); check(`${o.id}: and flies a perfect volley early`, o.volleys >= 1, o.volleys); }
} }]);
report();
