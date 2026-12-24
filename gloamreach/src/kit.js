// Interface basics: icons, rendered portraits, dialogs, toasts, tips.
import { T, MAT, inked } from './sculpt.js'; import { pieceGeo, heroPiece } from './mapview.js'; import { objGeo, townBuilding, RESCOL } from './scenery.js';
import { RES, RES_NAME, UNITS, ABILITY, PLAYER_COLORS, RELICS } from './data.js'; import { sfx } from './audio.js';
export const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const SH = { coin: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5" fill="#0003"/>', timber: '<rect x="3" y="13" width="18" height="6" rx="3"/><rect x="6" y="6" width="13" height="6" rx="3"/><circle cx="18" cy="16" r="2" fill="#0004"/>', stone: '<path d="M3 18 6 9l7-4 7 6 1 7z"/><path d="m13 5 7 6-6 2z" fill="#fff4"/>', wax: '<rect x="8" y="9" width="8" height="12" rx="2"/><path d="M12 2c3 3 2 6 0 6s-3-3 0-6" fill="#ff9d3b"/>', salt: '<path d="M12 3 21 20H3z"/><path d="M12 3 21 20h-9z" fill="#0002"/>', amber: '<path d="M12 3c6 5 8 9 5 14-3 5-9 4-11 0S7 8 12 3"/><circle cx="11" cy="14" r="2" fill="#0004"/>', glass: '<path d="M12 2 18 9l-6 13L6 9z"/><path d="M12 2 18 9h-6z" fill="#fff6"/>' };
export const icon = (r) => `<svg class="i" viewBox="0 0 24 24" fill="${hex(RESCOL[r])}" role="img" aria-label="${RES_NAME[r]}">${SH[r]}</svg>`;
export const fmt = (n) => Math.round(n).toLocaleString('en');
export const cost = (c, have) => `<span class="cost num">${RES.filter((r) => c[r]).map((r) => `<span class="${have && have[r] < c[r] ? 'bad' : ''}">${icon(r)} ${fmt(c[r])}</span>`).join('') || 'Free'}</span>`;
/* portraits: the real pieces, rendered small */
let R; const cache = {}, scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 0.1, 60), mesh = new T.Mesh(new T.BufferGeometry(), MAT.piece), N = 160; let rt, px;
inked(mesh, MAT.ink); scene.add(new T.HemisphereLight(0xe4ecff, 0x8a6848, 1.8), mesh); { const d = new T.DirectionalLight(0xffe2b8, 2.6); d.position.set(3, 6, 5); scene.add(d); }
export const initKit = (r) => { R = r; rt = new T.WebGLRenderTarget(N, N, { samples: 4 }); px = new Uint8Array(N * N * 4); };
const GAM = Array.from({ length: 256 }, (_, i) => { const x = i / 255; return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)); });
export function shot(key, geo, rot = -0.75) {
  if (cache[key]) return cache[key]; mesh.geometry = mesh.children[0].geometry = geo(); mesh.rotation.y = rot; const b = mesh.geometry.boundingSphere, c = b.center, r = b.radius * 0.93; const d = r / Math.sin((13 * Math.PI) / 180); cam.position.set(0, c.y + d * 0.42, d * 0.9); cam.lookAt(0, c.y, 0);
  const a = R.getClearAlpha(); R.setClearAlpha(0); R.setRenderTarget(rt); R.clear(); R.render(scene, cam); R.readRenderTargetPixels(rt, 0, 0, N, N, px); R.setRenderTarget(null); R.setClearAlpha(a);
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), im = x.createImageData(N, N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const s = (j * N + i) * 4, t = ((N - 1 - j) * N + i) * 4; for (let k = 0; k < 3; k++) im.data[t + k] = GAM[px[s + k]]; im.data[t + 3] = px[s + 3]; } x.putImageData(im, 0, 0); return (cache[key] = cv.toDataURL());
}
export const unitImg = (u, p = -1) => shot('u' + u + p, () => pieceGeo(u, p >= 0 ? PLAYER_COLORS[p].hex : 0x8a7a94));
export const heroImg = (h, p = h.owner) => shot('h' + h.f + p, () => heroPiece(h.f, p >= 0 ? PLAYER_COLORS[p].hex : 0x8a7a94));
export const townImg = (t, p = t.owner) => shot('t' + t.f + p, () => objGeo({ t: 'town', f: t.f }, p >= 0 ? PLAYER_COLORS[p].hex : null), 0);
export const buildImg = (f, id) => { const l = id.startsWith('lamp') ? +id[4] : 1; return shot('b' + f + id, () => townBuilding(f, l && id.startsWith('lamp') ? 'lamp' : id, l), -0.35); };
export const objImg = (o) => shot('o' + o.t + (o.res || '') + (o.open || '') + (o.r || '') + (o.lv || ''), () => objGeo(o, null), 0.3);
export const slot = (s, i, x = '') => `<button class="slot ${x}" data-i="${i}" ${s ? `data-u="${s.u}" aria-label="${s.n} ${UNITS[s.u].plural}"` : 'aria-label="Empty place"'}>${s ? `<img src="${unitImg(s.u)}" alt=""><b class="num">${s.n}</b>` : ''}</button>`;
export function unitCard(u, extra = '') { return `<img src="${unitImg(u.id)}" alt=""><h3>${u.name}</h3><p class="num">Attack ${u.atk}, defence ${u.def}<br>Damage ${u.lo}–${u.hi}, health ${u.hp}<br>Speed ${u.spd}${u.shots ? `, ${u.shots} shots` : ''}</p>${u.ab.map((a) => `<p>${ABILITY[a]}.</p>`).join('')}<p class="soft">${u.text}</p>${extra}`; }
export const relicFx = (r) => Object.entries(RELICS[r].fx).map(([k, v]) => `+${v} ${{ might: 'Might', guard: 'Guard', craft: 'Craft', lore: 'Lore', move: 'movement', heart: 'Heart', luck: 'Luck', sight: 'sight', coin: 'coin a day', oil: 'oil a day', sail: 'movement at sea' }[k]}`).join(', ');
/* dialogs resolve with the data-r value of the button pressed */
export function dialog(html, { wide, esc, wire } = {}) {
  return new Promise((r) => { const v = document.createElement('div'); v.className = 'veil'; v.innerHTML = `<div class="panel ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`; $('#dlg').append(v); const close = (x) => { v.remove(); r(x); }; v.esc = esc === undefined ? null : () => close(esc);
    v.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b && !b.disabled) { sfx('click'); close(b.dataset.r); } else if (e.target === v && v.esc) v.esc(); }); if (wire) wire(v.firstChild, close); (v.querySelector('.go') || v.querySelector('button'))?.focus({ preventScroll: true }); });
}
export const topDialog = () => $('#dlg').lastElementChild;
export const say = (title, text, { img, btn = 'Continue' } = {}) => dialog(`${img ? `<img class="art" src="${img}" alt="">` : ''}<h2>${title}</h2><p>${text}</p><div class="dlgbtn"><button class="go" data-r="0">${btn}</button></div>`, { esc: '0' });
export const ask = async (title, text, yes, no, img) => (await dialog(`${img ? `<img class="art" src="${img}" alt="">` : ''}<h2>${title}</h2><p>${text}</p><div class="dlgbtn"><button data-r="1">${no}</button><button class="go" data-r="0">${yes}</button></div>`, { esc: '1' })) === '0';
export function toast(html, ms = 3200) { const d = document.createElement('div'); d.className = 'toast'; d.innerHTML = html; $('#toasts').append(d); while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove(); setTimeout(() => d.remove(), ms); }
export function tip(html, x, y) { const t = $('#tip'); t.hidden = !html; if (!html) return; t.className = 'panel'; t.innerHTML = html; const w = t.offsetWidth, h = t.offsetHeight; t.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 16)) + 'px'; t.style.top = Math.max(8, Math.min(innerHeight - h - 8, y - h / 2)) + 'px'; }
