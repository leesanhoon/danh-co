/* Chiến xa: bánh lăn đúng quãng đường, thùng xe nhún theo đà, dây cương nối tay người đánh xe với ngựa,
   và khi bị ăn thì gãy thành đúng các bộ phận của nó (bánh, thành, sàn, càng), rơi và lăn theo vật lý.
   Xe luôn là xe, không biến thành thứ khác. */
(function () {
  'use strict';
  const V3 = THREE.Vector3, Q4 = THREE.Quaternion, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // ---------- Cắt mẫu xe thành bộ phận, vết cắt răng cưa như gỗ gãy ----------
  // Pháo: phân biệt nòng sắt với giá gỗ bằng màu trên ảnh vân của mẫu
  // Mẫu tự dựng đã ghi sẵn tên bộ phận ở xương m_<tên> (tools/rig_beasts.py): cắt theo dấu đó, không đoán theo toạ độ
  const tagged = m => m.isSkinnedMesh && m.skeleton.bones.some(b => /^m_/.test(b.name)), partOf = (m, i) => { const n = m.skeleton.bones[m.geometry.attributes.skinIndex.getX(i)].name; return /^m_/.test(n) ? n.slice(2) : null; };
  const cuts = new Map(); function pixels(map) { const im = map.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const D = x.getImageData(0, 0, c.width, c.height).data; return (u, v) => { if (map.flipY) v = 1 - v; u -= Math.floor(u); v -= Math.floor(v); const s = (Math.min(c.height - 1, v * c.height | 0) * c.width + Math.min(c.width - 1, u * c.width | 0)) * 4; return (D[s] - D[s + 2]) / Math.max(D[s], 1) < .22; }; }
  const gunPart = (x, y, z, iron) => { const A = Math.abs(x); return A > .355 && y < .42 ? 'w' + (z > -.24 ? 'F' : 'B') + (x > 0 ? 'L' : 'R') : iron && y > .55 && (Math.hypot(x, y - .915 - .153 * z) < .25 || (y > .8 && A < .36)) ? 'nong' : A > .14 && y > .2 ? (x > 0 ? 'maL' : 'maR') : z > -.24 ? 'trucT' : 'trucS'; };
  // Voi: chỉ cắt cái tháp gỗ trên lưng, thành mái, sàn và bốn vách
  const inTower = (x, y, z) => y > 1.36 && Math.abs(x) < .3 && z > -.66 && z < .04;
  const towerPart = (x, y, z) => !inTower(x, y, z) ? null : y > 1.8 ? 'mai' : y < 1.47 ? 'san' : z > -.05 ? 'vachT' : z < -.56 ? 'vachS' : x > 0 ? 'vachL' : 'vachR';
  function slice(src, gun) {
    if (cuts.has(src)) return cuts.get(src); let cut; const bag = {}, a = new V3(), n = new V3(), nm = new THREE.Matrix3(); src.scene.updateMatrixWorld(true);
    src.scene.traverse(o => {
      if (!o.isMesh) return; const T0 = tagged(o), iron = gun === true && !T0 && pixels(o.material.map), g = o.geometry, ix = g.index, N = ix ? ix.count : g.attributes.position.count, si = g.attributes.skinIndex, id = i => ix ? ix.getX(i) : i, bones = o.isSkinnedMesh ? o.skeleton.bones.map(b => b.name) : []; nm.getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < N; i += 3) {
        const P = [], T = [], U = []; for (let j = 0; j < 3; j++) { const v = id(i + j); o.getVertexPosition(v, a); a.applyMatrix4(o.matrixWorld); P.push(a.x, a.y - src.min, a.z); n.fromBufferAttribute(g.attributes.normal, v).applyMatrix3(nm).normalize(); T.push(n.x, n.y, n.z); U.push(g.attributes.uv.getX(v), g.attributes.uv.getY(v)); }
        const x = (P[0] + P[3] + P[6]) / 3, y = (P[1] + P[4] + P[7]) / 3, z = (P[2] + P[5] + P[8]) / 3, b = si ? [0, 1, 2].map(j => bones[si.getX(id(i + j))]).find(k => k === 'wF' || k === 'wB') : 0, r = .035 * Math.sin(y * 55 + x * 31) + .02 * Math.sin(x * 90);
        const k = T0 ? partOf(o, id(i)) : gun === 'voi' ? towerPart(x, y, z) : gun ? gunPart(x, y, z, iron((U[0] + U[2] + U[4]) / 3, (U[1] + U[3] + U[5]) / 3)) : b ? b + (x > 0 ? 'L' : 'R') : z > .02 ? (z + r > .5 ? 'cang1' : 'cang0') : z > -.13 ? 'truoc' : z < -.88 ? 'sau' : y > .24 && Math.abs(x) > .13 ? (x > 0 ? 'thanhL' : 'thanhR') + (z + r > -.5 ? 0 : 1) : 'san' + (x + .03 * Math.sin(z * 60) > 0 ? 0 : 1);
        if (!k) continue; const B = bag[k] || (bag[k] = { p: [], n: [], u: [], whole: T0 }); B.p.push(...P); B.n.push(...T); B.u.push(...U);
      }
    });
    cut = []; for (const k in bag) {
      // bỏ mảnh rời quá nhỏ do đường cắt để lại
      const B = bag[k], n = B.p.length / 9, id = new Map(), up = [], find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, own = [];
      for (let t = 0; t < n; t++) { let f = -1; for (let j = 0; j < 3; j++) { const q = t * 9 + j * 3, key = B.p.slice(q, q + 3).map(v => Math.round(v * 400)).join(); let i = id.get(key); if (i === undefined) { i = up.length; up.push(i); id.set(key, i); } if (f < 0) f = find(i); else up[find(i)] = f; } own.push(f); }
      const cnt = {}; own.forEach((f, t) => { const g = own[t] = find(f); cnt[g] = (cnt[g] || 0) + 1; }); const top = Math.max(...Object.values(cnt)), p = [], nn = [], u = [];
      own.forEach((g, t) => { if (!B.whole && cnt[g] < top * (gun === 'voi' ? .02 : .12)) return; p.push(...B.p.slice(t * 9, t * 9 + 9)); nn.push(...B.n.slice(t * 9, t * 9 + 9)); u.push(...B.u.slice(t * 6, t * 6 + 6)); });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeBoundingBox();
      const c = g.boundingBox.getCenter(new V3()), s = g.boundingBox.getSize(new V3()); g.translate(-c.x, -c.y, -c.z); cut.push({ k, g, c, s, wheel: k[0] === 'w' });
    }
    cuts.set(src, cut); return cut;
  }

  // ---------- Vật rắn: rơi, nảy, lăn trên nền ----------
  const r = new V3(), v = new V3(), t = new V3(), J = new V3(), h = new V3(), qi = new Q4(), dq = new Q4();
  class Body {
    constructor(mesh, size, wheel, m) {
      this.mesh = mesh; this.m = m; this.v = new V3(); this.w = new V3(); this.p = mesh.position; this.q = mesh.quaternion; this.pts = []; this.hit = 0; this.wheel = wheel;
      const { x, y, z } = size, q = [x, y, z].sort((a, b) => a - b); this.thin = !wheel && q[0] < q[1] * .9 ? new V3(+(x === q[0]), +(x !== q[0] && y === q[0]), +(x !== q[0] && y !== q[0])) : null; if (wheel) { const R = (y + z) / 4; for (let i = 0; i < 16; i++) for (const s of [-.5, .5]) this.pts.push(new V3(s * x, Math.cos(i * Math.PI / 8) * R, Math.sin(i * Math.PI / 8) * R)); const a = m * R * R * .75, b = m * (R * R * .4 + x * x / 12); this.I = new V3(1 / a, 1 / b, 1 / b); }
      else { for (let i = 0; i < 8; i++) this.pts.push(new V3((i & 1 ? .5 : -.5) * x, (i & 2 ? .5 : -.5) * y, (i & 4 ? .5 : -.5) * z)); const f = (a, b) => 12 / (m * (a * a + b * b + .01)); this.I = new V3(f(y, z), f(x, z), f(x, y)); }
    }
    inv(a) { return a.applyQuaternion(qi.copy(this.q).invert()).multiply(this.I).applyQuaternion(this.q); }
    push(j, at) { this.v.addScaledVector(j, 1 / this.m); this.w.add(this.inv(h.crossVectors(at, j))); }
    k(at, n) { const c = this.inv(h.crossVectors(at, n)); return 1 / this.m + c.cross(at).dot(n); }
    step(d, ground) {
      this.v.y -= 13 * d; this.p.addScaledVector(this.v, d); const w = this.w.length(); if (w > 24) this.w.multiplyScalar(24 / w); if (w > 1e-4) this.q.premultiply(dq.setFromAxisAngle(t.copy(this.w).normalize(), Math.min(w, 24) * d)).normalize();
      let deep = 0, touch = false; for (const l of this.pts) {
        r.copy(l).applyQuaternion(this.q); const g = ground(this.p.z + r.z), pen = g - this.p.y - r.y; if (pen <= 0 || pen > .35) continue; touch = true; deep = Math.max(deep, pen);
        v.crossVectors(this.w, r).add(this.v); if (v.y >= 0) continue; const vn = -v.y; if (vn > this.hit) this.hit = vn;
        t.set(0, 1, 0); const jn = (1 + (vn > 1 ? .28 : 0)) * vn / this.k(r, t); this.push(J.set(0, jn, 0), r);
        v.crossVectors(this.w, r).add(this.v); v.y = 0; const s = v.length(); if (s < 1e-4) continue; t.copy(v).multiplyScalar(1 / s); const jt = Math.min(.55 * jn, s / this.k(r, t)); this.push(J.copy(t).multiplyScalar(-jt), r);
      }
      if (touch && this.thin) { t.copy(this.thin).applyQuaternion(this.q); if (t.y < 0) t.negate(); if (t.y < .96) { h.set(-t.z, 0, t.x); const n = h.length(); if (n < .05) h.set(1, 0, 0); else h.multiplyScalar(1 / n); this.w.addScaledVector(h, 45 * d); } }
      if (deep) this.p.y += deep * .5; const z = touch ? (this.wheel ? .35 : 2.2) : .05; this.v.x *= 1 - z * d * .5; this.v.z *= 1 - z * d * .5; this.w.multiplyScalar(1 - z * d); return touch;
    }
  }

  let wrecks = [], woodM, woodG; const rr = k => (Math.random() - .5) * k;
  const goTai = []; // ảnh vân gỗ đang tải
  function warm(src, tex) { if (src) slice(src); if (!woodM) { const L = (n, c) => { let x; goTai.push(new Promise(ok => { x = new THREE.TextureLoader().load(tex(n), () => ok(x), undefined, () => ok(null)); })); if (c) x.colorSpace = THREE.SRGBColorSpace; return x; }; woodM = new THREE.MeshStandardMaterial({ map: L('col', 1), normalMap: L('nor'), roughness: .85 }); woodM.color.setRGB(1.1, 2.6, 2.9); /* ảnh gỗ gốc ngả đỏ, kéo về nâu để vụn không lẫn màu phe đỏ */ woodG = new THREE.BoxGeometry(1, 1, 1, 6, 1, 1); const p = woodG.attributes.position; for (let i = 0; i < p.count; i++) { const e = Math.abs(p.getX(i)); if (e > .3) { const k = (e - .3) / .2; p.setX(i, p.getX(i) + Math.sign(p.getX(i)) * .14 * Math.sin(p.getZ(i) * 9 + p.getY(i) * 5) * k); p.setY(i, p.getY(i) * (1 - .5 * k)); } } woodG.computeVertexNormals(); } }
  // Vỡ xe: các bộ phận bật ra theo hướng bị đánh, kèm ván gỗ gãy
  // Dựng sẵn kiểu vẽ của mảnh vỡ (thường và lúc mờ dần) để lúc vỡ không khựng; giữ lại vật liệu thì card đồ họa mới không bỏ đi
  function prep(src, base, gun, lite, tex) {
    warm(gun ? null : src, tex); const grp = new THREE.Group(), add = (g, b, fade) => { const m = b.clone(); if (b !== woodM) { m.onBeforeCompile = b.onBeforeCompile; m.customProgramCacheKey = b.customProgramCacheKey; m.side = THREE.DoubleSide; } if (fade) { m.transparent = true; m.opacity = .5; } const e = new THREE.Mesh(g, m); e.castShadow = e.receiveShadow = !lite; e.frustumCulled = false; e.scale.setScalar(.01); grp.add(e); };
    for (const f of [false, true]) { add(slice(src, gun)[0].g, base, f); add(woodG, woodM, f); } return grp;
  }
  function smash(cart, src, base, scene, { dx, dz, power = 1, lite, tex, ground, onHit, gun, at }) {
    cart.g.updateWorldMatrix(true, false); const P = new V3(), Q = new Q4(), S = new V3(); cart.g.matrixWorld.decompose(P, Q, S); const grp = new THREE.Group(), list = [], m = base.clone(); m.onBeforeCompile = base.onBeforeCompile; m.customProgramCacheKey = base.customProgramCacheKey; m.side = THREE.DoubleSide;
    if (!gun) warm(src, tex);
    const wm = woodM.clone(), kick = (b, o) => { b.v.set(dx * (1.6 + Math.random() * 1.6) + o.x * 2.6, 1.6 + Math.random() * 2.2, dz * (1.6 + Math.random() * 1.6) + o.z * 2.6).multiplyScalar(power); b.w.set(rr(9), rr(9), rr(9)); };
    const add = (mesh, size, wheel, mass) => { mesh.castShadow = !lite; mesh.receiveShadow = !lite; mesh.frustumCulled = false; grp.add(mesh); const b = new Body(mesh, size, wheel, mass); kick(b, mesh.position.clone().sub(P)); list.push(b); return b; };
    for (const c of slice(src, gun)) { const e = new THREE.Mesh(c.g, m); e.position.copy(c.c).multiply(S).applyQuaternion(Q).add(P); e.quaternion.copy(Q); e.scale.copy(S); const b = add(e, c.s.clone().multiply(S), c.wheel, c.k === 'nong' ? 7 : c.wheel ? 1 : 1.5); if (c.k === 'nong') { b.v.multiplyScalar(.6); b.w.multiplyScalar(.3); }
      // bánh xe văng thẳng đứng rồi tự lăn đi
      if (c.wheel) { const f = new V3(0, 0, 1).applyQuaternion(Q), side = new V3(Math.sign(c.c.x), 0, 0).applyQuaternion(Q), s = (f.x * dx + f.z * dz >= 0 ? 1 : -1) * (2.4 + Math.random() * 2.2) * power; b.v.copy(f).multiplyScalar(s).addScaledVector(side, .5 + Math.random() * .7); b.v.y = 1 + Math.random() * 1.6; b.w.set(1, 0, 0).applyQuaternion(Q).multiplyScalar(s / (c.s.y * S.y / 2)); b.w.addScaledVector(f, rr(1.2)); } }
    for (let i = 0; i < (lite ? 6 : 18); i++) { const e = new THREE.Mesh(woodG, wm), s = new V3(.25 + Math.random() * .5, .03 + Math.random() * .02, .05 + Math.random() * .08); e.scale.copy(s); { const o = at || P; e.position.set(o.x + rr(1), o.y + (at ? 0 : .4) + Math.random() * .7, o.z + rr(1)); } e.quaternion.setFromEuler(new THREE.Euler(rr(6), rr(6), rr(6))); const b = add(e, s, false, .3); b.v.multiplyScalar(1.25); }
    scene.add(grp); wrecks.push({ grp, list, mats: [m, wm], t: 0, acc: 0, ground, onHit, scene });
  }
  function step(d) {
    for (const w of wrecks) {
      w.t += d; w.acc = Math.min(w.acc + d, .1); while (w.acc >= 1 / 150) { w.acc -= 1 / 150; for (const b of w.list) b.step(1 / 150, w.ground); }
      for (const b of w.list) { if (b.hit > 1.6) w.onHit(b.p, b.hit, b.wheel); b.hit = 0; }
      const k = clamp((3.6 - w.t) / .7, 0, 1); if (k < 1) for (const m of w.mats) { if (!m.transparent) { m.transparent = true; m.needsUpdate = true; } m.opacity = k; }
      if (w.t > 2.9) for (const b of w.list) b.mesh.castShadow = false; if (w.t > 3.6) kill(w);
    }
    wrecks = wrecks.filter(w => !w.dead);
  }
  const kill = w => { w.dead = true; w.scene.remove(w.grp); w.mats.forEach(m => m.dispose()); };
  const clear = () => { wrecks.forEach(kill); wrecks = []; };

  // ---------- Xe đang dùng: bánh, nhún, dây cương ----------
  const N = 12, M = 5; function rope(mat) { // ống mảnh, tính lại hình mỗi khung
    const g = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * M * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((N + 1) * M * 3), 3));
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M; ix.push(a, a + M, b, b, a + M, b + M); } g.setIndex(ix); const e = new THREE.Mesh(g, mat); e.frustumCulled = false; return e;
  }
  const leather = new THREE.MeshStandardMaterial({ color: 0x3a2012, roughness: .7, side: THREE.DoubleSide }), A = new V3(), B = new V3(), C = new V3();
  // Càng cũ là một thanh nằm dưới bụng ngựa: bỏ khỏi xe đang dùng, thay bằng hai càng ôm hai bên thân và đai ngực
  const noPole = new Map(); function trim(m, min) {
    if (tagged(m)) return;
    if (!noPole.has(m.geometry)) { const g = m.geometry, ix = g.index, N = ix ? ix.count : g.attributes.position.count, id = i => ix ? ix.getX(i) : i, si = g.attributes.skinIndex, bones = m.isSkinnedMesh ? m.skeleton.bones.map(b => b.name) : [], keep = [], a = new V3(); for (let i = 0; i < N; i += 3) { let z = 0, w = false; for (let j = 0; j < 3; j++) { const v = id(i + j); m.getVertexPosition(v, a); a.applyMatrix4(m.matrixWorld).applyMatrix4(min); z += a.z / 3; if (si && /^w[FB]$/.test(bones[si.getX(v)])) w = true; } if (w || z < .03) keep.push(id(i), id(i + 1), id(i + 2)); } const n = new THREE.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); n.setIndex(keep); n.boundingSphere = g.boundingSphere; n.boundingBox = g.boundingBox; noPole.set(g, n); }
    m.geometry = noPole.get(m.geometry);
  }
  const shaftG = new THREE.CylinderGeometry(.026, .036, 1, 8).rotateX(Math.PI / 2), D = new V3();
  function setup(o, lite) {
    const [cart, horse, man] = o.actors, find = (a, n) => a.obj.getObjectByName(n); cart.acts = {}; const c = o.cart = { cart, horse, man, c0: cart.g.position.clone(), h0: horse.g.position.clone(), m0: man.g.position.clone(), wF: find(cart, 'wF'), wB: find(cart, 'wB'), hand: find(man, 'handL'), head: find(horse, 'head'), last: null, sp: 0, run: 0, pitch: 0, vp: 0, roll: 0, vr: 0, up: 0, vu: 0, yaw: 0, hy: 0, cy: 0, slack: 1, loose: false };
    cart.g.updateWorldMatrix(true, false); cart.g.updateMatrixWorld(true); { const inv = cart.g.matrixWorld.clone().invert(), l = []; cart.obj.traverse(e => { if (e.isMesh) l.push(e); }); l.forEach(e => trim(e, inv)); }
    c.one = find(cart, 'banh'); c.ax = c.one ? .98 : .65; c.neck = find(horse, 'neck') || find(horse, 'neck_01'); c.mom = find(horse, 'mouth_socket'); c.shafts = (c.one ? [] : [-1, 1]).map(() => { const e = new THREE.Mesh(shaftG, woodM); e.castShadow = !lite; e.frustumCulled = false; o.body.add(e); return e; }); c.strap = rope(leather); if (!c.one) o.body.add(c.strap);
    c.reins = [-1, 1].map(s => { const e = rope(leather); e.castShadow = !lite; o.body.add(e); return e; });
  }
  function drive(o, d, big, wade) {
    const c = o.cart; if (!c || c.loose || d <= 0) return; const p = o.root.position, yaw = o.body.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw); if (!c.last) { c.last = p.clone(); c.yaw = yaw; }
    let go = (p.x - c.last.x) * fx + (p.z - c.last.z) * fz; const jump = Math.abs(go) > 3; if (jump) go = 0; let dy = yaw - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.yaw = yaw; c.last.copy(p);
    const sp = go / d, acc = clamp((sp - c.sp) / d, -60, 60); c.sp += (sp - c.sp) * Math.min(1, d * 14); c.run += go; const s = Math.abs(c.sp);
    if (c.one) c.one.rotation.x += go / (.6 * big); else { c.wF.rotation.x += go / (.15 * 1.32 * big); c.wB.rotation.x += go / (.21 * 1.32 * big); }
    // lò xo: tăng tốc thì chúi sau, phanh hoặc húc thì chúi trước, vào cua thì nghiêng, mặt đá làm nảy
    const n = Math.min(1, s / 8), bump = Math.sin(c.run * 5.1) * Math.sin(c.run * 2.3 + 1), side = Math.sin(c.run * 3.7 + 2) * Math.sin(c.run * 1.9), K = Math.ceil(d / .008), e = d / K;
    for (let i = 0; i < K; i++) { c.vp += ((-acc * .006 + bump * .05 * n - c.pitch) * 190 - c.vp * 11) * e; c.pitch += c.vp * e; c.vr += ((clamp(dy / d, -8, 8) * .022 + side * .055 * n - c.roll) * 170 - c.vr * 10) * e; c.roll += c.vr * e; c.vu += ((Math.max(0, bump) * .05 * n - c.up) * 260 - c.vu * 13) * e; c.up += c.vu * e; }
    { const a = c.one ? .035 : .2, b = c.one ? .03 : .16; c.pitch = clamp(c.pitch, -a, a); c.roll = clamp(c.roll, -b, b); } // càng liền ách trên vai ngựa nên chỉ nhún nhẹ
    c.up = clamp(c.up, -.02, .12);
    // lên xuống bờ sông: ngựa và xe đứng trên nền ở đúng chỗ của mình
    const base = wade(p.z), gy = z => (wade(p.z + z * big * fz) - base) / big, yF = gy(c.c0.z - .32), yB = gy(c.c0.z - .98), f = jump ? 1 : 1 - Math.exp(-d * 16); c.hy += (gy(c.h0.z) - c.hy) * f; c.cy += ((yF + yB) / 2 - c.cy) * f; c.tilt = (c.tilt || 0) + (clamp(Math.atan2(yB - yF, .66), -.5, .5) - (c.tilt || 0)) * f;
    const th = c.pitch + c.tilt, g = c.cart.g, m = c.man.g; g.rotation.set(th, 0, c.roll); g.position.set(c.c0.x, c.c0.y + c.cy + c.up - c.ax * Math.sin(th), c.c0.z); c.horse.g.position.y = c.h0.y + c.hy;
    m.position.set(c.m0.x - .3 * Math.sin(c.roll), c.m0.y + c.cy + c.up * .8, c.m0.z + .3 * Math.sin(th)); m.rotation.set(-c.pitch * .8 + .1 * n, 0, -c.roll * .7);
    // càng nối đầu xe với ngực ngựa, ngựa chồm lên thì càng nâng theo
    if (o.body.visible) { c.neck.getWorldPosition(D); o.body.worldToLocal(D); D.y -= .3; D.z -= .06; c.shafts.forEach((e, i) => { const sg = i ? 1 : -1; A.set(sg * .27, g.position.y + .4, -.5); B.set(sg * .31, D.y, D.z); e.position.lerpVectors(A, B, .5); e.scale.set(1, 1, A.distanceTo(B) + .1); C.subVectors(B, A).normalize(); e.quaternion.setFromUnitVectors(h.set(0, 0, 1), C); });
      const ps = c.strap.geometry.attributes.position, nn = c.strap.geometry.attributes.normal; for (let k = 0; k <= N; k++) { const a = Math.PI * k / N, x = -Math.cos(a) * .31, z = D.z + Math.sin(a) * .24; for (let j = 0; j < M; j++) { const q = j / M * 2 * Math.PI, r0 = Math.cos(q), y = Math.sin(q); ps.setXYZ(k * M + j, x - Math.cos(a) * r0 * .012, D.y + y * .035, z + Math.sin(a) * r0 * .012); nn.setXYZ(k * M + j, -Math.cos(a) * r0, y, Math.sin(a) * r0); } } ps.needsUpdate = nn.needsUpdate = true; }
    // dây cương: chùng khi đứng, căng khi chạy
    c.slack += ((s > 1 ? .12 : .8) - c.slack) * Math.min(1, d * 5); const W = o.body; if (!W.visible) return; c.hand.getWorldPosition(A); W.worldToLocal(A);
    c.reins.forEach((e, i) => {
      const sg = i ? 1 : -1; if (c.mom) { c.mom.getWorldPosition(B); W.worldToLocal(B); B.x += sg * .07; } else { B.set(sg * .075, .287, .036); c.head.localToWorld(B); W.worldToLocal(B); } const ps = e.geometry.attributes.position, nn = e.geometry.attributes.normal, sag = c.slack * .3 + .02 * n * Math.sin(c.run * 6 + i);
      for (let k = 0; k <= N; k++) { const u = k / N; C.lerpVectors(A, B, u); C.y -= sag * 4 * u * (1 - u); C.x += sg * .2 * Math.sin(Math.PI * u); for (let j = 0; j < M; j++) { const a = j / M * 2 * Math.PI, x = Math.cos(a), y = Math.sin(a); ps.setXYZ(k * M + j, C.x + x * .013, C.y + y * .013, C.z); nn.setXYZ(k * M + j, x, y, 0); } } ps.needsUpdate = nn.needsUpdate = true;
    });
  }
  // ---------- Pháo đang dùng: bánh lăn theo quãng đường, kể cả lúc giật lùi sau khi bắn; lên xuống bờ thì nghiêng theo nền ----------
  const noWheel = new Map(), W1 = new V3();
  function setupGun(o, src, lite) {
    const [gun, man] = o.actors, c = o.gun = { gun, man, c0: gun.g.position.clone(), m0: man.g.position.clone(), wheels: [], last: null, cy: 0, my: 0, tilt: 0, loose: false }; gun.g.updateWorldMatrix(true, false); gun.g.updateMatrixWorld(true); const inv = gun.g.matrixWorld.clone().invert(), l = []; gun.obj.traverse(e => { if (e.isMesh) l.push(e); });
    { const b = gun.obj.getObjectByName('banh'); if (b) { c.wheels.push({ e: b, r: .40 }); return; } }
    let mat, bone = null; for (const m of l) { mat = m.material; if (m.isSkinnedMesh) bone = m.skeleton.bones[0];
      if (!noWheel.has(m.geometry)) { const g = m.geometry, ix = g.index, N = ix ? ix.count : g.attributes.position.count, id = i => ix ? ix.getX(i) : i, keep = [], a = new V3(); for (let i = 0; i < N; i += 3) { let x = 0, y = 0; for (let j = 0; j < 3; j++) { m.getVertexPosition(id(i + j), a); a.applyMatrix4(m.matrixWorld).applyMatrix4(inv); x += a.x / 3; y += a.y / 3; } if (!(Math.abs(x) > .355 && y < .42)) keep.push(id(i), id(i + 1), id(i + 2)); } const n = new THREE.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); n.setIndex(keep); n.boundingSphere = g.boundingSphere; n.boundingBox = g.boundingBox; noWheel.set(g, n); }
      m.geometry = noWheel.get(m.geometry); }
    for (const p of slice(src, true)) if (p.wheel) { const e = new THREE.Mesh(p.g, mat); e.position.copy(p.c); e.castShadow = !lite; e.receiveShadow = !lite; e.frustumCulled = false; gun.g.add(e); e.updateWorldMatrix(true, false); const spin = new THREE.Group(); gun.g.add(spin); spin.position.copy(p.c); spin.updateWorldMatrix(true, false); spin.attach(e); if (bone) bone.attach(spin); c.wheels.push({ e, r: p.s.y / 2 }); }
  }
  function driveGun(o, d, big, wade) {
    const c = o.gun; if (!c || c.loose || d <= 0) return; const p = o.root.position, yaw = o.body.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw), k = c.gun.g.scale.y * big;
    c.wheels[0].e.getWorldPosition(W1); if (c.last) { const go = (W1.x - c.last.x) * fx + (W1.z - c.last.z) * fz; if (Math.abs(go) < 1.5) for (const w of c.wheels) w.e.rotation.x += go / (w.r * k); } else c.last = new V3(); c.last.copy(W1);
    const base = wade(p.z), gy = z => (wade(p.z + z * big * fz) - base) / big, s = c.gun.g.scale.y, yF = gy(c.c0.z + .2 * s), yB = gy(c.c0.z - .7 * s), f = 1 - Math.exp(-d * 16); c.tilt += (clamp(Math.atan2(yB - yF, .9 * s), -.5, .5) - c.tilt) * f; c.cy += ((yF + yB) / 2 - c.cy) * f; c.my += (gy(c.m0.z) - c.my) * f;
    c.gun.g.rotation.x = c.tilt; c.gun.g.position.y = c.c0.y + c.cy - .25 * s * Math.sin(c.tilt); c.man.g.position.y = c.m0.y + c.my;
  }
  function releaseGun(o) { const c = o.gun; c.loose = true; c.gun.g.visible = false; return c; }
  // ---------- Voi: tháp gỗ lắc theo đà, bước chân khớp quãng đường ----------
  const noTower = new Map(), W2 = new V3();
  // Đệm yên da dưới tháp: mẫu gốc không có da lưng ở chỗ này, tháp rơi ra là thấy lỗ
  const padG = new THREE.BoxGeometry(.57, .14, .7, 14, 2, 14); { const q = padG.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i) / .285, z = q.getZ(i) / .35; q.setXYZ(i, q.getX(i) * (1 - .1 * z ** 4), q.getY(i) - .05 * x * x - .05 * x ** 6 - .02 * z * z - .05 * z ** 6 + .006 * Math.sin(z * 14), q.getZ(i) * (1 - .1 * x ** 4)); } padG.computeVertexNormals(); }
  const padM = new THREE.MeshStandardMaterial({ color: 0x8a5530, roughness: .8 });
  function setupVoi(o, src, lite) {
    const a = o.actors[0], l = []; a.g.updateWorldMatrix(true, false); a.g.updateMatrixWorld(true); /* phải là updateMatrixWorld: chỉ hàm này làm mới toạ độ da của SkinnedMesh */ const inv = a.g.matrixWorld.clone().invert(); a.obj.traverse(e => { if (e.isMesh) l.push(e); }); let mat, own = false; for (const m of l) {
      if (tagged(m)) { if (partOf(m, 0)) { mat = m.material; own = true; m.visible = false; } continue; } mat = m.material;
      if (!noTower.has(m.geometry)) { const g = m.geometry, ix = g.index, N = ix ? ix.count : g.attributes.position.count, id = i => ix ? ix.getX(i) : i, keep = [], c = new V3(); for (let i = 0; i < N; i += 3) { let x = 0, y = 0, z = 0; for (let j = 0; j < 3; j++) { m.getVertexPosition(id(i + j), c); c.applyMatrix4(m.matrixWorld).applyMatrix4(inv); x += c.x / 3; y += c.y / 3; z += c.z / 3; } if (!inTower(x, y, z)) keep.push(id(i), id(i + 1), id(i + 2)); } const n = new THREE.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); n.setIndex(keep); n.boundingSphere = g.boundingSphere; n.boundingBox = g.boundingBox; noTower.set(g, n); }
      m.geometry = noTower.get(m.geometry); }
    const box = new THREE.Group(), frame = new THREE.Object3D(), sway = new THREE.Group(); box.position.set(0, 1.36, -.31); a.g.add(box, frame); box.add(sway); box.updateWorldMatrix(true, true); frame.updateWorldMatrix(true, false); sway.attach(frame);
    for (const p of slice(src, 'voi')) { const e = new THREE.Mesh(p.g, mat); e.position.copy(p.c); e.castShadow = !lite; e.receiveShadow = !lite; e.frustumCulled = false; frame.add(e); }
    const pad = new THREE.Mesh(padG, padM); pad.position.set(0, 1.29, -.31); pad.receiveShadow = !lite; pad.frustumCulled = false; a.g.add(pad); pad.updateWorldMatrix(true, false);
    pad.visible = !own; a.obj.getObjectByName('body').attach(box); a.obj.getObjectByName('body').attach(pad); o.tower = { a, mat, pad, box, sway, frame, last: null, v: 0, ax: 0, vx: 0, az: 0, vz: 0, yaw: 0, loose: false };
  }
  function driveVoi(o, d, big) {
    const c = o.tower; if (!c || c.loose || d <= 0) return; const p = o.root.position, yaw = o.body.rotation.y; if (!c.last) { c.last = p.clone(); c.yaw = yaw; }
    const dx = p.x - c.last.x, dz = p.z - c.last.z; let v = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d, turn = Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw)) / d; if (Math.hypot(dx, dz) > 1.5) v = c.v; c.last.copy(p); c.yaw = yaw;
    const acc = clamp((v - c.v) / d, -40, 40), t = c.a.cur, n = t && t.getClip().name, h = Math.min(d, 1 / 30); c.v += (v - c.v) * (1 - Math.exp(-d * 14));
    if (o.moving && (n === 'run' || n === 'walk') && Math.abs(v) > .3) t.timeScale = clamp(Math.abs(v) * t.getClip().duration / ((n === 'run' ? 1.4 : 1.0) * c.a.g.scale.y * big), .5, 2.3);
    c.vx += (-acc * .5 - c.ax * 130 - c.vx * 7) * h; c.ax = clamp(c.ax + c.vx * h, -.13, .13); c.vz += (clamp(turn, -5, 5) * 1.6 + (o.moving ? Math.sin((t ? t.time / t.getClip().duration : 0) * 2 * Math.PI) * 5 : 0) - c.az * 130 - c.vz * 7) * h; c.az = clamp(c.az + c.vz * h, -.1, .1);
    c.sway.rotation.set(c.ax, 0, c.az);
  }
  function releaseVoi(o) { const c = o.tower; c.loose = true; c.box.updateWorldMatrix(true, true); c.box.visible = false; c.pad.visible = true; return { base: c.mat, g: c.frame, at: c.sway.getWorldPosition(new V3()) }; }
  // ---------- Mã: cương nối tay kỵ sĩ với đầu ngựa, người nhún và ngả theo ngựa, nhịp phi khớp quãng đường ----------
  const F = new V3(), BQ = new Q4(), LQ = new Q4(), HQ = new Q4();
  function setupMa(o, lite) {
    const [horse, man] = o.actors, bone = horse.obj.getObjectByName('body'), hips = man.obj.getObjectByName('hips'), pivot = new THREE.Group(); o.body.updateWorldMatrix(true, false); o.body.updateMatrixWorld(true);
    o.body.add(pivot); hips.getWorldPosition(pivot.position); o.body.worldToLocal(pivot.position); pivot.updateWorldMatrix(true, false); bone.attach(pivot); pivot.attach(man.g);
    const fwd = new V3(0, 0, 1).applyQuaternion(o.body.getWorldQuaternion(new Q4())).applyQuaternion(bone.getWorldQuaternion(new Q4()).invert());
    const reins = [-1, 1].map(() => { const e = rope(leather); e.castShadow = !lite; o.body.add(e); return e; });
    o.ride = { horse, man, bone, pivot, fwd, q0: pivot.quaternion.clone(), p0: pivot.position.clone(), reins, hips, hand: man.obj.getObjectByName('handL'), head: horse.obj.getObjectByName('head'), mom: horse.obj.getObjectByName('mouth_socket'), legs: ['thighL', 'thighR'].map(n => ({ b: man.obj.getObjectByName(n), goc: new Q4(), dat: null })).filter(l => l.b), ao: ['capeU', 'capeL'].map(n => ({ b: man.obj.getObjectByName(n), goc: new Q4(), dat: null })).filter(l => l.b), bay: 0, last: null, yaw: 0, v: 0, ax: 0, vx: 0, az: 0, vz: 0, run: 0, slack: .6, loose: false };
  }
  function driveMa(o, d, big) {
    const c = o.ride; if (!c || c.loose || d <= 0) return; const p = o.root.position, yaw = o.body.rotation.y; if (!c.last) { c.last = p.clone(); c.yaw = yaw; }
    const dx = p.x - c.last.x, dz = p.z - c.last.z; let v = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d; const turn = Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw)) / d; if (Math.hypot(dx, dz) > 1.5) v = c.v; c.last.copy(p); c.yaw = yaw;
    const acc = clamp((v - c.v) / d, -40, 40), t = c.horse.cur, n = t && t.getClip().name, gait = o.moving && (n === 'run' || n === 'walk'); c.v += (v - c.v) * (1 - Math.exp(-d * 14)); c.run += Math.abs(v) * d;
    if (gait && Math.abs(v) > .3) t.timeScale = clamp(Math.abs(v) * t.getClip().duration / ((n === 'run' ? 2.4 : 1.3) * c.horse.g.scale.y * big), .5, 2.1);
    // ngựa chồm thì người gập về trước giữ thăng bằng; tăng tốc ngả sau, phanh chúi trước
    c.bone.getWorldQuaternion(BQ); F.copy(c.fwd).applyQuaternion(BQ); const rear = Math.asin(clamp(F.y, -1, 1)), ph = gait ? t.time / t.getClip().duration * 2 * Math.PI : 0, K = Math.ceil(d / .01), h = d / K, go = gait ? (n === 'run' ? 1 : .35) : 0;
    for (let i = 0; i < K; i++) { c.vx += ((clamp(rear * .6, -.3, .4) - acc * .006 + go * (.1 + .07 * Math.sin(ph)) - c.ax) * 150 - c.vx * 13) * h; c.ax += c.vx * h; c.vz += ((clamp(turn, -6, 6) * .025 - c.az) * 150 - c.vz * 13) * h; c.az += c.vz * h; }
    c.ax = clamp(c.ax, -.3, .5); c.az = clamp(c.az, -.2, .2); c.pivot.quaternion.copy(c.q0).multiply(dq.setFromAxisAngle(F.set(1, 0, 0), c.ax)).multiply(dq.setFromAxisAngle(F.set(0, 0, 1), c.az));
    c.pivot.position.copy(c.p0).addScaledVector(F.set(0, 1, 0).applyQuaternion(c.q0), go * .035 * (1 + Math.sin(ph + 1)) / 2);
    // tâm xoay đặt lúc dựng quân không trùng hông ở thế ngồi: bù vị trí để hông không rời mặt yên khi nghiêng
    c.pivot.updateWorldMatrix(true, false); c.hips.updateWorldMatrix(true, false); c.hips.getWorldPosition(A); c.pivot.worldToLocal(A).multiply(c.pivot.scale);
    c.pivot.position.add(B.copy(A).applyQuaternion(c.q0)).sub(B.copy(A).applyQuaternion(c.pivot.quaternion));
    // chỉ thân trên nghiêng: xoay ngược hai đùi để bàn chân ở yên trong bàn đạp. Mixer không ghi lại xương khi giá trị không đổi nên phải nhớ góc gốc
    LQ.copy(c.q0).invert().multiply(c.pivot.quaternion).invert(); c.pivot.getWorldQuaternion(BQ).invert();
    for (const l of c.legs) {
      if (!l.dat || !l.b.quaternion.equals(l.dat)) l.goc.copy(l.b.quaternion);
      l.b.parent.getWorldQuaternion(HQ).premultiply(BQ); dq.copy(HQ).invert().multiply(LQ).multiply(HQ);
      l.b.quaternion.copy(dq.multiply(l.goc)); l.dat = (l.dat || new Q4()).copy(l.b.quaternion);
    }
    // áo choàng bay theo tốc độ, đứng yên thì nằm trên lưng ngựa
    c.bay += (clamp(Math.abs(c.v) / 5, 0, 1) - c.bay) * (1 - Math.exp(-d * 5)); c.man.obj.getWorldQuaternion(BQ);
    c.ao.forEach((l, i) => {
      if (!l.dat || !l.b.quaternion.equals(l.dat)) l.goc.copy(l.b.quaternion);
      F.set(1, 0, 0).applyQuaternion(BQ).applyQuaternion(l.b.parent.getWorldQuaternion(HQ).invert()); const g = Math.max(0, c.ax) * .5 + c.bay * (i ? .3 + .1 * Math.sin(c.run * 6 - 1.2) : .1 + .04 * Math.sin(c.run * 6));
      l.b.quaternion.copy(dq.setFromAxisAngle(F, g).multiply(l.goc)); l.dat = (l.dat || new Q4()).copy(l.b.quaternion);
    });
    const W = o.body; if (!W.visible) return; c.slack += ((Math.abs(c.v) > 1 || rear > .15 ? .15 : .6) - c.slack) * Math.min(1, d * 5); W.updateMatrixWorld(true); if (c.ao.length) { A.set(-GFX.NAM.x, GFX.NAM.y, -.01); c.hand.localToWorld(A); } else c.hand.getWorldPosition(A); W.worldToLocal(A); // võ tướng: dây đi từ giữa nắm tay
    c.reins.forEach((e, i) => { const sg = i ? 1 : -1; if (c.mom) { c.mom.getWorldPosition(B); W.worldToLocal(B); B.x += sg * .07; } else { B.set(sg * .075, .287, .036); c.head.localToWorld(B); W.worldToLocal(B); } const ps = e.geometry.attributes.position, nn = e.geometry.attributes.normal, sag = c.slack * .22 + .015 * go * Math.sin(c.run * 5 + i);
      for (let k = 0; k <= N; k++) { const u = k / N; C.lerpVectors(A, B, u); C.y -= sag * 4 * u * (1 - u); C.x += sg * .2 * Math.sin(Math.PI * u); for (let j = 0; j < M; j++) { const a = j / M * 2 * Math.PI, x = Math.cos(a), y = Math.sin(a); ps.setXYZ(k * M + j, C.x + x * .012, C.y + y * .012, C.z); nn.setXYZ(k * M + j, x, y, 0); } } ps.needsUpdate = nn.needsUpdate = true; });
  }
  function releaseMa(o) { const c = o.ride; c.loose = true; c.reins.forEach(e => e.visible = false); o.body.updateWorldMatrix(true, false); o.body.updateMatrixWorld(true); o.body.attach(c.man.g); return c; }
  function release(o) { const c = o.cart; c.loose = true; c.cart.g.visible = false; [...c.reins, ...c.shafts, c.strap].forEach(e => e.visible = false); c.man.g.rotation.set(0, 0, 0); return c; }
  window.XE = { slice, warm, go: () => Promise.all(goTai), prep, smash, step, clear, setup, drive, release, setupGun, driveGun, releaseGun, setupVoi, driveVoi, releaseVoi, setupMa, driveMa, releaseMa, count: () => wrecks.length };
})();
