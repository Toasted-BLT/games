// The park: sky, lawn, court, net, trees, benches, clouds. Exposes buildWorld(scene).
const COURT = { hw: 4.115, hl: 11.885, svc: 6.4, net: 0.914 };

function mulberry(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function buildWorld(scene) {
  const rnd = mulberry(11), T = THREE;
  const lam = (c, o = {}) => new T.MeshLambertMaterial({ color: c, ...o });
  const add = (geo, mat, x = 0, y = 0, z = 0, cast = true, parent = scene) => {
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z);
    m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
  };
  const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), E = new T.Euler();
  const instanced = (geo, mat, items, cast = true) => {
    const im = new T.InstancedMesh(geo, mat, items.length), col = new T.Color();
    items.forEach((it, i) => {
      M.compose(P.set(...it.p), Q.setFromEuler(E.set(...(it.r || [0, 0, 0]))), S.set(...it.s));
      im.setMatrixAt(i, M); if (it.c) im.setColorAt(i, col.set(it.c));
    });
    im.castShadow = cast; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); return im;
  };

  // Light
  scene.fog = new T.Fog(0xcdeefd, 60, 210);
  scene.add(new T.HemisphereLight(0xdff3ff, 0xd9cfa0, 2.0));
  const sun = new T.DirectionalLight(0xfff0cf, 2.7);
  sun.position.set(-20, 32, 14); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.04; sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 });
  scene.add(sun);

  // Sky, sun disc
  const sky = new T.Mesh(new T.SphereGeometry(260, 32, 20), new T.MeshBasicMaterial({
    side: T.BackSide, fog: false, map: canvasTex(4, 512, (g, w, h) => {
      const k = g.createLinearGradient(0, 0, 0, h);
      k.addColorStop(0, '#2f9fee'); k.addColorStop(.32, '#5fbdf6'); k.addColorStop(.47, '#c4ebfd'); k.addColorStop(.52, '#e8f8ff');
      g.fillStyle = k; g.fillRect(0, 0, w, h);
    }) }));
  scene.add(sky);
  const glow = new T.Sprite(new T.SpriteMaterial({ fog: false, depthWrite: false, map: canvasTex(256, 256, g => {
    const k = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    k.addColorStop(0, '#fff'); k.addColorStop(.2, '#fffbe0'); k.addColorStop(.26, 'rgba(255,244,180,.55)'); k.addColorStop(1, 'rgba(255,244,180,0)');
    g.fillStyle = k; g.fillRect(0, 0, 256, 256); }) }));
  glow.position.set(-85, 78, -190); glow.scale.setScalar(85); scene.add(glow);

  // Lawn with mown stripes
  const lawnTex = canvasTex(256, 256, (g) => {
    g.fillStyle = '#86cf52'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#7ac649'; g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 500; i++) { g.fillStyle = rnd() < .5 ? '#93d95d44' : '#69b53e44'; g.fillRect(rnd() * 256, rnd() * 256, 3, 6); } });
  lawnTex.wrapS = lawnTex.wrapT = T.RepeatWrapping; lawnTex.repeat.set(70, 70);
  add(new T.CircleGeometry(240, 48).rotateX(-Math.PI / 2), lam(0xffffff, { map: lawnTex }), 0, -0.06, 0, false);

  // Path ringing the court
  const path = add(new T.RingGeometry(.9, 1, 72).rotateX(-Math.PI / 2), lam(0xf0dcae), 0, -0.035, 0, false);
  path.scale.set(27, 1, 34);
  // Pond
  add(new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2), lam(0xe9d9a8), -34, -0.03, -46, false).scale.set(13.4, 1, 8.2);
  add(new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x62c8ee }), -34, 0, -46, false).scale.set(12.6, 1, 7.5);

  // Hills
  [[-95, -150, 75, 26, 0x9bd67a], [0, -175, 95, 30, 0xa8dd8b], [95, -150, 80, 34, 0x93d072], [160, -30, 60, 28, 0x9bd67a],
   [-165, -20, 60, 30, 0xa8dd8b], [120, 110, 80, 28, 0x93d072], [-110, 120, 85, 30, 0x9bd67a], [0, 175, 95, 28, 0xa8dd8b]]
    .forEach(([x, z, r, h, c]) => { add(new T.SphereGeometry(1, 32, 16), lam(c), x, -4, z, false).scale.set(r, h, r * .6); });

  // Court
  const courtTex = canvasTex(1024, 2048, (g, w, h) => {
    const X = x => w / 2 + x / 18 * w, Z = z => h / 2 + z / 36.6 * h, L = .075;
    g.fillStyle = '#e07b52'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a86cf'; g.fillRect(X(-5.49), Z(-11.885), X(5.49) - X(-5.49), Z(11.885) - Z(-11.885));
    g.fillStyle = '#4594da'; g.fillRect(X(-COURT.hw), Z(-COURT.svc), X(COURT.hw) - X(-COURT.hw), Z(COURT.svc) - Z(-COURT.svc));
    for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.045)'; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    g.fillStyle = '#fff';
    const line = (x1, z1, x2, z2) => g.fillRect(X(Math.min(x1, x2) - L / 2), Z(Math.min(z1, z2) - L / 2), (Math.abs(x2 - x1) + L) / 18 * w, (Math.abs(z2 - z1) + L) / 36.6 * h);
    for (const s of [-1, 1]) {
      line(-5.49, s * 11.885, 5.49, s * 11.885); line(s * 5.49, -11.885, s * 5.49, 11.885);
      line(s * COURT.hw, -11.885, s * COURT.hw, 11.885); line(-COURT.hw, s * COURT.svc, COURT.hw, s * COURT.svc);
      line(0, s * 11.885, 0, s * 11.6);
    }
    line(0, -COURT.svc, 0, COURT.svc);
  });
  add(new T.PlaneGeometry(18, 36.6).rotateX(-Math.PI / 2), lam(0xffffff, { map: courtTex }), 0, 0, 0, false);

  // Net
  const netTex = canvasTex(64, 64, g => { g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(30,50,70,.85)'; g.lineWidth = 7; g.strokeRect(0, 0, 64, 64); });
  netTex.wrapS = netTex.wrapT = T.RepeatWrapping; netTex.repeat.set(76, 6);
  add(new T.PlaneGeometry(11.6, .9), new T.MeshBasicMaterial({ map: netTex, transparent: true, side: T.DoubleSide, depthWrite: false }), 0, .45, 0, false);
  const white = lam(0xffffff);
  add(new T.BoxGeometry(11.6, .09, .05), white, 0, .9, 0); add(new T.BoxGeometry(.06, .9, .04), white, 0, .45, 0);
  for (const s of [-1, 1]) {
    add(new T.CylinderGeometry(.06, .06, 1.05, 12), lam(0x2f7d4f), s * 5.8, .52, 0);
    add(new T.SphereGeometry(.08, 12, 8), lam(0xffd23f), s * 5.8, 1.07, 0);
  }

  // Low hedge around the court, with flowers
  const hedge = [], flowers = [], greens = ['#4fa83d', '#5cb648', '#47a044'];
  const hb = (x, z) => hedge.push({ p: [x, .32, z], s: [.62 + rnd() * .16, .55 + rnd() * .14, .62 + rnd() * .16], c: greens[rnd() * 3 | 0] });
  for (let z = -18.8; z <= 18.8; z += .8) { hb(-9.6, z); hb(9.6, z); }
  for (let x = -8.8; x <= 8.8; x += .8) { hb(x, -18.9); hb(x, 18.9); }
  instanced(new T.IcosahedronGeometry(1, 2), lam(0xffffff), hedge);
  const petal = ['#ff6f8f', '#ffd23f', '#ffffff', '#ff9a3c', '#c58bff'];
  for (let i = 0; i < 420; i++) {
    const a = rnd() * 6.283, r = 13 + rnd() * 34, x = Math.cos(a) * r * .85, z = Math.sin(a) * r * 1.15;
    if (Math.abs(x) < 10.6 && Math.abs(z) < 20) continue;
    const e = Math.hypot(x / 27, z / 34); if (e > .87 && e < 1.03) continue;
    flowers.push({ p: [x, .1, z], s: [.12, .09, .12], c: petal[rnd() * 5 | 0] });
  }
  instanced(new T.IcosahedronGeometry(1, 1), lam(0xffffff), flowers, false);

  // Trees
  const trunks = [], leaves = [], tones = [['#4fae3f', '#66c04c', '#83d35e'], ['#3f9e4a', '#55b257', '#74c76a'], ['#7dbb3a', '#97cf4b', '#b3df66']];
  const tree = (x, z, k) => {
    const h = 2.4 * k, tone = tones[rnd() * 3 | 0], lean = (rnd() - .5) * .1;
    trunks.push({ p: [x, h / 2, z], r: [lean, 0, lean], s: [.32 * k, h, .32 * k], c: rnd() < .5 ? '#94613a' : '#a56f45' });
    leaves.push({ p: [x, h + 1.2 * k, z], s: [1.75 * k, 1.6 * k, 1.75 * k], c: tone[1] });
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + rnd();
      leaves.push({ p: [x + Math.cos(a) * 1.15 * k, h + (.65 + rnd() * .6) * k, z + Math.sin(a) * 1.15 * k], s: [1.05 * k, .95 * k, 1.05 * k], c: tone[i % 2] }); }
    leaves.push({ p: [x - .35 * k, h + 2.2 * k, z + .2 * k], s: [1.15 * k, 1.05 * k, 1.15 * k], c: tone[2] });
  };
  // framing trees near the court, then a scattered wood
  [[-13, -15, 1.3], [-13.5, -4, 1.15], [-13, 8, 1.35], [13.2, -17, 1.4], [13.4, -7, 1.2], [13, 5, 1.3], [13.6, 16, 1.2], [-13.8, 17.5, 1.2],
   [-9, -25.5, 1.3], [8.5, -26, 1.45], [-17, -24, 1.5], [17, -25, 1.3]].forEach(t => tree(...t));
  const spots = [];
  for (let i = 0; i < 900 && spots.length < 95; i++) {
    const a = rnd() * 6.283, r = 38 + rnd() * 72, x = Math.cos(a) * r, z = Math.sin(a) * r * 1.05;
    if (Math.hypot(x + 34, (z + 46) * 1.4) < 17 || Math.hypot(x - 22, z + 46) < 9) continue;
    if (Math.abs(x) < 7 && Math.abs(z) < 60) continue;
    if (spots.some(s => Math.hypot(s[0] - x, s[1] - z) < 5.5)) continue;
    spots.push([x, z]); tree(x, z, 1.2 + rnd() * .9);
  }
  instanced(new T.CylinderGeometry(.6, 1, 1, 10), lam(0xffffff), trunks);
  const leafMesh = instanced(new T.IcosahedronGeometry(1, 3), lam(0xffffff), leaves);

  // Bandstand
  const gz = new T.Group(); gz.position.set(22, 0, -46); scene.add(gz);
  add(new T.CylinderGeometry(4.6, 4.9, .8, 8), lam(0xf7efe0), 0, .4, 0, false, gz);
  for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 6.283; add(new T.CylinderGeometry(.14, .14, 3.6, 8), white, Math.cos(a) * 4, 2.6, Math.sin(a) * 4, false, gz); }
  for (let i = 0; i < 8; i++) add(new T.ConeGeometry(5.6, 2.8, 1, 1, false, i / 8 * 6.283, 6.283 / 8), lam(i % 2 ? 0xffffff : 0xf0604d, { side: T.DoubleSide }), 0, 5.7, 0, false, gz);
  add(new T.SphereGeometry(.35, 12, 10), lam(0xffd23f), 0, 7.3, 0, false, gz);

  // Benches, parasols, umpire chair
  const wood = lam(0xc98a4e), iron = lam(0x3c5a4a), bench = (x, z, ry) => {
    const b = new T.Group(); b.position.set(x, 0, z); b.rotation.y = ry; scene.add(b);
    for (const d of [-.17, .05, .27]) add(new T.BoxGeometry(2.3, .07, .18), wood, 0, .5, d, true, b);
    for (const y of [.78, 1.02]) add(new T.BoxGeometry(2.3, .17, .06), wood, 0, y, -.3, true, b);
    for (const s of [-.95, .95]) { add(new T.BoxGeometry(.08, .5, .55), iron, s, .25, .02, true, b); add(new T.BoxGeometry(.08, .65, .07), iron, s, .8, -.34, true, b); }
  };
  bench(-8, -5, Math.PI / 2); bench(-8, 5, Math.PI / 2); bench(8, -5, -Math.PI / 2); bench(8, 5, -Math.PI / 2);
  const parasol = (x, z, c) => {
    add(new T.CylinderGeometry(.05, .05, 2.7, 8), white, x, 1.35, z);
    for (let i = 0; i < 8; i++) add(new T.ConeGeometry(1.7, .75, 1, 1, false, i / 8 * 6.283, 6.283 / 8), lam(i % 2 ? 0xffffff : c, { side: T.DoubleSide }), x, 2.75, z);
    add(new T.CylinderGeometry(.7, .7, .07, 24), white, x, .85, z);
  };
  parasol(-11.6, -10.5, 0xff6b4a); parasol(11.5, -12, 0xffc52e); parasol(11.6, 10.5, 0x36a3e8); parasol(-11.6, 12.5, 0xff8fb0);
  const um = new T.Group(); um.position.set(-6.9, 0, 0); um.rotation.y = Math.PI / 2; scene.add(um);
  for (const [x, z] of [[-.4, -.35], [.4, -.35], [-.4, .35], [.4, .35]]) { const l = add(new T.CylinderGeometry(.045, .045, 1.75, 8), white, x * 1.15, .85, z * 1.15, true, um); l.rotation.set(-z * .25, 0, x * .25); }
  for (const y of [.45, .9, 1.35]) add(new T.BoxGeometry(.85, .05, .07), white, 0, y, .42, true, um);
  add(new T.BoxGeometry(.85, .08, .75), lam(0x2f7d4f), 0, 1.7, 0, true, um); add(new T.BoxGeometry(.85, .7, .07), lam(0x2f7d4f), 0, 2.05, -.36, true, um);

  // Clouds
  const clouds = new T.Group(), cm = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0xbfdcec, emissiveIntensity: .55, fog: false }), cg = new T.SphereGeometry(1, 20, 14);
  for (let i = 0; i < 13; i++) {
    const c = new T.Group(), a = i / 13 * 6.283 + rnd() * .3, r = 150 + rnd() * 45; c.position.set(Math.cos(a) * r, 44 + rnd() * 34, Math.sin(a) * r);
    const n = 4 + (rnd() * 3 | 0), w = 6 + rnd() * 4;
    for (let j = 0; j < n; j++) { const u = j / (n - 1) * 2 - 1, m = new T.Mesh(cg, cm); m.position.set(u * w * 1.5, (1 - u * u) * 2.4, rnd() * 3); const q = w * (.55 + (1 - u * u) * .45); m.scale.set(q, q * .62, q * .8); c.add(m); }
    c.lookAt(0, c.position.y, 0); clouds.add(c);
  }
  scene.add(clouds);

  // Kite and butterflies
  const kite = new T.Group(); scene.add(kite);
  const kg = new T.BufferGeometry(); kg.setAttribute('position', new T.Float32BufferAttribute([0, 1.6, 0, -1, .4, 0, 0, .4, .2, 0, 1.6, 0, 0, .4, .2, 1, .4, 0, 0, -1.6, 0, 0, .4, .2, -1, .4, 0, 0, -1.6, 0, 1, .4, 0, 0, .4, .2], 3));
  const kc = []; [['#ff5a4a'], ['#ffd23f'], ['#ffd23f'], ['#ff5a4a']].forEach(([c]) => { const q = new T.Color(c); for (let i = 0; i < 3; i++) kc.push(q.r, q.g, q.b); });
  kg.setAttribute('color', new T.Float32BufferAttribute(kc, 3));
  kite.add(new T.Mesh(kg, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false }))); kite.scale.setScalar(1.7);
  const tail = [...Array(6)].map((_, i) => { const b = new T.Mesh(new T.ConeGeometry(.22, .4, 4), new T.MeshBasicMaterial({ color: i % 2 ? 0xffffff : 0x36a3e8, fog: false })); kite.add(b); return b; });
  const wing = new T.PlaneGeometry(.16, .2).translate(.08, 0, 0).rotateX(-Math.PI / 2);
  const flies = [...Array(7)].map((_, i) => { const g = new T.Group(), mt = new T.MeshBasicMaterial({ color: petal[i % 5], side: T.DoubleSide });
    const a = new T.Mesh(wing, mt), b = new T.Mesh(wing, mt); g.add(a, b); scene.add(g); return { g, a, b, o: rnd() * 50, x: (i % 2 ? 1 : -1) * (10.4 + rnd()), z: rnd() * 34 - 17 }; });

  return { update(t) {
    clouds.rotation.y = t * .004;
    kite.position.set(17 + Math.sin(t * .5) * 3, 17 + Math.sin(t * .8) * 1.4, -52); kite.rotation.z = Math.sin(t * .9) * .3;
    tail.forEach((b, i) => b.position.set(Math.sin(t * 3 - i * .8) * .25, -2 - i * .55, 0));
    for (const f of flies) { const k = t + f.o; f.g.position.set(f.x + Math.sin(k * .7) * .9, 1.2 + Math.sin(k * 2.1) * .35, f.z + Math.sin(k * .43) * 2); f.g.rotation.y = k * .8; f.a.rotation.z = Math.sin(k * 18) * 1; f.b.rotation.z = Math.PI - f.a.rotation.z; }
  } };
}
