// Cartoon players. Models face local -z, right hand on +x.
const SKINS = ['#ffe0c7', '#f7c9a0', '#e3a673', '#c07f4e', '#8f5a35', '#5f3a24'];
const HAIR_COLORS = ['#2b211e', '#6b3f22', '#b4672b', '#f0c65a', '#d9512c', '#b9bdc6'];
const HAIRS = { man: ['Short', 'Spiky', 'Curly', 'Shaved'], woman: ['Ponytail', 'Bob', 'Long', 'Bun'] };
const OUTFITS = [
  { name: 'Classic', top: '#ffffff', trim: '#1f4e8c', bottom: '#ffffff', shoe: '#ffffff', hat: 'headband', hatC: '#1f4e8c', racket: '#1f4e8c' },
  { name: 'Sunshine', top: '#ffcf33', trim: '#ffffff', bottom: '#2c6fbf', shoe: '#ffffff', hat: 'visor', hatC: '#ffffff', racket: '#ff7a2f' },
  { name: 'Coral', top: '#ff6b5a', trim: '#ffffff', bottom: '#ffffff', shoe: '#ff6b5a', hat: 'cap', hatC: '#ff6b5a', racket: '#f2f2f2' },
  { name: 'Mint', top: '#3cc5a3', trim: '#0f6b60', bottom: '#174f55', shoe: '#d9ff4a', hat: 'none', hatC: '#ffffff', racket: '#d9ff4a' },
  { name: 'Grape', top: '#8a5be0', trim: '#ffd23f', bottom: '#3b2a72', shoe: '#ffd23f', hat: 'cap', hatC: '#3b2a72', racket: '#ffd23f' },
  { name: 'Retro', top: '#f39a35', trim: '#8c3f1c', bottom: '#8c3f1c', shoe: '#fff3d8', hat: 'headband', hatC: '#f04e37', racket: '#c98a4e' },
];
const CS = 1.16; // overall figure scale

function makeCharacter(look, opts = {}) {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z);
  const root = new T.Group(), fig = new T.Group(); root.add(fig); fig.scale.setScalar(CS);
  const o = OUTFITS[look.outfit], man = look.gender === 'man';
  const mat = (c, r = .62) => new T.MeshStandardMaterial({ color: c, roughness: r });
  const skin = mat(SKINS[look.skin]), top = mat(o.top), trim = mat(o.trim), bot = mat(o.bottom), shoe = mat(o.shoe), hair = mat(HAIR_COLORS[look.hairColor], .75), hatM = mat(o.hatC), ink = mat('#1d1a1c', .3), white = mat('#ffffff');
  const mesh = (g, m, p, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => { const k = new T.Mesh(g, m); k.position.set(x, y, z); k.scale.set(sx, sy, sz); k.castShadow = true; p.add(k); return k; };
  const ball = new T.SphereGeometry(1, 24, 18);

  // Torso
  const torso = new T.Group(); torso.position.y = .56; fig.add(torso);
  const prof = (man ? [[0, 0], [.17, 0], [.2, .06], [.205, .2], [.235, .42], [.225, .54], [.14, .63], [.07, .66], [0, .66]]
    : [[0, 0], [.18, 0], [.2, .06], [.165, .22], [.2, .42], [.19, .53], [.12, .61], [.06, .65], [0, .65]]).map(p => new T.Vector2(...p));
  const body = mesh(new T.LatheGeometry(new T.SplineCurve(prof).getPoints(28), 28), top, torso); body.scale.z = .8;
  if (o.name === 'Retro') for (const y of [.26, .33]) { const b = mesh(new T.TorusGeometry(man ? .215 : .178, .02, 8, 28), trim, torso, 0, y, 0); b.rotation.x = Math.PI / 2; b.scale.y = .8; }
  const collar = mesh(new T.TorusGeometry(.095, .028, 10, 24), trim, torso, 0, .615, 0); collar.rotation.x = Math.PI / 2;
  mesh(new T.CylinderGeometry(.065, .07, .16, 14), skin, torso, 0, .68, 0);
  if (man) mesh(ball, bot, torso, 0, .02, 0, .212, .13, .172);
  else { const sk = mesh(new T.CylinderGeometry(.175, .33, .25, 28, 1), bot, torso, 0, -.03, 0); sk.scale.z = .85; const tr = mesh(new T.TorusGeometry(.322, .015, 8, 28), trim, torso, 0, -.145, 0); tr.rotation.x = Math.PI / 2; tr.scale.y = .85; }

  // Head
  const head = new T.Group(); head.position.y = .96; torso.add(head);
  const R = .3; mesh(ball, skin, head, 0, 0, 0, R, R * 1.03, R * .96);
  for (const s of [-1, 1]) mesh(ball, skin, head, s * R * .97, -.02, .02, .05, .07, .04);
  mesh(ball, skin, head, 0, -.045, -R * .98, .034, .03, .036);
  const eyes = [-1, 1].map(s => {
    const e = new T.Group(); e.position.set(s * .098, .03, -R * .885); e.rotation.y = -s * .3; head.add(e);
    mesh(ball, ink, e, 0, 0, 0, .033, .054, .02); mesh(ball, new T.MeshBasicMaterial({ color: 0xffffff }), e, -.01, .02, -.017, .011, .014, .007);
    if (!man) for (const a of [0, 1]) { const l = mesh(new T.CapsuleGeometry(.007, .035, 3, 6), ink, e, s * (.032 + a * .006), .042 - a * .022, -.004); l.rotation.z = -s * (.8 + a * .4); }
    return e; });
  const brows = [-1, 1].map(s => { const b = mesh(new T.CapsuleGeometry(man ? .014 : .009, .07, 4, 8), man && look.hair === 3 ? mat('#4a3427') : hair, head, s * .1, .125, -R * .87); b.rotation.z = Math.PI / 2 + s * .12; return b; });
  const mouth = mesh(new T.TorusGeometry(.062, .012, 8, 18, Math.PI * .8), mat(man ? '#8a3a30' : '#d8455a'), head, 0, -.085, -R * .925); mouth.rotation.set(.3, 0, Math.PI * 1.1);
  const cheek = new T.MeshStandardMaterial({ color: '#ff7d78', transparent: true, opacity: .32, roughness: .9 });
  for (const s of [-1, 1]) { const c = mesh(ball, cheek, head, s * .175, -.06, -R * .76, .045, .035, .02); c.rotation.y = -s * .65; c.castShadow = false; }

  // Hair
  const cap = (k, th, tilt) => { const c = mesh(new T.SphereGeometry(R * k, 28, 18, 0, 6.2832, 0, th), hair, head, 0, .01, .012); c.rotation.x = tilt; return c; };
  const hs = HAIRS[look.gender][look.hair], hat = o.hat === 'cap'; let swing = null; hair.side = T.DoubleSide;
  if (hs === 'Short') { cap(1.08, 1.5, .5); for (const s of [-1, 1]) mesh(ball, hair, head, s * .265, .03, -.03, .035, .08, .05); if (!hat) mesh(ball, hair, head, .06, .255, -.16, .17, .075, .1).rotation.z = -.25; }
  if (hs === 'Spiky') { cap(1.08, 1.45, .5); if (!hat) for (let i = 0; i < 16; i++) { const a = i * 2.4, q = .25 + i / 16 * .85; const d = V(Math.sin(q) * Math.cos(a), Math.cos(q), Math.sin(q) * Math.sin(a) + .28).normalize(); const c = mesh(new T.ConeGeometry(.075, .17, 7), hair, head, d.x * R * 1.12, d.y * R * 1.12, d.z * R * 1.12); c.quaternion.setFromUnitVectors(V(0, 1, 0), d); } }
  if (hs === 'Curly') { cap(1.06, 1.45, .5); for (let i = 0; i < 40; i++) { const y = 1 - i / 39 * 1.15, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4; const z = Math.sin(a) * r; if ((z < -.35 && y < .5) || (hat && y > .3)) continue; mesh(ball, hair, head, Math.cos(a) * r * R * 1.05, y * R * 1.05 + .02, z * R * 1.05 + .02, .092); } }
  if (hs === 'Ponytail') { cap(1.08, 1.55, .5); swing = new T.Group(); swing.position.set(0, .13, R * .98); head.add(swing); mesh(ball, trim, swing, 0, 0, .01, .055); mesh(ball, hair, swing, 0, -.06, .1, .09, .11, .1); mesh(ball, hair, swing, 0, -.19, .14, .078, .15, .08); mesh(ball, hair, swing, 0, -.32, .13, .045, .1, .05); }
  if (hs === 'Bob' || hs === 'Long') { cap(1.1, 1.5, .42); const pts = (hs === 'Long' ? [[1.09, .03], [1.12, -.1], [1.08, -.26], [.98, -.4], [.8, -.49], [.55, -.53]] : [[1.09, .03], [1.15, -.08], [1.19, -.17], [1.12, -.25], [.92, -.27]]).map(([x, y]) => new T.Vector2(x * R, y)); mesh(new T.LatheGeometry(new T.SplineCurve(pts).getPoints(16), 32, -1.75, 3.5), hair, head, 0, 0, .015); for (const s of [-1, 1]) mesh(ball, hair, head, s * .275, -.06, -.09, .05, .15, .055); if (!hat) mesh(ball, hair, head, -.07, .225, -.19, .19, .07, .09).rotation.z = .3; }
  if (hs === 'Bun') { cap(1.08, 1.52, .5); mesh(ball, hair, head, 0, .3, .17, .125); mesh(new T.TorusGeometry(.075, .024, 8, 18), trim, head, 0, .235, .13).rotation.x = Math.PI / 2 + .55; }
  if (hs === 'Shaved') { const m = mesh(new T.SphereGeometry(R * 1.035, 28, 18, 0, 6.2832, 0, 1.45), new T.MeshStandardMaterial({ color: HAIR_COLORS[look.hairColor], transparent: true, opacity: .4, roughness: 1 }), head, 0, .005, .01); m.rotation.x = .5; m.castShadow = false; }
  // Headwear
  const brim = () => { const b = mesh(new T.CylinderGeometry(.25, .25, .022, 24, 1, false, Math.PI / 2, Math.PI), hatM, head, 0, .135, -.2); b.scale.z = 1.05; b.rotation.x = -.12; };
  if (hat) { const c = mesh(new T.SphereGeometry(R * 1.13, 28, 16, 0, 6.2832, 0, 1.2), hatM, head, 0, .02, .012); c.rotation.x = .08; hatM.side = T.DoubleSide; mesh(ball, trim, head, 0, .355, .035, .03, .015, .03); brim(); }
  if (o.hat === 'headband' || o.hat === 'visor') { hatM.side = T.DoubleSide; const b = mesh(new T.CylinderGeometry(R * 1.075, R * 1.115, .075, 30, 1, true), hatM, head, 0, .13, .01); b.rotation.x = .1; if (o.hat === 'visor') brim(); }

  // Limbs: two-bone chains with a round joint
  const cyl = new T.CylinderGeometry(1, 1, 1, 12), Y = V(0, 1, 0), d = V(), mid = V(), n = V();
  const bone = m => mesh(cyl, m, fig);
  const setBone = (b, p, q, r) => { d.subVectors(q, p); const l = d.length() || .001; b.position.addVectors(p, q).multiplyScalar(.5); b.quaternion.setFromUnitVectors(Y, d.divideScalar(l)); b.scale.set(r, l, r); };
  const limb = (m1, m2, r1, r2, L) => { const a = bone(m1), b = bone(m2), j = mesh(ball, m2, fig), s = mesh(ball, m1, fig);
    return (p, q, pole) => { d.subVectors(q, p); const len = d.length(); mid.addVectors(p, q).multiplyScalar(.5);
      n.copy(pole).addScaledVector(d, -pole.dot(d) / (len * len || 1)).normalize(); mid.addScaledVector(n, Math.sqrt(Math.max(0, L * L - len * len / 4)));
      setBone(a, p, mid, r1); setBone(b, mid, q, r2); j.position.copy(mid); j.scale.setScalar(r2 * 1.02); s.position.copy(p); s.scale.setScalar(r1 * 1.05); }; };
  const armR = limb(top, skin, .066, .05, .27), armL = limb(top, skin, .066, .05, .27);
  const legR = limb(man ? bot : skin, skin, man ? .1 : .068, .062, .29), legL = limb(man ? bot : skin, skin, man ? .1 : .068, .062, .29);
  const hand = [0, 1].map(() => mesh(ball, skin, fig, 0, 0, 0, .075));
  const wrist = mesh(ball, trim, fig, 0, 0, 0, .062);
  const foot = [0, 1].map(() => { const f = new T.Group(); fig.add(f); mesh(ball, shoe, f, 0, .065, -.045, .085, .07, .14); mesh(ball, white, f, 0, .022, -.045, .09, .025, .148); mesh(new T.CylinderGeometry(.064, .066, .07, 14), white, f, 0, .13, .01); return f; });

  // Racket, pointing along local +y from the hand
  const racket = new T.Group(); fig.add(racket);
  if (!opts.noRacket) {
    const rm = mat(o.racket, .35);
    mesh(new T.CylinderGeometry(.024, .027, .24, 12), mat('#2b2f38'), racket, 0, .02, 0);
    for (const s of [-1, 1]) { const y = mesh(new T.CylinderGeometry(.013, .013, .17, 8), rm, racket, s * .035, .215, 0); y.rotation.z = -s * .4; }
    const hoop = mesh(new T.TorusGeometry(.165, .02, 10, 36), rm, racket, 0, .47, 0); hoop.scale.y = 1.22;
    const st = canvasTex(128, 128, g => { g.clearRect(0, 0, 128, 128); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 3; for (let i = 4; i < 128; i += 12) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } });
    const str = mesh(new T.CircleGeometry(.16, 28), new T.MeshBasicMaterial({ map: st, transparent: true, side: T.DoubleSide, depthWrite: false }), racket, 0, .47, 0); str.scale.y = 1.22; str.castShadow = false;
  }

  // Animation. A pose is hand position, racket direction, trunk yaw and off hand.
  const pose = (h, dir, yaw, l) => ({ h: V(...h), d: V(...dir).normalize(), yaw, l: V(...l) });
  const POSES = {
    ready: pose([.2, .92, -.38], [-.45, .75, -.5], 0, [-.02, 1.05, -.42]),
    idle: pose([.34, .62, -.12], [.15, -.5, -.85], 0, [-.34, .64, -.06]),
    fback: pose([.62, 1.05, .3], [.45, .6, .65], -.85, [-.02, 1.1, -.5]), fcon: pose([.62, .85, -.42], [.8, .05, -.6], .05, [-.42, .95, -.1]), ffol: pose([-.3, 1.32, -.34], [-.45, .55, .7], .75, [-.42, .9, .15]),
    bback: pose([-.42, 1, .24], [-.45, .6, .65], .95, [-.4, 1.1, .1]), bcon: pose([-.42, .85, -.45], [-.8, .05, -.6], .1, [-.35, .9, .15]), bfol: pose([.62, 1.38, -.22], [.5, .7, .4], -.55, [-.5, .95, .2]),
    sback: pose([.4, 1.45, .22], [-.1, .75, .55], -.65, [-.08, 1.62, -.36]), scon: pose([.26, 1.7, -.22], [0, 1, -.1], .2, [-.25, 1, -.25]), sfol: pose([-.28, .72, -.42], [-.3, -.5, -.6], .7, [-.35, .95, .1]),
    win: pose([.42, 1.72, -.05], [.1, 1, 0], 0, [-.42, 1.66, -.05]), sad: pose([.26, .55, -.12], [.1, -.8, -.55], 0, [-.26, .55, -.1]),
    sit: pose([.16, .72, -.36], [0, 1, 0], 0, [-.16, .72, -.36]), clap: pose([.05, 1, -.42], [0, 1, 0], 0, [-.05, 1, -.42]),
  };
  const cur = pose([.34, .62, -.12], [.15, -.5, -.85], 0, [-.34, .64, -.06]), from = pose([0, 0, 0], [0, 1, 0], 0, [0, 0, 0]);
  const copy = (a, b) => { a.h.copy(b.h); a.d.copy(b.d); a.yaw = b.yaw; a.l.copy(b.l); };
  const mix = (a, b, k, out) => { out.h.lerpVectors(a.h, b.h, k); out.d.lerpVectors(a.d, b.d, k).normalize(); out.yaw = a.yaw + (b.yaw - a.yaw) * k; out.l.lerpVectors(a.l, b.l, k); };
  const sm = k => k * k * (3 - 2 * k), cl = k => Math.max(0, Math.min(1, k));
  let phase = 0, sw = null, spd = 0, blink = 2, hop = 0, lean = 0;
  const con = pose([0, 0, 0], [0, 1, 0], 0, [0, 0, 0]);
  const A = V(), B = V(), pole = V(), loc = V();
  const fp = [V(), V()];

  const api = {
    root, look, base: 'ready', hold: null, mood: 0, sitting: false,
    head,
    // kind: f | b | s. at/contact are in game time. point: world contact point or null
    swing(kind, at, contact, point) {
      copy(from, cur); sw = { kind, at, contact }; copy(con, POSES[kind + 'con']);
      if (point) { loc.copy(point); root.updateMatrixWorld(); root.worldToLocal(loc).divideScalar(CS); con.h.copy(loc).addScaledVector(con.d, -.47); }
    },
    aimContact(point) { if (!sw) return; loc.copy(point); root.worldToLocal(loc).divideScalar(CS); con.h.copy(loc).addScaledVector(con.d, -.47); },
    // vx, vz: local velocity in m/s
    update(dt, t, vx, vz) {
      const sp = Math.hypot(vx, vz); spd += (sp - spd) * (1 - Math.exp(-dt * 14));
      if (sw) {
        const { kind, at, contact } = sw, k = (t - at) / Math.max(.03, contact - at);
        if (t < contact) { if (k < .45) mix(from, POSES[kind + 'back'], sm(k / .45), cur); else mix(POSES[kind + 'back'], con, Math.pow((k - .45) / .55, 1.7), cur); }
        else if (t < contact + .24) mix(con, POSES[kind + 'fol'], 1 - (1 - (t - contact) / .24) ** 2, cur);
        else if (t > contact + .42) sw = null;
      } else {
        const target = POSES[api.mood > 0 ? 'win' : api.mood < 0 ? 'sad' : api.hold || api.base];
        const q = 1 - Math.exp(-dt * (api.hold ? 13 : 9)); mix(cur, target, q, cur);
        if (api.base === 'clap') { cur.h.x = .08 + Math.abs(Math.sin(t * 11)) * .1; cur.l.x = -cur.h.x; }
      }
      // legs
      phase += dt * (5 + spd * 1.9) * (spd > .25 ? 1 : 0);
      const run = cl(spd / 3), dx = spd > .05 ? vx / (sp || 1) : 0, dz = spd > .05 ? vz / (sp || 1) : 0, bob = Math.abs(Math.sin(phase)) * .045 * run + Math.sin(t * 2.4) * .008;
      hop = api.mood > 0 ? Math.abs(Math.sin(t * 6.5)) * .28 : hop * Math.exp(-dt * 12);
      const y0 = api.sitting ? -.09 : -.05 + bob + hop - (sw ? .04 : 0);
      torso.position.set(0, .56 + y0, 0); torso.rotation.set(-.08 - run * .1 + (api.mood < 0 ? -.2 : 0), cur.yaw * .75, -dx * run * .1);
      if (api.sitting) torso.rotation.x = 0;
      head.rotation.set((api.mood < 0 ? -.45 : .05), -cur.yaw * .7, 0); if (swing) swing.rotation.x = -.15 - run * .35 + Math.sin(phase * 2) * .16 * run + Math.sin(t * 2) * .04;
      for (let i = 0; i < 2; i++) {
        const s = i ? -1 : 1, ph = phase + (i ? Math.PI : 0), st = .3 * run, w = api.base === 'idle' ? .11 : .17;
        fp[i].set(s * w + dx * Math.cos(ph) * st, Math.max(0, -Math.sin(ph)) * .17 * run + hop * .9, dz * Math.cos(ph) * st + (sw ? s * .1 : 0));
        if (api.sitting) fp[i].set(s * .12, .02, -.42);
        foot[i].position.copy(fp[i]); foot[i].rotation.x = -Math.max(0, -Math.sin(ph)) * .5 * run; foot[i].rotation.y = -s * .18;
        A.set(s * .1, .55 + y0, 0); B.copy(fp[i]); B.y += .12; pole.set(s * .15, 0, -1); (i ? legL : legR)(A, B, pole);
      }
      // arms
      torso.updateMatrix(); const sh = man ? .235 : .195;
      A.set(sh, .5, 0).applyMatrix4(torso.matrix); B.copy(cur.h); B.y += y0 * .8; d.subVectors(B, A); if (d.length() > .72) B.copy(A).addScaledVector(d.normalize(), .72);
      pole.set(.6, -1, .5); armR(A, B, pole); hand[0].position.copy(B); racket.position.copy(B); racket.quaternion.setFromUnitVectors(Y, cur.d); wrist.position.copy(B).lerp(A, .12);
      A.set(-sh, .5, 0).applyMatrix4(torso.matrix); B.copy(cur.l); B.y += y0 * .8; d.subVectors(B, A); if (d.length() > .56) B.copy(A).addScaledVector(d.normalize(), .56);
      pole.set(-.6, -1, .5); armL(A, B, pole); hand[1].position.copy(B);
      // face
      blink -= dt; if (blink < -.12) blink = 1.6 + Math.random() * 3; const e = blink < 0 ? .12 : 1; eyes.forEach(q => q.scale.y = e);
      const sad = api.mood < 0; mouth.rotation.z = sad ? Math.PI * .1 : Math.PI * 1.1; mouth.position.y = sad ? -.14 : -.085; mouth.scale.setScalar(api.mood > 0 ? 1.25 : 1);
      brows.forEach((b, i) => { b.position.y = .125 + (api.mood > 0 ? .02 : 0); b.rotation.z = Math.PI / 2 + (i ? 1 : -1) * (sad ? .35 : -.1); });
    },
    racketHead(out) { return out.copy(racket.position).addScaledVector(cur.d, .47).multiplyScalar(CS).applyMatrix4(root.matrixWorld); },
    dispose() { root.removeFromParent(); root.traverse(k => { if (k.isMesh) { k.geometry.dispose(); k.material.map?.dispose(); k.material.dispose(); } }); },
  };
  return api;
}
const randomLook = () => { const r = n => Math.random() * n | 0; return { gender: r(2) ? 'man' : 'woman', outfit: r(OUTFITS.length), skin: r(6), hair: r(4), hairColor: r(6) }; };
