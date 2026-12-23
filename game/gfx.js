/* Chiến trường cờ tướng: cảnh, quân, máy quay, cảnh đánh. Không biết luật; main.js bảo gì làm nấy.
   Ô = hàng*9+cột. Hàng 9 (phe đỏ) ở phía +z. */
(function () {
  'use strict';
  const G = 2.5, V3 = THREE.Vector3, PI = Math.PI;
  const X = s => (s % 9 - 4) * G, Z = s => (((s / 9) | 0) - 4.5) * G;
  const GLYPH = { 1: '帥仕相傌俥炮兵', '-1': '將士象馬車砲卒' };
  const BIG = 1.2, TOP = [0, 2.35, 2.2, 2.75, 2.75, 2.45, 2.1, 2.3].map(x => x * 1.2);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = x => x * x * (3 - 2 * x);
  let R, scene, cam, sun, opt = {}, M = {}, pieces = new Map(), tweens = [], time = 0, water, fires = [], camps = {};
  let flat = false, view = 1, ring, lastA, lastB, checkRing, dots, caps, boardTex, labelsOn = true;
  const orbit = { yaw: 0, pitch: .78, zoom: 1, cy: 0, cp: .78, cz: 1, cv: 0, dist: 30, shake: 0 };
  const API = window.GFX = { speed: 1, G };

  // ---------- Tiện ích ----------
  const rngf = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const tween = (dur, fn) => new Promise(done => tweens.push({ t: 0, dur: Math.max(dur, 1e-3), fn, done }));
  const wait = d => tween(d, () => { });
  function canvas(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const a = Math.max(r, g, b), i = Math.min(r, g, b), l = (a + i) / 2, d = a - i; if (!d) return [0, 0, l]; const s = l > .5 ? d / (2 - a - i) : d / (a + i); return [(a === r ? (g - b) / d + (g < b ? 6 : 0) : a === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60, s, l]; };
  const rgb = (h, s, l) => { const f = n => { const k = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; };
  // Tô lại màu phe trên ảnh da của mẫu: đỏ -> xanh đen cho phe đen
  const isRed = (h, s) => (h < 22 || h > 338) && s > .33;
  const PAINT = {
    linh: { 1: (h, s, l) => isRed(h, s) ? [4, Math.min(1, s * 1.15), Math.min(.6, l * 1.5)] : null, '-1': (h, s, l) => isRed(h, s) ? [212, s * .8, Math.min(.6, l * 1.4)] : null },
    vua: { '-1': (h, s, l) => isRed(h, s) ? [222, s * .5, l * .6] : h > 28 && h < 62 && s > .4 ? [218, s * .3, l * .55] : null },
    si: { 1: (h, s, l) => h > 165 && h < 225 && s > .2 ? [4, .7, l * .68] : null, '-1': (h, s, l) => h > 165 && h < 225 && s > .2 ? [218, .5, l * .4] : s < .25 && l > .45 ? [220, .16, l * .5] : null },
    ngua: { '-1': (h, s, l) => h < 45 || h > 338 ? [220, s * .18, l * .42] : null },
    voi: { '-1': (h, s, l) => isRed(h, s) ? [218, s * .6, l * .85] : null },
    xe: { '-1': (h, s, l) => isRed(h, s) ? [216, s * .7, l] : null }, phao: {},
    co: { '-1': (h, s, l) => isRed(h, s) ? [220, s * .4, l * .5] : null },
  };
  function repaint(tex, fn) {
    const im = tex.image, k = opt.lite ? .5 : 1;
    const t = canvas(im.width * k | 0, im.height * k | 0, (c, w, h) => {
      c.drawImage(im, 0, 0, w, h); const d = c.getImageData(0, 0, w, h), p = d.data;
      for (let i = 0; i < p.length; i += 4) { const [a, b, l] = hsl(p[i], p[i + 1], p[i + 2]), o = fn(a, b, l); if (o) { const q = rgb(o[0], Math.min(1, o[1]), Math.min(1, o[2])); p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2]; } }
      c.putImageData(d, 0, 0);
    });
    t.flipY = false; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.channel = tex.channel; return t;
  }
  const matCache = {}, GLOW = { linh: .42, vua: .12, si: .1, phao: .4, xe: .4, voi: .15, ngua: .25 }; // tự sáng nhẹ để quân không chìm trong bóng
  function sideMat(name, side, m) {
    const k = name + side + m.uuid; if (matCache[k]) return matCache[k];
    const o = m.clone(), f = PAINT[name] && PAINT[name][side]; o.side = THREE.FrontSide;
    if (f && o.map) o.map = repaint(o.map, f);
    o.metalness = Math.min(o.metalness, .35); o.roughness = Math.max(o.roughness, .55); if (o.map && PAINT[name] && name !== 'co') { o.emissiveMap = o.map; o.emissive = new THREE.Color(0xffffff); o.emissiveIntensity = GLOW[name] || .22; } return matCache[k] = o;
  }

  // ---------- Diễn viên và quân ----------
  function actor(name, side, scale) {
    const src = M[name], obj = THREE.SkeletonUtils.clone(src.scene), g = new THREE.Group();
    obj.position.y = -src.min; g.add(obj); g.scale.setScalar(scale);
    obj.traverse(o => { if (o.isMesh) { o.material = sideMat(name, side, o.material); o.castShadow = !opt.lite; o.receiveShadow = false; o.frustumCulled = false; } });
    const mixer = new THREE.AnimationMixer(obj), acts = {};
    for (const c of src.animations) acts[c.name] = mixer.clipAction(c);
    return { name, g, obj, mixer, acts, cur: null };
  }
  function play(a, name, once, fade = .18, rate = 1) {
    if (a.lock) name = a.lock; const n = a.acts[name] || a.acts.idle; if (!n) { if (a.cur) { a.cur.stop(); a.cur = null; } return; }
    if (a.cur === n && !once) { n.timeScale = rate; return; }
    n.reset(); n.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); n.clampWhenFinished = !!once; n.timeScale = rate;
    if (a.cur && a.cur !== n) { n.play(); a.cur.crossFadeTo(n, fade, false); } else n.play();
    if (!once && name === 'idle') n.time = Math.random() * n.getClip().duration; a.cur = n;
  }
  const act = (p, n, once, fade, rate) => p.actors.forEach(a => play(a, n, once, fade, rate));
  // Dáng cưỡi ngựa: lấy thế ngồi rồi xoạc hai đùi ra
  function makeRide() {
    const src = M.linh, sit = src.animations.find(c => c.name === 'sit'); if (!sit) return;
    const o = THREE.SkeletonUtils.clone(src.scene), mx = new THREE.AnimationMixer(o); mx.clipAction(sit).play(); mx.setTime(.01); o.updateMatrixWorld(true);
    const hips = o.getObjectByName('hips'), P = hips.getWorldQuaternion(new THREE.Quaternion()), c = sit.clone(); c.name = 'ride';
    for (const [b, sg] of [['thighR', -1], ['thighL', 1]]) {
      const D = P.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), sg * .62)).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), .55)).multiply(P), q = new THREE.Quaternion();
      for (const t of c.tracks) if (t.name === b + '.quaternion') { t.values = t.values.slice(); for (let i = 0; i < t.values.length; i += 4) { q.fromArray(t.values, i).premultiply(D).toArray(t.values, i); } }
    }
    src.animations.push(c); M.rideHip = hips.getWorldPosition(new V3()).y - src.min;
  }
  function mount(horse, side, k) {
    const r = actor('linh', side, k); r.lock = 'ride'; play(r, 'ride');
    horse.g.updateMatrixWorld(true); const b = horse.obj.getObjectByName('body'), s = horse.g.scale.x;
    r.g.position.set(0, 1.20 - M.rideHip * k / s, -.06); r.g.scale.setScalar(k / s); horse.g.add(r.g); horse.g.updateMatrixWorld(true); b.attach(r.g); return r;
  }
  function glyphCanvas(side, t, wood) {
    return canvas(256, 256, c => {
      const ink = side > 0 ? '#b3160f' : '#17202b'; c.translate(128, 128);
      const g = c.createRadialGradient(-30, -40, 10, 0, 0, 124); g.addColorStop(0, wood ? '#f0d6a2' : '#fff3d6'); g.addColorStop(1, wood ? '#c8975a' : '#ecd2a0');
      c.fillStyle = ink; c.beginPath(); c.arc(0, 0, 124, 0, 7); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 110, 0, 7); c.fill();
      c.strokeStyle = ink; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 96, 0, 7); c.stroke();
      c.fillStyle = ink; c.font = '700 138px CoTuong, "Noto Serif CJK TC", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(GLYPH[side][t - 1], 0, 6);
    });
  }
  const glyphs = {}; const glyph = (s, t, w) => glyphs[[s, t, w]] || (glyphs[[s, t, w]] = glyphCanvas(s, t, w));
  function makePiece(p) {
    const side = p > 0 ? 1 : -1, t = Math.abs(p), root = new THREE.Group(), body = new THREE.Group(), actors = []; root.add(body); body.scale.setScalar(BIG);
    const base = new THREE.Mesh(M.baseGeo, side > 0 ? M.baseR : M.baseB); base.position.y = .05; base.renderOrder = 2; body.add(base);
    const add = (n, k, x = 0, z = 0) => { const a = actor(n, side, k); a.g.position.set(x, 0, z); body.add(a.g); actors.push(a); return a; };
    if (t === 1) add('vua', 1.12); else if (t === 2) add('si', 1.02); else if (t === 3) add('voi', 1.18);
    else if (t === 4) actors.push(mount(add('ngua', 1.12), side, .9));
    else if (t === 5) { add('xe', 1.32, 0, -.42); add('ngua', .92, 0, .62); const d = actor('linh', side, .82); d.lock = 'idle'; d.g.position.set(0, .30, -1.0); body.add(d.g); actors.push(d); }
    else if (t === 6) { add('phao', .92, 0, .12); add('linh', .92, .78, -.55); }
    else add('linh', 1);
    const lab = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyph(side, t, false), depthTest: false, transparent: true, fog: false })); lab.scale.setScalar(.92); lab.position.y = TOP[t] + .5; lab.renderOrder = 10; root.add(lab);
    const disc = new THREE.Group(), cyl = new THREE.Mesh(M.discGeo, M.discMat), top = new THREE.Mesh(M.discTop, new THREE.MeshStandardMaterial({ map: glyph(side, t, true), roughness: .6, transparent: true }));
    cyl.position.y = .2; cyl.castShadow = true; top.position.y = .405; top.rotation.x = -PI / 2; disc.add(cyl, top); root.add(disc);
    const o = { p, side, t, root, body, actors, lab, disc, alpha: 1 }; body.rotation.y = side > 0 ? PI : 0; act(o, 'idle'); scene.add(root); dress(o); return o;
  }
  function dress(o) { o.body.visible = !flat; o.disc.visible = flat; o.lab.visible = !flat && labelsOn; o.disc.rotation.y = view > 0 ? 0 : PI; }
  function drop(o) { scene.remove(o.root); o.actors.forEach(a => a.mixer.stopAllAction()); o.lab.material.dispose(); }

  // ---------- Khói, bụi, tia lửa ----------
  let puffs = [], puffTex;
  function initPuffs() {
    puffTex = canvas(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
    for (let i = 0; i < (opt.lite ? 50 : 110); i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); puffs.push({ s, t: 9, d: 1, v: new V3(), a: 1, k0: 1, k1: 1, g: 0 }); }
  }
  let pi = 0;
  function puff(x, y, z, o) { const p = puffs[pi++ % puffs.length]; p.s.position.set(x, y, z); p.v.set(o.vx || 0, o.vy || 0, o.vz || 0); p.t = 0; p.d = o.d || 1; p.a = o.a || .6; p.k0 = o.k0 || .4; p.k1 = o.k1 || 1.4; p.g = o.g || 0; p.s.material.color.set(o.c || 0xb9a07c); p.s.material.blending = o.add ? THREE.AdditiveBlending : THREE.NormalBlending; p.s.visible = true; }
  const rr = k => (Math.random() - .5) * k;
  const dust = (x, z, n = 3, k = 1) => { for (let i = 0; i < n; i++) puff(x + rr(.8), .15, z + rr(.8), { vx: rr(1), vy: .3 + Math.random() * .5, vz: rr(1), d: .7 + Math.random() * .5, a: .38, k0: .4 * k, k1: 1.5 * k }); };
  const splash = (x, z) => { for (let i = 0; i < 3; i++) puff(x + rr(.8), .05, z + rr(.6), { vx: rr(1.4), vy: 1.6 + Math.random(), vz: rr(1.4), g: -6, d: .5, a: .7, k0: .15, k1: .4, c: 0xdcefF2 }); };
  const sparks = (x, y, z) => { for (let i = 0; i < 10; i++) puff(x, y, z, { vx: rr(6), vy: 1 + rr(4), vz: rr(6), g: -8, d: .35, a: 1, k0: .22, k1: .04, c: 0xffc46a, add: true }); };
  const boom = (x, y, z, k = 1) => { for (let i = 0; i < 9; i++) puff(x + rr(.5), y + rr(.4), z + rr(.5), { vx: rr(3), vy: 1 + Math.random() * 2, vz: rr(3), d: .35 + Math.random() * .3, a: 1, k0: .5 * k, k1: 1.7 * k, c: i % 2 ? 0xff8a2c : 0xffd27a, add: true }); for (let i = 0; i < 8; i++) puff(x + rr(.8), y, z + rr(.8), { vx: rr(2), vy: .8 + Math.random(), vz: rr(2), d: 1.3, a: .5, k0: .6 * k, k1: 2.4 * k, c: 0x6d655c }); };

  // ---------- Cảnh ----------
  const noise2 = (() => { const r = rngf(99), P = Array.from({ length: 4096 }, r), h = (x, y) => P[((x * 73 + y * 151) % 4096 + 4096) % 4096]; return (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = ease(x - a), v = ease(y - b); return (h(a, b) * (1 - u) + h(a + 1, b) * u) * (1 - v) + (h(a, b + 1) * (1 - u) + h(a + 1, b + 1) * u) * v; }; })();
  const fbm = (x, y) => noise2(x, y) * .55 + noise2(x * 2.1, y * 2.1) * .3 + noise2(x * 4.3, y * 4.3) * .15;
  function terrainY(x, z) { const d = Math.max(Math.abs(x) - 17, Math.abs(z) - 32, 0), bank = Math.abs(z) < 1.25 ? -.55 * (1 - ease(clamp((Math.abs(z) - .45) / .75, 0, 1))) : 0; return bank + (Math.abs(z) < 3 ? .15 : 1) * Math.pow(d / 14, 1.5) * 3.2 * (.35 + 1.4 * fbm(x * .05 + 9, z * .05)) + (d > 0 ? .3 * fbm(x * .4, z * .4) * Math.min(1, d) : 0); }
  function buildGround() {
    const n = opt.lite ? 110 : 190, geo = new THREE.PlaneGeometry(170, 170, n, n * 2); geo.rotateX(-PI / 2);
    // dồn lưới về giữa để bờ sông mịn
    const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    const dirt = new THREE.Color(0xa98658), grass = new THREE.Color(0x6f7f42), dry = new THREE.Color(0x9c8f55), mud = new THREE.Color(0x6b5638), rock = new THREE.Color(0x83796a);
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / 85, v = p.getZ(i) / 85, x = Math.sign(u) * Math.pow(Math.abs(u), 1.5) * 85, z = Math.sign(v) * Math.pow(Math.abs(v), 2) * 85, y = terrainY(x, z); p.setXYZ(i, x, y, z);
      const k = fbm(x * .13, z * .13), out = clamp((Math.max(Math.abs(x) - 11, Math.abs(z) - 13) + (k - .5) * 7) / 4, 0, 1);
      c.copy(dirt).lerp(k > .5 ? grass : dry, out); if (y > 5) c.lerp(rock, clamp((y - 5) / 8, 0, 1)); if (Math.abs(z) < 1.4) c.lerp(mud, 1 - clamp((Math.abs(z) - .5) / .9, 0, 1)); c.multiplyScalar(.86 + .28 * k); c.toArray(col, i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
    const tex = canvas(512, 512, (g, w) => { const d = g.createImageData(w, w), r = rngf(5); for (let i = 0; i < w * w; i++) { const x = i % w, y = i / w | 0, s = v => fbm(v[0], v[1]), a = x / w, b = y / w, q = 14; const m = (s([a * q, b * q]) * (1 - a) + s([(a - 1) * q + 200, b * q]) * a), v = 196 + (m - .5) * 70 + (r() - .5) * 38; d.data.set([v, v, v, 255], i * 4); } g.putImageData(d, 0, 0); });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; const uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 7, p.getZ(i) / 7);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 1 })); m.receiveShadow = true; scene.add(m);
  }
  function buildBoard() {
    const K = opt.lite ? 100 : 180, W = 9 * K, H = 10 * K; // mỗi ô K điểm ảnh, lề nửa ô
    boardTex = canvas(W, H, c => {
      const px = i => (i + .5) * K, line = (a, b, d, e) => { c.beginPath(); c.moveTo(px(a), px(b)); c.lineTo(px(d), px(e)); c.stroke(); };
      const draw = () => {
        for (let r = 0; r < 10; r++) line(0, r, 8, r);
        for (let x = 0; x < 9; x++) if (x === 0 || x === 8) line(x, 0, x, 9); else { line(x, 0, x, 4); line(x, 5, x, 9); }
        line(3, 0, 5, 2); line(5, 0, 3, 2); line(3, 9, 5, 7); line(5, 9, 3, 7);
        const mk = (x, y) => { for (const a of [-1, 1]) for (const b of [-1, 1]) { if (x + a < 0 || x + a > 8) continue; const o = .07 * K, l = .16 * K, u = px(x) + a * o, v = px(y) + b * o; c.beginPath(); c.moveTo(u + a * l, v); c.lineTo(u, v); c.lineTo(u, v + b * l); c.stroke(); } };
        for (const x of [0, 2, 4, 6, 8]) { mk(x, 3); mk(x, 6); } for (const x of [1, 7]) { mk(x, 2); mk(x, 7); }
      };
      c.lineCap = 'round'; c.strokeStyle = 'rgba(52,32,14,.55)'; c.lineWidth = K * .062; draw(); c.strokeStyle = 'rgba(255,240,205,.92)'; c.lineWidth = K * .032; draw();
      c.strokeStyle = 'rgba(52,32,14,.55)'; c.lineWidth = K * .07; const o = .16 * K; c.strokeRect(px(0) - o, px(0) - o, 8 * K + 2 * o, 9 * K + 2 * o);
      c.fillStyle = 'rgba(255,248,224,.82)'; c.font = `700 ${K * .58}px CoTuong, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('楚 河', px(1.7), px(4.52)); c.save(); c.translate(px(6.3), px(4.48)); c.rotate(PI); c.fillText('漢 界', 0, 0); c.restore();
    });
    const g = new THREE.PlaneGeometry(9 * G, 10 * G); g.rotateX(-PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: boardTex, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false })); m.position.y = .03; m.receiveShadow = true; m.renderOrder = 1; scene.add(m);
  }
  function buildWater() {
    const nt = canvas(256, 256, (g, w) => { const d = g.createImageData(w, w), H = (x, y) => { x = (x + w) % w; y = (y + w) % w; let s = 0; for (const [a, b, k, f] of [[1, 3, 1, 0], [3, -2, .8, 2], [-4, 5, .5, 1], [7, 2, .35, 4], [-2, -9, .3, 3]]) s += k * Math.sin(2 * PI * (a * x + b * y) / w + f); return s; }; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const dx = (H(x + 1, y) - H(x - 1, y)) * 4, dy = (H(x, y + 1) - H(x, y - 1)) * 4, l = Math.hypot(dx, dy, 1); d.data.set([127 - 127 * dx / l, 127 - 127 * dy / l, 127 + 127 / l, 255], (y * w + x) * 4); } g.putImageData(d, 0, 0); }, false);
    nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.repeat.set(26, .42);
    const g = new THREE.PlaneGeometry(170, 2.6); g.rotateX(-PI / 2); water = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x3c7f8c, roughness: .16, metalness: .1, normalMap: nt, normalScale: new THREE.Vector2(.28, .28), transparent: true, opacity: .86 })); water.position.y = -.14; water.receiveShadow = true; scene.add(water);
  }
  // Rải một mẫu tĩnh ở nhiều chỗ bằng InstancedMesh: [x, z, cỡ, xoay]
  function scatter(name, list, parent, tint, side) {
    const src = M[name]; if (!src || !list.length) return; src.scene.updateMatrixWorld(true); const D = new THREE.Object3D(), Q = new THREE.Matrix4();
    src.scene.traverse(o => { if (!o.isMesh) return; let mt = side ? sideMat(name, side, o.material) : o.material.clone(); if (tint && tint[o.material.name] !== undefined) { mt = mt.clone(); mt.color.set(tint[o.material.name]); } else if (tint && tint.all) mt.color.set(tint.all); mt.metalness = Math.min(mt.metalness, .4); mt.roughness = Math.max(mt.roughness, .6);
      const I = new THREE.InstancedMesh(o.geometry, mt, list.length); list.forEach(([x, z, k, r = 0, sink = 0], i) => { D.position.set(x, terrainY(x, z) - src.min * k - .04 + sink, z); D.scale.setScalar(k); D.rotation.set(0, r, 0); D.updateMatrix(); I.setMatrixAt(i, Q.multiplyMatrices(D.matrix, o.matrixWorld)); }); I.castShadow = !opt.lite; I.receiveShadow = true; I.frustumCulled = false; parent.add(I); });
  }
  function buildScenery() {
    const ST = { stone: 0x9a9184, plaster: 0xcdb892, glaze: 0x8f6a2c, lacquer: 0x9c2a1e, timber: 0x6e4a2c, leaf: 0x5d7038, blossom: 0xe7a9b4 }, BK = Object.assign({}, ST, { lacquer: 0x2b3a4e, glaze: 0x37444d, plaster: 0xa9a291 });
    for (const s of [1, -1]) {
      const g = camps[s] = new THREE.Group(), f = (x, z, k, r = 0) => [x * s, z * s, k, r + (s > 0 ? PI : 0)], T = s > 0 ? ST : BK; scene.add(g);
      scatter('gate-tower', [f(0, 22.5, 1)], g, T); scatter('palace-wall-straight', [-1, 1].flatMap(a => [7.5, 11.5, 15.5].map(x => f(a * x, 22.5, 1))), g, T);
      scatter('choi', [f(-15.5, 18, 3.3), f(15.5, 18, 3.3)], g, { all: 0x9a7a58 }); scatter('leu', [f(-15, 11.5, 2.5, .5), f(15.4, 11, 2.5, -.6), f(-19, 15, 2.2, 1), f(19.5, 14.6, 2.2, 0)], g, { all: s > 0 ? 0xd8c0a4 : 0xa9adb0 });
      scatter('ceremonial-drum', [f(-8.5, 15.6, 1.1, -.4)], g, T); scatter('polearm-weapon', [f(8.4, 15.8, .8, .3), f(-13.2, 7.6, .8, 1.3)], g, T); scatter('guardian-lion', [f(0, 17.2, .9)], g, T);
      scatter('co', [f(-12.4, 13.6, 2.1), f(12.4, 13.6, 2.1), f(-4.4, 17.6, 2.1), f(4.4, 17.6, 2.1)], g, null, s);
      const br = [f(-11.8, 10.6, 1.05), f(11.8, 10.6, 1.05), f(-3, 15.2, 1.05), f(3, 15.2, 1.05)]; scatter('bronze-brazier', br, g, null); for (const b of br) fires.push({ x: b[0], z: b[1], s, n: 0 });
    }
    const all = new THREE.Group(); scene.add(all); const r = rngf(31), side = [], pine = [], bam = [], plum = [], rocks = [];
    for (let i = 0; i < 90; i++) { const a = r() < .5 ? -1 : 1, x = a * (18 + r() * 34), z = (r() - .5) * 96; if (Math.abs(z) < 4 || (Math.abs(x) < 23 && Math.abs(z) > 8 && Math.abs(z) < 24)) continue; pine.push([x, z, 3 + r() * 2.6, r() * 6, -.25]); }
    for (let i = 0; i < 26; i++) bam.push([(r() < .5 ? -1 : 1) * (14 + r() * 5), (r() < .5 ? -1 : 1) * (2.6 + r() * 4), .75 + r() * .5, r() * 6]);
    for (const a of [-1, 1]) { plum.push([a * 14.4, a * 4.2, 1.1, 1], [a * 17.5, -a * 6.5, 1.3, 2]); rocks.push([a * 13, 2.1, .7, 1], [a * 13.6, -2.2, .85, 3], [a * 21, 2.6, 1.3, 2], [a * 24, -2.6, 1.5, 4]); }
    scatter('thong', pine, all, { all: 0xa8b48c }); scatter('bamboo-clump', bam, all, { leaf: 0x66803f, timber: 0x7b8f4a, stone: 0x8a8272 }); scatter('plum-tree', plum, all, ST); scatter('rockery-outcrop', rocks, all, ST);
    scatter('arched-stone-bridge', [[-16.5, 0, .75, PI / 2], [16.5, 0, .75, PI / 2]], all, ST);
  }
  function buildSky() {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(230, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: {}, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float h=p.y;vec3 a=vec3(.93,.74,.52),b=vec3(.62,.70,.74),c=vec3(.27,.43,.60);vec3 k=mix(a,b,smoothstep(-.02,.22,h));k=mix(k,c,smoothstep(.2,.8,h));float s=max(dot(p,normalize(vec3(-.62,.42,-.5))),0.);k+=vec3(1.,.72,.4)*(pow(s,300.)*1.4+pow(s,10.)*.22);gl_FragColor=vec4(k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); scene.add(sky);
    if (THREE.PMREMGenerator) { const s = new THREE.Scene(); s.add(sky.clone()); const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(s, .04).texture; scene.environmentIntensity = .55; }
    scene.fog = new THREE.Fog(0xcdb594, 46, 150);
  }

  // ---------- Khởi tạo ----------
  API.init = async function (cv, o, onProgress) {
    opt = o || {}; R = new THREE.WebGLRenderer({ canvas: cv, antialias: !(opt.lite && devicePixelRatio >= 2), powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(devicePixelRatio || 1, opt.lite ? 1.5 : 2)); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.08; R.shadowMap.enabled = !opt.lite; R.shadowMap.type = THREE.PCFShadowMap;
    scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(38, 1, .5, 420); buildSky();
    scene.add(new THREE.HemisphereLight(0xdfe8f2, 0x8a7050, 1.7)); sun = new THREE.DirectionalLight(0xffdcae, 3.1); sun.position.set(-22, 27, -13); scene.add(sun);
    if (!opt.lite) { sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); const s = sun.shadow.camera; s.left = s.bottom = -27; s.right = s.top = 27; s.near = 1; s.far = 90; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; }
    const L = new THREE.GLTFLoader(), dir = opt.lite ? 'models/nhe/' : 'models/', q = opt.v ? '?v=' + opt.v : '';
    const names = ['linh', 'vua', 'si', 'ngua', 'voi', 'xe', 'phao'], bg = ['gate-tower', 'palace-wall-straight', 'arched-stone-bridge', 'ceremonial-drum', 'bronze-brazier', 'polearm-weapon', 'guardian-lion', 'rockery-outcrop', 'plum-tree', 'bamboo-clump', 'leu', 'choi', 'thong', 'co'];
    let n = 0; const all = names.length + bg.length;
    await Promise.all([...names.map(k => [k, dir + k]), ...bg.map(k => [k, 'models/canh/' + k])].map(async ([k, u]) => { const g = await L.loadAsync(u + '.glb' + q); g.scene.updateMatrixWorld(true); g.min = new THREE.Box3().setFromObject(g.scene).min.y; M[k] = g; onProgress && onProgress(++n / all); }));
    if (document.fonts) await document.fonts.load('700 40px CoTuong', '帥楚').catch(() => { });
    M.baseGeo = new THREE.RingGeometry(.62, .80, 40); M.baseGeo.rotateX(-PI / 2); const bm = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .85, depthWrite: false }); M.baseR = bm(0xd8301c); M.baseB = bm(0x2f7fd0);
    M.discGeo = new THREE.CylinderGeometry(1.02, 1.08, .4, 40); M.discMat = new THREE.MeshStandardMaterial({ color: 0xc08a4c, roughness: .6 }); M.discTop = new THREE.CircleGeometry(1, 40);
    makeRide(); buildGround(); buildBoard(); buildWater(); buildScenery(); initPuffs();
    const rg = (a, b, c, op = .9) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 48), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false })); m.rotation.x = -PI / 2; m.position.y = .06; m.renderOrder = 2; m.visible = false; scene.add(m); return m; };
    ring = rg(.98, 1.18, 0xffd65a); lastA = rg(.5, .62, 0xfff0c0, .7); lastB = rg(1.0, 1.12, 0xfff0c0, .7); checkRing = rg(1.0, 1.3, 0xff3a24);
    const im = (geo, c, k) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .92, depthWrite: false }), k); m.count = 0; m.frustumCulled = false; m.renderOrder = 2; scene.add(m); return m; };
    const dg = new THREE.CircleGeometry(.34, 28), cg = new THREE.RingGeometry(1.0, 1.22, 40); dg.rotateX(-PI / 2); cg.rotateX(-PI / 2); dots = im(dg, 0x8ff08a, 20); caps = im(cg, 0xff5a3c, 20);
    API.resize(); return API;
  };
  API.resize = function () { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); fit(); };
  // Khoảng cách để cả bàn cờ (kể cả quân đứng ở mép) nằm trong khung, chừa chỗ cho thanh trên/dưới
  const pad = { t: .1, b: .1, l: .02, r: .02 }; API.pad = p => { Object.assign(pad, p); fit(); };
  function aim(d, yaw, pitch, out) { const y = yaw + (view > 0 ? 0 : PI); out.position.set(Math.sin(y) * Math.cos(pitch) * d, Math.sin(pitch) * d, Math.cos(y) * Math.cos(pitch) * d); out.up.set(-Math.sin(y), pitch > 1.5 ? 0 : 1, -Math.cos(y)); if (pitch <= 1.5) out.up.set(0, 1, 0); out.lookAt(0, 0, 0); out.updateMatrixWorld(); }
  function fit() {
    if (!cam) return; const c = cam.clone(), pitch = flat ? 1.5708 : orbit.pitch, pts = [], hx = 4 * G + 1.1, hz = 4.5 * G + (flat ? 1.1 : 2.1), v = new V3(); for (const x of [-hx, hx]) for (const z of [-hz, hz]) for (const y of flat ? [0] : [0, 2.6]) pts.push([x, y, z]);
    let lo = 8, hi = 140; for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2; aim(d, 0, pitch, c); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { v.set(...p).project(c); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } if ((x1 - x0) / 2 > 1 - pad.l - pad.r || (y1 - y0) / 2 > 1 - pad.t - pad.b) lo = d; else { hi = d; orbit.oy = (y0 + y1) / 2 - (pad.b - pad.t); } }
    orbit.dist = hi; if (scene.fog) { scene.fog.near = hi + 16; scene.fog.far = hi + 125; }
  }
  API.camera = { get: () => ({ yaw: orbit.yaw, pitch: orbit.pitch, zoom: orbit.zoom }), drag(dx, dy) { if (flat) return; orbit.yaw -= dx * .005; orbit.pitch = clamp(orbit.pitch + dy * .004, .32, 1.35); fit(); }, zoom(k) { orbit.zoom = clamp(orbit.zoom * k, .4, 1.25); }, reset() { orbit.yaw = 0; orbit.pitch = innerWidth < innerHeight ? 1.12 : .78; orbit.zoom = 1; fit(); }, snap() { orbit.cy = orbit.yaw; orbit.cp = flat ? 1.5708 : orbit.pitch; orbit.cz = orbit.zoom; orbit.cd = orbit.dist; orbit.co = orbit.oy; } };
  API.view = s => { view = s; orbit.yaw = 0; pieces.forEach(dress); fit(); API.camera.snap(); };
  API.flat = f => { flat = f; orbit.zoom = 1; orbit.yaw = 0; pieces.forEach(dress); fit(); };
  API.labels = f => { labelsOn = f; pieces.forEach(dress); };

  // ---------- Bàn cờ ----------
  API.set = function (b) { tweens.length = 0; pieces.forEach(drop); pieces.clear(); for (let s = 0; s < 90; s++) if (b[s]) { const o = makePiece(b[s]); o.root.position.set(X(s), 0, Z(s)); pieces.set(s, o); } API.mark({}); };
  API.mark = function ({ sel = -1, to = [], b, last, check = -1 }) {
    const at = (m, s) => { m.visible = s >= 0; if (s >= 0) { m.position.x = X(s); m.position.z = Z(s); m.position.y = flat ? .08 : .06; } }; at(ring, sel); at(checkRing, check); at(lastA, last ? last[0] : -1); at(lastB, last ? last[1] : -1);
    const Q = new THREE.Matrix4(); let i = 0, j = 0; for (const s of to) { Q.makeTranslation(X(s), flat ? .5 : .08, Z(s)); if (b && b[s]) caps.setMatrixAt(j++, Q); else dots.setMatrixAt(i++, Q); } dots.count = i; caps.count = j; dots.instanceMatrix.needsUpdate = caps.instanceMatrix.needsUpdate = true;
  };
  const ray = new THREE.Raycaster(), P0 = new THREE.Plane(new V3(0, 1, 0), 0), hitP = new V3();
  API.pick = function (px, py) {
    ray.setFromCamera(new THREE.Vector2(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2), cam); let best = -1, bd = 1e9;
    // trúng thân quân (hình trụ gần đúng) trước, rồi tới giao điểm trên mặt đất
    if (!flat) for (const [s, o] of pieces) { const w = o.t >= 3 && o.t <= 6 ? .85 : .5, box = new THREE.Box3(new V3(X(s) - w, 0, Z(s) - w), new V3(X(s) + w, TOP[o.t] + .9, Z(s) + w)), h = ray.ray.intersectBox(box, hitP); if (h) { const d = h.distanceTo(cam.position); if (d < bd) { bd = d; best = s; } } }
    let g = -1; if (ray.ray.intersectPlane(P0, hitP)) { const c = Math.round(hitP.x / G + 4), r = Math.round(hitP.z / G + 4.5); if (c >= 0 && c < 9 && r >= 0 && r < 10) g = r * 9 + c; } return { piece: best, ground: g };
  };
  API.at = s => { const v = new V3(X(s), 0, Z(s)).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };

  // ---------- Đi quân và cảnh đánh ----------
  const wadeY = z => Math.abs(z) < .95 ? -.3 * (1 - ease(clamp((Math.abs(z) - .45) / .5, 0, 1))) : 0;
  function face(o, dx, dz, d = .16) { const a = o.body.rotation.y, b = Math.atan2(dx, dz); let k = (b - a) % (2 * PI); if (k > PI) k -= 2 * PI; if (k < -PI) k += 2 * PI; return tween(d, u => { o.body.rotation.y = a + k * ease(u); }); }
  async function go(o, x, z, clip, v) {
    const p = o.root.position, x0 = p.x, z0 = p.z, L = Math.hypot(x - x0, z - z0); if (L < .01) return; const d = L / v; act(o, clip, false, .15, 1); let n = 0; o.moving = true; API.onStep && API.onStep(o.t, d);
    await tween(d, u => { p.x = x0 + (x - x0) * u; p.z = z0 + (z - z0) * u; p.y = wadeY(p.z); if ((n += 1) % 6 === 0) p.y < -.08 ? splash(p.x, p.z) : (o.t > 2 || clip === 'run') && dust(p.x, p.z, 1, .8); }); o.moving = false;
  }
  const dying = new Set();
  const home = o => face(o, 0, -o.side, .22);
  async function fall(v, dx, dz, fling) {
    dying.add(v); act(v, 'die', true, .1); v.lab.visible = false; const p = v.root.position, x = p.x, z = p.z, noDie = v.t === 6 || v.t === 5; API.onSound && API.onSound('nga', v.t);
    await tween(fling ? .55 : .3, u => { if (fling) { p.x = x + dx * 1.5 * u; p.z = z + dz * 1.5 * u; p.y = 1.5 * Math.sin(PI * u); } if (noDie) v.body.rotation.z = 1.2 * ease(u); });
    dust(p.x, p.z, 5, 1.2); await wait(.45); await tween(.6, u => { p.y = -1.5 * u * u; }); dying.delete(v); drop(v);
  }
  const SPEED = [0, 3.4, 4.6, 4.6, 8.5, 9, 4.6, 4.8], REACH = [0, 1.25, 1.2, 1.9, 1.75, 0, 0, 1.55];
  API.move = async function (from, to, fight) {
    const o = pieces.get(from), v = pieces.get(to), x = X(to), z = Z(to), p = o.root.position; pieces.delete(from); pieces.set(to, o);
    const dx0 = x - p.x, dz0 = z - p.z, L = Math.hypot(dx0, dz0), dx = dx0 / L, dz = dz0 / L;
    if (flat || !fight && v || fight === 'nhanh') { // trượt gọn, không diễn
      const x0 = p.x, z0 = p.z; if (!flat) o.body.rotation.y = Math.atan2(dx, dz);
      await tween(clamp(L / 26, .22, .42), u => { const e = ease(u); p.x = x0 + dx0 * e; p.z = z0 + dz0 * e; p.y = Math.sin(PI * u) * .7; }); p.set(x, 0, z); if (v) { drop(v); if (!flat) dust(x, z, 6); } API.onSound && API.onSound(v ? 'an' : 'dat', o.t); if (!flat) await home(o); return;
    }
    await face(o, dx, dz);
    if (!v) { await go(o, x, z, o.t === 7 || o.t < 3 ? 'walk' : 'run', SPEED[o.t] * (L > 8 ? 1.5 : 1)); act(o, 'idle'); await home(o); return; }
    if (o.t === 6) { // pháo: bắn đạn vồng qua ngòi rồi đẩy pháo tới
      face(v, -dx, -dz); o.actors[0] && play(o.actors[0], 'attack', true); const s = new V3(p.x + dx * 1.1, 1.3, p.z + dz * 1.1); boom(s.x, s.y, s.z, .55); orbit.shake = .25; API.onSound && API.onSound('phao');
      const ball = new THREE.Mesh(new THREE.SphereGeometry(.2, 14, 10), new THREE.MeshStandardMaterial({ color: 0x1b1b1e, roughness: .5 })); scene.add(ball); let n = 0;
      await tween(clamp(L / 20, .45, .95), u => { ball.position.set(s.x + (x - s.x) * u, 1.3 + (3 + L * .12) * 4 * u * (1 - u) - .6 * u, s.z + (z - s.z) * u); if (n++ % 2) puff(ball.position.x, ball.position.y, ball.position.z, { d: .5, a: .4, k0: .25, k1: .6, c: 0x8a8279 }); }); scene.remove(ball); boom(x, .7, z, 1.2); orbit.shake = .5; API.onSound && API.onSound('no');
      const f = fall(v, dx, dz, true); await wait(.45); await go(o, x, z, 'walk', 9); act(o, 'idle'); await Promise.all([f, home(o)]); return;
    }
    if (o.t === 5) { // xe: lao thẳng, húc văng
      const k = Math.max(0, L - 1.7); await go(o, p.x + dx * k, p.z + dz * k, 'run', 11); orbit.shake = .45; sparks(x, 1, z); API.onSound && API.onSound('huc'); const f = fall(v, dx, dz, true); await go(o, x, z, 'run', 8); act(o, 'idle'); await Promise.all([f, home(o)]); return;
    }
    const k = Math.max(0, L - REACH[o.t]); face(v, -dx, -dz, .3); if (k > .05) await go(o, p.x + dx * k, p.z + dz * k, 'run', SPEED[o.t] * 1.25);
    const big = o.t === 3 || o.t === 4; act(o, 'attack', true, .12, big ? 1.15 : 1.35); await wait(big ? .62 : .42);
    if (big) { orbit.shake = o.t === 3 ? .5 : .3; dust(x, z, 6, 1.3); } sparks(p.x + dx * REACH[o.t] * .8, 1.2, p.z + dz * REACH[o.t] * .8); API.onSound && API.onSound(big ? 'giam' : 'chem');
    const f = fall(v, dx, dz, big); await wait(big ? .4 : .45); await go(o, x, z, 'walk', SPEED[o.t]); act(o, 'idle'); await Promise.all([f, home(o)]);
  };
  API.cheer = side => { for (const o of pieces.values()) if (o.side === side && o.t !== 5) o.actors.forEach(a => play(a, 'attack', false, .2, .8)); else if (o.side !== side && o.t === 1) act(o, 'die', true); };

  // ---------- Vòng vẽ ----------
  let fireT = 0;
  API.step = function (dt) {
    dt = Math.min(dt, .1); const d = dt * API.speed; time += dt;
    for (const w of tweens.slice()) { w.t += d; const u = Math.min(1, w.t / w.dur); w.fn(u); if (u >= 1) { const i = tweens.indexOf(w); if (i >= 0) tweens.splice(i, 1); w.done(); } }
    if (!flat) for (const o of pieces.values()) for (const a of o.actors) a.mixer.update(d);
    for (const o of dying) for (const a of o.actors) a.mixer.update(d);
    for (const p of puffs) { if (p.t >= p.d) { p.s.visible = false; continue; } p.t += d; const u = Math.min(1, p.t / p.d); p.v.y += p.g * d; p.s.position.addScaledVector(p.v, d); p.s.scale.setScalar(p.k0 + (p.k1 - p.k0) * u); p.s.material.opacity = p.a * (1 - u); }
    if ((fireT += dt) > (opt.lite ? .2 : .1)) { fireT = 0; if (!flat) for (const f of fires) if (camps[f.s].visible) puff(f.x + rr(.3), terrainY(f.x, f.z) + 1.05, f.z + rr(.3), { vy: 1.1, vx: rr(.3), d: .55, a: .9, k0: .7, k1: .12, c: Math.random() < .5 ? 0xff7a22 : 0xffb648, add: true }); }
    if (water) water.material.normalMap.offset.set(time * .05, Math.sin(time * .4) * .04);
    checkRing.material.opacity = .55 + .4 * Math.sin(time * 7); ring.scale.setScalar(1 + .04 * Math.sin(time * 5));
    const e = 1 - Math.exp(-dt * 7), tp = flat ? 1.5708 : orbit.pitch; orbit.cy += (orbit.yaw - orbit.cy) * e; orbit.cp += (tp - orbit.cp) * e; orbit.cz += (orbit.zoom - orbit.cz) * e; orbit.cd = (orbit.cd || orbit.dist) + (orbit.dist - (orbit.cd || orbit.dist)) * e; orbit.co = (orbit.co || 0) + ((orbit.oy || 0) - (orbit.co || 0)) * e;
    aim(orbit.cd * orbit.cz, orbit.cy, orbit.cp, cam); orbit.shake *= Math.exp(-dt * 6); if (orbit.shake > .01) { cam.position.x += rr(orbit.shake); cam.position.y += rr(orbit.shake); }
    cam.setViewOffset(innerWidth, innerHeight, 0, -(orbit.co || 0) * innerHeight / 2, innerWidth, innerHeight);
    // trại phía sau lưng người xem che bàn cờ thì ẩn đi
    for (const s of [1, -1]) camps[s].visible = cam.position.z * s < 13;
  };
  API.quality = () => { const k = R.getPixelRatio(); if (k > .75) { R.setPixelRatio(k * .8); API.resize(); } else if (R.shadowMap.enabled) { R.shadowMap.autoUpdate = false; } }; // máy yếu: giảm độ nét dần
  API.render = () => R.render(scene, cam);
  API.info = () => ({ calls: R.info.render.calls, tris: R.info.render.triangles, pieces: pieces.size, busy: tweens.length });
  API.debug = () => ({ scene, cam, orbit, pieces, M });
})();
