/* Cảnh nền bản đẹp: bệ đá chạm khắc, sông phản chiếu, đất cỏ, núi xa, trời chiều. gfx.js gọi ENV.build(ctx).
   Vật liệu và cây đá: Poly Haven (CC0). Nhà, cờ, trống: mint.gg (CC0). */
(function () {
  'use strict';
  const PI = Math.PI, V3 = THREE.Vector3, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = x => x * x * (3 - 2 * x);
  const E = window.ENV = { GAP: .9, CH: 1.3, HX: 11.7, HZ: 13.85, WATER: -.55, GROUND: -.4 };
  const rngf = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const noise2 = (() => { const r = rngf(99), P = Array.from({ length: 4096 }, r), h = (x, y) => P[((x * 73 + y * 151) % 4096 + 4096) % 4096]; return (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = ease(x - a), v = ease(y - b); return (h(a, b) * (1 - u) + h(a + 1, b) * u) * (1 - v) + (h(a, b + 1) * (1 - u) + h(a + 1, b + 1) * u) * v; }; })();
  const fbm = E.fbm = (x, y) => noise2(x, y) * .55 + noise2(x * 2.1, y * 2.1) * .3 + noise2(x * 4.3, y * 4.3) * .15;
  // Bờ sông uốn nhẹ khi ra xa bàn cờ
  const bend = x => { const d = Math.max(0, Math.abs(x) - 14); return Math.sin(x * .07) * Math.min(5, d * .22); };
  E.terrainY = (x, z) => {
    const w = Math.abs(z - bend(x)), d = Math.max(Math.abs(x) - 24, Math.abs(z) - 30, 0), half = 1.5 + Math.min(2.2, Math.max(0, Math.abs(x) - 12) * .16);
    const ch = 1 - ease(clamp((w - half) / 1.5, 0, 1)), hill = Math.pow(d / 15, 1.3) * 1.25 * (.3 + 1.5 * fbm(x * .05 + 9, z * .05)) * clamp((w - 3) / 9, 0, 1);
    const near = Math.abs(x) < 13 && Math.abs(z) < 15 ? 0 : 1;
    return E.GROUND + hill + near * .28 * (fbm(x * .35, z * .35) - .4) - ch * 1.05;
  };

  // ---------- Ảnh vân ----------
  const TL = new THREE.TextureLoader();
  async function pbr(name, rep, q, aniso) {
    const [map, normalMap, arm] = await Promise.all(['col', 'nor', 'arm'].map(k => TL.loadAsync(`tex/${name}_${k}.webp${q}`)));
    for (const t of [map, normalMap, arm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = aniso; } map.colorSpace = THREE.SRGBColorSpace;
    return { map, normalMap, roughnessMap: arm, aoMap: arm };
  }
  E.pbr = pbr; E.slab = slab;
  // Đường kẻ và hoa văn trên mặt đá. Kênh đỏ: vàng khảm; kênh lục: rãnh khắc
  function carve(G, K) {
    const W = Math.round(2 * E.HX * K), H = Math.round(2 * E.HZ * K), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const px = x => (x + E.HX) * K, pz = z => (z + E.HZ) * K, X = i => (i - 4) * G, Z = r => (r - 4.5) * G + (r < 5 ? -E.GAP : E.GAP);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; g.lineCap = 'square'; g.lineJoin = 'miter';
    const seg = p => { g.beginPath(); p.forEach(([x, z], i) => i ? g.lineTo(px(x), pz(z)) : g.moveTo(px(x), pz(z))); g.stroke(); };
    const both = (wGroove, wGold, fn) => { g.strokeStyle = '#0f0'; g.lineWidth = wGroove * K; fn(); if (wGold) { g.strokeStyle = '#f00'; g.lineWidth = wGold * K; fn(); } };
    both(.2, .11, () => {
      for (let r = 0; r < 10; r++) seg([[X(0), Z(r)], [X(8), Z(r)]]);
      for (let i = 0; i < 9; i++) { seg([[X(i), Z(0)], [X(i), Z(4)]]); seg([[X(i), Z(5)], [X(i), Z(9)]]); }
      for (const [a, b] of [[0, 2], [7, 9]]) { seg([[X(3), Z(a)], [X(5), Z(b)]]); seg([[X(5), Z(a)], [X(3), Z(b)]]); }
      const mk = (i, r) => { for (const a of [-1, 1]) for (const b of [-1, 1]) { if (i + a < 0 || i + a > 8) continue; const o = .2, l = .42, u = X(i) + a * o, v = Z(r) + b * o; seg([[u + a * l, v], [u, v], [u, v + b * l]]); } };
      for (const i of [0, 2, 4, 6, 8]) { mk(i, 3); mk(i, 6); } for (const i of [1, 7]) { mk(i, 2); mk(i, 7); }
    });
    // khung ngoài và dải hồi văn
    const x0 = X(8), z1 = Z(9), z0 = E.CH + .12;
    for (const s of [1, -1]) {
      const fr = (o, i) => seg([[-x0 - o, s * (z0 + i)], [-x0 - o, s * (z1 + o)], [x0 + o, s * (z1 + o)], [x0 + o, s * (z0 + i)], [-x0 - o, s * (z0 + i)]]);
      both(.13, .055, () => fr(.62, .0)); both(.1, 0, () => { fr(1.42, 0); });
      g.strokeStyle = '#0f0'; g.lineWidth = .075 * K; const u = .56, m = [[0, 0], [0, .46], [.44, .46], [.44, .12], [.16, .12], [.16, .32], [.3, .32]];
      const run = (n, f) => { for (let i = 0; i < n; i++) seg(m.map(([a, b]) => f(i * u + a + .06, b))); };
      const L = 2 * (x0 + .8), n = Math.floor(L / u); run(n, (a, b) => [-L / 2 + a + (L - n * u) / 2, s * (z1 + .8 + b)]);
      const L2 = z1 + .7 - z0 - .1, n2 = Math.floor(L2 / u); for (const e of [1, -1]) run(n2, (a, b) => [e * (x0 + .8 + b), s * (z0 + .1 + a)]);
    }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 16; t.generateMipmaps = true; t.flipY = false; return t;
  }
  function stoneTop(mat, lines, lite) {
    mat.onBeforeCompile = s => {
      s.uniforms.uL = { value: lines }; s.uniforms.uH = { value: new THREE.Vector2(E.HX, E.HZ) };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW; uniform sampler2D uL; uniform vec2 uH; vec2 lU; vec3 lM;
float h1(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}`)
        .replace('#include <map_fragment>', `#include <map_fragment>
lU=(vW.xz+uH)/(2.*uH); lM=texture2D(uL,lU).rgb; float wear=vn(vW.xz*3.)*.6+vn(vW.xz*11.)*.4, gold=smoothstep(.25,.7,lM.r)*smoothstep(.02,.2,wear);
float big=vn(vW.xz*.22)*.6+vn(vW.xz*.7)*.4; diffuseColor.rgb*=mix(vec3(.80,.74,.66),vec3(1.16,1.08,.97),big);
diffuseColor.rgb*=1.-.62*lM.g*(1.-gold); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.55,.22),gold*.9);
float edge=smoothstep(1.1,0.,abs(vW.z)-${E.CH.toFixed(2)}); diffuseColor.rgb*=1.-.35*edge;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor*mix(1.,.55,edge),.62,gold);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gold*.55;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec2 e=vec2(.028)/(2.*uH); float a=texture2D(uL,lU+vec2(e.x,0.)).g-texture2D(uL,lU-vec2(e.x,0.)).g, b=texture2D(uL,lU+vec2(0.,e.y)).g-texture2D(uL,lU-vec2(0.,e.y)).g; normal=normalize(normal+(viewMatrix*vec4(a,0.,b,0.)).xyz*.9); }`);
    }; return mat;
  }
  function slab(hx, z0, z1, top, h, bev, mat) { // khối đá vát cạnh, mặt trên ở độ cao top
    const s = new THREE.Shape(); s.moveTo(-hx + bev, z0 + bev); s.lineTo(hx - bev, z0 + bev); s.lineTo(hx - bev, z1 - bev); s.lineTo(-hx + bev, z1 - bev); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * bev, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 3, curveSegments: 1 }); g.rotateX(PI / 2); g.translate(0, top - bev, 0);
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
  }

  // ---------- Nước ----------
  function waterNormals() {
    const w = 256, c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'), d = g.createImageData(w, w), r = rngf(17), S = Array.from({ length: 26 }, () => { const a = r() * 2 * PI, k = 2 + r() * 13; return [Math.round(Math.cos(a) * k), Math.round(Math.sin(a) * k), 1 / (k + 1), r() * 7]; });
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { let dx = 0, dy = 0; for (const [a, b, k, f] of S) { const q = Math.cos(2 * PI * (a * x + b * y) / w + f) * k; dx += q * a; dy += q * b; } dx *= .16; dy *= .16; const l = Math.hypot(dx, dy, 1); d.data.set([127 - 127 * dx / l, 127 - 127 * dy / l, 127 + 127 / l, 255], (y * w + x) * 4); }
    g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  }
  function buildWater(ctx, sunDir) {
    const { scene, opt } = ctx, nt = waterNormals(), geo = new THREE.PlaneGeometry(170, 26, opt.lite ? 60 : 170, 26);
    const uni = { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uN: { value: nt }, uT: { value: 0 }, uSun: { value: sunDir }, uFog: { value: new THREE.Color() }, uFogR: { value: new THREE.Vector2(50, 170) }, uRef: { value: opt.lite ? 0 : 1 }, uRip: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 9, 0)) } };
    const shader = {
      name: 'song', uniforms: uni,
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){vUv=textureMatrix*vec4(position,1.);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `uniform sampler2D tDiffuse,uN; uniform float uT,uRef; uniform vec3 uSun,uFog,color; uniform vec2 uFogR; uniform vec4 uRip[6]; varying vec4 vUv; varying vec3 vW;
float bend(float x){float d=max(0.,abs(x)-14.);return sin(x*.07)*min(5.,d*.22);}
void main(){
 vec2 p=vW.xz; vec3 a=texture2D(uN,p*.13+vec2(uT*.035,uT*.008)).xyz*2.-1., b=texture2D(uN,p.yx*.31+vec2(-uT*.02,uT*.06)).xyz*2.-1., c=texture2D(uN,p*.045+vec2(uT*.02,-uT*.01)).xyz*2.-1.;
 vec2 s=a.xy*.42+b.xy*.30+c.xy*.35; float foamR=0.;
 for(int i=0;i<6;i++){vec4 r=uRip[i];vec2 q=p-r.xy;float l=length(q),w=l-r.z*1.9,k=exp(-w*w*16.)*max(0.,1.-r.z/1.4)*r.w;s+=normalize(q+1e-4)*k*1.3;foamR+=k*.45;}
 vec3 N=normalize(vec3(s.x*.42,1.,s.y*.42)), V=normalize(cameraPosition-vW); float nv=max(dot(N,V),0.), F=.04+.96*pow(1.-nv,4.);
 float half_=abs(p.x)<12.?${E.CH.toFixed(2)}:1.5+min(2.2,max(0.,abs(p.x)-12.)*.16)+.75, sh=(half_-abs(p.y-bend(p.x)))/half_, depth=smoothstep(0.,.75,sh);
 vec4 uv=vUv; uv.xy+=N.xz*.55*uv.w*vec2(.12,.12); vec3 refl=uRef>.5?texture2DProj(tDiffuse,uv).rgb:mix(vec3(.55,.42,.30),vec3(.20,.30,.42),clamp(reflect(-V,N).y,0.,1.));
 vec3 deep=vec3(.010,.070,.066), shal=vec3(.085,.17,.11); vec3 body=mix(shal,deep,depth);
 vec3 H=normalize(V+uSun); float sp=pow(max(dot(N,H),0.),520.)*3.+pow(max(dot(N,H),0.),60.)*.06;
 vec3 col=mix(body,refl,clamp(F*.95+.05,0.,.72))+vec3(1.,.72,.42)*sp;
 float fn=texture2D(uN,p*.7+vec2(uT*.05,0.)).x*.6+texture2D(uN,p*1.7-vec2(uT*.03,uT*.04)).y*.4, foam=smoothstep(.30,.0,sh+(fn-.5)*.42)*smoothstep(.42,.62,fn);
 col=mix(col,vec3(.62,.60,.54),clamp(foam*.55+foamR,0.,.85));
 float fd=smoothstep(uFogR.x,uFogR.y,length(cameraPosition-vW)); col=mix(col,uFog,fd);
 gl_FragColor=vec4(col,mix(.62,.97,max(depth,F))); if(uRef<.5)gl_FragColor.a=.93;
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`};
    let w;
    if (opt.lite) { uni.textureMatrix.value = new THREE.Matrix4(); uni.color.value = new THREE.Color(); w = new THREE.Mesh(geo, new THREE.ShaderMaterial(Object.assign({ transparent: true }, shader))); }
    else { w = new THREE.Reflector(geo, { textureWidth: 1024, textureHeight: 576, clipBias: .02, shader, multisample: 0 }); w.material.transparent = true; w.material.depthWrite = false; }
    w.rotation.x = -PI / 2; w.position.y = E.WATER; w.renderOrder = 1; scene.add(w); const U = w.material.uniforms; U.uN.value = nt; let ri = 0;
    E.water = { mesh: w, U, ripple(x, z, k = 1) { U.uRip.value[ri++ % 6].set(x, z, 0, k); }, step(dt) { U.uT.value += dt; for (const r of U.uRip.value) r.z += dt; if (scene.fog) { U.uFog.value.copy(scene.fog.color); U.uFogR.value.set(scene.fog.near, scene.fog.far); } } };
  }

  // ---------- Đất, cỏ ----------
  function buildGround(ctx, trail, grass) {
    const { scene, opt } = ctx, n = opt.lite ? 120 : 220, geo = new THREE.PlaneGeometry(220, 220, n, n * 1.5 | 0); geo.rotateX(-PI / 2); const p = geo.attributes.position, k = new Float32Array(p.count), col = new Float32Array(p.count * 3), uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / 110, v = p.getZ(i) / 110, x = Math.sign(u) * Math.pow(Math.abs(u), 1.6) * 110, z = Math.sign(v) * Math.pow(Math.abs(v), 1.9) * 110, y = E.terrainY(x, z); p.setXYZ(i, x, y, z); uv.setXY(i, x / 5, z / 5);
      const f = fbm(x * .12, z * .12), out = Math.max(Math.abs(x) - 13, Math.abs(z) - 15); k[i] = clamp((out + 3.2 + (f - .5) * 4) / 2.2, 0, 1) * clamp((y - E.WATER - .02) * 9, 0, 1); const m = .62 + .75 * f, wet = clamp((y - E.WATER) * 2.2 + .45, .35, 1); col.set([m * wet, m * wet, m * wet], i * 3);
    }
    geo.setAttribute('aG', new THREE.BufferAttribute(k, 1)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
    const mt = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 1, metalness: 0 }, trail, { aoMap: null }));
    mt.onBeforeCompile = s => {
      s.uniforms.gM = { value: grass.map }; s.uniforms.gN = { value: grass.normalMap }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aG;varying float vG;varying vec2 vGP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=aG;vGP=position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vG;varying vec2 vGP;uniform sampler2D gM,gN;')
        .replace('#include <map_fragment>', 'vec4 tA=texture2D(map,vMapUv),tB=mix(texture2D(gM,vMapUv),texture2D(gM,vMapUv*.31+.4),.45);float gk=smoothstep(.25,.75,vG+(tA.g-.35)*-.5);vec3 gc=mix(tA.rgb*vec3(1.12,1.,.86),tB.rgb*vec3(.46,.66,.24),gk);float far_=smoothstep(26.,60.,length(vGP));gc*=mix(1.,.55+.9*texture2D(gM,vMapUv*.07).g*2.,far_);diffuseColor*=vec4(gc,1.);')
        .replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', 'vec3 mapN = mix(texture2D( normalMap, vNormalMapUv ).xyz,texture2D(gN,vNormalMapUv).xyz,gk) * 2.0 - 1.0;');
    };
    const m = new THREE.Mesh(geo, mt); m.receiveShadow = true; scene.add(m);
  }
  function buildGrass(ctx) {
    const { scene, opt } = ctx, N = opt.lite ? 4000 : opt.mid ? 15000 : 46000, r = rngf(71), g = new THREE.BufferGeometry(), P = [], C = [], I = [];
    for (let b = 0; b < 4; b++) { const a = b * 1.7, dx = Math.cos(a) * .035, dz = Math.sin(a) * .035, ox = Math.cos(a * 2.3) * .09, oz = Math.sin(a * 2.3) * .09, lx = Math.cos(a + 1.2) * .16, lz = Math.sin(a + 1.2) * .16, h = .5 + b * .13, o = P.length / 3; P.push(ox - dx, 0, oz - dz, ox + dx, 0, oz + dz, ox + lx * .35 - dx * .7, h * .6, oz + lz * .35 - dz * .7, ox + lx * .35 + dx * .7, h * .6, oz + lz * .35 + dz * .7, ox + lx, h, oz + lz); C.push(0, 0, .6, .6, 1); I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(C, 1)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I);
    const ut = E.windT = { value: 0 }, m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85, side: THREE.DoubleSide });
    m.onBeforeCompile = s => { s.uniforms.uT = ut; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT;varying float vT;uniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=aT;vec3 ip=instanceMatrix[3].xyz;transformed.x+=aT*aT*.13*sin(uT*1.7+ip.x*.35+ip.z*.2);transformed.z+=aT*aT*.07*sin(uT*2.3+ip.z*.5);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vT;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(.035,.07,.02),vec3(.30,.44,.13),vT);'); };
    const im = new THREE.InstancedMesh(g, m, N), D = new THREE.Object3D(), c = new THREE.Color(); let n = 0;
    for (let t = 0; t < N * 8 && n < N; t++) { const a = r() * 2 * PI, q = 13 + Math.pow(r(), 1.6) * 38, x = Math.cos(a) * q * 1.1, z = Math.sin(a) * q; if (Math.abs(x) < 12.6 && Math.abs(z) < 14.8) continue; const y = E.terrainY(x, z); if (y < E.WATER + .05 || fbm(x * .16 + 3, z * .16) < .2) continue; D.position.set(x, y - .03, z); D.rotation.y = r() * 7; D.scale.setScalar(.65 + r() * .85); D.updateMatrix(); im.setMatrixAt(n, D.matrix); im.setColorAt(n++, c.setHSL(.19 + r() * .09, .55, .5 + r() * .35)); }
    im.count = n; E.grass = im; im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
  }

  // ---------- Dựng tất cả ----------
  E.models = ['co', 'thap', 'trong', 'choi', 'leu_den', 'leu_vai', 'lua_trai', 'noi', 'hom', 'soi_0', 'soi_1', 'tanbi_0', 'tanbi_1', 'thongr_0', 'thongr_1', 'thongr_2', 'phong_do', 'phong_vang', 'nha_tre', 'bui_0', 'periwinkle_plant_1', 'periwinkle_plant_3', 'periwinkle_plant_5', 'rock_moss_set_01_0', 'rock_moss_set_01_1', 'rock_moss_set_01_3', 'rock_moss_set_01_4', 'rock_moss_set_01_5', 'rock_face_01_0', 'rock_face_02_0', 'mountainside_0', 'namaqualand_cliff_02_0', 'fern_02_1', 'fern_02_2', 'shrub_03_0'];
  E.light = async function (ctx) {
    const { scene, R, opt, q } = ctx, h = await new THREE.HDRLoader().loadAsync('tex/qwantani_sunset_puresky_1k.hdr' + q), d = h.image, w = d.width, a = d.data; h.mapping = THREE.EquirectangularReflectionMapping; let best = 0, bi = 0; const f = THREE.DataUtils.fromHalfFloat, half = a instanceof Uint16Array;
    for (let i = 0; i < a.length; i += 4) { const v = half ? f(a[i]) + f(a[i + 1]) : a[i] + a[i + 1]; if (v > best) { best = v; bi = i / 4; } }
    // xoay trời cho mặt trời trong ảnh trùng hướng nắng của cảnh
    const u = (bi % w + .5) / w, az = (u - .5) * 2 * PI, S = E.sunDir = new V3(-.74, .44, -.52).normalize(), want = Math.atan2(S.z, S.x), rot = -(want - az); scene.background = h; scene.environment = h; scene.backgroundRotation.set(0, rot, 0); scene.environmentRotation.set(0, rot, 0);
    scene.environmentIntensity = opt.lite ? .75 : .62; scene.backgroundIntensity = .85; scene.backgroundBlurriness = .02; scene.fog = new THREE.Fog(0xb59a82, 46, 150);
    scene.add(new THREE.HemisphereLight(0xaebfd6, 0x5d4a36, opt.lite ? .8 : .45)); const sun = E.sun = new THREE.DirectionalLight(0xffc68a, 4.4); sun.position.copy(S).multiplyScalar(46); scene.add(sun);
    if (!opt.lite) { sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); const s = sun.shadow.camera; s.left = s.bottom = -27; s.right = s.top = 27; s.near = 4; s.far = 95; sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; sun.shadow.radius = 4; }
    return sun;
  };
  E.build = async function (ctx) {
    const { scene, opt, G, M, q, scatter } = ctx, an = opt.lite ? 4 : 16;
    const [stone, side, peb, trail, grass] = await Promise.all([pbr('rock_tile_floor', 1, q, an), pbr('grey_stone_path', .3, q, an), pbr('ganges_river_pebbles', 1, q, an), pbr('rocky_trail', 1, q, an), pbr('leafy_grass', 1, q, an)]);
    // Bàn cờ: hai bệ đá hai bên sông
    const lines = carve(G, opt.lite ? 60 : 160), top = stoneTop(new THREE.MeshStandardMaterial(Object.assign({ roughness: 1, normalScale: new THREE.Vector2(1.1, 1.1) }, stone)), lines, opt.lite), sm = new THREE.MeshStandardMaterial(Object.assign({ roughness: 1, color: 0xb9ab98 }, side)); E.board = [];
    for (const s of [1, -1]) {
      const z0 = s > 0 ? E.CH : -E.HZ, z1 = s > 0 ? E.HZ : -E.CH, g = new THREE.PlaneGeometry(2 * E.HX - .2, E.HZ - E.CH - .2, 1, 1); g.rotateX(-PI / 2); const p = g.attributes.position; g.translate(0, .004, (z0 + z1) / 2); for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, p.getX(i) / 5.2, -p.getZ(i) / 5.2);
      const m = new THREE.Mesh(g, top); m.receiveShadow = true; scene.add(m, slab(E.HX, z0, z1, 0, 1.6, .1, sm), slab(E.HX + .5, z0 + (s > 0 ? -.0 : -.5), z1 + (s > 0 ? .5 : 0), -.2, 1.4, .07, sm)); E.board.push(m);
    }
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(30, 3), new THREE.MeshStandardMaterial(Object.assign({ roughness: .7, color: 0x9a9384 }, peb))); { const u = bed.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 14, u.getY(i) * 1.4); } bed.rotation.x = -PI / 2; bed.position.y = -1.0; scene.add(bed);
    buildGround(ctx, trail, grass); buildWater(ctx, E.sunDir); buildGrass(ctx);
    // Trại hai phe
    const camps = {}, fires = [];
    for (const s of [1, -1]) {
      const g = camps[s] = new THREE.Group(), f = (x, z, k, r = 0) => [x * s, z * s, k, r + (s > 0 ? PI : 0)]; scene.add(g);
scatter('leu_den', [f(-17.6, 11.6, 3.1, .9), f(18, 12.4, 3.1, -.9), f(-9.5, 22.6, 3, .1), f(9, 23, 3.1, -.15)], g);
      scatter('leu_vai', [f(-20.5, 17.5, 2.5, .6), f(21, 17.8, 2.5, -.6), f(3, 23.5, 2.5, 0), f(-15, 21, 2.4, .35)], g); scatter('choi', [f(-16.4, 6.6, 3.6, .4), f(17, 6.8, 3.6, -.4)], g, null, 0x7d8086);
      scatter('hom', [f(-15, 13.8, .62, .4), f(-15.2, 14.9, .55, 1.3), f(15.4, 14.6, .62, -.5), f(4.6, 18.8, .6, .2)], g); scatter('noi', [f(-14.6, 9.4, .9, 1), f(14.8, 9.8, .9, 2)], g); scatter('lua_trai', [f(-14.6, 9.4, .55, 0), f(14.8, 9.8, .55, 1)], g);
      scatter('trong', [f(-2.2, 17, 1.25, .2), f(2.2, 17, 1.25, -.2)], g); scatter('co', [f(-13.6, 14.6, 2.5), f(13.6, 14.6, 2.5), f(-4.2, 17.2, 2.5), f(4.2, 17.2, 2.5), f(-8.4, 20.4, 2.8), f(8.4, 20.4, 2.8)], g, s);
      for (const [x, z] of [[-13.2, 4.6], [13.2, 4.6], [-13.4, 11], [13.4, 11]]) fires.push({ x: x * s, z: z * s, s });
    }
    // Nhà tre và đội quân xếp hàng sau lưng mỗi phe
    for (const s of [1, -1]) {
      const g = camps[s], f = (x, z, k, a = 0) => [x * s, z * s, k, a + (s > 0 ? PI : 0)], men = [];
      scatter('nha_tre', [f(-19.2, 9.2, 2.3, 1.1), f(20.2, 15.2, 2.3, -1), f(-2.6, 24.5, 2.3, .1)], g, null, 0xb59a78);
      for (const cx of [-8.4, 8.4]) for (let i = 0; i < (opt.lite ? 4 : 8); i++) for (let j = 0; j < (opt.lite ? 2 : 4); j++) men.push(f(cx + (i - (opt.lite ? 1.5 : 3.5)) * 1.02 + Math.sin(i * 7.1 + j * 3.3) * .1, 15.6 + j * 1.05 + Math.sin(i * 3.7 + j * 5.1) * .1, .96 + .05 * Math.sin(i * 5 + j), .06 * Math.sin(i * 9 + j * 4)));
      ctx.army(men, g, s);
    }
    // Lư lửa đồng
    { const pr = [[0, 0], [.42, 0], [.36, .1], [.12, .2], [.1, .75], [.2, .85], [.5, 1.0], [.6, 1.25], [.55, 1.27], [.44, 1.08], [0, 1.02]].map(a => new THREE.Vector2(...a)), im = new THREE.InstancedMesh(new THREE.LatheGeometry(pr, 20), new THREE.MeshStandardMaterial({ color: 0x5a4326, metalness: .9, roughness: .45 }), fires.length), D = new THREE.Object3D(); fires.forEach((f, i) => { f.y = E.terrainY(f.x, f.z); D.position.set(f.x, f.y - .03, f.z); D.updateMatrix(); im.setMatrixAt(i, D.matrix); }); im.castShadow = !opt.lite; im.frustumCulled = false; scene.add(im); }
    // Cây, đá, núi
    const r = rngf(31), all = new THREE.Group(), rocks = [[], [], [], [], []], flower = [[], []], fern = [[], []], shrub = [], pick = a => a[r() * a.length | 0]; scene.add(all);
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (let i = 0; i < (opt.lite ? 9 : 26); i++) { const x = a * (12.6 + i * 1.5 + r()), half = 2.1 + Math.min(2.2, Math.max(0, Math.abs(x) - 12) * .16), z = bend(x) + b * (half + r() * 1.1); pick(rocks).push([x, z, .28 + r() * .5 + (i > 6 ? r() * .5 : 0), r() * 7, -.18]); if (r() < .7) pick(fern).push([x + r(), z + b * (.6 + r()), .8 + r() * .7, r() * 7]); }
    for (let i = 0; i < (opt.lite ? 14 : 70); i++) { const a = r() * 2 * PI, d = 22 + r() * 26, x = Math.cos(a) * d * 1.15, z = Math.sin(a) * d; if (Math.abs(z - bend(x)) < 5) continue; pick(rocks).push([x, z, .5 + r() * 1.3, r() * 7, -.3]); }
    for (let i = 0; i < (opt.lite ? 18 : 60); i++) { const a = r() * 2 * PI, d = 15 + r() * 14, x = Math.cos(a) * d * 1.1, z = Math.sin(a) * d; if ((Math.abs(x) < 13 && Math.abs(z) < 15) || E.terrainY(x, z) < E.WATER + .15) continue; if (r() < .5) shrub.push([x, z, 1.4 + r() * 1.3, r() * 7]); else pick(fern).push([x, z, .8 + r() * .7, r() * 7]); }
    [0, 1, 3, 4, 5].forEach((k, i) => scatter('rock_moss_set_01_' + k, rocks[i], all, null, 0xa79c8e)); 
    // Rừng rậm hai bên và phía xa: xanh, đỏ, vàng
    const W = ['soi_0', 'soi_1', 'tanbi_0', 'tanbi_1', 'thongr_0', 'thongr_1', 'thongr_2', 'phong_do', 'phong_vang'], wood = W.map(() => []), bush = [], put = [], TOP = opt.lite ? 60 : opt.mid ? 170 : 360;
    for (let i = 0; i < 9000 && put.length < TOP; i++) { const near = i < 3000, x = (r() - .5) * (opt.lite ? 84 : near ? 72 : 128), z = (r() - .5) * (opt.lite ? 84 : near ? 70 : 116), ax = Math.abs(x), az = Math.abs(z), out = Math.max((ax - 18.2 - fbm(z * .16 + 3, x > 0 ? 1.5 : 8.5) * 3) / 12, (az - 24.5) / 12), side = ax > 15.2 && az < 5.6; if (out < 0 && !side || Math.abs(z - bend(x)) < 3.9) continue; const gap = out > 1 ? 3.3 : 2.7; if (put.some(p => Math.hypot(p[0] - x, p[1] - z) < gap)) continue;
      put.push([x, z]); const u = r(), pineZone = fbm(x * .05 + 7, z * .05) > .5, warm = r() < (out < .5 ? .3 : .13), k = warm ? 7 + (r() < .45 ? 1 : 0) : pineZone ? 4 + (r() * 3 | 0) : r() * 4 | 0; wood[k].push([x, z, (.72 + r() * .42) * (side && out < 0 ? .62 : out < .25 ? .8 : 1), u * 7, -.08]); if (!opt.lite && !(opt.mid && put.length % 3)) bush.push([x + (r() - .5) * 3, z + (r() - .5) * 3, .7 + r() * .8, r() * 7]); }
    for (let i = 0; i < (opt.lite ? 9 : opt.mid ? 36 : 130); i++) { const a = r() * 2 * PI, x = Math.cos(a) * (14 + r() * 10), z = Math.sin(a) * (15.6 + r() * 9); if (Math.abs(x) < 13 && Math.abs(z) < 15 || Math.abs(z - bend(x)) < 3.3) continue; for (let j = 0; j < 4; j++) flower[j % 2].push([x + (r() - .5) * 1.1, z + (r() - .5) * 1.1, 1.3 + r() * .8, r() * 7]); }
    W.forEach((n, i) => scatter(n, wood[i], all)); scatter('bui_0', bush.filter(b => Math.abs(b[1] - bend(b[0])) > 3), all); scatter(opt.lite ? 'periwinkle_plant_5' : 'periwinkle_plant_1', flower[0], all); scatter(opt.lite ? 'periwinkle_plant_5' : 'periwinkle_plant_3', flower[1], all);
    scatter('fern_02_1', fern[0], all, null, 0x9fc07c); scatter('fern_02_2', fern[1], all, null, 0x9fc07c); scatter('shrub_03_0', shrub, all);
    const cl = [], mt = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 2 * PI + r() * .15, d = 74 + r() * 34, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(z) < 13) continue; (i % 2 ? cl : mt).push([x, z, i % 2 ? 2.2 + r() * 1.2 : 2.6 + r() * 1.9, -a - PI / 2 + (r() - .5) * .5, -5]); }
    scatter('namaqualand_cliff_02_0', cl, all, null, 0x9c968c); scatter('mountainside_0', mt, all, null, 0x9c968c); scatter('thap', [[-44, -30, 9, .4], [47, 26, 8, 2]], all);
    return { camps, fires };
  };
})();
