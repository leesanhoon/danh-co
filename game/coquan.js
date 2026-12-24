/* Cơ quan cổ đại: chiến xa bung thành chiến binh gỗ đồng rồi gập lại.
   Mảnh vỏ cắt thẳng từ mẫu chiến xa (bánh, thành, càng); khung xương, bánh răng, mặt nạ dựng bằng code.
   Mỗi mảnh có hai chỗ đứng: chỗ lúc là xe (fold) và chỗ gắn vào khớp lúc là chiến binh (home).
   Hệ toạ độ: mặt quay về +z, tay phải ở -x, đơn vị của "body" trong gfx.js. */
(function () {
  'use strict';
  const V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4, E3 = THREE.Euler, PI = Math.PI;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = x => x * x * (3 - 2 * x);
  const snap = x => { const c = 1.25, y = x - 1; return 1 + (c + 1) * y * y * y + c * y * y; }; // tới nơi hơi lố rồi khựng, như chốt vào khớp
  const XE = { k: 1.32, z: -.42 }; // cỡ và chỗ đặt chiến xa trong body, khớp makePiece ở gfx.js

  // ---------- Hình khối ----------
  const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new M4().compose(new V3(x, y, z), new Q4().setFromEuler(new E3(rx, ry, rz)), new V3(1, 1, 1)));
  // Khối vát cạnh; w0/w1: bề ngang đáy và đỉnh
  function box(w, h, d, b = .02, w1 = w) {
    const s = new THREE.Shape(), a = w / 2 - b, c = w1 / 2 - b, y = h / 2 - b; s.moveTo(-a, -y); s.lineTo(a, -y); s.lineTo(c, y); s.lineTo(-c, y); s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 1, steps: 1 }).translate(0, 0, -d / 2 + b);
  }
  const cyl = (r, h, n = 18, r1 = r) => new THREE.CylinderGeometry(r1, r, h, n);
  const ring = (r, t, n = 24) => new THREE.TorusGeometry(r, t, 8, n);
  function gear(r, n, th, hole = .35) {
    const s = new THREE.Shape(), q = r * .82; for (let i = 0; i < n; i++) for (const [o, k] of [[0, q], [.18, r], [.5, r], [.68, q]]) { const a = (i + o) / n * 2 * PI; s[i || o ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); } s.closePath();
    const h = new THREE.Path(); h.absarc(0, 0, r * hole, 0, 2 * PI, true); s.holes.push(h); for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI, p = new THREE.Path(); p.absarc(Math.cos(a) * r * .58, Math.sin(a) * r * .58, r * .13, 0, 2 * PI, true); s.holes.push(p); }
    return new THREE.ExtrudeGeometry(s, { depth: th, bevelThickness: th * .15, bevelSize: th * .15, bevelSegments: 1, curveSegments: 10 }).translate(0, 0, -th / 2);
  }
  function plate(pts, d, b = .015) { const s = new THREE.Shape(); pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1])); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -d / 2); }
  function merge(list) {
    const g = list.map(x => x.index ? x.toNonIndexed() : x), n = g.reduce((s, x) => s + x.attributes.position.count, 0), out = new THREE.BufferGeometry();
    for (const [k, w] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * w); let i = 0; for (const x of g) { a.set(x.attributes[k].array, i); i += x.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, w)); }
    return out;
  }

  // ---------- Cắt mẫu chiến xa thành từng mảnh theo chỗ ----------
  function slice(src) {
    const bag = {}, a = new V3(), n = new V3(), nm = new THREE.Matrix3(); src.scene.updateMatrixWorld(true);
    src.scene.traverse(o => {
      if (!o.isMesh) return; const g = o.geometry, ix = g.index, N = ix ? ix.count : g.attributes.position.count, si = g.attributes.skinIndex, id = i => ix ? ix.getX(i) : i, bones = o.isSkinnedMesh ? o.skeleton.bones.map(b => b.name) : []; nm.getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < N; i += 3) {
        const P = [], T = [], U = []; for (let j = 0; j < 3; j++) { const v = id(i + j); o.getVertexPosition(v, a); a.applyMatrix4(o.matrixWorld); P.push(a.x, a.y - src.min, a.z); n.fromBufferAttribute(g.attributes.normal, v).applyMatrix3(nm).normalize(); T.push(n.x, n.y, n.z); U.push(g.attributes.uv.getX(v), g.attributes.uv.getY(v)); }
        const x = (P[0] + P[3] + P[6]) / 3, y = (P[1] + P[4] + P[7]) / 3, z = (P[2] + P[5] + P[8]) / 3, b = si ? [0, 1, 2].map(j => bones[si.getX(id(i + j))]).find(n => n === 'wF' || n === 'wB') || '' : '';
        const k = b === 'wF' || b === 'wB' ? b + (x > 0 ? 'L' : 'R') : z > .02 ? 'pole' : z > -.13 ? 'front' : z < -.88 ? 'back' : y > .24 && Math.abs(x) > .13 ? (x > 0 ? 'sideL' : 'sideR') : 'floor';
        const B = bag[k] || (bag[k] = { p: [], n: [], u: [] }); B.p.push(...P); B.n.push(...T); B.u.push(...U);
      }
    });
    // Mảnh rời quá nhỏ (đường cắt để lại) gom riêng: chỉ hiện lúc còn là xe
    const vun = { p: [], n: [], u: [] }; for (const k of Object.keys(bag)) {
      const B = bag[k], n = B.p.length / 9, id = new Map(), up = [], find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, own = []; for (let t = 0; t < n; t++) { let f = -1; for (let j = 0; j < 3; j++) { const q = t * 9 + j * 3, key = B.p.slice(q, q + 3).map(v => Math.round(v * 400)).join(); let i = id.get(key); if (i === undefined) { i = up.length; up.push(i); id.set(key, i); } if (f < 0) f = find(i); else up[find(i)] = f; } own.push(f); }
      const cnt = {}; own.forEach((f, t) => { const g = own[t] = find(f); cnt[g] = (cnt[g] || 0) + 1; }); const top = Math.max(...Object.values(cnt)), keep = { p: [], n: [], u: [] };
      own.forEach((g, t) => { const D = cnt[g] > top * .12 ? keep : vun; for (let i = t * 9; i < t * 9 + 9; i++) { D.p.push(B.p[i]); D.n.push(B.n[i]); } for (let i = t * 6; i < t * 6 + 6; i++) D.u.push(B.u[i]); }); bag[k] = keep;
    }
    if (vun.p.length) bag.vun = vun;
    const out = {}; for (const k in bag) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(bag[k].p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(bag[k].n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(bag[k].u, 2)); g.computeBoundingBox(); const c = g.boundingBox.getCenter(new V3()), s = g.boundingBox.getSize(new V3()); g.translate(-c.x, -c.y, -c.z); out[k] = { g, c, s }; }
    return out;
  }

  // ---------- Vật liệu ----------
  let woodTex; function mats(side, lite, base, q) {
    if (!woodTex) { const L = new THREE.TextureLoader(), t = (n, s) => { const x = L.load('tex/dark_wood_' + n + '.webp' + q); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(1.1, 1.1); x.anisotropy = 8; if (s) x.colorSpace = THREE.SRGBColorSpace; return x; }; woodTex = { col: t('col', 1), nor: t('nor'), arm: t('arm') }; }
    const S = (o, g = 0) => { const m = new THREE.MeshStandardMaterial(o); m.envMapIntensity = 1.3; if (g) { m.emissive.set(o.color); m.emissiveIntensity = g; } return m; };
    const wood = S({ color: 0xffffff, map: woodTex.col, normalMap: woodTex.nor, roughnessMap: woodTex.arm, roughness: 1, metalness: 0 }); wood.color.setRGB(1.25, 1.2, 1.0); wood.emissive.set(0x24140a); wood.emissiveIntensity = .2;
    const brz = S({ color: 0xb87a34, metalness: .95, roughness: .36 }, .07), iron = S({ color: 0x4a4440, metalness: .9, roughness: .5 }, .06), gold = S({ color: 0xe2ac48, metalness: 1, roughness: .26 }, .08);
    const lac = S({ color: side > 0 ? 0xa3170e : 0x1d3d70, metalness: .25, roughness: .34 }, .1), steel = S({ color: 0xaab2bb, metalness: 1, roughness: .3 }, .03), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color() });
    // đồng cũ: chỗ xỉn chỗ bóng, kẽ hơi xanh gỉ
    if (!lite) for (const m of [brz, iron, gold]) { m.customProgramCacheKey = () => 'cqdong'; m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCQ=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCQ;\nfloat cqh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\nfloat cqn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(cqh(i),cqh(i+vec3(1,0,0)),f.x),mix(cqh(i+vec3(0,1,0)),cqh(i+vec3(1,1,0)),f.x),f.y),mix(mix(cqh(i+vec3(0,0,1)),cqh(i+vec3(1,0,1)),f.x),mix(cqh(i+vec3(0,1,1)),cqh(i+vec3(1,1,1)),f.x),f.y),f.z);}').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nfloat cq=cqn(vCQ*11.)*.6+cqn(vCQ*37.)*.4;roughnessFactor=clamp(roughnessFactor+(cq-.45)*.6,.14,1.);float gi=smoothstep(.6,.82,cq);diffuseColor.rgb=mix(diffuseColor.rgb*(.72+.5*cq),vec3(.10,.22,.17),gi*.5);metalnessFactor*=1.-gi*.55;'); }; }
    const shell = base.clone(); shell.onBeforeCompile = base.onBeforeCompile; shell.customProgramCacheKey = base.customProgramCacheKey; shell.side = THREE.DoubleSide;
    return { wood, brz, iron, gold, lac, steel, glow, shell, hot: new THREE.Color(...(side > 0 ? [5, 1.7, .3] : [.5, 3.6, 2.6])) };
  }

  // ---------- Khung khớp ----------
  const J = { pel: [null, 0, 1.5, 0], tor: ['pel', 0, .26, 0], head: ['tor', 0, 1.1, .06], shL: ['tor', .74, .84, 0], elL: ['shL', 0, -.56, 0], haL: ['elL', 0, -.58, 0], shR: ['tor', -.74, .84, 0], elR: ['shR', 0, -.56, 0], haR: ['elR', 0, -.58, 0], hiL: ['pel', .3, -.08, 0], knL: ['hiL', 0, -.66, 0], anL: ['knL', 0, -.62, 0], hiR: ['pel', -.3, -.08, 0], knR: ['hiR', 0, -.66, 0], anR: ['knR', 0, -.62, 0] }, JN = Object.keys(J), FOOT = .14;
  // Thế đứng: góc quay từng khớp [x, y, z]
  const POSE = {
    gap: { tor: [.9], head: [.5], shL: [-.9, 0, .1], elL: [-1.9], shR: [-.9, 0, -.1], elR: [-1.9], hiL: [-1.9], knL: [2.5], anL: [-.6], hiR: [-1.9], knR: [2.5], anR: [-.6] },
    dap: { tor: [.42], head: [-.3], shL: [-.5, 0, .75], elL: [-1.0], shR: [.35, 0, -.7], elR: [-.9], haR: [.5], hiL: [-1.15, 0, .16], knL: [1.5], anL: [-.35], hiR: [-.75, 0, -.2], knR: [1.45], anR: [-.7] },
    thu: { tor: [.08, .35], head: [0, -.3], shL: [-.85, 0, .3], elL: [-1.15, 0, 0], shR: [-.25, 0, -.35], elR: [-1.0], haR: [.25], hiL: [-.55, 0, .12], knL: [.7], anL: [-.15], hiR: [.12, 0, -.2], knR: [.5], anR: [-.62] },
    vung: { tor: [-.28, -.5], head: [.15, .4], shL: [-1.1, 0, .5], elL: [-.7], shR: [-2.75, 0, -.25], elR: [-.75], haR: [0], hiL: [-.75, 0, .1], knL: [.8], anL: [-.05], hiR: [.3, 0, -.16], knR: [.35], anR: [-.65] },
    bo: { tor: [.62, .42], head: [-.35, -.3], shL: [.3, 0, .7], elL: [-.8], shR: [-1.15, 0, .05], elR: [-.12], haR: [1.0], hiL: [-1.2, 0, .1], knL: [1.25], anL: [-.05], hiR: [.5, 0, -.14], knR: [.55], anR: [-1.05] },
    buocL: { tor: [.2, -.2], head: [-.1, .15], shL: [-.4, 0, .4], elL: [-1.1], shR: [-.6, 0, -.4], elR: [-1.1], haR: [.25], hiL: [-.95, 0, .1], knL: [.9], hiR: [.45, 0, -.12], knR: [.35], anR: [-.7] },
    buocR: { tor: [.2, .25], head: [-.1, -.2], shL: [-1.0, 0, .35], elL: [-1.1], shR: [-.1, 0, -.4], elR: [-1.1], haR: [.25], hiL: [.45, 0, .12], knL: [.35], anL: [-.7], hiR: [-.95, 0, -.1], knR: [.9] },
    thang: { tor: [-.1, -.15], head: [-.12, .15], shL: [-.35, 0, .35], elL: [-.8], shR: [-2.5, 0, -.3], elR: [-.3], haR: [1.25], hiL: [-.2, 0, .18], knL: [.25], anL: [-.05], hiR: [.05, 0, -.2], knR: [.2], anR: [-.25] },
  };

  function build(src, side, base, { lite = false, q = '' } = {}) {
    const root = new THREE.Group(), C = slice(src), m = mats(side, lite, base, q), parts = [], spin = [], O = new V3(0, .5, -.95);
    const mesh = (g, mt) => { const e = new THREE.Mesh(g, mt); e.castShadow = !lite && mt !== m.glow; e.receiveShadow = !lite; e.frustumCulled = false; return e; };
    const tr = (p, r, s) => ({ p: new V3(...p), q: new Q4().setFromEuler(new E3(...(r || [0, 0, 0]))), s });
    function part(j, home, fold, d, geo) { const g = new THREE.Group(); if (geo.isObject3D) g.add(geo); else for (const k in geo) g.add(mesh(merge(geo[k]), m[k])); g.matrixAutoUpdate = false; root.add(g); parts.push({ g, j, home, fold, d, arc: 0, t: 0 }); return g; }
    // Mảnh vỏ cắt từ xe: chỗ gập chính là chỗ của nó trên xe
    const shellP = (k, j, p, r, s, d, arc = .3, extra) => { const c = C[k]; if (!c) return null; const g = part(j, tr(p, r, s), tr([c.c.x * XE.k, c.c.y * XE.k, c.c.z * XE.k + XE.z], null, XE.k), d, mesh(c.g, m.shell)); const P = parts[parts.length - 1]; P.arc = arc; P.shell = k; if (extra) for (const q in extra) g.add(mesh(merge(extra[q]), m[q])); return g; };
    // Mảnh dựng bằng code: lúc gập nằm co trong thùng xe
    const inner = (j, p, r, f, d, geo) => part(j, tr(p, r, 1), tr([f[0], f[1], f[2]], f[3] || [PI / 2, 0, 0], .32), d, geo);
    const bolts = (list, r = .022) => list.map(([x, y, z, a]) => a ? at(cyl(r, .03, 8, r * .7), x, y, z, 0, 0, PI / 2) : at(cyl(r, .03, 8, r * .7), x, y, z, PI / 2));

    // Hông
    inner('pel', [0, 0, 0], 0, [0, .42, -.95], .1, { wood: [box(.5, .26, .36, .03)], brz: [at(box(.56, .07, .42, .015), 0, .12, 0), at(cyl(.15, .74, 20), 0, -.08, 0, 0, 0, PI / 2), ...bolts([[-.2, .02, .2], [.2, .02, .2], [0, .02, .2]])], iron: [at(cyl(.09, .82, 16), 0, -.08, 0, 0, 0, PI / 2)] });
    // Giáp váy: ba lá sơn mài trước, hai lá bên
    for (const [x, z, a, w] of [[0, .24, 0, .26], [-.27, .2, -.35, .22], [.27, .2, .35, .22]]) inner('pel', [x, -.2, z], [-.12, a, 0], [x, .3, -.7], .3, { lac: [box(w, .44, .03, .008, w * .86)], brz: [at(box(w + .03, .04, .045, .008), 0, .21, 0), at(box(w + .03, .035, .045, .008), 0, -.21, 0)], gold: bolts([[-w * .3, .1, .025], [w * .3, .1, .025], [0, -.1, .025]], .018) });
    // Eo: trục đồng và bánh răng quay
    inner('tor', [0, .0, 0], 0, [0, .5, -.9], .16, { iron: [cyl(.17, .26, 18)], brz: [at(ring(.18, .03), 0, .07, 0, PI / 2), at(ring(.18, .03), 0, -.06, 0, PI / 2)] });
    // Ngực: khung gỗ, nẹp đồng, lò lửa giữa ngực
    inner('tor', [0, .56, 0], 0, [0, .55, -1.0, [0, 0, 0]], .22, { wood: [box(.84, .78, .46, .04, 1.1)], brz: [at(box(1.16, .08, .52, .02), 0, .38, 0), at(box(.88, .08, .5, .02), 0, -.36, 0), at(box(.07, .78, .5, .015), -.4, 0, 0, 0, 0, .12), at(box(.07, .78, .5, .015), .4, 0, 0, 0, 0, -.12)], iron: [at(cyl(.12, 1.42, 18), 0, .28, 0, 0, 0, PI / 2)], gold: bolts([[-.46, .38, .28], [-.23, .38, .28], [0, .38, .28], [.23, .38, .28], [.46, .38, .28], [-.3, -.36, .27], [0, -.36, .27], [.3, -.36, .27]]) });
    const core = inner('tor', [0, .54, .29], 0, [0, .5, -.6, [0, 0, 0]], .5, { brz: [ring(.17, .035)], gold: [ring(.225, .014)], iron: [at(cyl(.16, .03, 24), 0, 0, -.03, PI / 2)], glow: [at(cyl(.075, .05, 20), 0, 0, .0, PI / 2)] });
    const G = (j, p, r, f, rad, n, w, k = 'brz') => { const g = inner(j, p, r, f, .45, { [k]: [gear(rad, n, .05)] }); spin.push([g.children[0], w]); return g; };
    { const g = new THREE.Group(); g.add(mesh(gear(.135, 10, .035, .6), m.gold)); g.position.z = .012; core.add(g); spin.push([g, 1.4]); }
    G('tor', [.0, .02, .23], 0, [.1, .5, -.7], .2, 14, -2.2); G('tor', [.27, .13, .27], 0, [.1, .5, -.8], .13, 9, 3.4, 'gold'); G('tor', [-.27, .13, .27], 0, [-.1, .5, -.8], .13, 9, 3.4, 'gold');
    if (!lite) { G('tor', [0, .5, -.3], 0, [0, .5, -1.2], .26, 16, 1.7); G('tor', [.3, .72, -.29], 0, [.1, .5, -1.2], .15, 10, -2.9, 'iron'); }
    // Đầu: mũ trụ, mặt nạ thú đồng, mắt sáng
    inner('head', [0, .0, 0], 0, [0, .6, -.9], .55, { iron: [at(cyl(.1, .2, 14), 0, -.06, -.02)], brz: [at(ring(.12, .03), 0, -.05, -.02, PI / 2)] });
    inner('head', [0, .24, 0], 0, [0, .6, -.95, [0, 0, 0]], .62, {
      brz: [at(new THREE.SphereGeometry(.235, 24, 12, 0, 2 * PI, 0, PI * .55), 0, .02, -.02), at(plate([[-.2, .1], [-.21, -.08], [-.1, -.24], [.1, -.24], [.21, -.08], [.2, .1]], .1), 0, -.01, .13), at(box(.05, .2, .1, .012, .035), 0, -.02, .21), at(plate([[-.23, .0], [-.24, -.2], [-.15, -.26], [-.13, 0]], .22), 0, 0, -.02), at(plate([[.23, .0], [.24, -.2], [.15, -.26], [.13, 0]], .22), 0, 0, -.02)],
      gold: [at(ring(.24, .022, 32), 0, .06, -.02, PI / 2), at(plate([[0, .02], [.05, .0], [.17, .07], [.19, .16], [.09, .1], [0, .07]], .035), .015, .02, .2), at(plate([[0, .02], [-.05, .0], [-.17, .07], [-.19, .16], [-.09, .1], [0, .07]], .035), -.015, .02, .2), at(plate([[.03, 0], [.08, .02], [.24, .2], [.25, .4], [.17, .24], [.02, .1]], .035), .06, .12, .14), at(plate([[-.03, 0], [-.08, .02], [-.24, .2], [-.25, .4], [-.17, .24], [-.02, .1]], .035), -.06, .12, .14)],
      iron: [at(box(.2, .035, .04, .008), 0, -.15, .2), at(box(.16, .025, .04, .006), 0, -.2, .195)], steel: [at(new THREE.ConeGeometry(.018, .07, 6), -.07, -.17, .225, PI), at(new THREE.ConeGeometry(.018, .07, 6), .07, -.17, .225, PI)],
      glow: [at(box(.085, .032, .03, .006), -.1, .0, .195, 0, 0, -.28), at(box(.085, .032, .03, .006), .1, .0, .195, 0, 0, .28)], lac: [0, 1, 2, 3, 4].map(i => at(new THREE.ConeGeometry(.055 - i * .004, .34 + i * .05, 7).scale(.55, 1, 1).translate(0, .17 + i * .025, 0), 0, .24 - i * .012, -.03 - i * .035, -.35 - i * .33)) });
    // Tay, chân
    for (const s of ['L', 'R']) {
      const e = s === 'L' ? 1 : -1, x = .22 * e;
      inner('sh' + s, [0, 0, 0], 0, [x, .5, -.7], .3, { brz: [new THREE.SphereGeometry(.17, 20, 14)], iron: [at(cyl(.08, .42, 14), 0, 0, 0, 0, 0, PI / 2)] });
      inner('sh' + s, [0, -.3, 0], 0, [x, .45, -.75], .34, { wood: [box(.2, .4, .22, .025, .24)], brz: [at(box(.25, .05, .26, .012), 0, -.17, 0), at(box(.27, .05, .26, .012), 0, .12, 0)], iron: [at(cyl(.028, .36, 8), .1 * e, 0, -.13), at(cyl(.028, .36, 8), -.1 * e, 0, -.13)] });
      inner('el' + s, [0, 0, 0], 0, [x, .4, -.7], .4, { iron: [at(cyl(.1, .3, 16), 0, 0, 0, 0, 0, PI / 2)], brz: [at(ring(.1, .025), .15, 0, 0, 0, PI / 2), at(ring(.1, .025), -.15, 0, 0, 0, PI / 2)] });
      inner('el' + s, [0, -.31, 0], 0, [x, .4, -.8], .44, { wood: [box(.22, .42, .24, .025, .19)], lac: [at(box(.24, .32, .05, .012, .2), 0, 0, .14)], brz: [at(box(.27, .05, .29, .012), 0, -.19, 0), at(box(.24, .05, .27, .012), 0, .17, 0)], gold: bolts([[-.07, .08, .175], [.07, .08, .175], [-.08, -.09, .175], [.08, -.09, .175]], .016) });
      const fin = []; for (let i = 0; i < 4; i++) { const px = (i - 1.5) * .058; fin.push(at(box(.05, .13, .07, .01), px, -.12, .05), at(box(.046, .06, .13, .01), px, -.18, .0)); }
      inner('ha' + s, [0, 0, 0], 0, [x, .35, -.8], .5, { brz: [box(.24, .16, .16, .025)], iron: [...fin, at(box(.06, .13, .07, .012), -.13 * e, -.08, .06, 0, 0, .4 * e)] });
      inner('hi' + s, [0, 0, 0], 0, [x, .35, -.9], .14, { brz: [at(cyl(.17, .24, 20), 0, 0, 0, 0, 0, PI / 2)], gold: [at(ring(.12, .02), .125 * e, 0, 0, 0, PI / 2)] });
      inner('hi' + s, [0, -.35, 0], 0, [x, .3, -.9], .18, { wood: [box(.25, .5, .29, .03, .32)], brz: [at(box(.3, .055, .34, .012), 0, -.2, 0), at(box(.35, .055, .35, .012), 0, .15, 0)], iron: [at(cyl(.035, .46, 8), .1, 0, -.17), at(cyl(.035, .46, 8), -.1, 0, -.17)], lac: [at(box(.24, .27, .05, .012, .28), 0, -.02, .16)] });
      inner('kn' + s, [0, 0, 0], 0, [x, .25, -.8], .22, { iron: [at(cyl(.12, .34, 18), 0, 0, 0, 0, 0, PI / 2)], brz: [at(new THREE.SphereGeometry(.15, 18, 10, 0, 2 * PI, 0, PI / 2), 0, 0, .07, PI / 2), at(ring(.12, .028), .17, 0, 0, 0, PI / 2), at(ring(.12, .028), -.17, 0, 0, 0, PI / 2)] });
      inner('kn' + s, [0, -.33, 0], 0, [x, .25, -1.0], .26, { wood: [box(.32, .46, .32, .03, .24)], brz: [at(box(.37, .06, .37, .014), 0, -.2, 0), at(plate([[-.12, -.2], [.12, -.2], [.14, .1], [0, .24], [-.14, .1]], .04), 0, 0, .175)], iron: [at(cyl(.035, .42, 8), 0, 0, -.18)], gold: bolts([[0, .1, .205], [-.07, -.1, .205], [.07, -.1, .205]], .02) });
      inner('an' + s, [0, -.03, .08], 0, [x, .2, -.9, [0, 0, 0]], .1, { wood: [at(box(.33, .13, .52, .025, .28), 0, -.03, 0)], brz: [at(box(.35, .05, .2, .012), 0, -.05, .2), at(cyl(.09, .3, 14), 0, .04, -.08, 0, 0, PI / 2)], iron: [-.1, 0, .1].map(k => at(box(.075, .08, .14, .015), k, -.055, .31)) });
    }
    // Vỏ xe thành giáp: bánh trước hoá giáp vai, bánh sau thành khiên và bánh đà sau lưng, càng thành cán đại đao
    shellP('wFL', 'shL', [.2, .07, 0], [0, 0, .25], 1.5, .56, .45); shellP('wFR', 'shR', [-.2, .07, 0], [0, 0, -.25], 1.5, .56, .45);
    shellP('wBL', 'elL', [.24, -.28, .02], [0, 0, 0], 2.1, .66, .7, null); { const g = shellP('wBR', 'tor', [0, .62, -.42], [0, PI / 2, 0], 1.7, .6, .6); if (g) spin.push([g.children[0], 1.2, 'x']); }
    shellP('sideL', 'tor', [.36, .6, .27], [0, -PI / 2 + .2, .0], .6, .5, .5); shellP('sideR', 'tor', [-.36, .6, .27], [0, PI / 2 - .2, .0], .6, .5, .5);
    shellP('front', 'pel', [0, -.14, -.25], [.1, PI, 0], .9, .36, .4); shellP('back', 'tor', [0, .98, -.3], [-.15, 0, 0], .8, .42, .3); shellP('floor', 'tor', [0, .55, -.05], [PI / 2, 0, 0], .5, .3, .15); shellP('vun', 'tor', [0, .5, 0], [0, 0, 0], .02, .1, .1);
    shellP('pole', 'haR', [0, -.13, .42], [0, 0, 0], .8, .72, .9);
    // Đại đao: lưỡi thép, đầu rồng đồng, đốc nhọn
    const W = -.13, sp = [[0, .06], [.2, .1], [.45, .1], [.7, .02], [.86, -.02], [.96, .1], [1.08, .2]], ed = [[1.04, .02], [.97, -.16], [.85, -.29], [.68, -.37], [.48, -.39], [.3, -.34], [.16, -.23], [.07, -.12], [0, -.07]];
    const bl = plate([...sp, ...ed], .018, .012), edge = plate([...ed.slice(0, 8), ...ed.slice(0, 8).reverse().map(([x, y]) => [x - (x - .5) * .16, y + .055])], .004, .012), groove = plate([[.12, .03], [.42, .04], [.68, -.05], [.42, -.0], [.12, -.0]], .045, .004);
    part('haR', tr([0, W, 1.0], null, 1), tr([0, .35, .1], null, .1), .82, { steel: [at(bl, 0, 0, 0, 0, -PI / 2, 0), at(edge, 0, 0, 0, 0, -PI / 2, 0)], gold: [at(groove, 0, 0, 0, 0, -PI / 2, 0), at(ring(.065, .025), 0, 0, 0), at(ring(.06, .02), 0, 0, -.08), at(new THREE.ConeGeometry(.05, .2, 8), 0, .09, .03, -.6)], brz: [at(cyl(.05, .24, 12, .075), 0, 0, -.03, PI / 2)], lac: [at(new THREE.ConeGeometry(.06, .3, 9), 0, -.17, -.1)] });
    part('haR', tr([0, W, 0], null, 1), tr([0, .35, 0], null, .2), .74, { wood: [at(cyl(.042, 1.95, 12), 0, 0, 0, PI / 2)], brz: [-.55, -.25, .3, .62].map(z => at(cyl(.052, .06, 12), 0, 0, z, PI / 2)), iron: [at(new THREE.ConeGeometry(.055, .24, 8), 0, 0, -1.07, -PI / 2)] });

    // ---------- Chuyển động ----------
    const cur = {}, a = {}, b = {}, jm = {}, lm = new M4(), e = new E3(), q0 = new Q4(), one = new V3(1, 1, 1), hp = new V3(), hq = new Q4(), hs = new V3(), P = new V3(), Q = new Q4(), S = new V3(), off = new V3(); let k = 0, lift = 0, yaw = 0, alive = 0;
    const put = (o, pose) => { for (const n of JN) { const v = pose[n] || []; o[n] = [v[0] || 0, v[1] || 0, v[2] || 0]; } return o; }; put(cur, POSE.gap);
    function joints() {
      const calc = y => { for (const n of JN) { const [up, x, jy, z] = J[n], r = cur[n]; lm.compose(P.set(x, up ? jy : y, z), q0.setFromEuler(e.set(r[0], r[1], r[2], 'YXZ')), one); jm[n] = jm[n] || new M4(); up ? jm[n].multiplyMatrices(jm[up], lm) : jm[n].copy(lm); } };
      calc(0); const y = Math.min(jm.anL.elements[13], jm.anR.elements[13]); calc(FOOT - y + lift); // chân thấp nhất luôn chạm đất
    }
    function apply() {
      joints(); const N = .42;
      for (const p of parts) {
        const u = clamp((k - p.d * (1 - N)) / N, 0, 1), w = u >= 1 ? 1 : snap(ease(u)); p.u = u; lm.compose(p.home.p, p.home.q, S.setScalar(p.home.s)).premultiply(jm[p.j]).decompose(hp, hq, hs);
        P.lerpVectors(p.fold.p, hp, w); Q.copy(p.fold.q).slerp(hq, Math.min(1, w)); const s = p.fold.s + (p.home.s - p.fold.s) * w, f = Math.sin(PI * u);
        if (f > 0) { off.copy(p.fold.p).sub(O); off.y = Math.abs(off.y) + .15; off.normalize().multiplyScalar((p.arc || .16) * f); P.add(off); if (p.shell) Q.multiply(q0.setFromEuler(e.set(0, 0, 0)).setFromAxisAngle(off.normalize(), f * .9)); }
        p.g.visible = p.shell ? !(p.shell === 'vun' && u > .5) : u > .02; p.g.matrix.compose(P, Q, S.setScalar(s)); p.g.matrixWorldNeedsUpdate = true;
      }
      m.glow.color.copy(m.hot).multiplyScalar(clamp((k - .7) / .3, 0, 1) * (1 + .18 * Math.sin(alive * 9)) + .02);
    }
    const api = {
      root, parts, chunks: C, shell: m.shell, POSE,
      set k(v) { k = v; }, get k() { return k; }, set lift(v) { lift = v; }, flare: 1,
      pose(name) { put(cur, POSE[name]); },
      // Trả về hàm nhận 0..1 để đưa dần từ thế hiện tại sang thế mới
      to(name) { const A = {}; for (const n of JN) A[n] = cur[n].slice(); const B = put({}, POSE[name]); return u => { for (const n of JN) for (let i = 0; i < 3; i++) cur[n][i] = A[n][i] + (B[n][i] - A[n][i]) * u; }; },
      step(d) { alive += d; for (const [g, w, ax] of spin) g.rotation[ax || 'z'] += w * d * (1 + 5 * (k < 1 ? k : 0)); apply(); },
      point(j, x = 0, y = 0, z = 0) { return new V3(x, y, z).applyMatrix4(jm[j]); }, // toạ độ trong body
      joint: j => jm[j],
    };
    apply(); return api;
  }
  window.COQUAN = { build, slice, XE };
})();
