// A tiny sculpting kit: primitives with colour and glow, merged into one mesh so every piece is a single draw.
import * as T from '../vendor/three.module.js';
const cache = {}, prim = (k, f) => (cache[k] ||= f());
const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3(), N3 = new T.Matrix3(), C = new T.Color(), UP = new T.Vector3(0, 1, 0);
const C2 = new T.Color();
// surface kinds the shader knows how to paint: 1 wood, 2 masonry, 3 roof, 4 leaves, 5 fur and feather, 6 metal, 7 water, 8 ground, 9 cliff
export const KIND = {}; export const paintAs = (k, ...cols) => { for (const c of cols) KIND[c] = k; };
paintAs(1, 0x7a4e35, 0x71482f, 0x8b6a4a, 0x5d3a42, 0x4d4450, 0x3f3444, 0x9a6038); paintAs(2, 0x9a92ad, 0x7b738f, 0xa8452f, 0xe2d3b6); paintAs(3, 0xb9503a, 0xd8b45c); paintAs(6, 0xdca544, 0x7d8296, 0xcf6d3c);
paintAs(4, 0x6fa03a, 0x93b24c, 0x5f9c4a, 0x7fb353, 0x3f8a52, 0x5aa04c, 0xb0507c, 0xd873a0, 0xc75a87, 0x9a4a76, 0xe58fb2, 0x4a7d62, 0x5f9270, 0x4d6e3c, 0x86a050, 0x5d7d4c, 0x769458);
paintAs(5, 0xf3dfb4, 0xe2a57c, 0xf0e7d4, 0x4a6884, 0x1f5a6b, 0x55406e);
export function lumpy(detail, amp, smooth) { // a sphere pushed about by noise: leaf clumps when smooth, boulders when faceted
  const g = new T.IcosahedronGeometry(1, detail), P = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const n = Math.sin(v.x * 5.1 + v.y * 2.3) * Math.sin(v.y * 4.7 + v.z * 3.1) * Math.sin(v.z * 5.3 + v.x * 1.7); v.multiplyScalar(1 + n * amp); P.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); if (smooth) { const N = g.attributes.normal; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); N.setXYZ(i, N.getX(i) * 0.35 + v.x, N.getY(i) * 0.35 + v.y, N.getZ(i) * 0.35 + v.z); } } return g;
}
export function peakGeo(v) { // a ridged crag: base radius 1, height 1, split into facets
  const n = 13, L = [1, 0.8, 0.6, 0.42, 0.25, 0.1], P = [], at = (i, l) => { i %= n; const a = (i / n) * 6.2832 + l * 0.12, h = l / L.length, rg = 1 + 0.2 * Math.sin(i * 2.1 + v * 2.7) * Math.sin(i * 5.3 + v) + 0.09 * Math.sin(i * 3.7 + l * 2.3 + v * 5), r = L[l] * rg; return [Math.cos(a) * r + h * 0.12 * Math.sin(v * 2), h + (l ? 0.05 * Math.sin(i * 2.9 + l * 1.7 + v) : 0), Math.sin(a) * r]; }, top = [0.12 * Math.sin(v * 2), 1, 0];
  for (let l = 0; l < L.length - 1; l++) for (let i = 0; i < n; i++) { const a = at(i, l), b = at(i + 1, l), c = at(i, l + 1), d = at(i + 1, l + 1); P.push(...a, ...c, ...b, ...b, ...c, ...d); } for (let i = 0; i < n; i++) P.push(...at(i, L.length - 1), ...top, ...at(i + 1, L.length - 1));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); return g;
}
const soft = (g) => { // one shared normal per corner, so outlines stay closed around hard edges
  const P = g.attributes.position, N = g.attributes.normal, H = new Map(), out = new Float32Array(P.count * 3), K = []; for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => Math.round(v * 500)).join(); K.push(k); const a = H.get(k) || [0, 0, 0]; a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); H.set(k, a); }
  for (let i = 0; i < P.count; i++) { const a = H.get(K[i]), l = Math.hypot(...a) || 1; out.set([a[0] / l, a[1] / l, a[2] / l], i * 3); } return out;
};
export class Sculpt {
  peak(r, h, pos, col, cap, o = {}) { return this.add(prim('peak' + (o.v || 0), () => peakGeo(o.v || 0)), pos, col, { k: 9, c2: cap, c0: o.c0 ?? 0.6, c1: o.c1 ?? 0.72, ...o, s: [r, h, r] }); }
  constructor() { this.p = []; this.n = []; this.c = []; this.e = []; this.k = []; this.sn = []; this.i = []; this.base = null; }
  add(g, pos, col, o = {}, quat) {
    if (quat) Q.copy(quat); else Q.setFromEuler(E.set(...(o.r || [0, 0, 0])));
    M4.compose(V.set(...pos), Q, S.set(...(o.s || [1, 1, 1]))); if (this.base) M4.premultiply(this.base); N3.getNormalMatrix(M4);
    const P = g.attributes.position, N = g.attributes.normal, off = this.p.length / 3, e = o.e || 0, SN = (g.userData.sn ||= soft(g)), kind = o.k ?? (e > 0.5 ? 0 : KIND[col] || 0), dim = e > 0.5 ? 0 : 1; C.set(col); if (o.c2 !== undefined) C2.set(o.c2);
    for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i).applyMatrix4(M4); this.p.push(V.x, V.y, V.z); V.fromBufferAttribute(N, i).applyMatrix3(N3).normalize(); this.n.push(V.x, V.y, V.z); const t = o.c2 !== undefined ? Math.max(0, Math.min(1, (P.getY(i) - (o.c0 ?? -0.5)) / ((o.c1 ?? 0.5) - (o.c0 ?? -0.5)))) : 0, sh = 1 + dim * (V.y > 0 ? V.y * 0.1 : V.y * 0.22); this.c.push((C.r + (C2.r - C.r) * t) * sh, (C.g + (C2.g - C.g) * t) * sh, (C.b + (C2.b - C.b) * t) * sh); this.e.push(e); this.k.push(kind); V.fromArray(SN, i * 3).applyMatrix3(N3).normalize(); this.sn.push(V.x, V.y, V.z); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(off + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(off + i);
    return this;
  }
  at(pos, r, s, fn) { const old = this.base, k = Array.isArray(s) ? s : [s, s, s], m = new T.Matrix4().compose(new T.Vector3(...pos), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...k)); this.base = old ? old.clone().multiply(m) : m; fn(this); this.base = old; return this; }
  ball(r, pos, col, o = {}) { const g = (o.g || 10) < 8 ? o.g : Math.round((o.g || 10) * 1.5); return this.add(prim('s' + g, () => new T.SphereGeometry(1, g, Math.max(5, (g * 0.7) | 0))), pos, col, { ...o, s: (o.s || [1, 1, 1]).map((v) => v * r) }); }
  rock(r, pos, col, o = {}) { const leaf = (o.k ?? KIND[col]) === 4; const hi = r > 0.45 ? 2 : 1; return this.add(prim(leaf ? 'leaf' + hi : r < 0.15 ? 'chip' : 'crag', () => (leaf ? lumpy(hi, 0.3, 1) : lumpy(r < 0.15 ? 0 : 1, 0.26, 0))), pos, col, { ...o, s: (o.s || [1, 1, 1]).map((v) => v * r) }); }
  box(d, pos, col, o = {}) { return this.add(prim('b', () => new T.BoxGeometry(1, 1, 1)), pos, col, { ...o, s: d }); }
  cyl(a, b, h, pos, col, o = {}) { const g = Math.round((o.g || 10) * 1.4), k = (a / b).toFixed(3); return this.add(prim(`c${k}_${g}`, () => new T.CylinderGeometry(+k, 1, 1, g)), pos, col, { ...o, s: [b, h, b] }); }
  cone(r, h, pos, col, o = {}) { const g = o.g || 8; return this.add(prim('k' + g, () => new T.ConeGeometry(1, 1, g)), pos, col, { ...o, s: [r, h, r * (o.d || 1)] }); }
  ring(R, r, pos, col, o = {}) { const k = (r / R).toFixed(2), a = o.a || 6.2832; return this.add(prim(`t${k}_${a}`, () => new T.TorusGeometry(1, +k, 8, 30, a)), pos, col, { ...o, s: (o.s || [1, 1, 1]).map((v) => v * R) }); }
  limb(a, b, r1, r2, col, o = {}) { // tapered rod between two points with a rounded end
    const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), h = d.length(), q = new T.Quaternion().setFromUnitVectors(UP, d.normalize()), m = A.add(B).multiplyScalar(0.5), g = o.g ? o.g : 10, k = (r2 / r1).toFixed(2);
    this.add(prim(`c${k}_${g}`, () => new T.CylinderGeometry(+k, 1, 1, g)), m.toArray(), col, { e: o.e, k: o.k, s: [r1, h, r1] }, q); if (!o.flat) this.ball(r2, b, col, { g: r2 < 0.05 ? 5 : 7, e: o.e, k: o.k }); return this;
  }
  path(pts, r1, r2, col, o) { const t = (k) => r1 + (r2 - r1) * (k / (pts.length - 1)); for (let i = 0; i < pts.length - 1; i++) this.limb(pts[i], pts[i + 1], t(i), t(i + 1), col, o); return this; }
  both(fn) { fn(1); fn(-1); return this; }
  eyes(x, y, z, r = 0.05, col = 0x1c1420, e = 0) { return this.both((s) => this.ball(r, [x, y, z * s], col, { g: 6, e })); }
  prism(w, h, d, pos, col, o = {}) { // gabled roof, ridge along z
    return this.add(prim('pr', () => { const g = new T.ExtrudeGeometry(new T.Shape([new T.Vector2(-0.5, 0), new T.Vector2(0.5, 0), new T.Vector2(0, 1)]), { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); return g; }), pos, col, { k: 3, ...o, s: [w, h, d] });
  }
  geo() { const g = new T.BufferGeometry(), f = (a, n) => new T.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('emi', f(this.e, 1)); g.setAttribute('kind', f(this.k, 1)); g.setAttribute('sn', f(this.sn, 3)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
// One painted look for everything. Surfaces are brushed in the shader, pieces bend and flap in the shader, and the map adds lamp-light and cloud.
export const fog = { tex: { value: null }, size: { value: new T.Vector2(1, 1) }, col: { value: new T.Color(0x47688f) }, time: { value: 0 } };
const NOISE = `
float h1(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 brush(vec3 c, vec3 p, vec3 w, vec3 n, float k, float t, float foam){
  vec3 a=abs(n); vec2 uv = a.y>.72 ? p.xz : (a.x>a.z ? p.zy : p.xy); float m = vn(p*6.)*.6+vn(p*15.)*.4;
  if (k<.5) return c*(.9+.2*m);
  if (k<1.5) { float g = vn(vec3(uv.x*26., uv.y*3.5, 1.)); return c*(.72+.5*g)*(vn(vec3(uv.x*9.,uv.y*1.2,4.))>.3?1.:.86); }
  if (k<2.5) { vec2 q = uv*vec2(5.,8.5); q.x += .5*mod(floor(q.y),2.); vec2 f=fract(q); float e = smoothstep(0.,.09,f.x)*smoothstep(1.,.91,f.x)*smoothstep(0.,.14,f.y)*smoothstep(1.,.86,f.y); return c*mix(.66, .86+.3*h1(vec3(floor(q),3.)), e)*(.92+.16*m); }
  if (k<3.5) { vec2 q = vec2(a.x>a.z?p.z:p.x, p.y*1.25)*7.5; q.x += .5*mod(floor(q.y),2.); vec2 f=fract(q); float r = length(vec2(f.x-.5, f.y*.62)); return c*mix(.6, .84+.34*h1(vec3(floor(q),5.)), smoothstep(.60,.47,r)*(.55+.45*smoothstep(.0,.35,f.y))+.12); }
  if (k<4.5) { float l = vn(p*13.), d = vn(p*30.); vec3 o = c*(.62+.5*l+.24*d); return mix(o, o*vec3(1.25,1.2,.8)+.03, smoothstep(.6,.85,d)*max(n.y,0.)); }
  if (k<5.5) { float g = vn(vec3(uv.x*20.+vn(p*5.)*3., uv.y*8., 2.)); return c*(.8+.36*g); }
  if (k<6.5) return c*(.86+.24*vn(vec3(uv*vec2(4.,22.),1.)));
  if (k<7.5) { float r = vn(vec3(w.xz*2.2+vec2(t*.22,t*.12), t*.25))*.6 + vn(vec3(w.xz*5.-vec2(t*.3,0.), t*.4))*.4; vec3 o = mix(c*.78, c*1.3+.02, smoothstep(.3,.75,r)); o += smoothstep(.68,.78,r)*.09; float s = foam + (r-.5)*.5 + sin(t*1.1+foam*9.)*.05; return mix(o, vec3(.88,.97,.95), smoothstep(.62,.72,s)*.85 + smoothstep(.40,.44,s)*smoothstep(.52,.47,s)*.4); }
  if (k<8.5) { float g = vn(vec3(w.x*7.+w.z*2., w.z*16., 1.)), b = vn(vec3(w.xz*2.3,7.)), d = vn(vec3(w.xz*21.,3.)); return c*(.80+.24*g+.16*b)*mix(1., .8, smoothstep(.72,.86,d)); }
  float st = vn(vec3(uv.x*5., uv.y*17.+vn(p*4.)*2.5, 1.)); return c*(.7+.42*st+.12*m);
}`;
const RIG = `
#ifdef RIG
{ float b = max(position.y - .155, 0.), sd = clamp(position.z*9., -1., 1.), leg = smoothstep(.42, .0, b)*step(.001, b), az = abs(position.z), T0 = uT + modelMatrix[3].x*1.7 + modelMatrix[3].z*2.3;
transformed.x += sin(uPh + position.x*3.5)*sd*leg*.17*uWalk; transformed.y += (max(0., cos(uPh + position.x*3.5)*sd)*leg*.10 + abs(sin(uPh))*.05*step(.001,b))*uWalk;
transformed.y += sin(T0*mix(3.2, 11., uWalk))*smoothstep(.16,1.,az)*az*uFlap*(.34+.3*uWalk)*step(.3,b);
transformed.x += b*b*(uAct*.42 + sin(T0*1.7)*.018); transformed.y -= b*max(uAct,0.)*.12; transformed.y += sin(T0*2.1)*.022*b; transformed.z += sin(T0*1.3)*.016*b*b; }
#endif
#ifdef INK
transformed += sn*INK;
#endif`;
export function material({ map = false, rig = false, ink = 0, ...o } = {}) {
  const m = ink ? new T.MeshBasicMaterial({ color: 0x1b1420, side: T.BackSide }) : new T.MeshLambertMaterial({ vertexColors: true, ...o }); m.defines = { ...(m.defines || {}) }; if (rig) m.defines.RIG = 1; if (ink) m.defines.INK = ink.toFixed(4);
  m.rig = { uWalk: { value: 0 }, uPh: { value: 0 }, uFlap: { value: 0 }, uAct: { value: 0 }, uFlash: { value: 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.rig, { fogT: fog.tex, fogS: fog.size, fogC: fog.col, uT: fog.time });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float emi; attribute float kind; attribute vec3 sn; varying float vE; varying float vK; varying vec3 vW; varying vec3 vP; varying vec3 vN0; uniform float uT, uWalk, uPh, uFlap, uAct;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvE = emi; vK = kind; vP = position; vN0 = normal;' + RIG)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvW = (modelMatrix * wq).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vE; varying float vK; varying vec3 vW; varying vec3 vP; varying vec3 vN0; uniform sampler2D fogT; uniform vec2 fogS; uniform vec3 fogC; uniform float uT, uFlash;' + NOISE)
      .replace('#include <opaque_fragment>', `${ink ? '' : `if (vK < 6.8) { vec3 vv = normalize(vViewPosition), nn = normalize(normal); float rim = pow(1. - max(dot(nn, vv), 0.), 3.); outgoingLight += rim * vec3(.15,.17,.24) * (1. - min(vE, 1.)); if (vK > 5.5) { float sp = pow(max(dot(nn, normalize(vec3(-.35,.8,.45))), 0.), 18.); outgoingLight += sp * diffuseColor.rgb * 1.6; } }`} outgoingLight += uFlash * vec3(1.,.55,.4);
${map ? `vec4 ft = texture2D(fogT, vec2(vW.x, vW.z) / fogS); float cl = vn(vec3(vW.xz*.42 + vec2(uT*.05, uT*.03), uT*.03))*.62 + vn(vec3(vW.xz*1.25 - vec2(uT*.06,0.), 4.))*.38;
outgoingLight *= mix(vec3(.70,.76,.92), vec3(1.08,1.04,.94), smoothstep(.1,.9,ft.g)) * mix(.86, 1.06, smoothstep(.36,.62, vn(vec3(vW.xz*.16 + vec2(uT*.045, 0.), 9.)))); float kf = smoothstep(.30,.62, ft.r + (cl-.5)*.42); vec2 ed = min(vW.xz, fogS - vW.xz); kf *= smoothstep(0., .9, min(ed.x, ed.y) + (cl-.5)*.9);
vec3 mist = mix(fogC*.62, fogC*1.55 + .05, smoothstep(.28,.74,cl)); mist += smoothstep(.0,.5,kf)*smoothstep(1.,.5,kf)*.10; outgoingLight = mix(mist, outgoingLight, kf);` : ''}
#include <opaque_fragment>`);
    if (!ink) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif (vE < .5 || vK > 6.5) diffuseColor.rgb = brush(diffuseColor.rgb, vP, vW, normalize(vN0), vK, uT, vE);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vK < 6.5) totalEmissiveRadiance += vColor.rgb * vE;');
  };
  m.customProgramCacheKey = () => ['g', map, rig, ink].join(); return m;
}
export const INK = { on: true, all: [] }; // outlines can be switched off for slower machines
export const setInk = (v) => { INK.on = v; for (const m of INK.all) m.visible = v; };
export const MAT = { piece: material(), map: material({ map: true }), mapIdle: material({ map: true, rig: true }), mapFly: material({ map: true, rig: true }), ink: material({ ink: 0.013 }), mapInk: material({ map: true, ink: 0.016 }), idleInk: material({ map: true, rig: true, ink: 0.016 }), flyInk: material({ map: true, rig: true, ink: 0.016 }) };
INK.all.push(MAT.ink, MAT.mapInk, MAT.idleInk, MAT.flyInk); MAT.mapFlat = MAT.map; MAT.flat = MAT.piece; MAT.mapFly.rig.uFlap.value = 1; MAT.flyInk.rig = MAT.mapFly.rig;
const noRay = () => {};
export function inked(mesh, mat) { const o = new T.Mesh(mesh.geometry, mat); o.raycast = noRay; mesh.add(o); return mesh; }
export function rigged(geo, map, flies) { // a piece with its own motion: returns the mesh, with .rig to drive
  const a = material({ map, rig: true }), b = material({ map, rig: true, ink: map ? 0.016 : 0.013 }); b.rig = a.rig; a.rig.uFlap.value = flies ? 1 : 0; const m = new T.Mesh(geo, a); m.castShadow = true; m.rig = a.rig; b.visible = INK.on; return inked(m, b);
}
// Painted backdrop: sky, the dead sun, cloud banks and ranges of hills, on a curved wall behind a scene.
const skies = {};
export function backdrop(key, { sky, hill, tree = 0 }, near) { // near: a low painted strip just behind a battlefield
  if (!skies[key]) {
    const W = 2048, H = 768, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); let sd = 7; for (const q of key) sd = (sd * 31 + q.charCodeAt(0)) % 99991; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const g = x.createLinearGradient(0, 0, 0, H * 0.75); sky.forEach((q, i) => g.addColorStop(i / (sky.length - 1), q)); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(255,250,225,${0.25 + R() * 0.5})`; x.beginPath(); x.arc(R() * W, R() * H * 0.28, 0.7 + R() * 1.5, 0, 7); x.fill(); }
    const sx = W * 0.36, sy = H * 0.27, sr = 66; let q = x.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr * 4); q.addColorStop(0, 'rgba(255,214,140,.65)'); q.addColorStop(1, 'rgba(255,190,120,0)'); x.fillStyle = q; x.fillRect(sx - 300, sy - 300, 600, 600); q = x.createRadialGradient(sx - 18, sy - 18, 6, sx, sy, sr); q.addColorStop(0, '#fff0c4'); q.addColorStop(1, '#e2a35e'); x.fillStyle = q; x.beginPath(); x.arc(sx, sy, sr, 0, 7); x.fill(); x.strokeStyle = 'rgba(120,58,40,.75)'; x.lineWidth = 3; for (let i = 0; i < 6; i++) { let a = i + R(), X = sx, Y = sy; x.beginPath(); x.moveTo(X, Y); for (let k = 0; k < 4; k++) { a += (R() - 0.5) * 1.1; X += Math.cos(a) * 15; Y += Math.sin(a) * 15; x.lineTo(X, Y); } x.stroke(); }
    for (let i = 0; i < 15; i++) { const X = R() * W, Y = H * (0.12 + R() * 0.34), w = 90 + R() * 210; for (let k = 0; k < 24; k++) { const a = R(), u = (R() - 0.5) * 2; x.fillStyle = a > 0.5 ? 'rgba(255,238,214,.10)' : 'rgba(150,120,160,.08)'; x.beginPath(); x.ellipse(X + u * w, Y - (1 - u * u) * 26 * R(), 26 + R() * 52, 9 + R() * 15, 0, 0, 7); x.fill(); } }
    hill.forEach((col, l) => { const y0 = H * (0.50 + l * 0.105), am = 74 - l * 15, f = 0.0028 + l * 0.0016, ph = R() * 9, Y = (u) => y0 - am * (0.5 + 0.5 * Math.sin(u * f + ph)) * (0.6 + 0.4 * Math.sin(u * f * 2.7 + ph * 2)) - (l < 2 ? Math.abs(((u * (0.011 + l * 0.004) + ph) % 2) - 1) * (l ? 16 : 46) : 0); { const hg = x.createLinearGradient(0, y0 - am, 0, y0 + 90), q = new T.Color(col); hg.addColorStop(0, '#' + q.clone().lerp(new T.Color('#ffffff'), 0.14).getHexString()); hg.addColorStop(1, '#' + q.clone().multiplyScalar(0.8).getHexString()); x.fillStyle = hg; } x.beginPath(); x.moveTo(0, H); for (let u = 0; u <= W; u += 6) x.lineTo(u, Y(u)); x.lineTo(W, H); x.fill(); for (let i = 0; i < 260; i++) { const u = R() * W, d = R() * 100; x.fillStyle = R() > 0.5 ? 'rgba(255,240,200,.05)' : 'rgba(20,30,60,.045)'; x.beginPath(); x.ellipse(u, Y(u) + d + 22, 14 + R() * 40, 5 + R() * 9, 0.25, 0, 7); x.fill(); } if (l > 1 && tree) for (let i = 0; i < 420; i++) { const u = R() * W, t = 9 + R() * 17; { const q = new T.Color(col).multiplyScalar(i % 3 ? 0.5 + R() * 0.2 : 0.85); x.fillStyle = '#' + q.getHexString(); } x.beginPath(); if (tree === 2) { x.moveTo(u - t * 0.4, Y(u) + 5); x.lineTo(u, Y(u) - t * 1.4); x.lineTo(u + t * 0.4, Y(u) + 5); } else x.arc(u, Y(u) - t * 0.25, t * 0.6, 0, 7); x.fill(); } });
    const t = new T.CanvasTexture(c); t.wrapS = T.MirroredRepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; skies[key] = t;
  }
  if (near) { const g = new T.CylinderGeometry(40, 40, 7, 40, 1, true, Math.PI - 0.68, 1.36), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setX(i, 1.5 - U.getX(i) * 2); const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: skies[key], side: T.BackSide, fog: false })); m.position.set(0, 2.55, 30.6); m.name = 'sky'; return m; }
  const g = new T.CylinderGeometry(34, 34, 27, 48, 1, true, Math.PI * 0.56, Math.PI * 0.88); const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: skies[key], side: T.BackSide, fog: false, toneMapped: false })); m.position.set(0, -1.6, 6); m.name = 'sky'; return m;
}
// Final pass: soft glow around lamps and fire, a little richness, darker edges.
export class Finish {
  constructor(gl) { this.gl = gl; this.on = true; const rt = (o) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, ...o }); this.main = rt({ samples: 4 }); this.a = rt({ depthBuffer: false }); this.b = rt({ depthBuffer: false }); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.sc = new T.Scene(); this.sc.add(this.quad);
    const sh = (f, u) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D t; uniform sampler2D g; uniform vec2 d; uniform float gs;' + f });
    this.pick = sh('void main(){ vec3 c = texture2D(t, v).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(min(c, vec3(4.)) * smoothstep(1.02, 1.7, l), 1.); }', { t: { value: null } });
    this.blur = sh('void main(){ vec3 c = texture2D(t, v).rgb*.227; c += (texture2D(t, v+d*1.38).rgb+texture2D(t, v-d*1.38).rgb)*.316; c += (texture2D(t, v+d*3.23).rgb+texture2D(t, v-d*3.23).rgb)*.0703; gl_FragColor = vec4(c, 1.); }', { t: { value: null }, d: { value: new T.Vector2() } });
    this.mix = sh(`void main(){ vec3 c = texture2D(t, v).rgb + texture2D(g, v).rgb*gs; float l = dot(c, vec3(.3,.59,.11)); c = max(mix(vec3(l), c, 1.14), 0.); c = c*(1.+c*.12)/(1.+c*.30)*1.16; vec2 q = v-.5; c *= 1. - dot(q,q)*.38; gl_FragColor = vec4(mix(c*12.92, 1.055*pow(max(c,vec3(.0001)), vec3(1./2.4))-.055, step(.0031308, c)), 1.); }`, { t: { value: null }, g: { value: null }, gs: { value: 0.75 } }); }
  size(w, h) { this.main.setSize(w, h); const a = Math.max(2, w >> 2), b = Math.max(2, h >> 2); this.a.setSize(a, b); this.b.setSize(a, b); }
  pass(m, to) { this.quad.material = m; this.gl.setRenderTarget(to); this.gl.render(this.sc, this.cam); }
  render(scene, cam) { const g = this.gl; g.setRenderTarget(this.main); g.render(scene, cam); if (this.on) { this.pick.uniforms.t.value = this.main.texture; this.pass(this.pick, this.a); for (const k of [1, 2.2]) { this.blur.uniforms.t.value = this.a.texture; this.blur.uniforms.d.value.set(k / this.a.width, 0); this.pass(this.blur, this.b); this.blur.uniforms.t.value = this.b.texture; this.blur.uniforms.d.value.set(0, k / this.a.height); this.pass(this.blur, this.a); } } this.mix.uniforms.gs.value = this.on ? 0.75 : 0; this.mix.uniforms.t.value = this.main.texture; this.mix.uniforms.g.value = this.a.texture; this.pass(this.mix, null); }
}
export { T };
