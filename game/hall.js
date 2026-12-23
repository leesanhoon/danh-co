/* Bối cảnh cờ vua: đại sảnh đá trong lâu đài cổ, mái đổ hở trời đêm, nến lơ lửng, cửa sổ kính màu.
   Chỉ chạy khi CO === 'vua'; thay phần cảnh của env.js. Vân đá, trời: Poly Haven (CC0). Tượng, đuốc, cửa: mint.gg (CC0). */
(function () {
  'use strict';
  if (window.CO !== 'vua') return;
  const E = window.ENV, PI = Math.PI, V3 = THREE.Vector3, G = 2.5, WX = 27, WZ = 34, WH = 27;
  Object.assign(E, { GAP: 0, HX: 11.6, HZ: 11.6, WATER: -99, GROUND: -.45, windT: { value: 0 } }); E.terrainY = () => E.GROUND;
  E.models = ['cv_canh', 'cv_quy', 'cv_denchum', 'cv_duoc', 'cv_nen', 'cv_ngai', 'cv_cua', 'cv_giap'];
  const rngf = s => () => (s = s * 16807 % 2147483647) / 2147483647;
  const tex = (w, h, fn, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

  E.light = async function ({ scene, opt, q }) {
    const h = await new THREE.HDRLoader().loadAsync('tex/qwantani_moonrise_puresky_1k.hdr' + q); h.mapping = THREE.EquirectangularReflectionMapping; scene.background = h;
    // Trăng trong ảnh trời quá chói, phản chiếu lên sàn thành vệt cháy: ghìm lại ở bản dùng để chiếu sáng (số thực 16 bit, 0x3e00 = 1,5)
    const im = h.image, e = new THREE.DataTexture(im.data.map(v => v > 0x3e00 ? 0x3e00 : v), im.width, im.height, h.format, h.type); e.mapping = h.mapping; e.colorSpace = h.colorSpace; e.minFilter = e.magFilter = THREE.LinearFilter; e.flipY = h.flipY; e.needsUpdate = true; scene.environment = e;
    scene.environmentIntensity = opt.lite ? 1.4 : 1.25; scene.backgroundIntensity = .55; scene.fog = new THREE.Fog(0x27304a, 46, 150);
    scene.add(new THREE.HemisphereLight(0x9fb4e6, 0x4a3a30, opt.lite ? 1.9 : 1.6));
    const S = E.sunDir = new V3(-.62, .7, .36).normalize(), sun = E.sun = new THREE.DirectionalLight(0xc3d2ff, 3.6); sun.position.copy(S).multiplyScalar(46); scene.add(sun);
    if (!opt.lite) { sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); const s = sun.shadow.camera; s.left = s.bottom = -19; s.right = s.top = 19; s.near = 4; s.far = 90; sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; sun.shadow.radius = 4; }
    return sun;
  };

  // Mặt bàn: đá hoa hai màu, vân và rãnh tính thẳng trong shader nên nhìn gần vẫn nét. a1 là ô tối
  function marble(m) {
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW; float gGold,gCut;
float h1(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.5+vn(p*2.1+3.)*.28+vn(p*4.3+7.)*.15+vn(p*9.1)*.07;}`)
        .replace('#include <map_fragment>', `#include <map_fragment>
vec2 c=vW.xz/${G.toFixed(1)}+4.,id=floor(c),f=fract(c); float e=max(abs(vW.x),abs(vW.z)),in_=step(e,10.),dk=mod(id.x+id.y,2.);
vec2 q=vW.xz*.55+id*7.3*in_; float w=fb(q*1.2+fb(q*1.7)*2.2),vein=pow(1.-abs(w*2.-1.),14.),fine=fb(q*5.);
vec3 wh=mix(vec3(.52,.48,.42),vec3(.68,.64,.57),fine)-vein*vec3(.18,.17,.14), bl=mix(vec3(.030,.034,.045),vec3(.075,.08,.10),fine)+vein*vec3(.09,.075,.05);
vec3 bd=mix(vec3(.085,.08,.09),vec3(.15,.14,.15),fine)+vein*.05; vec2 g=min(f,1.-f); float ed=min(g.x,g.y)*${G.toFixed(1)};
gCut=in_*(1.-smoothstep(.015,.05,ed)); gGold=smoothstep(.05,.03,abs(e-10.22))+smoothstep(.03,.015,abs(e-11.3)); gGold=min(gGold,1.);
diffuseColor.rgb=mix(bd,mix(wh,bl,dk),in_)*(1.-.7*gCut)*(.86+.28*h1(id)*in_); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.56,.22),gGold);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.24+.22*fine+.4*gCut,.35,gGold);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gGold*.8;');
    }; return m;
  }
  function coords() { // chữ a-h, 1-8 khắc trên viền
    return tex(2048, 2048, (g, w) => { const k = w / (2 * E.HX); g.translate(w / 2, w / 2); g.fillStyle = '#e2b866'; g.font = `700 ${.62 * k}px "Be Vietnam Pro",serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let i = 0; i < 8; i++) for (const s of [1, -1]) { const p = (i - 3.5) * G * k, o = 10.76 * k; g.save(); g.translate(p, s * o); if (s < 0) g.rotate(PI); g.fillText('abcdefgh'[i], 0, 0); g.restore(); g.save(); g.translate(s * o, p); if (s > 0) g.rotate(PI); g.fillText(8 - i, 0, 0); g.restore(); } });
  }
  // Cửa sổ vòm nhọn, kính màu ghép
  const lancet = (g, w, h) => { g.beginPath(); g.moveTo(w * .06, h); g.lineTo(w * .06, h * .3); g.quadraticCurveTo(w * .08, h * .1, w * .5, h * .01); g.quadraticCurveTo(w * .92, h * .1, w * .94, h * .3); g.lineTo(w * .94, h); g.closePath(); };
  const glass = () => tex(256, 640, (g, w, h) => {
    const r = rngf(23); lancet(g, w, h); g.save(); g.clip(); const C = ['#5f86d8', '#7fa6ee', '#a9c6ff', '#3f5fb4', '#c9a452', '#8a4b78', '#4c93a8'];
    for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { g.fillStyle = C[r() < .72 ? r() * 4 | 0 : 4 + (r() * 3 | 0)]; g.globalAlpha = .65 + r() * .35; g.beginPath(); g.moveTo(x + 16, y); g.lineTo(x + 32, y + 16); g.lineTo(x + 16, y + 32); g.lineTo(x, y + 16); g.fill(); g.fillStyle = C[r() * 4 | 0]; g.globalAlpha = .55; g.fillRect(x + 16, y + 16, 32, 32); }
    g.globalAlpha = 1; g.strokeStyle = '#05070c'; g.lineWidth = 3; for (let i = -h; i < h + w; i += 32) { g.beginPath(); g.moveTo(0, i); g.lineTo(w, i + w); g.moveTo(0, i); g.lineTo(w, i - w); g.stroke(); }
    g.lineWidth = 12; for (const x of [w * .35, w * .65]) { g.beginPath(); g.moveTo(x, h); g.lineTo(x, h * .12); g.stroke(); } for (const y of [.42, .7]) { g.beginPath(); g.moveTo(0, h * y); g.lineTo(w, h * y); g.stroke(); } g.beginPath(); g.arc(w / 2, h * .24, w * .2, 0, 7); g.stroke(); g.restore(); lancet(g, w, h); g.lineWidth = 16; g.strokeStyle = '#20232b'; g.stroke();
  });
  const banner = s => tex(256, 640, (g, w, h) => {
    const a = s > 0 ? ['#d9cfb6', '#9c8f72', '#7a5a22'] : ['#2b2440', '#120f1e', '#b48a3c']; g.beginPath(); g.moveTo(8, 0); g.lineTo(w - 8, 0); g.lineTo(w - 8, h * .86); g.lineTo(w / 2, h - 6); g.lineTo(8, h * .86); g.closePath(); const l = g.createLinearGradient(0, 0, w, 0);[0, .2, .4, .6, .8, 1].forEach((k, i) => l.addColorStop(k, a[i % 2])); g.fillStyle = l; g.fill(); g.lineWidth = 9; g.strokeStyle = a[2]; g.stroke();
    g.fillStyle = a[2]; g.font = '170px CoVua'; g.textAlign = 'center'; g.fillText(s > 0 ? '♚' : '♛', w / 2, h * .46);
  });

  E.build = async function (ctx) {
    const { scene, opt, q, scatter, cam } = ctx, an = opt.lite ? 4 : 16, [floor, wall] = await Promise.all([E.pbr('floor_tiles_06', 1, q, an), E.pbr('medieval_blocks_05', 1, q, an)]), Y = E.GROUND;
    const uvk = (geo, u, v) => { const a = geo.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v); return geo; }, camps = { 1: new THREE.Group(), '-1': new THREE.Group() }, fires = []; scene.add(camps[1], camps[-1]);
    // Bàn cờ trên bệ hai bậc
    const top = new THREE.Mesh(new THREE.PlaneGeometry(2 * E.HX - .16, 2 * E.HZ - .16).rotateX(-PI / 2), marble(new THREE.MeshStandardMaterial({ envMapIntensity: .8 }))); top.position.y = .004; top.receiveShadow = true; scene.add(top);
    const cd = new THREE.Mesh(new THREE.PlaneGeometry(2 * E.HX, 2 * E.HZ).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: coords(), transparent: true, roughness: .5, metalness: .4, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false })); cd.position.y = .012; cd.receiveShadow = true; scene.add(cd);
    const step = new THREE.MeshStandardMaterial({ color: 0x3b3a42, roughness: .6 }); scene.add(E.slab(E.HX, -E.HZ, E.HZ, 0, .5, .08, step), E.slab(E.HX + .8, -E.HZ - .8, E.HZ + .8, -.22, .5, .08, step));
    // Sàn, tường: tường một mặt nên máy quay ra ngoài vẫn nhìn xuyên vào được
    const fl = new THREE.Mesh(uvk(new THREE.PlaneGeometry(2 * WX, 2 * WZ), 2 * WX / 7, 2 * WZ / 7).rotateX(-PI / 2), new THREE.MeshStandardMaterial(Object.assign({ color: 0x8b8a96, roughness: .8 }, floor))); fl.position.y = Y; fl.receiveShadow = true; scene.add(fl);
    const wm = new THREE.MeshStandardMaterial(Object.assign({ color: 0x7d8296, roughness: 1 }, wall)), gm = new THREE.MeshBasicMaterial({ map: glass(), color: new THREE.Color(1.5, 1.6, 2), transparent: true, fog: false }), sm = new THREE.MeshBasicMaterial({ transparent: true, opacity: .17, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, color: 0x9db8ff, fog: false, map: tex(64, 128, (g, w, h) => { const d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = Math.sin(PI * x / w) ** 1.5 * (1 - y / h) ** 1.4; d.data.set([255, 255, 255, 255 * a], (y * w + x) * 4); } g.putImageData(d, 0, 0); }) });
    for (const s of [1, -1]) {
      const a = new THREE.Mesh(uvk(new THREE.PlaneGeometry(2 * WZ, WH), 2 * WZ / 9, WH / 9), wm), b = new THREE.Mesh(uvk(new THREE.PlaneGeometry(2 * WX, WH), 2 * WX / 9, WH / 9), wm); a.rotation.y = -s * PI / 2; a.position.set(s * WX, Y + WH / 2, 0); b.rotation.y = s > 0 ? PI : 0; b.position.set(0, Y + WH / 2, s * WZ); scene.add(a, b);
      for (const z of [-24, -12, 0, 12, 24]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 14), gm); w.rotation.y = -s * PI / 2; w.position.set(s * (WX - .06), 13.5, z); scene.add(w); }
      if (!opt.lite && s < 0) for (const z of [-24, -12, 0, 12]) { const L = 27, h = new THREE.Mesh(new THREE.PlaneGeometry(4.6, L).translate(0, -L / 2, 0), sm); h.position.set(s * (WX - .3), 18, z); h.quaternion.setFromUnitVectors(new V3(0, -1, 0), new V3(.74, -.66, .12).normalize()); h.rotateY(PI / 2); h.renderOrder = 4; h.userData.noAO = true; scene.add(h); }
      const bm = new THREE.MeshStandardMaterial({ map: banner(s), transparent: true, roughness: .9 }); for (const x of [-15, -8.5, 8.5, 15]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 10), bm); m.position.set(x, 13, s * (WZ - .15)); m.rotation.y = s > 0 ? PI : 0; scene.add(m); }
    }
    // Cột đá và vòm nối: cột nằm giữa máy quay và bàn cờ thì ẩn
    const cm = new THREE.MeshStandardMaterial(Object.assign({ color: 0x9094a6, roughness: 1 }, wall)), shaft = uvk(new THREE.CylinderGeometry(1.15, 1.25, 19, 18, 1), 2, 5), base = uvk(new THREE.CylinderGeometry(1.6, 1.9, 1.3, 8), 2, .4), cap = uvk(new THREE.CylinderGeometry(2.1, 1.2, 1.6, 8), 2, .4), arch = uvk(new THREE.TorusGeometry(6, .7, 8, 22, PI), 6, 1), cols = [];
    for (const x of [-18.5, 18.5]) for (const z of [-24, -12, 0, 12, 24]) {
      const g = new THREE.Group(); for (const [ge, y] of [[shaft, 9.5], [base, .65], [cap, 19.4]]) { const m = new THREE.Mesh(ge, cm); m.position.y = y; g.add(m); } if (z < 24) { const m = new THREE.Mesh(arch, cm); m.rotation.y = PI / 2; m.position.set(0, 20, 6); g.add(m); } g.position.set(x, Y, z); scene.add(g); cols.push(g);
    }
    // Đồ trang trí mỗi đầu sảnh
    for (const s of [1, -1]) {
      const g = camps[s], f = (x, z, k, r = 0, up = 0) => [x * s, z * s, k, r + (s > 0 ? PI : 0), up / Math.min(k, 1.5)];
      scatter('cv_canh', [f(-14.8, 17.5, 3.4, .5), f(14.8, 17.5, 3.4, -.5)], g, null, 0xa9adbd); scatter('cv_quy', [f(-7, 24, 1.7, .2), f(7, 24, 1.7, -.2)], g, null, 0x8a8d9c); scatter('cv_ngai', [f(0, 25, 2.6)], g);
      scatter('cv_cua', [f(0, 33.4, 3.4)], g); scatter('cv_giap', [f(-4.4, 20.5, 1.5, .1), f(4.4, 20.5, 1.5, -.1), f(-10.4, 20.5, 1.5, .2), f(10.4, 20.5, 1.5, -.2)], g); scatter('cv_nen', [f(-2.7, 23, 1.3), f(2.7, 23, 1.3)], g); scatter('cv_denchum', [f(-22.5, 14, 2, 0, 13), f(22.5, 14, 2, 0, 13)], g);
      for (const x of [-14.2, 14.2]) fires.push({ x: x * s, y: Y, z: 9.5 * s, s });
    }
    { const pr = [[0, 0], [.42, 0], [.36, .1], [.12, .2], [.1, .75], [.2, .85], [.5, 1.0], [.6, 1.25], [.55, 1.27], [.44, 1.08], [0, 1.02]].map(a => new THREE.Vector2(...a)), im = new THREE.InstancedMesh(new THREE.LatheGeometry(pr, 20), new THREE.MeshStandardMaterial({ color: 0x4a4038, metalness: .9, roughness: .45 }), fires.length), M4 = new THREE.Matrix4(); fires.forEach((f, i) => im.setMatrixAt(i, M4.makeTranslation(f.x, f.y, f.z))); im.castShadow = !opt.lite; im.frustumCulled = false; scene.add(im); }
    const lamps = fires.map(f => { const l = new THREE.PointLight(0xff9a4a, 90, 34, 1.7); l.position.set(f.x, 3.2, f.z); scene.add(l); return l; });
    // Nến lơ lửng
    const N = opt.lite ? 46 : 150, r = rngf(61), cg = new THREE.CylinderGeometry(.09, .1, .8, 8), fg = new THREE.SphereGeometry(.085, 8, 8).scale(1, 2.1, 1).translate(0, .58, 0), wax = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: 0xf0e2c4, emissive: 0xffa850, emissiveIntensity: .4, roughness: .6 }), N), fla = new THREE.InstancedMesh(fg, new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 3.6, 1.1), fog: false }), N), P = [], D = new THREE.Object3D(); let t = 0;
    for (let i = 0; i < N; i++) P.push([(r() - .5) * 46, 9 + r() * 13, (r() - .5) * 60, r() * 7, .8 + r() * .5]); for (const m of [wax, fla]) { m.frustumCulled = false; m.userData.noAO = true; scene.add(m); }
    E.water = { ripple() { }, step(dt) {
      t += dt; P.forEach(([x, y, z, a, k], i) => { D.position.set(x, y + Math.sin(t * .6 + a) * .35, z); const d = D.position.distanceTo(cam.position), n = Math.min(1, Math.max(0, (d - 9) / 4)); D.scale.setScalar(k * n + 1e-4); D.updateMatrix(); wax.setMatrixAt(i, D.matrix); D.scale.y *= .9 + .2 * Math.sin(t * 9 + a * 5); D.updateMatrix(); fla.setMatrixAt(i, D.matrix); }); wax.instanceMatrix.needsUpdate = fla.instanceMatrix.needsUpdate = true;
      lamps.forEach((l, i) => l.intensity = 90 * (.86 + .1 * Math.sin(t * 11 + i * 2) + .08 * Math.sin(t * 17.3 + i)));
      const cx = cam.position.x, cz = cam.position.z, L = Math.hypot(cx, cz) || 1; for (const c of cols) { const p = c.position, along = (p.x * cx + p.z * cz) / L, side = Math.abs(p.x * cz - p.z * cx) / L; c.visible = !(L > 14 && along > 4 && along < L + 3 && side < 15); }
    } };
    return { camps, fires };
  };
})();
