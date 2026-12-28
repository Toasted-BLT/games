// Opens the game with a peephole for the tests: one line is added at the end of the script on its way to the
// browser, so the tests can look inside. The game's own file isn't touched.
import { readFile } from 'node:fs/promises';
const FILE = new URL('../../index.html', import.meta.url);
const PEEPHOLE = `
window.hl = { LEVELS, load, visit, undo, why, show, get menu() { return menu; }, get at() { return at; }, get line() { return [...line]; }, get won() { return !!won; }, check, get marked() { return marked; }, get say() { return $("say").textContent; }, get size() { return S; }, spot: i => [px(i), py(i)], saved: () => JSON.parse(localStorage.getItem(KEY)) };
`;
export async function open(page, url) {
  const html = await readFile(FILE, 'utf8'), end = html.lastIndexOf('}\n</script>');
  if (end < 0) throw new Error('The end of the game script has moved: update tests/lib/open.mjs');
  await page.route(url + 'honey-lines/', (r) => r.fulfill({ body: html.slice(0, end) + PEEPHOLE + html.slice(end), contentType: 'text/html' }));
  await page.goto(url + 'honey-lines/'); await page.waitForFunction(() => window.hl);
}
// The list of puzzles on its own, without a browser
export async function levels() {
  const html = await readFile(FILE, 'utf8'), a = html.indexOf('const LEVELS = ['), z = html.indexOf('\n];', a);
  if (a < 0 || z < 0) throw new Error('The LEVELS list has moved: update tests/lib/open.mjs');
  return (0, eval)(html.slice(a + 'const LEVELS = '.length, z + 2));
}
