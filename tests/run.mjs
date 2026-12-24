// Runs every test script, or one game's: node tests/run.mjs [game-folder]
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './kit.mjs';
const only = process.argv[2];
const games = readdirSync(ROOT).filter((d) => (!only || d === only) && existsSync(join(ROOT, d, 'tests')));
if (!games.length) { console.error(only ? `No tests found for "${only}"` : 'No tests found'); process.exit(1); }
const files = games.flatMap((g) => readdirSync(join(ROOT, g, 'tests')).filter((f) => f.endsWith('.mjs')).map((f) => join(g, 'tests', f)));
// two at a time: the browser scripts are heavy, and crowding them makes them time out
const queue = files.slice(), results = [];
await Promise.all([0, 1].map(async () => {
  while (queue.length) {
    const f = queue.shift(), t = Date.now(); let out = '';
    const code = await new Promise((ok) => { const p = spawn(process.execPath, [join(ROOT, f)]); p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); p.on('close', ok); });
    console.log(`=== ${f}, ${((Date.now() - t) / 1000).toFixed(0)} seconds\n${out}`); results.push([f, code]);
  }
}));
for (const [f, code] of results) console.log(`${code === 0 ? 'passed' : 'FAILED'}  ${f}`);
process.exitCode = results.some(([, c]) => c !== 0) ? 1 : 0;
