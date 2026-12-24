// Shared helpers for the test scripts: a tally of checks, a small web server and a browser.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));

/* ---------- checks ---------- */
let failed = 0, passed = 0;
export function check(name, ok, detail = '') {
  ok ? passed++ : failed++;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail !== '' ? ` (${detail})` : ''}`);
  return ok;
}
// A bug that is already written down in the game's notes: reported, but not counted as a failure.
export const known = (name, fixed, detail = '') => console.log(`  ${fixed ? 'FIXED? Turn this into a normal check, and update the notes:' : 'known bug:'} ${name}${detail !== '' ? ` (${detail})` : ''}`);
export function report() {
  console.log(failed ? `\n${failed} of ${passed + failed} checks FAILED` : `\nAll ${passed} checks passed`);
  process.exitCode = failed ? 1 : 0;
}
export const pct = (x) => (x * 100).toFixed(1) + '%';
// Numbers given on the command line, such as --matches=20
export const option = (name, normal) => {
  const a = process.argv.find((q) => q.startsWith(`--${name}=`));
  if (!a) return normal;
  const n = Number(a.split('=')[1]);
  if (!Number.isInteger(n) || n < 1) throw new Error(`--${name} needs a whole number above 0`);
  return n;
};

/* ---------- web server and browser ---------- */
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png' };
async function serve() {
  const root = resolve(ROOT);
  const server = http.createServer(async (q, r) => {
    try {
      let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
      const file = resolve(root, '.' + p); if (!file.startsWith(root + sep)) throw new Error('outside the site');
      const body = await readFile(file); r.writeHead(200, { 'content-type': TYPES[extname(file)] || 'text/plain' }); r.end(body);
    } catch { r.writeHead(404); r.end(); }
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}
export const DESKTOP = { viewport: { width: 1100, height: 700 } };
export const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

// Runs jobs side by side, each in its own private browser window with empty storage.
// job: { name, view, init, run(page, url) }. Script errors and missing files count as failures.
export async function inBrowser(jobs) {
  let chromium;
  try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { throw new Error('These checks need Playwright: npm install playwright, then npx playwright install chromium'); }
  const site = await serve(), browser = await chromium.launch();
  try {
    await Promise.all(jobs.map(async ({ name, view = DESKTOP, init, run }) => {
      const context = await browser.newContext(view), page = await context.newPage(), errors = [];
      page.setDefaultTimeout(30000);
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
      page.on('response', (r) => { if (r.url().startsWith(site.url) && r.status() >= 400 && !r.url().endsWith('favicon.ico')) errors.push(`${r.status()} ${r.url()}`); });
      await page.route((u) => !u.href.startsWith(site.url), (r) => r.abort()); // web fonts: the games have fallbacks
      if (init) await page.addInitScript(init);
      try { await run(page, site.url); } catch (e) { check(`${name}: ran to the end`, false, e.message.split('\n').slice(0, 3).join(' ')); }
      check(`${name}: no script errors`, !errors.length, errors.slice(0, 3).join(' | '));
      await context.close().catch(() => {});
    }));
  } finally { await browser.close(); site.close(); }
}
export const noSideScroll = async (page, name) => { const w = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); check(`${name}: no sideways scrolling`, w <= 0, w > 0 ? `${w} px too wide` : ''); };
