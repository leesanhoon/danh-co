/* Chiến trường cờ tướng: cảnh, quân, máy quay, cảnh đánh. Không biết luật; main.js bảo gì làm nấy.
   Ô = hàng*9+cột. Hàng 9 (phe đỏ) ở phía +z. */
(function () {
  'use strict';
  const G = 2.5, V3 = THREE.Vector3, PI = Math.PI;
  const VUA = window.CO === 'vua', UP = window.CO === 'up', NC = VUA ? 8 : 9, NS = VUA ? 64 : 90, HW = (NC - 1) / 2 * G, KIND = [0, 1, 2, 8, 4, 3, 7]; // cờ vua dùng lại cách diễn: xe đá = 3 (nặng như voi), tượng phù thuỷ = 8
  const GAP = ENV.GAP, X = s => (s % NC) * G - HW, Z = s => { if (VUA) return (s >> 3) * G - HW; const r = (s / 9) | 0; return (r - 4.5) * G + (r < 5 ? -GAP : GAP); }; // GAP: sông rộng thêm, chỉ là phần hình
  const GLYPH = VUA ? { 1: '♚♛♜♞  ♟♝', '-1': '♚♛♜♞  ♟♝' } : { 1: '帥仕相傌俥炮兵', '-1': '將士象馬車砲卒' };
  const BIG = 1.2, TOP = (VUA ? [0, 2.45, 2.3, 2.3, 2.45, 0, 0, 1.95, 2.35] : [0, 2.35, 2.2, 2.75, 2.75, 2.45, 2.1, 2.3]).map(x => x * 1.2);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = x => x * x * (3 - 2 * x);
  let R, scene, cam, sun, opt = {}, M = {}, pieces = new Map(), tweens = [], time = 0, water, fires = [], camps = {};
  let flat = false, view = 1, ring, lastA, lastB, checkRing, dots, caps, boardTex, labelsOn = true;
  const cine = { w: 0, on: false, k: 3, pos: new V3(), look: new V3(), p: new V3(), l: new V3(), fov: 34, hide: new Set(), fresh: true }; let slowT = 0, slowK = .12, post = null, flash, flashV = 0;
  const orbit = { yaw: 0, pitch: .66, zoom: 1, cy: 0, cp: .66, cz: 1, cv: 0, dist: 30, shake: 0 };
  const API = window.GFX = { speed: 1, G }, CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
  // Sương là là mặt đất, trôi chậm, chèn thẳng vào phần sương mù có sẵn của mọi vật liệu. MIST = [độ dày, phần lan vào bàn cờ, giờ, -]
  const MIST = new Float32Array(4); {
    const C = THREE.ShaderChunk; for (const l of Object.values(THREE.ShaderLib)) if (l.uniforms && l.uniforms.fogColor) l.uniforms.uMist = { value: MIST };
    C.fog_pars_vertex += '\n#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif'; C.fog_vertex += '\n#ifdef USE_FOG\nvFogW=(inverse(viewMatrix)*mvPosition).xyz;\n#endif'; C.fog_pars_fragment += '\n#ifdef USE_FOG\nvarying vec3 vFogW;uniform vec4 uMist;\n#endif';
    C.fog_fragment += `\n#ifdef USE_FOG
{vec2 q=vFogW.xz;float t=uMist.z,n=.5+.25*sin(q.x*.31+t*.35+sin(q.y*.23+t*.21)*1.7)+.25*sin(q.y*.37-t*.27+sin(q.x*.19-t*.17)*2.1),b=smoothstep(-1.5,3.,max(abs(q.x)-${ENV.HX.toFixed(2)},abs(q.y)-${ENV.HZ.toFixed(2)}));
float a=uMist.x*mix(uMist.y,1.,b)*exp(-max(vFogW.y+.4,0.)*mix(1.5,.5,n))*(.2+.95*n)*(1.-exp(-vFogDepth*.06));gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*1.12,clamp(a,0.,.9));}
#endif`;
  }

  // ---------- Tiện ích ----------
  const rngf = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const tween = (dur, fn) => new Promise(done => tweens.push({ t: 0, dur: Math.max(dur, 1e-3), fn, done }));
  const wait = d => tween(d, () => { });
  function canvas(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const a = Math.max(r, g, b), i = Math.min(r, g, b), l = (a + i) / 2, d = a - i; if (!d) return [0, 0, l]; const s = l > .5 ? d / (2 - a - i) : d / (a + i); return [(a === r ? (g - b) / d + (g < b ? 6 : 0) : a === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60, s, l]; };
  const rgb = (h, s, l) => { const f = n => { const k = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; };
  // Tô lại màu phe trên ảnh da của mẫu: đỏ -> xanh đen cho phe đen
  const isRed = (h, s) => (h < 22 || h > 338) && s > .33;
  const redK = (h, s, l) => h < 22 || h > 338 ? Math.max(0, Math.min(1, (s - .25) / .25)) * Math.max(0, Math.min(1, (.72 - l) / .2)) : 0; // vải đỏ sáng hơn, da thì không; chuyển dần để khỏi loang
  // Tượng đá: trắng ngà hoặc đen tuyền, giữ vàng của vương miện và ánh phép
  const statue = w => (h, s, l) => h > 165 && h < 205 && s > .45 && l > .3 ? (w ? null : [282, Math.min(1, s * 1.1), l]) : h > 32 && h < 58 && s > .42 && l > .22 ? [42, .62, Math.min(.62, l * 1.15)] : w ? [38, .17, .20 + l * (.33 + .27 * redK(h, s, l))] : [226 + 29 * redK(h, s, l), .16, .06 + l * .31];
  const PAINT = VUA ? Object.fromEntries(['vua', 'hau', 'tuong', 'ma', 'xe', 'tot'].map(n => ['cv_' + n, { 1: statue(true), '-1': statue(false) }])) : {
    linh: { 1: (h, s, l) => isRed(h, s) ? [4, Math.min(1, s * 1.15), Math.min(.6, l * 1.5)] : null, '-1': (h, s, l) => isRed(h, s) ? [212, s * .8, Math.min(.6, l * 1.4)] : null },
    ngua: { 1: (h, s, l) => h > 8 && h < 45 && s > .25 ? [21, s * .58, l * .74] : null, '-1': (h, s, l) => h < 45 || h > 338 ? [222, s * .07, .03 + l * .5] : null }, // ngựa ô: đen ánh xanh rất nhẹ
    voi: { '-1': (h, s, l) => isRed(h, s) ? [218, s * .8, l * .85] : null },
    choi: { '-1': (h, s, l) => isRed(h, s) ? [220, Math.min(.95, s * 1.4), l * .8] : null }, // sơn chòi đậm hơn để nắng chiều không át thành nâu
    xe: { '-1': (h, s, l) => isRed(h, s) ? [216, s * .7, l] : null }, phao: { '-1': (h, s, l) => isRed(h, s) ? [216, s * .7, l] : null },
    co: { '-1': (h, s, l) => isRed(h, s) ? [220, s * .4, l * .5] : null },
  };
  const SI_DA = l => [22, .34, l * .74]; // da sĩ gốc trắng bệch, tóc ánh xanh: chỉnh riêng, không nhuộm theo áo
  // Vùng đầu và bàn tay trên ảnh da (theo xương): trong đó giữ nguyên màu da
  function skinMask(name, w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = 3;
    M[name].scene.traverse(o => { if (!o.isSkinnedMesh) return; const g = o.geometry, uv = g.attributes.uv, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = g.index, n = ix ? ix.count : uv.count, keep = o.skeleton.bones.map(b => /^(head|neck|hand[LR])$/.test(b.name)), at = i => ix ? ix.getX(i) : i;
      const own = i => { let k = 0; for (let j = 0; j < 4; j++) if (keep[si.getComponent(i, j)]) k += sw.getComponent(i, j); return k > .35; };
      for (let i = 0; i < n; i += 3) { const t = [at(i), at(i + 1), at(i + 2)]; if (!t.some(own)) continue; x.beginPath(); t.forEach((v, j) => x[j ? 'lineTo' : 'moveTo'](uv.getX(v) * w, uv.getY(v) * h)); x.closePath(); x.fill(); x.stroke(); } });
    return x.getImageData(0, 0, w, h).data;
  }
  function repaint(tex, fn, skin) {
    const im = tex.image, k = opt.lite ? .5 : 1;
    const t = canvas(im.width * k | 0, im.height * k | 0, (c, w, h) => {
      c.drawImage(im, 0, 0, w, h); const d = c.getImageData(0, 0, w, h), p = d.data, mk = skin && skinMask(skin, w, h);
      for (let i = 0; i < p.length; i += 4) { const [a, b, l] = hsl(p[i], p[i + 1], p[i + 2]), o = mk && mk[i + 3] > 100 && a > 4 && a < 48 && b > .1 && !(skin === 'vua' && a > 30 && b > .45) ? (skin === 'si' && l > .45 ? SI_DA(l) : null) : skin === 'si' && mk[i + 3] > 100 && (l < .5 || b < .3) ? (l < .5 ? [24, .12, Math.min(.16, l * .6)] : SI_DA(l)) : fn(a, b, l); if (o) { const q = rgb(o[0], Math.min(1, o[1]), Math.min(1, o[2])); p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2]; } }
      c.putImageData(d, 0, 0);
    });
    t.flipY = false; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.channel = tex.channel; return t;
  }
  const matCache = {}, GLOW = { linh: .22, phao: .16, xe: .2, voi: .08, ngua: .06, cv_vua: .1, cv_hau: .1, cv_tuong: .1, cv_ma: .1, cv_xe: .1, cv_tot: .1 }; // tự sáng nhẹ để quân không chìm trong bóng
  const YEN_DEN = { yen_son: [.022, .055, .24], yen_vai: [.016, .032, .13] }; // yên ngựa phe đen: sơn và vải xanh, cùng tông chòi voi
  function sideMat(name, side, m) {
    const k = name + side + m.uuid; if (matCache[k]) return matCache[k];
    const o = m.clone(), pk = /^choi/.test(m.name) ? 'choi' : name, f = PAINT[pk] && PAINT[pk][side]; o.side = THREE.FrontSide;
    if (side < 0 && YEN_DEN[m.name]) o.color.setRGB(...YEN_DEN[m.name]);
    if (m.name === 'ngua') o.roughness = .72; // lông ngựa, không bóng như sơn
    if (f && o.map) o.map = repaint(o.map, f, name === 'si' || name === 'vua' ? name : null);
    if (opt.lite) { o.metalness = Math.min(o.metalness, .5); if (/^choi/.test(m.name) || name === 'xe' || name === 'phao') o.roughness = 1.4; } o.envMapIntensity = 1.25; if (o.normalScale) o.normalScale.setScalar(1.25); for (const k of ['map', 'normalMap', 'roughnessMap']) if (o[k]) o[k].anisotropy = 8; if (o.map && PAINT[name] && name !== 'co') { o.emissiveMap = o.map; o.emissive = new THREE.Color(0xffffff); o.emissiveIntensity = GLOW[name] || .05; } if (!opt.lite && name !== 'co') detail(o, /^(choi|yen|cuong)/.test(m.name) ? 'xe' : name); if (FACE[name]) faceOn(o, name, side); return matCache[k] = o;
  }

  // Khuôn mặt nét: ảnh mặt 512px (tools/faces.py) chiếu thẳng từ trước vào mẫu ở tư thế nghỉ. [tâm y, z nhỏ nhất, z lớn nhất]
  const FACE = { linh: [.62, 0, 1], cv_vua: [.69, 0, 1], cv_hau: [.73, 0, 1], cv_tuong: [.57, 0, 1], cv_tot: [.62, 0, 1] }, faceTex = {};
  function faceOn(m, name, side) {
    if (!faceTex[name]) return; const [cy, z0, z1] = FACE[name], old = m.onBeforeCompile, key = 'mat' + name + side + (opt.lite ? 'n' : ''); m.customProgramCacheKey = () => key;
    m.onBeforeCompile = (s, r) => {
      old.call(m, s, r); s.uniforms.faceMap = { value: faceTex[name] };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vFP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFP=vec4(position,normal.z);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vFP;uniform sampler2D faceMap;')
        .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
vec4 fc=texture2D(faceMap,vec2(vFP.x,vFP.y-(${cy.toFixed(3)}))/.28+.5);float fa=fc.a*smoothstep(.02,.25,vFP.w)*step(${z0.toFixed(3)},vFP.z)*step(vFP.z,${z1.toFixed(3)});
${VUA ? `float fl=dot(fc.rgb,vec3(.3,.59,.11));fc.rgb=${side > 0 ? 'vec3(.60,.49,.33)*(.04+1.35*fl)' : 'vec3(.135,.15,.25)*(.04+1.8*fl)'};` : ''}
diffuseColor.rgb=mix(diffuseColor.rgb,fc.rgb,fa);`)
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nroughnessFactor=mix(roughnessFactor,.58,fa);metalnessFactor*=1.-fa;')
        .replace('#include <clearcoat_normal_fragment_begin>', 'normal=normalize(mix(normal,nonPerturbedNormal,fa*.85));\n#include <clearcoat_normal_fragment_begin>')
        .replace('#include <lights_physical_fragment>', 'totalEmissiveRadiance=mix(totalEmissiveRadiance,fc.rgb*.16,fa);\n#include <lights_physical_fragment>');
    };
  }

  // Nhìn gần: sợi vải dệt, kim loại gõ búa, viền sáng ngược nắng, gấu áo lấm bụi
  function detail(m, name) {
    // Mỗi loại bề mặt một kiểu nhám: lông ngựa mịn, da voi nhăn, gỗ trơn, vải dệt
    const skin = VUA ? 'hm*.35' : /^(choi|yen|cuong)/.test(m.name) ? 'hm*.12' : { ngua: 'n3(vBP*vec3(260.,70.,110.))*.35', voi: 'n3(vBP*vec3(60.,150.,60.))*1.3', xe: 'hm*.12', phao: 'hm*.12' }[name] || 'wv*.12+n3(vBP*vec3(22.,6.,22.))*6.';
    const y0 = M[name].min.toFixed(3); const son = !VUA && (name === 'xe' || name === 'phao' || /^(choi|yen|cuong)/.test(m.name)); // đồ gỗ sơn: xe, pháo, chòi voi
    m.customProgramCacheKey = () => 'ct' + name + (son ? 's' : '') + (/^(choi|yen|cuong)/.test(m.name) ? 'c' : '');
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBP=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vBP;
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
float px=length(fwidth(vBP)),nearK=1.-smoothstep(.0025,.009,px),hb=vBP.y-(${y0}),grime=n3(vBP*9.);
diffuseColor.rgb*=mix(1.,.80+.4*n3(vBP*38.),.8*nearK); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.115,.07),(1.-smoothstep(.02,.34,hb+.16*(grime-.5)))*${VUA ? '.18' : /^(choi|yen|cuong)/.test(m.name) ? '0.' : '.55'});`) // chòi ở trên lưng voi, không dính bụi đất chân quân
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nfloat mt=smoothstep(.25,.7,metalnessFactor); roughnessFactor=clamp(mix(roughnessFactor,roughnessFactor*.72+.22*(grime-.4),mt),.16,1.);' + (son ? 'roughnessFactor=max(roughnessFactor,mix(.68,.16,mt));' : '')) // sơn và gỗ không loá trắng khi ngược nắng, vẫn nhận ra màu phe
       
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{float wv=sin((vBP.x+vBP.z)*900.)*sin(vBP.y*900.)*(1.-smoothstep(.0008,.0022,px)),hm=n3(vBP*70.)*2.6,hh=mix(${skin},hm,mt)*.0011*nearK;vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 gd=sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2);vec3 nn=abs(dt)*normal+gd;float nl=dot(nn,nn);if(nl>1e-20&&nl<1e20)normal=nn/sqrt(nl);}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{float rm=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.5);totalEmissiveRadiance+=(diffuseColor.rgb*.9+.05)*vec3(1.,.72,.42)*rm*(.35+.5*nearK)*${son ? '.15' : '1.'};}`); // mặt phẳng nhìn xiên: viền sáng phủ kín cả tấm làm sai màu sơn
    };
  }

  // ---------- Diễn viên và quân ----------
  function actor(name, side, scale) {
    const src = M[name], obj = THREE.SkeletonUtils.clone(src.scene), g = new THREE.Group();
    obj.position.y = -src.min; g.add(obj); g.scale.setScalar(scale);
    obj.traverse(o => { if (o.isMesh) { o.material = sideMat(name, side, o.material); o.castShadow = !opt.lite; o.receiveShadow = !opt.lite; o.frustumCulled = false; } });
    const mixer = new THREE.AnimationMixer(obj), acts = {};
    for (const c of src.animations) acts[c.name] = mixer.clipAction(c);
    return { name, g, obj, mixer, acts, cur: null };
  }
  function play(a, name, once, fade = .18, rate = 1) {
    if (a.lock) name = name === 'attack' && a.acts[a.lock + 'Atk'] ? a.lock + 'Atk' : a.lock; if (a.lock) once = name !== a.lock; const n = a.acts[name] || a.acts.idle; if (!n) { if (a.cur) { a.cur.stop(); a.cur = null; } return; }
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
      const D = P.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), sg * .74)).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), .55)).multiply(P), q = new THREE.Quaternion();
      for (const t of c.tracks) if (t.name === b + '.quaternion') { t.values = t.values.slice(); for (let i = 0; i < t.values.length; i += 4) { q.fromArray(t.values, i).premultiply(D).toArray(t.values, i); } }
    }
    // cẳng chân buông xuống bàn đạp thay vì gập ra sau
    mx.stopAllAction(); mx.clipAction(c).play(); mx.setTime(.01); o.updateMatrixWorld(true);
    for (const [b, f, sg] of [['shinR', 'footR', -1], ['shinL', 'footL', 1]]) {
      const n = o.getObjectByName(b), e = o.getObjectByName(f); if (!n || !e) continue;
      const dir = e.getWorldPosition(new V3()).sub(n.getWorldPosition(new V3())).normalize(), Q = n.parent.getWorldQuaternion(new THREE.Quaternion()), q = new THREE.Quaternion();
      const D = Q.clone().invert().multiply(new THREE.Quaternion().setFromUnitVectors(dir, new V3(sg * .12, -1, -.08).normalize())).multiply(Q);
      for (const t of c.tracks) if (t.name === b + '.quaternion') { t.values = t.values.slice(); for (let i = 0; i < t.values.length; i += 4) q.fromArray(t.values, i).premultiply(D).toArray(t.values, i); }
    }
    const atk = src.animations.find(a => a.name === 'attack'), upper = /^(chest|neck|head|arm|fore|hand)/, leg = t => !upper.test(t.name), cuong = /^(arm|fore|hand)L\b/; // tay trái kỵ sĩ luôn giữ cương, chỉ tay phải chém
    if (atk) for (const [n, base] of [['rideAtk', c], ['idleAtk', src.animations.find(a => a.name === 'idle')]]) src.animations.push(new THREE.AnimationClip(n, -1, [...base.tracks.filter(t => leg(t) || n === 'rideAtk' && cuong.test(t.name)).map(t => t.clone().trim(0, atk.duration)), ...atk.tracks.filter(t => upper.test(t.name) && !(n === 'rideAtk' && cuong.test(t.name))).map(t => t.clone())]));
    src.animations.push(c); M.rideHip = hips.getWorldPosition(new V3()).y - src.min;
  }
  // Vạt áo kỵ sĩ: kéo vải ôm sát trục đùi và cẳng chân, chỉ dùng cho người cưỡi, lính đi bộ giữ lưới gốc
  const rideGeo = new Map();
  function drape(m) {
    if (rideGeo.has(m.geometry)) return rideGeo.get(m.geometry);
    const g = m.geometry.clone(), K = m.skeleton, id = n => K.bones.findIndex(b => b.name === n), at = n => new V3().setFromMatrixPosition(K.boneInverses[id(n)].clone().invert());
    const L = ['L', 'R'].map(e => ({ b: [id('thigh' + e), id('shin' + e)], J: [at('thigh' + e), at('shin' + e), at('foot' + e)] })), p0 = g.attributes.position, ps = g.attributes.position = new THREE.BufferAttribute(new Float32Array(p0.count * 3), 3), si = g.attributes.skinIndex, sw = g.attributes.skinWeight, inv = m.bindMatrix.clone().invert();
    const p = new V3(), q = new V3(), c = new V3(), d = new V3(), best = new V3(); let n = 0, vo = 0;
    // vỏ kiếm: xoay quanh chỗ đeo ở hông cho buông xuôi, không chĩa ngang qua yên
    const hip = id('hips'), chot = new V3(.301, -.107, -.115), quay = new THREE.Quaternion().setFromUnitVectors(new V3(.09, -.239, -.275).normalize(), new V3(.16, -.86, -.48).normalize());
    const gom = new Map(), nhom = new Int32Array(ps.count), dich = new Uint8Array(ps.count), bo = new Uint8Array(ps.count);
    for (let i = 0; i < ps.count; i++) {
      p.fromBufferAttribute(p0, i); ps.setXYZ(i, p.x, p.y, p.z); const key = p.x.toFixed(4) + ',' + p.y.toFixed(4) + ',' + p.z.toFixed(4); if (!gom.has(key)) gom.set(key, gom.size); nhom[i] = gom.get(key);
      p.applyMatrix4(m.bindMatrix);
      if (p.x > .26 && p.y < .22 && p.z < -.10 && si.getX(i) === hip && sw.getX(i) > .98) { p.sub(chot).applyQuaternion(quay).add(chot).applyMatrix4(inv); ps.setXYZ(i, p.x, p.y, p.z); vo++; continue; } q.set(0, 0, 0); let tot = 0;
      for (const l of L) {
        let w = 0; for (let j = 0; j < 4; j++) if (l.b.includes(si.getComponent(i, j))) w += sw.getComponent(i, j); if (w < .02) continue;
        let far = 1e9, doc = 0; for (let k = 0; k < 2; k++) { d.copy(l.J[k + 1]).sub(l.J[k]); c.copy(p).sub(l.J[k]); const u = clamp(c.dot(d) / d.lengthSq(), 0, 1); c.copy(l.J[k]).addScaledVector(d, u); const x = c.distanceTo(p); if (x < far) { far = x; doc = k + u; best.copy(c); } }
        if (far > .10) { if (doc > .35) bo[nhom[i]] = 1; const to = .10 + (far - .10) * .02; q.addScaledVector(c.copy(p).sub(best), (to / far - 1) * w); tot += w; }
      }
      if (tot) { p.add(q).applyMatrix4(inv); ps.setXYZ(i, p.x, p.y, p.z); dich[nhom[i]] = 1; n++; }
    }
    // làm mềm phần vải đã kéo và tính lại pháp tuyến, để hết mảng phẳng mép sắc
    const G = gom.size, X = new Float32Array(G * 3), ix = g.index, N = ix ? ix.count : ps.count, at3 = k => nhom[ix ? ix.getX(k) : k];
    for (let i = 0; i < ps.count; i++) X.set([ps.getX(i), ps.getY(i), ps.getZ(i)], nhom[i] * 3);
    for (let lan = 0; lan < 26; lan++) {
      const S = new Float32Array(G * 3), D = new Float32Array(G);
      for (let k = 0; k < N; k += 3) for (let e = 0; e < 3; e++) { const a = at3(k + e), b = at3(k + (e + 1) % 3); for (let j = 0; j < 3; j++) { S[a * 3 + j] += X[b * 3 + j]; S[b * 3 + j] += X[a * 3 + j]; } D[a]++; D[b]++; }
      for (let a = 0; a < G; a++) if (dich[a] && D[a]) for (let j = 0; j < 3; j++) X[a * 3 + j] += (S[a * 3 + j] / D[a] - X[a * 3 + j]) * .5;
    }
    const F = new Float32Array(G * 3), no = g.attributes.normal, n1 = new THREE.BufferAttribute(new Float32Array(ps.count * 3), 3);
    for (let k = 0; k < N; k += 3) { const t = [at3(k), at3(k + 1), at3(k + 2)]; p.fromArray(X, t[0] * 3); q.fromArray(X, t[1] * 3).sub(p); c.fromArray(X, t[2] * 3).sub(p); q.cross(c); for (const a of t) { F[a * 3] += q.x; F[a * 3 + 1] += q.y; F[a * 3 + 2] += q.z; } }
    for (let i = 0; i < ps.count; i++) { const a = nhom[i]; if (dich[a]) { ps.setXYZ(i, X[a * 3], X[a * 3 + 1], X[a * 3 + 2]); p.fromArray(F, a * 3).normalize(); } else p.fromBufferAttribute(no, i); n1.setXYZ(i, p.x, p.y, p.z); }
    g.attributes.normal = n1;
    // vải cũ từ giữa đùi trở xuống đã có vạt áo mới thay: bỏ hẳn, khỏi lòi ra dưới viền
    const giu = []; for (let k = 0; k < N; k += 3) if (!(bo[at3(k)] && bo[at3(k + 1)] && bo[at3(k + 2)])) for (let e = 0; e < 3; e++) giu.push(ix ? ix.getX(k + e) : k + e);
    g.userData.cat = (N - giu.length) / 3; g.setIndex(giu);
    const va = new Float32Array(ps.count); for (let i = 0; i < ps.count; i++) va[i] = dich[nhom[i]]; g.setAttribute('aVai', new THREE.BufferAttribute(va, 1));
    ps.needsUpdate = true; g.userData.keo = n; g.userData.vo = vo; rideGeo.set(m.geometry, g); return g;
  }
  // Lớp lót vạt áo màu nhạt lộ ra khi ngồi xoạc chân: nhuộm về màu phe, giữ nguyên giáp và phần không phải vải
  // Bản mờ dần của vật liệu: clone() của three.js bỏ mất phần tô màu phe, phải chép tay, nếu không quân đổi màu và phải dựng lại kiểu vẽ
  function banMo(m) { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.transparent = true; return c; }
  // Gói mẫu ngựa và võ tướng (tools/dong_goi.py)
  // Sĩ cầm trượng dài, lăn người thì trượng xuyên thân: né bằng bước chạy
  function khongLan(g) { const c = g.animations.find(a => a.name === 'run').clone(); c.name = 'roll'; g.animations = g.animations.filter(a => a.name !== 'roll').concat(c); return g; }
  async function moGoi(u) {
    const f = await fetch(u); if (!f.ok) throw new Error('goi ' + f.status); const b = new Uint8Array(await f.arrayBuffer()), K = 'danh-co-3d'; for (let i = 0; i < b.length; i++) b[i] ^= K.charCodeAt(i % K.length) ^ (i * 7 & 255);
    const n = new DataView(b.buffer).getUint32(0, true), o = {}; let p = 4 + n; for (const [k, l] of JSON.parse(new TextDecoder().decode(b.subarray(4, p)))) { o[k] = b.slice(p, p + l).buffer; p += l; } return o;
  }
  // Quân Tốt (tools/tot): áo theo màu phe (vùng áo tính sẵn theo xương), cán giáo tre, mặt trong nón bỏ màu đỏ của mẫu gốc
  const totMat = {};
  function docGiao(g) { // khoảng cách dọc cán, tính từ đuôi giáo
    if (g.attributes.aDoc) return; const P = g.attributes.position, n = P.count, a = new V3(), b = new V3(), p = new V3(), xa = (q, o) => { let d = -1; for (let i = 0; i < n; i++) { p.fromBufferAttribute(P, i); const e = p.distanceTo(q); if (e > d) { d = e; o.copy(p); } } };
    xa(p.clone().fromBufferAttribute(P, 0), a); xa(a.clone(), b); const L = a.distanceTo(b), dem = q => { let k = 0; for (let i = 0; i < n; i++) if (p.fromBufferAttribute(P, i).distanceTo(q) < L * .13) k++; return k; }; if (dem(a) > dem(b)) { const t = a.clone(); a.copy(b); b.copy(t); }
    b.sub(a).normalize(); const D = new Float32Array(n); for (let i = 0; i < n; i++) D[i] = p.fromBufferAttribute(P, i).sub(a).dot(b) / L * 2.35; g.setAttribute('aDoc', new THREE.BufferAttribute(D, 1));
  }
  function totPhe(m, side) {
    const k = side + m.uuid; if (totMat[k]) return totMat[k]; const o = m.clone(), old = m.onBeforeCompile, key = m.customProgramCacheKey(), ten = m.name; o.customProgramCacheKey = () => key + 'tot' + ten + side;
    if (ten === 'non' || ten === 'khien') o.side = THREE.DoubleSide;
    o.onBeforeCompile = (s, r) => {
      old.call(o, s, r); const at = { tot: '_vung', giao: 'aDoc' }[ten];
      if (at) { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float ${at};varying float vTot;`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvTot=${at};`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTot;'); }
      const mau = { tot: `float tK=smoothstep(.90,1.04,diffuseColor.b/max(diffuseColor.r,.0005))*smoothstep(.35,.65,vTot);diffuseColor.rgb=mix(diffuseColor.rgb,${side > 0 ? 'vec3(.451,.0137,.008)' : 'vec3(.0103,.0307,.162)'}*min(diffuseColor.b*8.,1.6),tK);`,
        giao: 'float tre=1.-step(2.06,vTot),dot_=1.-step(.012,mod(vTot,.26));diffuseColor.rgb=mix(diffuseColor.rgb,mix(mix(vec3(.36,.24,.08),vec3(.55,.41,.17),.5+.5*sin(vTot*23.)*sin(vTot*7.)),vec3(.13,.08,.03),dot_),tre);',
        non: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.20,.10),smoothstep(3.,4.5,diffuseColor.r/max(diffuseColor.g,.0005)));' }[ten];
      if (mau) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + mau);
      if (ten === 'tot') s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor=max(roughnessFactor,.6);metalnessFactor=0.;');
      if (ten === 'giao') s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.55,tre);metalnessFactor*=1.-tre;');
    };
    return totMat[k] = o;
  }
  // Quân Sĩ (tools/si): áo khoác và đai theo màu phe, giữ da, tóc, áo trong, quần, mũ đen, trượng gỗ
  function siPhe(m, side) {
    const k = 'si' + side + m.uuid; if (totMat[k]) return totMat[k]; const o = m.clone(), old = m.onBeforeCompile, key = m.customProgramCacheKey(), ten = m.name.split('.')[0]; o.customProgramCacheKey = () => key + 'siv' + ten + side;
    if (ten === 'mu') o.side = THREE.DoubleSide;
    if (ten === 'si') o.onBeforeCompile = (s, r) => {
      old.call(o, s, r);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float _vung,_toc;varying vec2 vSi;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSi=vec2(_vung,_toc);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSi;').replace('#include <map_fragment>', `#include <map_fragment>
{vec3 c=diffuseColor.rgb;float sK=smoothstep(1.05,1.25,c.r/max(c.b,.0005))*(1.-smoothstep(2.8,3.4,c.r/max(c.g,.0005)))*vSi.x*mix(1.,1.-smoothstep(.22,.32,c.g),vSi.y);diffuseColor.rgb=mix(c,${side > 0 ? 'vec3(.451,.0137,.008)' : 'vec3(.014,.050,.150)'}*min(c.g*6.,1.6),sK);}`)
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor=max(roughnessFactor,.6);metalnessFactor=0.;');
    };
    return totMat[k] = o;
  }
  // Quân Tướng (tools/tuong): vải theo màu phe, giữ giáp đồng, da; tóc và lông mày bạc. _vunga: áo, tóc, ngưỡng thấp; _vungb: đai và cổ áo, da
  function vuaPhe(m, side) {
    const k = 'vua' + side + m.uuid; if (totMat[k]) return totMat[k]; const o = m.clone(), old = m.onBeforeCompile, key = m.customProgramCacheKey(), ten = m.name.split('.')[0]; o.customProgramCacheKey = () => key + 'vuav' + ten + side;
    if (ten === 'rau' || ten === 'raulot') { o.side = THREE.DoubleSide; o.onBeforeCompile = (s, r) => { old.call(o, s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; } // hai mặt sợi cùng một hướng sáng, không lấp lánh
    if (ten === 'tuong') o.onBeforeCompile = (s, r) => {
      old.call(o, s, r);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 _vunga,_vungb;varying vec3 vVa,vVb;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvVa=_vunga;vVb=_vungb;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vVa,vVb;\nfloat dc(float v,float a,float b){return clamp((v-a)/(b-a),0.,1.);}').replace('#include <map_fragment>', `#include <map_fragment>
{vec3 c=diffuseColor.rgb;float ti=c.r/(c.g+.002),kl=0.;
#ifdef USE_METALNESSMAP
kl=texture2D(metalnessMap,vMetalnessMapUv).b;
#endif
float mk=mix(dc(ti,3.2,4.6),dc(ti,2.3,3.3),vVa.z)*dc(c.r,.010,.035)*vVa.x*max(1.-dc(kl,.30,.55),max(dc(ti,5.,7.),vVb.x*dc(ti,3.,4.2)));
vec3 d=mix(c,${side > 0 ? 'vec3(.451,.0137,.008)' : 'vec3(.014,.050,.150)'}*min(c.r*2.4,1.5),mk);
d=mix(d,vec3(1.,.98,.94)*min(c.g*7.+.10,.62),(1.-dc(c.r,.08,.20))*vVa.y);
diffuseColor.rgb=mix(d,d*vec3(.70,.65,.60),vVb.y*dc(c.r,.20,.34));}`)
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor=max(roughnessFactor,.46);');
    };
    return totMat[k] = o;
  }
  function rauDay(g) { // râu Tướng: nhân thêm hai lớp lệch nhẹ quanh trục giữa mặt cho dày, bản nhẹ giữ một lớp
    const L = []; g.scene.traverse(q => { if (q.isSkinnedMesh && q.material.name === 'rau') L.push(q); }); if (opt.lite) return g;
    const T = new THREE.Matrix4().makeTranslation(.0133, .640, .112).multiply(new THREE.Matrix4().makeRotationY(6 * PI / 180)), N = T.clone().invert();
    for (const q of L) for (const [dx, dy, dz, kx] of [[.0025, -.002, -.003, .95], [-.0025, .002, -.003, 1.04]]) { const c = q.clone(), e = c.geometry = q.geometry.clone(); e.setAttribute('position', q.geometry.attributes.position.clone()); e.attributes.position.applyMatrix4(T.clone().multiply(new THREE.Matrix4().makeTranslation(dx, dy, dz)).multiply(new THREE.Matrix4().makeScale(kx, 1, 1)).multiply(N)); q.parent.add(c); }
    return g;
  }
  const lotCache = {};
  function lotMat(m, side) {
    const k = side + m.uuid; if (lotCache[k]) return lotCache[k];
    const o = m.clone(), old = m.onBeforeCompile, key = m.customProgramCacheKey(); o.customProgramCacheKey = () => key + 'lot' + side;
    o.onBeforeCompile = (s, r) => {
      old.call(o, s, r);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aVai;varying float vVai;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvVai=aVai;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vVai;')
        .replace('#include <map_fragment>', `#include <map_fragment>
float lmx=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)),lmn=min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)),lot=smoothstep(.4,.9,vVai)*smoothstep(.10,.24,lmx)*(1.-smoothstep(.45,.70,(lmx-lmn)/max(lmx,.001)));
diffuseColor.rgb=mix(diffuseColor.rgb,${side > 0 ? 'vec3(.34,.022,.016)' : 'vec3(.018,.075,.32)'}*(.55+.6*lmx),lot);`)
        .replace('#include <lights_physical_fragment>', `float vaiM=smoothstep(.3,.8,vVai)*(1.-smoothstep(.25,.6,metalnessFactor)); // vải: không loá viền sáng, không phản trời
totalEmissiveRadiance*=1.-.92*max(lot,vaiM); roughnessFactor=mix(roughnessFactor,1.,vaiM); metalnessFactor*=1.-vaiM;
#include <lights_physical_fragment>
material.specularColor*=1.-.85*vaiM; material.specularF90*=1.-.85*vaiM;`);
    };
    return lotCache[k] = o;
  }
  // Vạt áo cưỡi ngựa: mỗi đùi một tấm vải có nếp, ôm từ hông qua gối, gắn theo xương đùi và cẳng chân
  const vatGeo = new WeakMap(), vatMat = {};
  function vatAo(m, side) {
    const K = m.skeleton; let g = vatGeo.get(m.geometry);
    if (!g) {
      const id = n => K.bones.findIndex(b => b.name === n), at = n => new V3().setFromMatrixPosition(K.boneInverses[id(n)].clone().invert());
      const P = [], C = [], I = [], W = [], X = [], nu = 36, nv = 22;
      for (const e of ['L', 'R']) {
        const a = at('thigh' + e), b = at('shin' + e), c = at('foot' + e), sx = Math.sign(a.x) || 1, o = P.length / 3, q = new V3();
        for (let j = 0; j <= nv; j++) {
          const t = j / nv * 1.5; if (t < 1) q.lerpVectors(a, b, t); else q.lerpVectors(b, c, t - 1);
          const w = smooth01((t - .8) / .4), f = j / nv;
          for (let i = 0; i <= nu; i++) {
            const u = i / nu, g0 = -1.9 + u * 4.1, nep = Math.sin(u * 31 + sx) * .6 + Math.sin(u * 17 + 1.3) * .4, R = .135 + .035 * f + .034 * f * nep;
            P.push(q.x + sx * Math.cos(g0) * R, q.y - .012 * f * nep, q.z + Math.sin(g0) * R);
            const vien = j >= nv - 1 || i < 1 || i >= nu; C.push(...(vien ? [1, 0, 0] : [0, 0, 0]));
            I.push(id('thigh' + e), id('shin' + e), 0, 0); W.push(1 - w, w, 0, 0);
          }
        }
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = o + j * (nu + 1) + i, l = k + nu + 1; sx > 0 ? X.push(k, k + 1, l, k + 1, l + 1, l) : X.push(k, l, k + 1, k + 1, l, l + 1); }
      }
      g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(X); g.computeVertexNormals(); vatGeo.set(m.geometry, g);
    }
    if (!vatMat[side]) {
      const o = vatMat[side] = new THREE.MeshStandardMaterial({ color: side > 0 ? 0x9c1f16 : 0x1a3170, roughness: .95, metalness: 0, side: THREE.DoubleSide, vertexColors: true, envMapIntensity: .4 });
      o.customProgramCacheKey = () => 'vatao'; o.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.31,.09),smoothstep(.3,.6,vColor.r));'); };
    }
    const v = new THREE.SkinnedMesh(g, vatMat[side]); v.name = 'vat_ao'; v.frustumCulled = false; v.castShadow = v.receiveShadow = !opt.lite; m.parent.add(v); v.bind(K, new THREE.Matrix4()); return v;
  }
  const smooth01 = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  // Thế cưỡi của võ tướng: hông trong lòng yên, gối và khuỷu tính theo hai khúc xương để bàn chân đạp đúng bàn đạp, tay trái cầm cương
  const YEN = { y: 1.365, z: -.09, k: .9 / 1.12 };
  function rideTuong() {
    const src = M.tuong, o = THREE.SkeletonUtils.clone(src.scene), B = n => o.getObjectByName(n), W = b => b.getWorldPosition(new V3()), WQ = b => b.getWorldQuaternion(new THREE.Quaternion()); o.updateMatrixWorld(true);
    // thân trên theo đúng khung đầu của động tác đứng chờ, để tay, kiếm và áo choàng tính ra khớp với lúc chơi
    for (const t of src.animations.find(a => a.name === 'idle').tracks) { const q = /^(chest|neck|head)\.quaternion$/.exec(t.name); if (q) { const b = B(q[1]), z = b.quaternion.clone(); b.quaternion.fromArray(t.values, 0); (API.lech = API.lech || {})[q[1]] = +(z.angleTo(b.quaternion) * 57.3).toFixed(1); } } o.updateMatrixWorld(true);
    const H = W(B('hips')), nghi = {}; for (const n of ['footL', 'footR']) nghi[n] = WQ(B(n)); src.hipY = H.y;
    const xoay = (b, q) => { const P = WQ(b.parent); b.quaternion.premultiply(P.clone().invert().multiply(q).multiply(P)); o.updateMatrixWorld(true); };
    const huong = (b, den, dich) => xoay(b, new THREE.Quaternion().setFromUnitVectors(W(den).sub(W(b)).normalize(), dich.clone().sub(W(b)).normalize()));
    const haiKhuc = (a, b, c, dich, cuc) => { a = B(a); b = B(b); c = B(c); const A = W(a), l1 = A.distanceTo(W(b)), l2 = W(b).distanceTo(W(c)), D = dich.clone().sub(A), d = Math.min(D.length(), (l1 + l2) * .995), n = D.normalize(), x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), v = cuc.clone().addScaledVector(n, -cuc.dot(n)).normalize(); huong(a, b, A.clone().addScaledVector(n, x).addScaledVector(v, h)); huong(b, c, A.clone().addScaledVector(n, d)); };
    for (const [x, g] of [['L', 1], ['R', -1]]) {
      haiKhuc('thigh' + x, 'shin' + x, 'foot' + x, H.clone().add(new V3(g * .285, .838 - YEN.y, -.03 - YEN.z).divideScalar(YEN.k)), new V3(g * .55, .1, 1));
      const f = B('foot' + x); f.quaternion.copy(WQ(f.parent).invert().multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), g * .12)).multiply(nghi['foot' + x])); o.updateMatrixWorld(true);
      haiKhuc('arm' + x, 'fore' + x, 'hand' + x, H.clone().add(g > 0 ? new V3(.13, .08, .28) : new V3(-.31, .05, .24)), new V3(g * .6, -.6, -.6));
    }
    // kiếm dựng đứng, hơi chếch ra trước và ra ngoài, không chạm cổ ngựa
    { const h = B('handR'), d = new V3(0, 1, 0).applyEuler(new THREE.Euler(SW.x, 0, SW.z)).applyQuaternion(WQ(h)); xoay(h, new THREE.Quaternion().setFromUnitVectors(d.normalize(), new V3(-.3, .88, .36).normalize())); }
    const cu = B('capeU'), cl = B('capeL'); huong(cu, cl, W(cu).add(new V3(0, -.95, -.2))); const t = W(cl), dn = t.clone().sub(W(cu)).normalize(); xoay(cl, new THREE.Quaternion().setFromUnitVectors(dn, new V3(0, -.3, -.95).normalize()));
    choangRu(src, o, H);
    const find = n => src.animations.find(a => a.name === n), idle = find('idle'), atk = find('attack'), giu = ['hips', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'capeU', 'capeL'];
    const co = (ds, T) => ds.flatMap(n => { const b = B(n), q = b.quaternion.toArray(), r = [new THREE.QuaternionKeyframeTrack(n + '.quaternion', [0, T], [...q, ...q])]; if (n === 'hips') { const p = b.position.toArray(); r.push(new THREE.VectorKeyframeTrack(n + '.position', [0, T], [...p, ...p])); } return r; });
    const lay = (c, rx) => c.tracks.filter(t => rx.test(t.name)).map(t => t.clone());
    src.animations.push(new THREE.AnimationClip('ride', -1, [...co(giu, idle.duration), ...lay(idle, /^(chest|neck|head)\./)]), new THREE.AnimationClip('rideAtk', -1, [...co(giu.filter(n => !/^(arm|fore|hand)R$/.test(n)), atk.duration), ...lay(atk, /^(chest|neck|head|armR|foreR|handR)\./)]));
  }
  // Áo choàng rủ ôm hai bên mông ngựa: hạ mép ngoài và đuôi áo theo hướng xuống của thế cưỡi; ghi sẵn phần nào là áo choàng, phần nào là da để nhuộm
  // LUNG: độ cao mặt lưng và mông ngựa đo từ mẫu, hàng z -.25 → -.65, cột |x| 0 → .2
  const LUNG = [[1.300, 1.296, 1.285, 1.240, 1.160], [1.250, 1.246, 1.235, 1.195, 1.120], [1.232, 1.228, 1.215, 1.180, 1.112], [1.234, 1.230, 1.218, 1.197, 1.148], [1.236, 1.230, 1.219, 1.200, 1.154], [1.235, 1.227, 1.215, 1.195, 1.151], [1.226, 1.219, 1.204, 1.182, 1.133], [1.211, 1.202, 1.188, 1.162, 1.111], [1.189, 1.178, 1.162, 1.131, 1.073]];
  function lungNgua(x, z) { const a = clamp((-.25 - z) / .05, 0, 7.999), b = clamp(x / .05, 0, 3.999), i = a | 0, j = b | 0, u = a - i, w = b - j; return (LUNG[i][j] * (1 - w) + LUNG[i][j + 1] * w) * (1 - u) + (LUNG[i + 1][j] * (1 - w) + LUNG[i + 1][j + 1] * w) * u; }
  // NAM: tâm nắm tay trong hệ xương bàn tay; các ngón cuộn quanh tâm này để ôm chuôi kiếm và dây cương
  const NAM = API.NAM = { x: .038, y: .1 };
  function choangRu(src, o, H) {
    const v = new V3(), a = new V3(), b = new V3(), c = new V3(), X = new THREE.Matrix4(), Y = new THREE.Matrix4(), goc = []; o.traverse(m => m.isSkinnedMesh && goc.push(m)); let mi = 0;
    src.scene.traverse(m => {
      if (!m.isSkinnedMesh) return; const m2 = goc[mi++], g = m.geometry = m.geometry.clone(), P = g.attributes.position, N = g.attributes.normal, I = g.attributes.skinIndex, S = g.attributes.skinWeight, ten = m.skeleton.bones.map(b => b.name), n = P.count, vai = new Float32Array(n), da = new Float32Array(n), doi = new Uint8Array(n), key = [];
      const BM = m2.skeleton.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, m2.skeleton.boneInverses[i]).multiply(m2.bindMatrix));
      for (let i = 0; i < n; i++) {
        let l = 0; X.elements.fill(0); for (let k = 0; k < 4; k++) { const w = S.getComponent(i, k), id = I.getComponent(i, k), t = ten[id]; if (/^cape/.test(t)) vai[i] += w; if (/^(hand|head|neck)/.test(t)) da[i] += w; for (let e = 0; e < 16; e++) X.elements[e] += BM[id].elements[e] * w; }
        v.fromBufferAttribute(P, i); key.push(v.toArray().map(x => Math.round(x * 2e4)).join());
        for (const t of ['handR', 'handL']) {
          const id = ten.indexOf(t), g = t === 'handR' ? 1 : -1; let w = 0; for (let k = 0; k < 4; k++) if (I.getComponent(i, k) === id) w += S.getComponent(i, k); if (w < .5) continue;
          Y.multiplyMatrices(m.skeleton.boneInverses[id], m.bindMatrix); c.copy(v).applyMatrix4(Y); if (c.z < -.056) break; const u = THREE.MathUtils.smoothstep(c.y, .085, .165); if (u <= 0) break;
          const dx = c.x * g - NAM.x, dy = c.y - NAM.y, r0 = Math.hypot(dx, dy), r = Math.max(.02, r0 * (1 - .42 * u)), q = Math.atan2(dx, dy) + 1.5 * u; c.x = g * (NAM.x + r * Math.sin(q)); c.y = NAM.y + r * Math.cos(q); c.applyMatrix4(Y.invert()); P.setXYZ(i, c.x, c.y, c.z); doi[i] = 1; break;
        }
        l = vai[i] * THREE.MathUtils.smoothstep(-v.y, -.12, .06); if (l < .005) continue;
        // dọc áo: qua cầu yên sau rồi trải theo sống lưng, quá mông thì buông xuống; ngang áo: quá sống lưng thì đổ theo sườn
        const L = Math.max(0, -.04 - v.y) * YEN.k, ax = Math.abs(v.x) * YEN.k, z = -.28 - Math.min(L, .36) * .97 - Math.max(0, L - .36) * .5, e = Math.max(0, ax - .17), nx = Math.min(ax, .17) + e * .58, day = .016 + .32 * clamp(-v.z - .08, 0, .2);
        a.set(Math.sign(v.x) * nx, lungNgua(Math.min(ax, .17), z) - e * .8 - Math.max(0, L - .36) * .85 + day, z).sub(b.set(0, YEN.y, YEN.z)).divideScalar(YEN.k).add(H);
        c.copy(v).applyMatrix4(X); c.lerp(a, l).applyMatrix4(Y.copy(X).invert()); P.setXYZ(i, c.x, c.y, c.z); doi[i] = 1;
      }
      const T = new Map(), ix = g.index; for (let i = 0; i < ix.count; i += 3) { const q = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (!q.some(j => doi[j])) continue; a.fromBufferAttribute(P, q[0]); b.fromBufferAttribute(P, q[1]).sub(a); c.fromBufferAttribute(P, q[2]).sub(a); b.cross(c); for (const j of q) { const t = T.get(key[j]); t ? t.add(b) : T.set(key[j], b.clone()); } }
      for (let i = 0; i < n; i++) if (doi[i] && T.has(key[i])) { v.copy(T.get(key[i])).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
      P.needsUpdate = N.needsUpdate = true; g.setAttribute('aChoang', new THREE.BufferAttribute(vai, 1)); g.setAttribute('aDa', new THREE.BufferAttribute(da, 1));
    });
  }
  // Nhuộm vải theo phe: áo choàng, khăn, ngù mũ của võ tướng; da và đồng giữ nguyên
  const vaiMat = {};
  function vaiPhe(m, side) {
    const k = side + m.uuid; if (vaiMat[k]) return vaiMat[k]; const o = m.clone(); o.side = THREE.DoubleSide; const old = m.onBeforeCompile, key = m.customProgramCacheKey(); o.customProgramCacheKey = () => key + 'vaiphe' + side;
    o.onBeforeCompile = (s, r) => {
      old.call(o, s, r);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aChoang,aDa;varying vec2 vVP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvVP=vec2(aChoang,aDa);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vVP;').replace('#include <map_fragment>', `#include <map_fragment>
float vpM=max(diffuseColor.g,diffuseColor.b),vpS=(diffuseColor.r-vpM)/max(diffuseColor.r,.001),vpN=mix(.36,.64,smoothstep(.2,.6,vVP.y)),vpK=max(smoothstep(.35,.75,vVP.x),smoothstep(vpN,vpN+.1,vpS)*smoothstep(.004,.014,diffuseColor.r));
diffuseColor.rgb=mix(diffuseColor.rgb,${side > 0 ? 'vec3(1.,.07,.045)' : 'vec3(.07,.21,1.)'}*min(.035+diffuseColor.r*3.,.34),vpK);
float vpA=smoothstep(.35,.75,vVP.x);`)
        // áo choàng là vải: không ánh kim, và bỏ vân nổi ở phần vải để mặt vá không loá
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.88,vpA);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-vpA;')
        .replace('#include <normal_fragment_maps>', 'vec3 vpG=normal;\n#include <normal_fragment_maps>\nnormal=normalize(mix(normal,vpG,vpA*.8));');
    };
    return vaiMat[k] = o;
  }
  // Tấm lót yên theo màu phe: mặt nạ khoanh riêng phần vải, chừa yên da, dây và bàn đạp
  const lotYen = {};
  // Ngựa kéo xe: cùng mẫu với ngựa của Mã, bỏ bàn đạp (không ai cưỡi), yên nhuộm màu phe thành tấm đệm kéo
  const luoiKeo = new Map(); function keoXe(a, side) {
    a.obj.traverse(o => {
      if (!o.isSkinnedMesh) return; const g = o.geometry;
      if (!luoiKeo.has(g)) {
        const bo = new Set(o.skeleton.bones.map((b, i) => /^stirrup/.test(b.name) ? i : -1).filter(i => i >= 0)), J = g.attributes.skinIndex, W = g.attributes.skinWeight, I = g.index, ra = [];
        const la = v => { let t = 0; for (let k = 0; k < 4; k++) if (bo.has(J.getComponent(v, k))) t += W.getComponent(v, k); return t > .5; };
        for (let i = 0; i < I.count; i += 3) { const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; if (!t.some(la)) ra.push(...t); }
        const n = g.clone(); n.setIndex(ra); luoiKeo.set(g, n);
      }
      o.geometry = luoiKeo.get(g); o.material = yenPhe(o.material, side);
    }); return a;
  }
  function yenPhe(m, side) {
    const k = side + m.uuid; if (lotYen[k] || !M.yenMask) return lotYen[k] || m; const o = m.clone(), old = m.onBeforeCompile, key = m.customProgramCacheKey(); o.customProgramCacheKey = () => key + 'lotyen' + side;
    o.onBeforeCompile = (s, r) => { old.call(o, s, r); s.uniforms.yenMask = { value: M.yenMask }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D yenMask;').replace('#include <map_fragment>', `#include <map_fragment>
diffuseColor.rgb=mix(diffuseColor.rgb,${side > 0 ? 'vec3(1.,.07,.045)' : 'vec3(.07,.21,1.)'}*min(.03+diffuseColor.r*6.,.32),texture2D(yenMask,vMapUv).r);`); };
    return lotYen[k] = o;
  }
  // Vòng bàn đạp của mẫu xoay dọc sườn và hẹp hơn giày: xoay ngang 90° và nới rộng quanh trục của nó, dây da phía trên xoắn dần theo
  const daXoay = new WeakSet();
  function moBanDap(horse) {
    horse.obj.traverse(m => {
      if (!m.isSkinnedMesh || daXoay.has(m.geometry)) return; const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, I = g.attributes.skinIndex, S = g.attributes.skinWeight, ten = m.skeleton.bones.map(b => b.name), v = new V3(), M4 = new THREE.Matrix4(); daXoay.add(g);
      for (const t of ['stirrup_L', 'stirrup_R']) {
        const id = ten.indexOf(t); if (id < 0) continue; const A = []; let lo = 1e9, hi = -1e9;
        for (let i = 0; i < P.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (I.getComponent(i, k) === id) w += S.getComponent(i, k); if (w > .6) { v.fromBufferAttribute(P, i).applyMatrix4(m.bindMatrix); A.push([i, v.x, v.y, v.z]); lo = Math.min(lo, v.y); } }
        const V = A.filter(a => a[2] < lo + .11), min = d => Math.min(...V.map(a => a[d])), max = d => Math.max(...V.map(a => a[d])), cx = (min(1) + max(1)) / 2, cz = (min(3) + max(3)) / 2; (API.bandap = API.bandap || {})[t] = { n: A.length, lo, cx, cz };
        M4.copy(m.bindMatrix).invert();
        for (const [i, x, y, z] of A) { const u = 1 - THREE.MathUtils.smoothstep(y, lo + .115, lo + .2), q = PI / 2 * u, dx = x - cx, dz = (z - cz) * (1 + .85 * u), c = Math.cos(q), s = Math.sin(q); v.set(cx + dx * c + dz * s, y, cz - dx * s + dz * c).applyMatrix4(M4); P.setXYZ(i, v.x, v.y, v.z); v.fromBufferAttribute(N, i); N.setXYZ(i, v.x * c + v.z * s, v.y, -v.x * s + v.z * c); }
      }
      P.needsUpdate = N.needsUpdate = true;
    });
  }
  function mount(horse, side, k) {
    moBanDap(horse);
    horse.obj.traverse(m => { if (m.isMesh) m.material = yenPhe(m.material, side); });
    const r = actor('tuong', side, k), s = horse.g.scale.x; r.obj.traverse(m => { if (m.isMesh) m.material = vaiPhe(m.material, side); }); sword(r, side, .95); r.lock = 'ride'; play(r, 'ride');
    horse.g.updateMatrixWorld(true); const b = horse.obj.getObjectByName('body'); r.obj.updateMatrixWorld(true);
    r.g.position.set(0, YEN.y - (r.obj.position.y + M.tuong.hipY) * k / s, YEN.z); r.g.scale.setScalar(k / s); horse.g.add(r.g); horse.g.updateMatrixWorld(true); b.attach(r.g); return r;
  }
  // Kiếm: lưỡi thép vát cạnh, chắn tay đồng, tua phe
  // Vải quấn chuôi của mẫu màu đỏ: phe xanh thì đổi phần đỏ sang xanh, giữ nguyên thép và đồng
  let kiemX; function kiemXanh(m) {
    if (kiemX) return kiemX; const o = m.clone(), old = m.onBeforeCompile, key = m.customProgramCacheKey(); o.customProgramCacheKey = () => key + 'kiemxanh';
    o.onBeforeCompile = (s, r) => { old.call(o, s, r); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
float kxM=max(diffuseColor.g,diffuseColor.b),kxS=(diffuseColor.r-kxM)/max(diffuseColor.r,.001);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.21,1.)*diffuseColor.r,smoothstep(.6,.78,kxS));`); };
    return kiemX = o;
  }
  let swordParts; function sword(a, side, k) {
    const h = a.obj.getObjectByName('handR'); if (!h) return;
    if (M.kiem && a.obj.getObjectByName('capeU')) { const g = M.kiem.scene.clone(); g.traverse(e => { if (e.isMesh) { e.castShadow = !opt.lite; e.frustumCulled = false; if (side < 0) e.material = kiemXanh(e.material); } }); g.scale.setScalar(k); g.position.set(NAM.x, NAM.y, -.01); g.rotation.x = SW.x; g.rotation.z = SW.z; h.add(g); return; }
    if (!swordParts) { const bl = new THREE.CylinderGeometry(.006, .034, .98, 4, 1).rotateY(PI / 4).scale(1, 1, .26).translate(0, .62, 0), gd = new THREE.CylinderGeometry(.03, .045, .05, 8).scale(2.1, 1, .8).translate(0, .11, 0), gr = new THREE.CylinderGeometry(.017, .019, .22, 8), pm = new THREE.SphereGeometry(.032, 10, 8).translate(0, -.13, 0), ts = new THREE.ConeGeometry(.03, .22, 7).translate(0, -.27, 0); swordParts = { bl: bl.toNonIndexed(), gd, gr, pm, ts }; swordParts.bl.computeVertexNormals(); }
    const st = new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 1, roughness: .2, envMapIntensity: 1.8 }), br = new THREE.MeshStandardMaterial({ color: 0xc9963a, metalness: 1, roughness: .32 }), wd = new THREE.MeshStandardMaterial({ color: 0x2a1510, roughness: .7 }), cl = new THREE.MeshStandardMaterial({ color: side > 0 ? 0xb01810 : 0x1c3f80, roughness: .9 }), g = new THREE.Group();
    for (const [q, m] of [['bl', st], ['gd', br], ['gr', wd], ['pm', br], ['ts', cl]]) { const e = new THREE.Mesh(swordParts[q], m); e.castShadow = !opt.lite; e.frustumCulled = false; g.add(e); } g.scale.setScalar(k); g.position.set(...(a.obj.getObjectByName('capeU') ? [NAM.x, NAM.y, -.01] : [0, .09, 0])); g.rotation.x = SW.x; g.rotation.z = SW.z; h.add(g);
  }
  const SW = API.SW = { x: -PI / 2, z: 0 };
  function badge(side, t) { return canvas(256, 256, c => { const w = side > 0; c.translate(128, 128); c.fillStyle = '#b98d3c'; c.beginPath(); c.arc(0, 0, 122, 0, 7); c.fill(); c.fillStyle = w ? '#f3ead6' : '#1a1c26'; c.beginPath(); c.arc(0, 0, 108, 0, 7); c.fill(); c.font = '172px CoVua'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = w ? '#2a2119' : '#f3ead6'; c.fillText(GLYPH[side][t - 1], 0, 8); }); }
  const HAN = '700 138px CoTuong, "Noto Serif CJK TC", serif', MARK = '800 150px "Be Vietnam Pro", sans-serif'; // t = 8: quân úp
  function glyphCanvas(side, t, wood) {
    if (VUA) return badge(side, t);
    return canvas(256, 256, c => {
      const ink = side > 0 ? '#b3160f' : '#17202b'; c.translate(128, 128);
      const g = c.createRadialGradient(-30, -40, 10, 0, 0, 124); g.addColorStop(0, wood ? '#f0d6a2' : '#fff3d6'); g.addColorStop(1, wood ? '#c8975a' : '#ecd2a0');
      c.fillStyle = ink; c.beginPath(); c.arc(0, 0, 124, 0, 7); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 110, 0, 7); c.fill();
      c.strokeStyle = ink; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 96, 0, 7); c.stroke();
      if (t === 8) { c.fillStyle = ink; c.beginPath(); c.arc(0, 0, 84, 0, 7); c.fill(); c.fillStyle = '#f0d6a2'; } else c.fillStyle = ink; c.font = t === 8 ? MARK.replace('150', '120') : HAN; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t === 8 ? '?' : GLYPH[side][t - 1], 0, 6);
    });
  }
  function signCanvas(side, t) {
    if (VUA) return badge(side, t);
    return canvas(256, 256, c => {
      const red = side > 0; c.translate(128, 128); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 10; c.shadowOffsetY = 3;
      const e = c.createLinearGradient(0, -118, 0, 118); (red ? ['#ffe9a8', '#c98a2b', '#ffdf8e'] : ['#f4f8ff', '#8494a8', '#dfe8f4']).forEach((k, i) => e.addColorStop(i / 2, k)); c.fillStyle = e; c.beginPath(); c.arc(0, 0, 116, 0, 7); c.fill(); c.shadowColor = 'transparent';
      const g = c.createRadialGradient(0, -50, 10, 0, 0, 108); (red ? ['#d2261a', '#8e0f0b'] : ['#27364c', '#0c131f']).forEach((k, i) => g.addColorStop(i, k)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 104, 0, 7); c.fill();
      const ch = t === 8 ? '?' : GLYPH[side][t - 1]; c.font = t === 8 ? MARK : HAN.replace('138', '164'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 10; c.strokeText(ch, 0, 7); c.fillStyle = '#fff8e6'; c.fillText(ch, 0, 7);
    });
  }
  const glyphs = {}; const glyph = (s, t, w) => glyphs[[s, t, w]] || (glyphs[[s, t, w]] = w ? glyphCanvas(s, t, w) : signCanvas(s, t));
  function makePiece(p) {
    const side = p > 0 ? 1 : -1, hid = UP && Math.abs(p) >= 8, t = hid ? 7 : VUA ? KIND[Math.abs(p)] : Math.abs(p), sign = hid ? 8 : t, root = new THREE.Group(), body = new THREE.Group(), actors = []; root.add(body); body.scale.setScalar(BIG); body.rotation.order = 'YXZ';
    const add = (n, k, x = 0, z = 0) => { const a = actor(n, side, k); a.g.position.set(x, 0, z); body.add(a.g); actors.push(a); return a; };
    if (VUA) add(...{ 1: ['cv_vua', 1.14], 2: ['cv_hau', 1.08], 8: ['cv_tuong', 1.08], 4: ['cv_ma', 1.18], 3: ['cv_xe', 1.06], 7: ['cv_tot', .92] }[t]);
    else if (t === 1) add('vua', 1.12).obj.traverse(m => { if (m.isMesh) m.material = vuaPhe(m.material, side); }); else if (t === 2) add('si', 1.02).obj.traverse(m => { if (m.isMesh) m.material = siPhe(m.material, side); }); else if (t === 3) add('voi', 1.18);
    else if (t === 4) actors.push(mount(add('ngua2', 1.12), side, .9));
    else if (t === 5) { add('xe', 1, 0, .2); keoXe(add('ngua2', 1.02, 0, .9), side); const d = actor('linh', side, .82); d.lock = 'idle'; d.g.position.set(0, .72, -.75); body.add(d.g); actors.push(d); }
    else if (t === 6) { add('phao', .92, 0, .12); add('linh', .92, .78, -.55); }
    else if (hid) clay(add('linh', 1), side);
    else add('tot', 1).obj.traverse(m => { if (!m.isMesh) return; if (m.material.name === 'giao') docGiao(m.geometry); m.material = totPhe(m.material, side); });
    const lab = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyph(side, sign, false), depthTest: false, transparent: true, fog: false, toneMapped: false })); lab.scale.setScalar(innerWidth < innerHeight ? 1.9 : innerHeight < 500 ? 1.75 : 1.25); lab.position.y = TOP[t] + .5; lab.renderOrder = 10; root.add(lab);
    const disc = new THREE.Group(), cyl = new THREE.Mesh(M.discGeo, M.discMat), top = new THREE.Mesh(M.discTop, new THREE.MeshStandardMaterial({ map: glyph(side, sign, true), roughness: .6, transparent: true }));
    cyl.position.y = .2; cyl.castShadow = true; top.position.y = .405; top.rotation.x = -PI / 2; disc.add(cyl, top); root.add(disc);
    const o = { p, side, t, still: hid, root, body, actors, lab, disc, alpha: 1 }; body.rotation.y = side > 0 ? PI : 0; if (!VUA && t === 5) XE.setup(o, opt.lite); if (!VUA && t === 6) XE.setupGun(o, M.phao, opt.lite); if (!VUA && t === 3) XE.setupVoi(o, M.voi, opt.lite); if (!VUA && t === 4) XE.setupMa(o, opt.lite); act(o, 'idle'); if (hid) actors[0].mixer.update(.01); scene.add(root); dress(o); return o;
  }
  // Quân úp: lính đất nung đứng im, đi nước đầu thì vỡ vỏ lộ quân thật
  const clayM = {}; function clay(a, side) { a.obj.traverse(o => { if (!o.isMesh) return; const k = side + o.material.uuid; if (!clayM[k]) { const m = clayM[k] = o.material.clone(); m.map = m.emissiveMap = m.metalnessMap = null; m.metalness = 0; m.roughness = .95; m.color.set(side > 0 ? 0xa4492a : 0x3a4552); m.emissive.set(side > 0 ? 0x3a1208 : 0x0c1119); m.emissiveIntensity = .35; } o.material = clayM[k]; }); }
  function dress(o) { o.root.visible = !cine.hide.has(o); o.body.visible = !flat; o.disc.visible = flat; o.lab.visible = !flat && labelsOn && !cine.on; o.disc.rotation.y = view > 0 ? 0 : PI; }
  function drop(o) { scene.remove(o.root); o.actors.forEach(a => a.mixer.stopAllAction()); o.lab.material.dispose(); }

  // ---------- Khói, bụi, tia lửa, mảnh vỡ ----------
  let puffs = [], smokeTex, glowTex, sparkM, sparkL = [], chipM, chipL = [], slash, stab, shock; const rr = k => (Math.random() - .5) * k;
  function initPuffs() {
    smokeTex = [3, 41, 87].map(sd => canvas(128, 128, (c, w) => { const d = c.createImageData(w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const u = x / w * 2 - 1, v = y / w * 2 - 1, l = Math.hypot(u, v), n = ENV.fbm(x / 17 + sd, y / 17 + sd), a = clamp((1 - l) * 1.7 - (1 - n) * .95 + .12, 0, 1) * clamp((1 - l) * 4, 0, 1), s = 150 + 105 * clamp(.5 + (n - .5) * 1.3 - (u + v) * .28, 0, 1); d.data.set([s, s, s, 255 * Math.pow(a, .8)], (y * w + x) * 4); } c.putImageData(d, 0, 0); }));
    glowTex = canvas(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
    for (let i = 0; i < (opt.lite ? 70 : 240); i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex[i % 3], transparent: true, depthWrite: false })); s.visible = false; s.renderOrder = 6; scene.add(s); puffs.push({ s, t: 9, d: 1, v: new V3(), a: 1, k0: 1, k1: 1, g: 0, w: 0, drag: 0 }); }
    const N = opt.lite ? 60 : 220; sparkM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 4.2, 1.2), fog: false }), N); for (let i = 0; i < N; i++) sparkL.push({ p: new V3(), v: new V3(), t: 9, d: 1 });
    const C = VUA || UP ? opt.lite ? 60 : 190 : opt.lite ? 24 : 70; chipM = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1.25, 0), new THREE.MeshStandardMaterial({ color: 0x6e6355, roughness: 1, flatShading: true }), C); for (let i = 0; i < C; i++) chipL.push({ p: new V3(), v: new V3(), r: new V3(), k: .05, t: 9, d: 1 }); chipM.castShadow = !opt.lite;
    for (const m of [sparkM, chipM]) { m.frustumCulled = false; m.userData.noAO = true; scene.add(m); }
    const st = canvas(256, 64, (c, w, h) => { const d = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w, v = y / h, tip = Math.pow(Math.sin(PI * Math.pow(u, 1.6)), .8), band = Math.exp(-Math.pow((v - .8) / (.03 + .13 * tip), 2)), e = tip * (band + .16 * v * v) * (.45 + .55 * ENV.fbm(x / 40, y / 4)); d.data.set([255, 235, 205, 255 * clamp(e * 1.35, 0, 1)], (y * w + x) * 4); } c.putImageData(d, 0, 0); });
    const sg = new THREE.RingGeometry(.95, 1.75, 40, 1, 0, 2.3), uv = sg.attributes.uv, ps = sg.attributes.position; for (let i = 0; i < uv.count; i++) { const a = Math.atan2(ps.getY(i), ps.getX(i)); uv.setXY(i, a / 2.3, (Math.hypot(ps.getX(i), ps.getY(i)) - .95) / .8); }
    slash = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: st, color: new THREE.Color(2.6, 2.1, 1.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    // Vệt đâm giáo của Tốt: hai mặt phẳng bắt chéo, dài theo trục Z, nhọn dần về mũi
    const dt = canvas(32, 256, (c, w, h) => { const d = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = 1 - y / h, v = Math.abs(x / (w - 1) * 2 - 1), rong = .08 + .5 * Math.sin(PI * Math.pow(u, 1.8)); d.data.set([255, 238, 212, 255 * clamp(Math.exp(-Math.pow(v / rong, 2) * 3) * Math.pow(u, 1.3) * Math.min(1, (1 - u) * 14) * clamp((1 - v) * 4, 0, 1), 0, 1)], (y * w + x) * 4); } c.putImageData(d, 0, 0); });
    const dg1 = new THREE.PlaneGeometry(.2, 1).translate(0, .5, 0).rotateX(PI / 2), dm = new THREE.MeshBasicMaterial({ map: dt, color: new THREE.Color(2.4, 2.1, 1.7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    stab = new THREE.Mesh(dg1, dm); const dn = new THREE.Mesh(dg1.clone().rotateZ(PI / 2), dm); dn.renderOrder = 5; dn.userData.noAO = true; stab.add(dn);
    const wt = canvas(256, 256, (c, w) => { const g = c.createRadialGradient(128, 128, 60, 128, 128, 126); g.addColorStop(0, 'rgba(235,215,180,0)'); g.addColorStop(.75, 'rgba(235,215,180,.75)'); g.addColorStop(1, 'rgba(235,215,180,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); });
    shock = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: wt, transparent: true, depthWrite: false })); shock.position.y = .05; for (const m of [slash, stab, shock]) { m.visible = false; m.renderOrder = 5; m.userData.noAO = true; scene.add(m); }
    flash = new THREE.PointLight(0xffa552, 0, 16, 1.6); scene.add(flash);
    rim = new THREE.SpotLight(0xffb070, 0, 26, .62, .8, 1.4); scene.add(rim, rim.target); initMood();
  }
  let pi = 0, si = 0, ci = 0;
  function puff(x, y, z, o) { const p = puffs[pi++ % puffs.length], m = p.s.material; p.s.position.set(x, y, z); p.v.set(o.vx || 0, o.vy || 0, o.vz || 0); p.t = -(o.wait || 0); p.d = o.d || 1; p.a = o.a || .6; p.k0 = o.k0 || .4; p.k1 = o.k1 || 1.4; p.g = o.g || 0; p.drag = o.drag || 0; p.w = rr(1.2); m.rotation = Math.random() * 7; m.color.set(o.c || 0xb7a184); if (o.hot) m.color.multiplyScalar(o.hot); m.map = o.add ? glowTex : smokeTex[pi % 3]; m.blending = o.add ? THREE.AdditiveBlending : THREE.NormalBlending; p.s.visible = p.t >= 0; }
  const spark1 = (x, y, z, vx, vy, vz, d) => { const s = sparkL[si++ % sparkL.length]; s.p.set(x, y, z); s.v.set(vx, vy, vz); s.t = 0; s.d = d; };
  const chips = (x, y, z, n, k = 1, dx = 0, dz = 0) => { for (let i = 0; i < n; i++) { const c = chipL[ci++ % chipL.length]; c.p.set(x + rr(.5), y, z + rr(.5)); c.v.set(dx * 3 + rr(5) * k, 2 + Math.random() * 4 * k, dz * 3 + rr(5) * k); c.r.set(rr(20), rr(20), rr(20)); c.k = .025 + Math.random() * .06 * k; c.t = 0; c.d = 1.1 + Math.random() * .7; } };
  // Tượng vỡ thành đá vụn, màu theo phe
  const STONE = { 1: new THREE.Color(UP ? 0xa4492a : 0xcfc6b4), '-1': new THREE.Color(UP ? 0x3a4552 : 0x24262f), 0: new THREE.Color(0x6e6355) };
  const shatter = (x, y, z, side, dx, dz) => { const n = opt.lite ? 34 : 110; for (let i = 0; i < n; i++) { const c = chipL[ci % chipL.length], big = i < n * .3; chipM.setColorAt(ci++ % chipL.length, STONE[side]); c.p.set(x + rr(1), .2 + Math.random() * (y + .6), z + rr(1)); c.v.set(dx * 2.5 + rr(6), 1.5 + Math.random() * 4.5, dz * 2.5 + rr(6)); c.r.set(rr(16), rr(16), rr(16)); c.k = big ? .12 + Math.random() * .14 : .035 + Math.random() * .07; c.t = 0; c.d = 1.7 + Math.random() * 1.1; } chipM.instanceColor.needsUpdate = true; for (let i = 0; i < 12; i++) puff(x + rr(1.2), .3 + Math.random() * y, z + rr(1.2), { vx: rr(3), vy: .5 + Math.random(), vz: rr(3), drag: 2.5, d: 1.2 + Math.random(), a: .55, k0: .6, k1: 2.4, c: side > 0 ? 0xc9c2b4 : 0x5a5c66 }); };
  const dust = (x, z, n = 3, k = 1) => { for (let i = 0; i < n; i++) puff(x + rr(.8), .2, z + rr(.8), { vx: rr(2.2) * k, vy: .35 + Math.random() * .6, vz: rr(2.2) * k, drag: 2, d: .9 + Math.random() * .8, a: .42, k0: .4 * k, k1: 1.7 * k, c: 0xc3a781 }); };
  const ringDust = (x, z, n, k) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + rr(.3); puff(x + Math.cos(a) * .5, .22, z + Math.sin(a) * .5, { vx: Math.cos(a) * 5 * k, vy: .3 + Math.random() * .5, vz: Math.sin(a) * 5 * k, drag: 3, d: 1 + Math.random() * .8, a: .5, k0: .5 * k, k1: 2 * k, c: 0xc3a781 }); } shock.position.set(x, .06, z); shock.visible = true; tween(.45, u => { shock.scale.setScalar(.4 + 3.2 * k * ease(u)); shock.material.opacity = .8 * (1 - u); if (u >= 1) shock.visible = false; }); };
  const splash = (x, z) => { ENV.water.ripple(x, z, 1); for (let i = 0; i < 5; i++) puff(x + rr(.8), ENV.WATER + .1, z + rr(.6), { vx: rr(1.8), vy: 1.6 + Math.random() * 1.6, vz: rr(1.8), g: -7, d: .55, a: .6, k0: .12, k1: .5, c: 0xdbe6e6 }); };
  const light = (x, y, z, k, c = 0xffa552) => { if (VUA) k *= .55; flash.color.set(c); flash.position.set(x, y, z); flashV = k; };
  const sparks = (x, y, z, dx = 0, dz = 0, n = 34) => { light(x, y + .4, z, 12); puff(x, y, z, { d: .1, a: .75, k0: .25, k1: .85, c: 0xffd9a0, add: true, hot: 1.1 }); for (let i = 0; i < n; i++) spark1(x, y, z, dx * 4 + rr(9), 1 + Math.random() * 5, dz * 4 + rr(9), .25 + Math.random() * .5); };
  const sparksFuse = (x, y, z) => { light(x, y, z, 3); puff(x, y, z, { vy: .6, d: .5, a: .4, k0: .08, k1: .35 }); for (let i = 0; i < 7; i++) spark1(x, y, z, rr(2.4), 1 + Math.random() * 2, rr(2.4), .15 + Math.random() * .2); };
  const boom = (x, y, z, k = 1, dx = 0, dz = 0) => { light(x, y + .9, z, 38 * k); for (let i = 0; i < 12; i++) puff(x + rr(.5) * k, y + rr(.4), z + rr(.5) * k, { vx: dx * 5 + rr(4) * k, vy: .6 + Math.random() * 2.4 * k, vz: dz * 5 + rr(4) * k, drag: 3, d: .28 + Math.random() * .25, a: .8, k0: .55 * k, k1: 1.9 * k, c: i % 3 ? 0xff6a1c : 0xffc070, add: true, hot: .8 }); for (let i = 0; i < 26; i++) puff(x + rr(.9) * k + dx * Math.random(), y + rr(.5), z + rr(.9) * k + dz * Math.random(), { vx: dx * 2.4 * Math.random() + rr(2) * k, vy: .4 + Math.random() * 1.3, vz: dz * 2.4 * Math.random() + rr(2) * k, drag: 2.4, d: 1.5 + Math.random() * 1.4, a: .8, k0: .8 * k, k1: 3.2 * k, wait: Math.random() * .08, c: i % 4 ? 0x8f867b : 0x4a443e }); for (let i = 0; i < 24 * k; i++) spark1(x, y, z, dx * 9 + rr(11) * k, Math.random() * 7 * k, dz * 9 + rr(11) * k, .35 + Math.random() * .7); };
  function swing(x, y, z, yaw, k = 1, o) {
    if (o && o.t === 7 && !VUA && !o.still) { // Tốt cầm giáo: vệt thẳng bám theo tay cầm tới mũi giáo
      const h = o.actors[0].obj.getObjectByName('handR'); if (h) { stab.rotation.set(0, yaw, 0); stab.visible = true;
        return void tween(.2, u => { h.getWorldPosition(stab.position); stab.position.x += Math.sin(yaw) * .15; stab.position.z += Math.cos(yaw) * .15; stab.scale.set(k, k, 1.35 * BIG * (.55 + .45 * ease(Math.min(1, u * 3)))); stab.material.opacity = Math.min(1, u * 8) * Math.min(1, (1 - u) * 1.8) * .6; if (u >= 1) stab.visible = false; }); } }
    const X = new V3(Math.sin(yaw), 0, Math.cos(yaw)), Y = new V3(X.z * .5, -.87, -X.x * .5), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, new V3().crossVectors(X, Y))), s = new THREE.Quaternion(), ax = new V3(0, 0, 1);
    slash.position.set(x, y, z); slash.visible = true;
    tween(.24, u => { slash.quaternion.copy(q).multiply(s.setFromAxisAngle(ax, -2.5 + 1.9 * ease(Math.min(1, u * 2.2)))); slash.scale.setScalar(k * (.92 + .12 * u)); slash.material.opacity = Math.min(1, u * 8) * Math.min(1, (1 - u) * 1.8) * .55; if (u >= 1) slash.visible = false; });
  }
  // ---------- Không khí: nắng, trời, sương, mưa đổi theo tình huống ----------
  //          nắng, sáng nền, trời, tầm nhìn, sương, sương trên bàn, đèn viền, màu sắc, mưa, màu sương
  const MOOD = VUA ? { choi: [1, 1, 1, 1, .5, .06, 0, 1, 0, 0x27304a], mo: [.75, .8, .9, 1.05, 1.4, .5, 0, 1, 0, 0x2c3350], danh: [.55, .62, .6, .85, 1.3, .55, 1, 1, 0, 0x262a40], thang: [1.35, 1.3, 1.3, 1, .5, .15, 0, 1.12, 0, 0x4a4256], thua: [.22, .5, .3, .5, 1.3, .7, .55, .4, 0, 0x1c2230] } : { choi: [1, 1, 1, 1, .6, .10, 0, 1, 0, 0xb59a82], mo: [.62, .72, .7, 1.05, 1.9, .75, 0, .95, 0, 0xa9988c], danh: [.42, .5, .5, .85, 1.6, .7, 1, .95, 0, 0x857a78], thang: [1.25, 1.1, 1.1, .9, .6, .2, 0, 1.12, 0, 0xd0a070], thua: [.10, .42, .16, .42, 1.15, .8, .55, .32, 1, 0x4e5866] };
  let rim, hemi, rain, moodN = '', bolt = 0, base = null; const mv = MOOD.choi.slice(0, 9), fogC = new THREE.Color(MOOD.choi[9]), fogT = new THREE.Color();
  function mood(n) { if (n === moodN) return; moodN = n; API.onMood && API.onMood(n); }
  function initMood() {
    scene.traverse(o => { if (o.isHemisphereLight) hemi = o; }); base = { sun: sun.intensity, hemi: hemi.intensity, env: scene.environmentIntensity, bg: scene.backgroundIntensity };
    const n = opt.lite ? 350 : 1100, a = new Float32Array(n * 6), b = new Float32Array(n * 2), r = rngf(5); for (let i = 0; i < n; i++) { const x = r() * 40, y = r() * 16, z = r() * 40; a.set([x, y, z, x, y, z], i * 6); b[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('e', new THREE.BufferAttribute(b, 1));
    rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, k: { value: 0 }, c: { value: new V3() } }, vertexShader: 'attribute float e;uniform float t;uniform vec3 c;void main(){vec3 p=position;p.y-=t*21.;p.x+=t*3.;p=mod(p-c,vec3(40.,16.,40.))-vec3(20.,8.,20.)+c;p+=e*vec3(-.07,.5,0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'uniform float k;void main(){gl_FragColor=vec4(.62,.70,.80,.26*k);}' })); rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 7; rain.userData.noAO = true; scene.add(rain);
  }
  function stepMood(dt) {
    const T = MOOD[flat ? 'choi' : moodN] || MOOD.choi, e = 1 - Math.exp(-dt * (moodN === 'danh' ? 3.2 : 1.7)); for (let i = 0; i < 9; i++) mv[i] += (T[i] - mv[i]) * e; fogC.lerp(fogT.set(T[9]), e); if (!base) return;
    bolt *= Math.exp(-dt * 7); if (moodN === 'thua' && !CALM && !flat && Math.random() < dt * .16) lightning();
    const cloud = .87 + .13 * Math.sin(time * .21) * Math.sin(time * .13 + 1); // mây trôi qua mặt trời
    sun.intensity = base.sun * mv[0] * cloud; hemi.intensity = base.hemi * mv[1] + bolt * 3; scene.environmentIntensity = base.env * mv[1]; scene.backgroundIntensity = base.bg * mv[2] + bolt * .7; rim.intensity = flat ? 0 : (VUA ? 13 : 95) * mv[6] * Math.min(1, cine.w * 1.5);
    scene.fog.color.copy(fogC); if (bolt > .01) scene.fog.color.offsetHSL(0, 0, bolt * .12); scene.fog.near = (orbit.dist + 14) * mv[3] * (1 - .7 * cine.w * (1 - mv[3])); scene.fog.far = (orbit.dist + 105) * mv[3]; MIST[0] = flat ? 0 : mv[4]; MIST[1] = mv[5]; MIST[2] = ENV.windT.value;
    rain.visible = mv[8] > .03 && !flat; if (rain.visible) { const u = rain.material.uniforms; u.t.value += dt; u.k.value = mv[8]; u.c.value.copy(cam.position); }
  }
  function lightning() { bolt = 1; setTimeout(() => bolt = Math.max(bolt, .8), 130); snd('sam'); }

  const DM = new THREE.Object3D(), ZV = new V3(0, 0, 1), TV = new V3();
  function stepBits(d) {
    for (const p of puffs) { if (p.t >= p.d) { p.s.visible = false; continue; } p.t += d; if (p.t < 0) continue; p.s.visible = true; const u = Math.min(1, p.t / p.d); p.v.y += p.g * d; if (p.drag) p.v.multiplyScalar(Math.exp(-p.drag * d)); p.s.position.addScaledVector(p.v, d); p.s.material.rotation += p.w * d; p.s.scale.setScalar(p.k0 + (p.k1 - p.k0) * (1 - (1 - u) * (1 - u))); p.s.material.opacity = p.a * Math.min(1, u * 12) * Math.pow(1 - u, 1.3); }
    sparkL.forEach((s, i) => { s.t += d; if (s.t < s.d) { s.v.y -= 13 * d; s.p.addScaledVector(s.v, d); if (s.p.y < .03 && s.p.y > -.3) { s.p.y = .03; s.v.y *= -.4; s.v.x *= .7; s.v.z *= .7; } DM.position.copy(s.p); DM.quaternion.setFromUnitVectors(ZV, TV.copy(s.v).normalize()); const w = .009 * (1 - s.t / s.d) + .003; DM.scale.set(w, w, .04 + s.v.length() * .02); } else DM.scale.setScalar(0); DM.updateMatrix(); sparkM.setMatrixAt(i, DM.matrix); }); sparkM.instanceMatrix.needsUpdate = true;
    chipL.forEach((c, i) => { c.t += d; if (c.t < c.d) { c.v.y -= 15 * d; c.p.addScaledVector(c.v, d); if (c.p.y < c.k) { c.p.y = c.k; c.v.y *= -.35; c.v.x *= .6; c.v.z *= .6; c.r.multiplyScalar(.6); } DM.position.copy(c.p); DM.rotation.set(c.r.x * c.t, c.r.y * c.t, c.r.z * c.t); { const k = c.k * Math.min(1, (c.d - c.t) * 4); DM.scale.set(k * 1.3, k * .55, k * .9); } } else DM.scale.setScalar(0); DM.updateMatrix(); chipM.setMatrixAt(i, DM.matrix); }); chipM.instanceMatrix.needsUpdate = true;
    flashV *= Math.exp(-d * 13); flash.intensity = flashV > .3 ? flashV : 0;
  }

  // ---------- Cảnh ----------
  const terrainY = ENV.terrainY;
  // Vách núi: rêu cỏ bám mặt ngửa lên trời, đá xám hơn
  function mossy(m) {
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMN,vMP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMN=mat3(modelMatrix)*mat3(instanceMatrix)*normal;vMP=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMN,vMP;').replace('#include <map_fragment>', `#include <map_fragment>
diffuseColor.rgb=min(diffuseColor.rgb,vec3(.30,.27,.23)); float gl=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=mix(vec3(gl),diffuseColor.rgb,.45); float mo=sin(vMP.x*.9+sin(vMP.z*.7)*2.)*.12+sin(vMP.y*1.7+vMP.x*.4)*.1; mo=smoothstep(.12,.5,normalize(vMN).y+mo+(gl-.25)*.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.17,.045)*(.55+gl*2.2),mo*.92);`);
    };
  }
  // Lá cây: đung đưa theo gió, hai mặt sáng như nhau, nắng xuyên qua tán
  function leafMat(m) {
    m.onBeforeCompile = s => {
      s.uniforms.uT = ENV.windT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{vec3 ip=instanceMatrix[3].xyz;float k=.012*position.y;transformed.x+=k*sin(uT*1.1+ip.x*.3+position.y*.6);transformed.z+=k*sin(uT*1.4+ip.z*.3+position.x);}');
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/normal \*= faceDirection;/g, '')).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(.16,.17,.05);');
    };
  }
  // Rải một mẫu tĩnh ở nhiều chỗ bằng InstancedMesh: [x, z, cỡ, xoay, chìm]
  function scatter(name, list, parent, side, tint) {
    const src = M[name]; if (!src || !list.length) return; src.scene.updateMatrixWorld(true); const D = new THREE.Object3D(), Q = new THREE.Matrix4(), leafy = /soi|tanbi|thongr|phong|bui|fern|shrub|periwinkle/.test(name), wood = /soi|tanbi|thongr|phong|bui/.test(name);
    src.scene.traverse(o => { if (!o.isMesh) return; let mt = side ? sideMat(name, side, o.material) : o.material.clone(); if (tint) mt.color.set(tint); if (/cliff|mountain/.test(name)) { mt.side = THREE.DoubleSide; mt.roughness = 1; mt.metalness = 0; mt.metalnessMap = null; mossy(mt); } if (leafy) { mt.transparent = false; mt.alphaTest = .4; mt.side = THREE.DoubleSide; mt.depthWrite = true; mt.color.multiplyScalar(mt.name === 'vo' ? .34 : .8); if (wood && mt.name === 'la') leafMat(mt); }
      const I = new THREE.InstancedMesh(o.geometry, mt, list.length); list.forEach(([x, z, k, r = 0, sink = 0], i) => { D.position.set(x, terrainY(x, z) - src.min * k - .04 + sink * Math.min(k, 1.5), z); D.scale.setScalar(k); D.rotation.set(0, r, 0); D.updateMatrix(); I.setMatrixAt(i, Q.multiplyMatrices(D.matrix, o.matrixWorld)); }); I.castShadow = !opt.lite; I.receiveShadow = true; I.frustumCulled = false; I.name = name + (o.material.name ? '/' + o.material.name : ''); parent.add(I); });
  }
  // Đội quân nền: đúc sẵn dáng đứng thành lưới tĩnh rồi rải, không tốn xương
  function army(list, parent, side) {
    const src = M.doi || M.linh, o = THREE.SkeletonUtils.clone(src.scene), mx = new THREE.AnimationMixer(o), c = src.animations.find(a => a.name === 'idle'); if (c) { mx.clipAction(c).play(); mx.setTime(.4); } o.updateMatrixWorld(true); const v = new V3(), D = new THREE.Object3D();
    o.traverse(m => { if (!m.isSkinnedMesh) return; m.skeleton.update(); const g = m.geometry.clone(), p = g.attributes.position, q = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).toArray(q, i * 3); } g.setAttribute('position', new THREE.BufferAttribute(q, 3)); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); g.deleteAttribute('tangent'); g.computeVertexNormals();
      const mt = sideMat('linh', side, m.material).clone(); mt.emissiveIntensity = .08; const I = new THREE.InstancedMesh(g, mt, list.length), col = new THREE.Color(); list.forEach(([x, z, k, r], i) => { D.position.set(x, terrainY(x, z) - src.min * k, z); D.scale.setScalar(k); D.rotation.set(0, r, 0); D.updateMatrix(); I.setMatrixAt(i, D.matrix); I.setColorAt(i, col.setScalar(.72 + .2 * Math.abs(Math.sin(i * 12.9)))); }); I.castShadow = !opt.lite; I.receiveShadow = true; I.frustumCulled = false; I.name = 'doi quan'; parent.add(I); });
  }
  // Hậu kỳ: bóng khe (n8ao), quầng sáng, xoá phông lúc cận cảnh, chỉnh màu, khử răng cưa (postprocessing)
  function initPost() {
    if (opt.lite) return; const P = THREE.PP, w = innerWidth, h = innerHeight; R.toneMapping = THREE.NoToneMapping;
    const C = new P.EffectComposer(R, { frameBufferType: THREE.HalfFloatType, multisampling: 0 }); C.addPass(new P.RenderPass(scene, cam));
    const ao = new THREE.N8AOPostPass(scene, cam, w, h); Object.assign(ao.configuration, { aoRadius: 1.5, distanceFalloff: .6, intensity: 3.2, halfRes: true, transparencyAware: false, gammaCorrection: false }); ao.configuration.color.set(0x0b0a12); ao.setQualityMode('Medium'); C.addPass(ao);
    const dof = new P.DepthOfFieldEffect(cam, { worldFocusDistance: 6, worldFocusRange: 9, bokehScale: 2.6, resolutionScale: .5 }), dp = new P.EffectPass(cam, dof); dp.enabled = false; C.addPass(dp);
    const bl = new P.BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.6, luminanceSmoothing: .5, intensity: .55, radius: .7 }), tm = new P.ToneMappingEffect({ mode: P.ToneMappingMode.ACES_FILMIC });
    class Grade extends P.Effect { constructor() { super('Grade', `uniform float uC;uniform float uS;
void mainImage(const in vec4 i,const in vec2 uv,out vec4 o){vec3 c=pow(clamp(i.rgb,0.,1.),vec3(1./2.2));float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.14*uS);
c+=mix(vec3(-.014,.004,.020),vec3(.028,.012,-.020),smoothstep(.1,.7,l));c=mix(c,c*c*(3.-2.*c),.26);vec2 q=uv-.5;c*=1.-smoothstep(.16,.62,dot(q,q))*(.38+.25*uC);
c+=(fract(sin(dot(uv*913.7+time,vec2(12.9,78.2)))*43758.5)-.5)*.012;o=vec4(pow(clamp(c,0.,1.),vec3(2.2)),i.a);}`, { uniforms: new Map([['uC', new THREE.Uniform(0)], ['uS', new THREE.Uniform(1)]]) }); } }
    const gr = new Grade(); C.addPass(new P.EffectPass(cam, bl, tm, gr)); C.addPass(new P.EffectPass(cam, new P.SMAAEffect({ preset: P.SMAAPreset.HIGH }))); post = { C, ao, dof, dp, gr };
  }
  // Mạng chập chờn hoặc máy chủ báo bận: tự tải lại từng file, tối đa 5 lần, trước khi báo lỗi
  for (const K of [THREE.FileLoader, THREE.ImageLoader]) {
    const load = K.prototype.load; K.prototype.load = function (url, ok, prog, bad) { let n = 0; const go = () => load.call(this, url, ok, prog, e => { if (++n > 5) return bad && bad(e); setTimeout(go, 400 * 2 ** (n - 1) + Math.random() * 300); }); return go(); };
  }
  const anhMo = []; if (window.createImageBitmap && window.WeakRef) { const mo = window.createImageBitmap; window.createImageBitmap = (...a) => mo.apply(window, a).then(b => { anhMo.push(new WeakRef(b)); return b; }); }
  // ---------- Khởi tạo ----------
  API.init = async function (cv, o, onProgress) {
    opt = o || {}; R = new THREE.WebGLRenderer({ canvas: cv, antialias: opt.lite && !opt.soft && devicePixelRatio < 2, powerPreference: 'high-performance' });
    R.setPixelRatio(opt.soft ? .6 : Math.min(devicePixelRatio || 1, opt.lite ? opt.pc ? 1 : 1.5 : opt.mid ? 1 : 2)); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.shadowMap.enabled = !opt.lite; R.shadowMap.type = THREE.PCFShadowMap;
    scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(38, 1, .3, 420); const nenKtx = new THREE.KTX2Loader().setTranscoderPath('vendor/basis/').setWorkerLimit(2).detectSupport(R), L = new THREE.GLTFLoader().setKTX2Loader(nenKtx), dir = opt.lite ? 'models/nhe/' : 'models/', q = opt.v ? '?v=' + opt.v : '', ctx = { scene, cam, R, opt, q, G, M, scatter, army }; sun = await ENV.light(ctx);
    const names = VUA ? ['cv_vua', 'cv_hau', 'cv_tuong', 'cv_ma', 'cv_xe', 'cv_tot'] : ['linh', 'tot', 'vua', 'si', 'ngua2', 'tuong', 'kiem', 'voi', 'xe', 'phao'], bg = ENV.models, more = opt.lite || VUA ? [] : [['doi', 'models/nhe/linh']];
    let n = 0; const all = names.length + bg.length + more.length;
    const goi = VUA ? null : moGoi('models/ma.goi' + q), goiTot = VUA ? null : moGoi('models/tot' + (opt.lite ? '_nhe' : '') + '.goi' + q), goiVua = VUA ? null : moGoi('models/vua' + (opt.lite ? '_nhe' : '') + '.goi' + q), goiSi = VUA ? null : moGoi('models/si' + (opt.lite ? '_nhe' : '') + '.goi' + q);
    await Promise.all([...names.map(k => [k, k === 'kiem' ? 'models/kiem' : dir + k]), ...bg.map(k => [k, (opt.lite ? 'models/canh2/nhe/' : 'models/canh2/') + k]), ...more].map(async ([k, u]) => { const g = k === 'tot' ? await L.parseAsync((await goiTot).tot, '') : k === 'si' ? khongLan(await L.parseAsync((await goiSi).si, '')) : k === 'vua' ? rauDay(khongLan(await L.parseAsync((await goiVua).vua, ''))) : k === 'ngua2' || k === 'tuong' ? await L.parseAsync((await goi)[k], '') : await L.loadAsync(u + '.glb' + q); g.scene.updateMatrixWorld(true); g.min = new THREE.Box3().setFromObject(g.scene).min.y; M[k] = g; onProgress && onProgress(++n / all); })); nenKtx.dispose();
    await Promise.all(names.filter(k => FACE[k]).map(async k => { const t = await new THREE.TextureLoader().loadAsync('tex/mat/' + k + '.webp' + q).catch(() => null); if (t) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; faceTex[k] = t; } })); // thiếu ảnh thì dùng mặt gốc
    if (document.fonts) await Promise.all([document.fonts.load(VUA ? '40px CoVua' : '700 40px CoTuong', VUA ? '♚' : '帥楚'), UP && document.fonts.load('800 40px "Be Vietnam Pro"', '?')]).catch(() => { });
    M.discGeo = new THREE.CylinderGeometry(1.02, 1.08, .4, 40); M.discMat = new THREE.MeshStandardMaterial({ color: 0xc08a4c, roughness: .6 }); M.discTop = new THREE.CircleGeometry(1, 40);
    if (!VUA) { const yu = URL.createObjectURL(new Blob([(await goi).yen], { type: 'image/webp' })); M.yenMask = await new THREE.TextureLoader().loadAsync(yu).catch(() => null); URL.revokeObjectURL(yu); if (M.yenMask) M.yenMask.flipY = false; makeRide(); rideTuong(); } initPuffs(); { const e = await ENV.build(ctx); camps = e.camps; fires = e.fires; } initPost(); if (opt.mid) { botAO(); botShadow(); botWater(); }
    const rg = (a, b, c, op = .9) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 48), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false })); m.rotation.x = -PI / 2; m.position.y = .06; m.renderOrder = 2; m.visible = false; scene.add(m); return m; };
    ring = rg(.98, 1.18, 0xffd65a); lastA = rg(.5, .62, 0xfff0c0, .7); lastB = rg(1.0, 1.12, 0xfff0c0, .7); checkRing = rg(1.0, 1.3, 0xff3a24);
    const im = (geo, c, k) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .92, depthWrite: false }), k); m.count = 0; m.frustumCulled = false; m.renderOrder = 2; scene.add(m); return m; };
    const dg = new THREE.CircleGeometry(.34, 28), cg = new THREE.RingGeometry(1.0, 1.22, 40); dg.rotateX(-PI / 2); cg.rotateX(-PI / 2); dots = im(dg, 0x8ff08a, 32); caps = im(cg, 0xff5a3c, 20);
    if (!VUA) { XE.warm(M.xe, woodTex); XE.slice(M.phao, true); XE.slice(M.voi, 'voi'); for (const t of await Promise.race([XE.go(), new Promise(r => setTimeout(r, 8000, []))])) if (t) R.initTexture(t); /* ảnh gỗ vụn lớn: đưa lên card trước, không thì khựng lúc quân vỡ */ } API.resize(); return API;
  };
  API.resize = function () { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); if (post) { post.C.setSize(w, h, false); } cam.aspect = w / h; cam.updateProjectionMatrix(); fit(); };
  // Khoảng cách để cả bàn cờ (kể cả quân đứng ở mép) nằm trong khung, chừa chỗ cho thanh trên/dưới
  const pad = { t: .1, b: .1, l: .02, r: .02 }; API.pad = p => { Object.assign(pad, p); fit(); };
  function aim(d, yaw, pitch, out) { const y = yaw + (view > 0 ? 0 : PI); out.position.set(Math.sin(y) * Math.cos(pitch) * d, Math.sin(pitch) * d, Math.cos(y) * Math.cos(pitch) * d); out.up.set(-Math.sin(y), pitch > 1.5 ? 0 : 1, -Math.cos(y)); if (pitch <= 1.5) out.up.set(0, 1, 0); out.lookAt(0, 0, 0); out.updateMatrixWorld(); }
  function fit() {
    if (!cam) return; const c = cam.clone(); c.clearViewOffset(); c.fov = 38; c.updateProjectionMatrix(); const pitch = flat ? 1.5708 : orbit.pitch, pts = [], hx = HW + 1.1, hz = (VUA ? HW : 4.5 * G) + GAP + (flat ? 1.1 : 2.1), v = new V3(); for (const x of [-hx, hx]) for (const z of [-hz, hz]) for (const y of flat ? [0] : [0, 2.6]) pts.push([x, y, z]);
    let lo = 8, hi = 140; for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2; aim(d, 0, pitch, c); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { v.set(...p).project(c); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } if ((x1 - x0) / 2 > 1 - pad.l - pad.r || (y1 - y0) / 2 > 1 - pad.t - pad.b) lo = d; else { hi = d; orbit.oy = (y0 + y1) / 2 - (pad.b - pad.t); } }
    orbit.dist = hi;
  }
  API.camera = { get: () => ({ yaw: orbit.yaw, pitch: orbit.pitch, zoom: orbit.zoom }), drag(dx, dy) { if (flat) return; orbit.yaw -= dx * .005; orbit.pitch = clamp(orbit.pitch + dy * .004, .32, 1.35); fit(); }, zoom(k) { orbit.zoom = clamp(orbit.zoom * k, .4, 1.25); }, reset() { orbit.yaw = 0; orbit.pitch = innerWidth < innerHeight ? 1.12 : .66; orbit.zoom = 1; fit(); }, snap() { orbit.cy = orbit.yaw; orbit.cp = flat ? 1.5708 : orbit.pitch; orbit.cz = orbit.zoom; orbit.cd = orbit.dist; orbit.co = orbit.oy; } };
  API.view = s => { view = s; orbit.yaw = 0; pieces.forEach(dress); fit(); API.camera.snap(); };
  API.flat = f => { flat = f; orbit.zoom = 1; orbit.yaw = 0; pieces.forEach(dress); fit(); };
  API.labels = f => { labelsOn = f; pieces.forEach(dress); };

  // ---------- Bàn cờ ----------
  API.set = function (b) { XE.clear(); camHold = false; camNext = null; lane = null; tweens.length = 0; show = null; API.speed = 1; slowT = 0; cine.all = false; cine.on = false; cine.w = 0; cine.move = null; cine.hide = new Set(); API.onCine && API.onCine(false); mood('choi'); if (foe && !dying.has(foe)) drop(foe); foe = null; dying.forEach(drop); dying.clear(); pieces.forEach(drop); pieces.clear(); for (let s = 0; s < NS; s++) if (b[s]) { const o = makePiece(b[s]); o.root.position.set(X(s), 0, Z(s)); settle(o); pieces.set(s, o); } API.mark({}); warmup(); };
  API.mark = function ({ sel = -1, to = [], b, last, check = -1 }) {
    const at = (m, s) => { m.visible = s >= 0; if (s >= 0) { m.position.x = X(s); m.position.z = Z(s); m.position.y = flat ? .08 : .06; } }; at(ring, sel); at(checkRing, check); at(lastA, last ? last[0] : -1); at(lastB, last ? last[1] : -1);
    const Q = new THREE.Matrix4(); let i = 0, j = 0; for (const s of to) { Q.makeTranslation(X(s), flat ? .5 : .08, Z(s)); if (b && b[s]) caps.setMatrixAt(j++, Q); else dots.setMatrixAt(i++, Q); } dots.count = i; caps.count = j; dots.instanceMatrix.needsUpdate = caps.instanceMatrix.needsUpdate = true;
  };
  const ray = new THREE.Raycaster(), P0 = new THREE.Plane(new V3(0, 1, 0), 0), hitP = new V3();
  API.pick = function (px, py) {
    ray.setFromCamera(new THREE.Vector2(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2), cam); let best = -1, bd = 1e9, sure = false; const near = [];
    // trúng thân quân (hình trụ gần đúng) trước, rồi tới giao điểm trên mặt đất
    if (!flat) for (const [s, o] of pieces) { const w = o.t >= 3 && o.t <= 6 ? .85 : .5, box = new THREE.Box3(new V3(X(s) - w, 0, Z(s) - w), new V3(X(s) + w, TOP[o.t] + .9, Z(s) + w)), h = ray.ray.intersectBox(box, hitP); if (h) { near.push([s, o]); const d = h.distanceTo(cam.position); if (d < bd) { bd = d; best = s; } } }
    // Hộp bao rộng hơn quân thật nên hay trúng nhầm quân đứng sau. Xét đúng thứ mắt thấy: biển tên trước, rồi hình quân
    if (!flat) {
      let hit = -1, hd = 1e9; scene.updateMatrixWorld(); const see = (s, l) => { for (const x of l) if (x.distance < hd) { hd = x.distance; hit = s; } };
      if (labelsOn) for (const [s, o] of pieces) if (o.lab.visible) see(s, ray.intersectObject(o.lab, false));
      if (hit < 0) for (const [s, o] of near) { o.body.traverse(m => { if (m.isSkinnedMesh) m.boundingSphere = m.boundingBox = null; }); see(s, ray.intersectObject(o.body, true)); }
      if (hit >= 0) { best = hit; sure = true; }
    }
    let g = -1; const out = () => ({ piece: !sure && pieces.has(g) ? g : best, ground: g, sure }); if (ray.ray.intersectPlane(P0, hitP)) { if (VUA) { const c = Math.round(hitP.x / G + 3.5), r = Math.round(hitP.z / G + 3.5); if (c >= 0 && c < 8 && r >= 0 && r < 8) g = r * 8 + c; return out(); } const c = Math.round(hitP.x / G + 4), r = hitP.z < 0 ? Math.min(4, Math.round((hitP.z + GAP) / G + 4.5)) : Math.max(5, Math.round((hitP.z - GAP) / G + 4.5)); if (c >= 0 && c < 9 && r >= 0 && r < 10) g = r * 9 + c; } return out();
  };
  API.at = s => { const v = new V3(X(s), 0, Z(s)).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };

  // ---------- Đi quân và cảnh đánh ----------
  const wadeY = z => VUA ? 0 : Math.abs(z) < 1.45 ? -.82 * (1 - ease(clamp((Math.abs(z) - .85) / .6, 0, 1))) : 0;
  function face(o, dx, dz, d = .16) { const a = o.body.rotation.y, b = Math.atan2(dx, dz); let k = (b - a) % (2 * PI); if (k > PI) k -= 2 * PI; if (k < -PI) k += 2 * PI; return tween(d, u => { o.body.rotation.y = a + k * ease(u); }); }
  async function go(o, x, z, clip, v) {
    const p = o.root.position, x0 = p.x, z0 = p.z, L = Math.hypot(x - x0, z - z0); if (L < .01) return; const d = L / v; act(o, clip, false, .15, 1); let n = 0; o.moving = true; API.onStep && API.onStep(o.t, d);
    await tween(d, u => { p.x = x0 + (x - x0) * u; p.z = z0 + (z - z0) * u; p.y = wadeY(p.z); if ((n += 1) % 6 === 0) p.y < -.3 ? splash(p.x, p.z) : (o.t > 2 || clip === 'run') && dust(p.x, p.z, 1, .8); }); o.moving = false;
  }
  // Máy quay cận cảnh: đứng ngang hông trận đánh, chọn bên ít quân che; quân nào vẫn chắn ống kính thì tạm ẩn
  function shot(P, dx, dz, o, v, { d = 5.6, h = 1.5, back = 2.0, ly = 1.25, fov = 36, cut = false } = {}) {
    if (innerWidth < innerHeight) d *= 2.1; let best = null; const home = new V3(Math.sin(orbit.cy + (view > 0 ? 0 : PI)), 0, Math.cos(orbit.cy + (view > 0 ? 0 : PI)));
    for (const s of [1, -1]) { const c = new V3(P.x + dz * s * d - dx * back, h, P.z - dx * s * d - dz * back), hide = []; for (const [, q] of pieces) if (q !== o && q !== v) { const a = q.root.position, ux = P.x - c.x, uz = P.z - c.z, L2 = ux * ux + uz * uz, k = ((a.x - c.x) * ux + (a.z - c.z) * uz) / L2, e = Math.hypot(c.x + ux * k - a.x, c.z + uz * k - a.z); if (k > -.25 && k < .93 && e < 1.2 + .9 * k) hide.push(q); } const sc = hide.length - .8 * (dz * s * home.x - dx * s * home.z); if (!best || sc < best.sc) best = { c, hide, sc }; }
    backlight(P, best.c); cine.move = null; cine.pos.copy(best.c); cine.look.set(P.x, ly, P.z); cine.fov = fov; cine.hide = new Set(best.hide); cine.on = true; if (cut || cine.fresh) { cine.p.copy(cine.pos); cine.l.copy(cine.look); cine.f = fov; cine.fresh = false; } for (const q of pieces.values()) dress(q); if (o) o.lab.visible = false; if (v) { v.lab.visible = false; }
  }
  // Góc máy tự do cho đòn kết liễu: ang tính từ hướng đánh (0 = trước mặt người đánh, PI = sau lưng), drift = tốc độ lượn quanh
  // Đang xem xe vỡ thì hoãn góc máy kế tiếp, hết cảnh mới cắt
  let camHold = false, camNext = null;
  function angle(...a) { if (camHold) camNext = a; else angle0(...a); }
  function angle0(P, dx, dz, o, v, { ang = 1.4, d = 4, h = 1, ly = 1.2, fov = 36, cut = true, drift = 0, push = 0, side = 1 } = {}) {
    if (innerWidth < innerHeight) d *= 2.1; let best = null;
    for (const s of [side, -side]) { const a = Math.atan2(dx, dz) + ang * s, c = new V3(P.x + Math.sin(a) * d, h, P.z + Math.cos(a) * d), hide = blockers(c, P, o, v), out = Math.max(Math.abs(c.x) - ENV.HX, Math.abs(c.z) - ENV.HZ, 0), sc = hide.length + (out > 0 ? 4 + out : 0); if (!best || sc < best.sc) best = { c, hide, a, s, sc, out }; }
    if (best.out > 0) { h = Math.max(h, 2.1); best.c.y = h; }
    backlight(P, best.c); cine.pos.copy(best.c); cine.look.set(P.x, ly, P.z); cine.fov = fov; cine.hide = new Set(best.hide); cine.on = true; cine.move = drift || push ? { P: P.clone(), a: best.a, d, h, w: drift * best.s, push } : null;
    if (cut || cine.fresh) { cine.p.copy(cine.pos); cine.l.copy(cine.look); cine.f = fov; cine.fresh = false; } pieces.forEach(dress); o.lab.visible = v.lab.visible = false;
  }
  const backlight = (P, c) => { const x = P.x - c.x, z = P.z - c.z, l = Math.hypot(x, z) || 1; rim.position.set(P.x + x / l * 5.5 - z / l * 2, 5.2, P.z + z / l * 5.5 + x / l * 2); rim.target.position.set(P.x, 1, P.z); };
  function blockers(c, P, o, v) { const hide = []; for (const q of pieces.values()) if (q !== o && q !== v) { const a = q.root.position; if (lane) { const l = (a.x - lane.x) * lane.dx + (a.z - lane.z) * lane.dz, w = Math.abs((a.x - lane.x) * lane.dz - (a.z - lane.z) * lane.dx); if (w < 1.9 && l > -7 && l < 6.5) { hide.push(q); continue; } } const ux = P.x - c.x, uz = P.z - c.z, L2 = ux * ux + uz * uz, k = ((a.x - c.x) * ux + (a.z - c.z) * uz) / L2, e = Math.hypot(c.x + ux * k - a.x, c.z + uz * k - a.z); if (k > -.3 && k < .95 && e < 1.2 + .9 * Math.max(0, k)) hide.push(q); } return hide; }
  function unshot() { cine.move = null; cine.on = false; cine.hide = new Set(); pieces.forEach(dress); }
  const hitStop = (t = .16, k = .12) => { slowT = t; slowK = k; };
  const dying = new Set(); let foe = null; // foe: quân đang bị đánh, đã rời bàn cờ nhưng vẫn phải cử động
  // Xe dài hơn khoảng đất sát sông, nên ở hàng ven sông nó đứng dọc theo bờ, quay vào giữa bàn
  const homeDir = (o, z = o.root.position.z) => o.cart && Math.abs(z) < 2.6 ? [o.root.position.x > .1 ? -1 : 1, 0] : [0, -o.side];
  const home = o => face(o, ...homeDir(o), .22), settle = o => { if (o.cart) o.body.rotation.y = Math.atan2(...homeDir(o)); };
  let lane = null; // dải đất xe đang húc: quân đứng trong đó tạm ẩn
  // Xe bị ăn: xe gãy rời từng bộ phận, người đánh xe văng ra, ngựa chồm lên rồi ngã
  let hunter = null; const woodTex = n => 'tex/dark_wood_' + n + '.webp' + (opt.v ? '?v=' + opt.v : '');
  async function wreck(v, dx, dz, fling) {
    dying.add(v); if (foe === v) foe = null; v.lab.visible = false; const p = v.root.position; if (hunter) { const h = hunter.root.position, l = Math.hypot(p.x - h.x, p.z - h.z); if (l > .3) { dx = (p.x - h.x) / l; dz = (p.z - h.z) / l; } }
    const { cart, horse, man } = XE.release(v), pw = clamp(.8 + .35 * (+fling || 0), .8, 1.3); let base, hits = 0; cart.obj.traverse(e => { if (e.isMesh) base = e.material; }); const C = cart.g.getWorldPosition(new V3());
    XE.smash(cart, M.xe, base, scene, { dx, dz, power: pw, lite: opt.lite, tex: woodTex, ground: z => Math.abs(z) < .95 ? -.82 : 0, onHit(q, k, wheel) { if (q.y < -.3) splash(q.x, q.z); else puff(q.x, q.y, q.z, { vx: rr(1), vy: .3, vz: rr(1), drag: 2, d: .7, a: .3, k0: .15, k1: .8, c: 0xc3a781 }); if (hits++ < 7) snd('dat', { gain: .5 }); } });
    snd('huc'); snd('nga'); snd('ngua', { rate: .85 }); wait(.12).then(() => snd('dau')); chips(C.x, .6, C.z, 14, .8, dx, dz); ringDust(C.x, C.z, 14, 1); orbit.shake = Math.max(orbit.shake, .4);
    if (hunter && cine.on) { camHold = false; angle(new V3(C.x * .7 + p.x * .3 + dx * .9, 0, C.z * .7 + p.z * .3 + dz * .9), dx, dz, hunter, v, { ang: 1.25, d: 6.6, h: 1.5, ly: .8, fov: 46, drift: .12 }); camHold = true; camNext = null; hitStop(.8, .4); wait(1.9).then(() => { camHold = false; const n = camNext; camNext = null; if (n && cine.on) angle(...n); }); }
    const a = v.body.rotation.y, lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a), m = man.g.position, m0 = m.clone(), h = horse.g.position, h0 = h.clone();
    man.lock = null; play(man, 'die', true, .08, 1.5); play(horse, 'attack', true, .08, 1.5); tween(.62, u => { m.set(m0.x + (lx * 1.3 + .9) * pw * u, m0.y * (1 - u) + 1.25 * Math.sin(PI * u), m0.z + lz * 1.3 * pw * u); man.g.rotation.x = -.7 * Math.sin(PI * u); }).then(() => { const w = man.g.getWorldPosition(new V3()); dust(w.x, w.z, 5, .9); snd('giap', { max: .6 }); });
    await wait(.42); play(horse, 'die', true, .18, 1.25); { // ngựa lảo đảo lùi theo hướng bị đánh rồi mới ngã, nằm hẳn trên nền chứ không đè lên quân tấn công
      const w = new V3(), y0 = h.y; tween(.75, u => { const e = ease(u); h.x = h0.x + (lx * 1.25 - .55) * e; h.z = h0.z + lz * 1.25 * e; horse.g.getWorldPosition(w); h.y = y0 + ((wadeY(w.z) - p.y) / BIG - y0) * e; }); } await wait(.75); dust(p.x, p.z, 8, 1.1); orbit.shake = Math.max(orbit.shake, .12); await wait(1.5);
    v.body.traverse(o => { if (o.isMesh && !o.material.transparent) { o.material = banMo(o.material); o.castShadow = false; } }); await tween(.6, u => { v.body.traverse(o => { if (o.isMesh) o.material.opacity = 1 - u; }); }); dying.delete(v); drop(v);
  }
  // Pháo bị ăn: nòng sắt nặng rơi khỏi giá, bánh lăn đi, má gỗ và trục rời ra, pháo thủ văng sang bên
  async function wreckGun(v, dx, dz, fling) {
    dying.add(v); if (foe === v) foe = null; v.lab.visible = false; const p = v.root.position; if (hunter) { const h = hunter.root.position, l = Math.hypot(p.x - h.x, p.z - h.z); if (l > .3 && hunter.t !== 6) { dx = (p.x - h.x) / l; dz = (p.z - h.z) / l; } }
    const { gun, man } = XE.releaseGun(v), pw = clamp(.7 + .3 * (+fling || 0), .7, 1.15); let base, hits = 0; gun.obj.traverse(e => { if (e.isMesh && !base) base = e.material; }); const C = gun.g.getWorldPosition(new V3());
    XE.smash(gun, M.phao, base, scene, { gun: true, dx, dz, power: pw, lite: opt.lite, tex: woodTex, ground: z => Math.abs(z) < .95 ? -.82 : 0, onHit(q) { if (q.y < -.3) splash(q.x, q.z); else puff(q.x, q.y, q.z, { vx: rr(1), vy: .3, vz: rr(1), drag: 2, d: .7, a: .3, k0: .15, k1: .8, c: 0xc3a781 }); if (hits++ < 7) snd('dat', { gain: .5 }); } });
    snd('huc'); snd('nga'); wait(.12).then(() => snd('dau')); chips(C.x, .6, C.z, 14, .8, dx, dz); ringDust(C.x, C.z, 14, 1); orbit.shake = Math.max(orbit.shake, .4);
    if (hunter && cine.on) { camHold = false; angle(new V3(C.x + dx * .8, 0, C.z + dz * .8), dx, dz, hunter, v, { ang: 1.25, d: 5.8, h: 1.4, ly: .7, fov: 46, drift: .12 }); camHold = true; camNext = null; hitStop(.8, .4); wait(1.7).then(() => { camHold = false; const n = camNext; camNext = null; if (n && cine.on) angle(...n); }); }
    const a = v.body.rotation.y, lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a), m = man.g.position, m0 = m.clone(), w = new V3(); play(man, 'die', true, .08, 1.4);
    await tween(.6, u => { m.x = m0.x + (lx * 1.1 + .7) * pw * u; m.z = m0.z + lz * 1.1 * pw * u; man.g.getWorldPosition(w); m.y = (wadeY(w.z) - p.y) / BIG + .7 * Math.sin(PI * u); }); dust(w.x, w.z, 5, .9); snd('giap', { max: .6 }); await wait(2.1);
    v.body.traverse(o => { if (o.isMesh && !o.material.transparent) { o.material = banMo(o.material); o.castShadow = false; } }); await tween(.6, u => { v.body.traverse(o => { if (o.isMesh) o.material.opacity = 1 - u; }); }); dying.delete(v); drop(v);
  }
  // Voi bị ăn: loạng choạng, khuỵu chân trước rồi đổ nghiêng nặng nề; tháp gỗ rơi khỏi lưng và vỡ ra
  async function fallVoi(v, dx, dz, fling) {
    dying.add(v); if (foe === v) foe = null; v.lab.visible = false; const p = v.root.position, x = p.x, z = p.z, pw = clamp(.7 + .3 * (+fling || 0), .7, 1.15); let base, hits = 0; v.actors[0].obj.traverse(e => { if (e.isMesh && !base) base = e.material; });
    act(v, 'die', true, .15, 1.05); snd('voi', { rate: .75 }); orbit.shake = Math.max(orbit.shake, .25);
    if (hunter && cine.on) { camHold = false; angle(new V3(x + dx * .5, 0, z + dz * .5), dx, dz, hunter, v, { ang: 1.2, d: 7.4, h: 1.7, ly: 1.0, fov: 46, drift: .12, side: -1 }); camHold = true; camNext = null; wait(2.3).then(() => { camHold = false; const n = camNext; camNext = null; if (n && cine.on) angle(...n); }); }
    tween(.9, u => { const e = 1 - (1 - u) * (1 - u); p.x = x + dx * .55 * pw * e; p.z = z + dz * .55 * pw * e; p.y = wadeY(p.z); }); await wait(.45); dust(p.x, p.z, 6, 1); snd('giam', { gain: .5 }); await wait(.38);
    const T = XE.releaseVoi(v), a = v.body.rotation.y; XE.smash(T, M.voi, T.base || base, scene, { gun: 'voi', at: T.at, dx, dz, power: .55 * pw, lite: opt.lite, tex: woodTex, ground: z => Math.abs(z) < .95 ? -.82 : 0, onHit(q) { if (q.y < -.3) splash(q.x, q.z); else puff(q.x, q.y, q.z, { vx: rr(1), vy: .3, vz: rr(1), drag: 2, d: .7, a: .3, k0: .15, k1: .8, c: 0xc3a781 }); if (hits++ < 6) snd('dat', { gain: .45 }); } });
    await wait(.22); snd('giam'); snd('nga'); ringDust(p.x, p.z, 24, 1.4); dust(p.x + Math.cos(a) * .6, p.z - Math.sin(a) * .6, 12, 1.3); chips(p.x, .1, p.z, 12, .8); orbit.shake = Math.max(orbit.shake, .65); await wait(2.0);
    v.body.traverse(o => { if (o.isMesh && !o.material.transparent) { o.material = banMo(o.material); o.castShadow = false; } }); dust(p.x, p.z, 4, .9); await tween(.6, u => { v.body.traverse(o => { if (o.isMesh) o.material.opacity = 1 - u; }); }); dying.delete(v); drop(v);
  }
  // Mã bị ăn: ngựa chồm lên hất kỵ sĩ văng khỏi yên, lảo đảo lùi rồi đổ xuống; người rơi riêng, không dính theo lưng ngựa
  async function fallMa(v, dx, dz, fling) {
    dying.add(v); if (foe === v) foe = null; v.lab.visible = false; const p = v.root.position; if (hunter) { const h = hunter.root.position, l = Math.hypot(p.x - h.x, p.z - h.z); if (l > .3 && hunter.t !== 6) { dx = (p.x - h.x) / l; dz = (p.z - h.z) / l; } }
    const pw = clamp(.75 + .3 * (+fling || 0), .75, 1.2), a = v.body.rotation.y, lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a), w = new V3(), [horse, rider] = v.actors, h = horse.g.position, h0 = h.clone();
    snd('ngua', { rate: .85 }); snd('huc', { gain: .6 }); play(horse, 'attack', true, .08, 1.6); orbit.shake = Math.max(orbit.shake, .3);
    if (hunter && cine.on) { camHold = false; angle(new V3(p.x + dx * .9, 0, p.z + dz * .9), dx, dz, hunter, v, { ang: 1.25, d: 6.4, h: 1.4, ly: .9, fov: 46, drift: .12 }); camHold = true; camNext = null; hitStop(.6, .45); wait(2.2).then(() => { camHold = false; const n = camNext; camNext = null; if (n && cine.on) angle(...n); }); }
    tween(1.0, u => { const e = ease(u); h.x = h0.x + lx * .7 * pw * e; h.z = h0.z + lz * .7 * pw * e; horse.g.getWorldPosition(w); h.y = h0.y + (wadeY(w.z) - wadeY(p.z)) / BIG * e; });
    await wait(.22); XE.releaseMa(v); rider.lock = null; play(rider, 'die', true, .1, 1.5); snd('dau'); const m = rider.g.position, m0 = m.clone(), q0 = rider.g.quaternion.clone(), q1 = new THREE.Quaternion(), tip = new THREE.Quaternion(), ax = new V3(1, 0, 0), r = new V3();
    tween(.7, u => { m.x = m0.x + (lx * 2.5 + 1.3) * pw * u; m.z = m0.z + lz * 2.5 * pw * u; rider.g.getWorldPosition(r); m.y = m0.y * (1 - u) + (wadeY(r.z) - wadeY(p.z)) / BIG * u + .4 * Math.sin(PI * u); rider.g.quaternion.slerpQuaternions(q0, q1, ease(u)).multiply(tip.setFromAxisAngle(ax, -.75 * Math.sin(PI * u))); }).then(() => { r.y < -.3 ? splash(r.x, r.z) : dust(r.x, r.z, 7, 1); snd('giap', { max: .6 }); snd('nga', { gain: .6 }); });
    await wait(.28); play(horse, 'die', true, .18, 1.2); await wait(.72); horse.g.getWorldPosition(w); snd('nga'); ringDust(w.x, w.z, 16, 1.1); dust(w.x, w.z, 9, 1.1); orbit.shake = Math.max(orbit.shake, .35); await wait(1.6);
    v.body.traverse(o => { if (o.isMesh && !o.material.transparent) { o.material = banMo(o.material); o.castShadow = false; } }); dust(w.x, w.z, 4, .9); await tween(.6, u => { v.body.traverse(o => { if (o.isMesh) o.material.opacity = 1 - u; }); }); dying.delete(v); drop(v);
  }
  async function fall(v, dx, dz, fling, lean = 0, up = 1.5 * fling) {
    if (v.cart) return wreck(v, dx, dz, fling); if (v.gun) return wreckGun(v, dx, dz, fling); if (v.tower) return fallVoi(v, dx, dz, fling); if (v.ride) return fallMa(v, dx, dz, fling);
    dying.add(v); if (foe === v) foe = null; act(v, 'die', true, .1, lean ? 1.7 : 1); v.lab.visible = false; const p = v.root.position, x = p.x, z = p.z, noDie = v.t === 6 || v.t === 5; snd('nga'); if (v.t !== 3 && v.t !== 4) snd('dau'); else snd(v.t === 3 ? 'voi' : 'ngua', { rate: .8 });
    await tween(fling ? .5 + up * .1 : .55, u => { if (fling) { const k = +fling; p.x = x + dx * 1.5 * u * k; p.z = z + dz * 1.5 * u * k; p.y = up * Math.sin(PI * u); if (lean) v.body.rotation.x = -lean * Math.sin(PI * Math.min(1, u * 1.05)); } if (noDie) v.body.rotation.z = 1.2 * ease(u); });
    dust(p.x, p.z, 9, 1.1); chips(p.x, .1, p.z, 6, .5); orbit.shake = Math.max(orbit.shake, .12);
    if (VUA) { await wait(fling ? .1 : .8 / (lean ? 1.7 : 1)); v.body.visible = false; shatter(p.x, fling ? .8 : .5, p.z, v.side, dx, dz); orbit.shake = Math.max(orbit.shake, .35); snd('vo'); await wait(1.2); dying.delete(v); drop(v); return; }
    await wait(fling ? 1.0 : 1.15);
    v.body.traverse(o => { if (o.isMesh && !o.material.transparent) { o.material = banMo(o.material); o.castShadow = false; } }); dust(p.x, p.z, 4, .9); await tween(.55, u => { v.body.traverse(o => { if (o.isMesh) o.material.opacity = 1 - u; }); }); dying.delete(v); drop(v);
  }
  // ---------- Đòn kết liễu riêng từng quân: trả về lời hứa "đối thủ đã ngã xong" ----------
  const snd = (s, o) => API.onSound && API.onSound(VUA && s === 'voi' ? 'da' : VUA && s === 'dau' ? 'va' : s, o), mid = (a, b) => new V3((a.x + b.x) / 2, 0, (a.z + b.z) / 2), hurt = v => v.t === 3 || v.t === 4 ? 'hit' : 'hit2';
  // Một nhát trúng đích: vệt chém, tia lửa, khựng hình, đối thủ lùi lại
  function cut(o, v, dx, dz, y, k, push) { const p = o.root.position, V = v.root.position, a = V.x, b = V.z; swing(p.x, y, p.z, Math.atan2(dx, dz), k, o); sparks(V.x - dx * .35, y, V.z - dz * .35, dx, dz, 28); orbit.shake = .18; hitStop(.1); snd('chem'); act(v, hurt(v), true, .05); dust(a, b, 3, .7); tween(.2, u => { const e = ease(u) * push; V.x = a + dx * e; V.z = b + dz * e; const q = .8 * e; p.x += (V.x - dx * 1.2 - p.x) * q; p.z += (V.z - dz * 1.2 - p.z) * q; }); }
  // ---------- Giao đấu: hai bên đánh qua đỡ lại trước khi bên bị ăn thua ----------
  // ---------- Chống lồng hình: mỗi quân là một chuỗi quả cầu bám theo khớp xương; hai quân đang đánh chạm nhau thì đẩy ra dọc theo trục đánh ----------
  const HORSE = [['head', .17, 0, .24, .07], ['head', .17], ['neck', .27], ['ftFR', .1], ['ftFL', .1], ['loFR', .12], ['loFL', .12]], MAN = [['hips', .3], ['chest', .28]], ball = [];
  function balls(o, out, v) {
    let n = 0; const put = (v, r) => { const e = out[n++] || (out[n - 1] = { p: new V3(), r: 0 }); e.p.copy(v); e.r = r; }, w = new V3(), at = (x, y, z, r) => put(o.body.localToWorld(w.set(x, y, z)), r * BIG);
    const bones = (a, L) => { a.nodes ||= {}; for (const [k, r, x = 0, y = 0, z = 0] of L) { const b = a.nodes[k] ||= a.obj.getObjectByName(k); if (b) put(b.localToWorld(w.set(x, y, z)), r * BIG); } }, trunk = a => { const h = a.nodes.neck, b = a.nodes.tail ||= a.obj.getObjectByName('tail'); if (!h || !b) return; const p = h.getWorldPosition(new V3()), q = b.getWorldPosition(new V3()); for (const k of [.25, .5, .75, .95]) { w.lerpVectors(p, q, k); w.y -= .18; put(w, .3 * BIG); } };
    o.body.updateWorldMatrix(true, true);
    if (o.t === 4) { bones(o.actors[0], HORSE); trunk(o.actors[0]); }
    else if (o.t === 5) { bones(o.actors[1], HORSE); trunk(o.actors[1]); if (!o.cart || !o.cart.loose) { at(0, .5, -.75, .42); at(0, .5, -1.25, .42); } }
    else if (o.t === 3) for (const z of [-.75, -.25, .25, .75]) at(0, .95, z, .55); else if (o.t === 6) { if (!o.gun || !o.gun.loose) { for (const z of [-.5, 0, .4]) at(0, .5, z, .42); for (const z of [.65, .85, 1.05]) at(0, 1.05, z, .16); } } else { bones(o.actors[0], MAN); if (o.t === 1 && !VUA) { bones(o.actors[0], TUONG); if (v && v.t >= 3 && v.t <= 5) bones(o.actors[0], TAYP); } if (o.t === 7 && !VUA && !o.still) bones(o.actors[0], NON); }
    out.length = n; return out;
  }
  const TUONG = [['head', .2, 0, .08, .04], ['chest', .42], ['foreL', .17], ['handL', .15]]; // Tướng: đầu, râu, giáp ngực, tay trái
  const TAYP = [['foreR', .17], ['handR', .17]];
  const NON = [['head', .3, 0, .14, 0]]; // vành nón lá của quân Tốt
  const bA = [], bB = [], gap = { need: 0 };
  // Giáo của Tốt, trượng của Sĩ: các điểm dọc cán, tính trong hệ của xương tay phải. Mũi vũ khí không được đi quá mặt trước thân đối thủ
  const VK = { 7: 'giao', 2: 'truong', 1: 'kiem' }, THAN = [['hips', .2], ['chest', .2], ['head', .13, 0, .08, 0]], vkA = [], vT = new V3();
  function vuKhi(o, out) {
    out.length = 0; if (VUA || o.still || !VK[o.t]) return out; const a = o.actors[0], xg = o.t === 1 ? 'kiem' : 'handR', h = a.xuongVK ||= a.obj.getObjectByName(xg); if (!h) return out;
    if (!a.can) { // hai đầu cán: tìm điểm xa nhất, rồi điểm xa điểm đó nhất
      const P = []; a.obj.traverse(m => { if (!m.isSkinnedMesh || m.material.name.split('.')[0] !== VK[o.t]) return; const i = m.skeleton.bones.findIndex(b => b === h); if (i < 0) return; const M4 = m.skeleton.boneInverses[i].clone().multiply(m.bindMatrix), g = m.geometry.attributes.position; for (let k = 0; k < g.count; k++) P.push(new V3().fromBufferAttribute(g, k).applyMatrix4(M4)); });
      if (!P.length) { a.can = []; return out; } const xa = q => P.reduce((m, e) => e.distanceToSquared(q) > m.distanceToSquared(q) ? e : m, P[0]), e0 = xa(P[0]), e1 = xa(e0); a.can = Array.from({ length: 13 }, (_, k) => e0.clone().lerp(e1, k / 12));
    }
    for (const c of a.can) out.push(h.localToWorld(vT.copy(c)).clone()); return out;
  }
  function chamVuKhi(o, v, x, z, ox, oz) { // cần tách thêm bao nhiêu để vũ khí của o không xuyên thân v (x, z: hướng từ o tới v)
    let need = 0; const L = vuKhi(o, vkA); if (!L.length || v.t > 2 && v.t !== 7) return 0; const a = v.actors[0]; a.nodes ||= {};
    for (const [k, r0, lx = 0, ly = 0, lz = 0] of THAN) { const b = a.nodes[k] ||= a.obj.getObjectByName(k); if (!b) continue; b.localToWorld(vT.set(lx, ly, lz)); const bx = vT.x - ox, by = vT.y, bz = vT.z - oz, r = (r0 + (v.t === 1 ? .1 : 0)) * BIG; // Tướng mặc giáp, vạt áo rộng
      for (const p of L) { const ex = bx - p.x, ey = by - p.y, ez = bz - p.z, k1 = ex * x + ez * z, n2 = ex * ex + ey * ey + ez * ez - k1 * k1; if (n2 < r * r) need = Math.max(need, Math.sqrt(r * r - n2) - k1); } }
    return Math.min(need, 1.7);
  }
  function apart(d) {
    const o = hunter, v = foe || [...dying].find(q => q.cart); let need = 0; gap.vk = 0; if (o && v && cine.on && o !== v) {
      const a = o.root.position, b = v.root.position, ux = b.x - a.x, uz = b.z - a.z, l = Math.hypot(ux, uz); if (l > .4) {
        const x = ux / l, z = uz / l, ox = (v.body.position.x - o.body.position.x), oz = (v.body.position.z - o.body.position.z); balls(o, bA, v); balls(v, bB, o);
        for (const p of bA) for (const q of bB) { const ex = q.p.x - ox - p.p.x, ey = q.p.y - p.p.y, ez = q.p.z - oz - p.p.z, r = p.r + q.r, k = ex * x + ez * z, c = r * r - ex * ex - ey * ey - ez * ez; if (c > 0) need = Math.max(need, Math.sqrt(c + k * k) - k); }
        gap.vk = Math.max(chamVuKhi(o, v, x, z, ox, oz), chamVuKhi(v, o, -x, -z, -ox, -oz)); need = Math.min(Math.max(need, gap.vk), 3); gap.x = x; gap.z = z;
      }
    }
    gap.need = need; gap.s = need > (gap.s || 0) ? (gap.s || 0) + (need - (gap.s || 0)) * Math.min(1, d * (gap.vk >= need ? 80 : 40)) : (gap.s || 0) * Math.exp(-d * 4) + need * (1 - Math.exp(-d * 4)); if (gap.s < .002) gap.s = 0;
    for (const q of [...pieces.values(), ...dying, ...(foe ? [foe] : [])]) { const k = q === v ? .6 : q === o ? -.4 : 0; q.body.position.x = k * gap.s * (gap.x || 0); q.body.position.z = k * gap.s * (gap.z || 0); }
  }
  const beast = o => o.t >= 3 && o.t <= 5, tops = o => beast(o) ? 1.75 : 1.5;
  const clash = (P, k = 1) => { sparks(P.x, P.y, P.z, 0, 0, Math.round(26 * k)); orbit.shake = Math.max(orbit.shake, .13 * k); hitStop(.08, .12); snd('va'); };
  const shove = (o, dx, dz, k, d = .22) => { const p = o.root.position, x = p.x, z = p.z; dust(x, z, 3, .7); return tween(d, u => { p.x = x + dx * k * ease(u); p.z = z + dz * k * ease(u); }); };
  // a ra đòn vào b. kiểu: do = đỡ được, ne = né kịp, cham = hai binh khí chạm nhau, trung = trúng nhẹ
  async function strike(a, b, kind) {
    const A = a.root.position, B = b.root.position, L = Math.hypot(B.x - A.x, B.z - A.z) || 1, dx = (B.x - A.x) / L, dz = (B.z - A.z) / L, big = beast(a), rate = big ? 1.5 : 1.8, T = (big ? .66 : .56) / rate;
    act(a, 'attack', true, .08, rate); if (kind === 'cham') act(b, 'attack', true, .08, rate); else act(b, 'guard', false, .1); shove(a, dx, dz, .28, T); if (big) snd(a.t === 3 ? 'voi' : 'ngua', { gain: .7 });
    if (kind === 'do') wait(Math.max(.01, T - .24)).then(() => { act(b, 'attack', true, .07, beast(b) ? 1.9 : 2.3); const q = b.body.rotation; tween(.5, u => { q.x = -.2 * Math.sin(PI * u); }).then(() => q.x = 0); });
    await wait(T - .13); snd('luot'); if (kind === 'ne') { const r = b.body.rotation, x = B.x, z = B.z, s = Math.random() < .5 ? 1 : -1; tween(.5, u => { const e = Math.sin(PI * Math.min(1, u * 1.1)); r.x = beast(b) ? -.16 * e : -.5 * e; const k = ease(Math.min(1, u * 2)); B.x = x + dx * .35 * k + dz * s * .3 * Math.sin(PI * u); B.z = z + dz * .35 * k - dx * s * .3 * Math.sin(PI * u); }).then(() => r.x = 0); } await wait(.13);
    const y = Math.min(tops(a), tops(b) + .1), P = new V3((A.x + B.x) / 2, y, (A.z + B.z) / 2); if (!big) swing(A.x, y, A.z, Math.atan2(dx, dz), kind === 'ne' ? 1.05 : .95, a);
    if (kind === 'ne') { dust(P.x, P.z, 4, .8); if (big) { orbit.shake = .3; snd('giam'); chips(P.x, .1, P.z, 8, .8, dx, dz); } await wait(.3); return; }
    clash(P, big ? 1.4 : 1); if (kind === 'trung') { act(b, hurt(b), true, .05); snd(beast(b) ? b.t === 3 ? 'voi' : 'ngua' : 'dau', { gain: .8 }); shove(b, dx, dz, .4); } else if (kind === 'cham') { shove(a, -dx, -dz, .3); shove(b, dx, dz, .3); } else shove(b, dx, dz, big ? .5 : .28);
    await wait(.26);
  }
  // Ghì binh khí, xô qua xô lại, toé lửa liên tục; b đuối sức bị hất lùi
  async function lock(a, b) {
    const A = a.root.position, B = b.root.position, L = Math.hypot(B.x - A.x, B.z - A.z) || 1, dx = (B.x - A.x) / L, dz = (B.z - A.z) / L, ax = A.x, az = A.z, bx = B.x, bz = B.z, k = Math.max(0, L - (a.t < 3 || b.t < 3 ? 1.4 : 1.05)) / 2; let n = 0;
    act(a, 'guard', false, .12); act(b, 'guard', false, .12); snd('va', { gain: 1.1 });
    await tween(.95, u => { const c = ease(Math.min(1, u * 5)) * k, w = Math.sin(u * 13) * .12 * (1 - u) + .25 * ease(u); A.x = ax + dx * (c + w); A.z = az + dz * (c + w); B.x = bx + dx * (w - c); B.z = bz + dz * (w - c); a.body.rotation.x = .16 * Math.min(1, u * 5); b.body.rotation.x = (.16 - .34 * u) * Math.min(1, u * 5); if (n++ % 4 === 0) { const x = (A.x + B.x) / 2, z = (A.z + B.z) / 2; for (let i = 0; i < 4; i++) spark1(x, 1.6, z, rr(5), 1 + Math.random() * 3, rr(5), .3); light(x, 1.9, z, 5); } if (n % 26 === 0) snd('va', { gain: .5, rate: 1.2 }); });
    a.body.rotation.x = b.body.rotation.x = 0; act(a, 'attack', true, .06, 2.4); clash(new V3((A.x + B.x) / 2, 1.5, (A.z + B.z) / 2), 1.3); act(b, hurt(b), true, .05); await shove(b, dx, dz, .5);
  }
  let turnN = Math.random() * 3 | 0; API.duelPlan = n => { turnN = n; };
  async function duel(o, v, dx, dz) {
    const p = o.root.position, V = v.root.position, p0 = p.clone(), v0 = V.clone(), bo = beast(o), bv = beast(v), big = bo || bv, n = turnN++ % 3, cam1 = (ang, e) => angle(mid(p, V), dx, dz, o, v, Object.assign({ ang, d: big ? 6.2 : 4.3, h: .9, ly: big ? 1.6 : 1.3, fov: 38, push: .35 }, e));
    act(o, 'guard', false, .15); act(v, 'guard', false, .15); cam1(1.3, { cut: false, drift: .25 }); await wait(.3);
    const PLAN = bo ? [[[v, o, 'trung'], [o, v, 'ne'], [v, o, 'do'], [o, v, 'do']], [[o, v, 'ne'], [v, o, 'trung'], [o, v, 'do']], [[o, v, 'do'], [v, o, 'do'], [o, v, 'ne'], [v, o, 'trung']]]
      : bv || v.t === 6 ? [[[v, o, 'ne'], [o, v, 'do'], [v, o, 'do'], [o, v, 'trung']], [[o, v, 'do'], [v, o, 'trung'], [o, v, 'do']], [[v, o, 'do'], [o, v, 'do'], [v, o, 'ne'], [o, v, 'trung']]]
        : [[[v, o, 'do'], [o, v, 'do'], [v, o, 'ne'], [o, v, 'cham'], 0], [[o, v, 'ne'], [v, o, 'do'], [v, o, 'cham'], 0], [[o, v, 'cham'], [v, o, 'trung'], [o, v, 'cham'], 0]];
    const CUT = [null, { a: 1.85, h: 1.6 }, { a: .75, h: .6, drift: .3 }, { a: 1.6, h: 1.1, drift: .5 }, { a: 1.35, h: .75, d: big ? 5.4 : 3.3 }];
    const circle = (k, d) => { const c = mid(p, V), a0 = p.x - c.x, b0 = p.z - c.z, a1 = V.x - c.x, b1 = V.z - c.z; act(o, 'walk', false, .1, 1.5); act(v, 'walk', false, .1, 1.5); return tween(d, u => { const t = k * ease(u), C = Math.cos(t), N = Math.sin(t); p.x = c.x + a0 * C - b0 * N; p.z = c.z + a0 * N + b0 * C; V.x = c.x + a1 * C - b1 * N; V.z = c.z + a1 * N + b1 * C; o.body.rotation.y = Math.atan2(V.x - p.x, V.z - p.z); v.body.rotation.y = Math.atan2(p.x - V.x, p.z - V.z); }); };
    for (const [i, b] of PLAN[n].entries()) { if (i && !big && v.t !== 6) await circle(i % 2 ? .4 : -.4, .32); const c = CUT[i]; if (c) cam1(c.a, c); if (b) await strike(...b); else await lock(o, v); }
    // Đuối sức: lùi về thế thủ, người đánh dồn tới
    const a = p.clone(), b = V.clone(); act(v, 'guard', false, .2); act(o, 'guard', false, .2); await tween(.28, u => { const e = ease(u); p.x = a.x + (p0.x - a.x) * e; p.z = a.z + (p0.z - a.z) * e; V.x = b.x + (v0.x - b.x) * e; V.z = b.z + (v0.z - b.z) * e; });
  }
  const FINISH = {
    // Tướng: đỡ, chém hai nhát, lướt xuyên qua rồi đứng quay lưng; đối thủ đổ xuống phía sau
    async 1(o, v, p, vx, vz, dx, dz) {
      const V = v.root.position, yaw = Math.atan2(dx, dz); act(v, 'guard', false, .15); act(o, 'guard', false, .15);
      angle(mid(p, V), dx, dz, o, v, { ang: 1.2, d: 4.2, h: 1.1, ly: 1.3, cut: false, push: .5 }); await wait(.45);
      act(o, 'attack', true, .1, 1.5); await wait(.38); cut(o, v, dx, dz, 1.45, 1, .3); await wait(.32);
      act(o, 'attack', true, .08, 1.7); angle(mid(p, V), dx, dz, o, v, { ang: 2.35, d: 3.9, h: 1.55, ly: 1.3, fov: 38 }); await wait(.34); cut(o, v, dx, dz, 1.6, 1.1, .25); await wait(.4);
      act(o, 'guard', false, .12); angle(mid(p, V), dx, dz, o, v, { ang: .42, d: 5.4, h: .55, ly: 1.35, fov: 36, push: .6 }); await wait(.5); snd('luot');
      act(o, 'attack', true, .06, 1.9); const x0 = p.x, z0 = p.z, L = Math.hypot(V.x - x0, V.z - z0) + 1.35, sx = dz * .5, sz = -dx * .5; hitStop(.45, .35); let hit = false;
      await tween(.34, u => { const e = ease(u), k = Math.sin(PI * u); p.x = x0 + dx * L * e + sx * k; p.z = z0 + dz * L * e + sz * k; dust(p.x, p.z, 1, .6); if (!hit && u > .55) { hit = true; swing(V.x, 1.4, V.z, yaw, 1.35); sparks(V.x, 1.35, V.z, dx, dz, 50); orbit.shake = .3; snd('chem'); } });
      act(o, 'idle', false, .3); act(v, hurt(v), true, .05, .5); angle(mid(p, V), dx, dz, o, v, { ang: .5, d: 6, h: .9, ly: 1.45, fov: 38, drift: .15 }); await wait(.75);
      hitStop(.3, .3); const f = fall(v, -dx, -dz, 0); await wait(1.5); return f;
    },
    // Sĩ: hai đòn quật trượng, lách vòng ra sau, nhảy lên giáng đòn cuối
    async 2(o, v, p, vx, vz, dx, dz) {
      const V = v.root.position; act(v, 'guard', false, .15); act(o, 'guard', false, .12); angle(mid(p, V), dx, dz, o, v, { ang: 1.35, d: 4.3, h: .75, ly: 1.15, cut: false, push: .5 }); await wait(.3);
      act(o, 'attack', true, .08, 2); await wait(.3); cut(o, v, dx, dz, 1.5, .95, .15); await wait(.2);
      act(o, 'attack', true, .06, 2.2); angle(mid(p, V), dx, dz, o, v, { ang: 2.2, d: 3.5, h: 1.6, ly: 1.3, fov: 40 }); await wait(.28); cut(o, v, dx, dz, 1.2, 1, .15); await wait(.2);
      act(v, 'attack', true, .1, 1.5); angle(mid(p, V), dx, dz, o, v, { ang: .8, d: 4.4, h: .5, ly: 1.1, fov: 40, drift: .5 }); act(o, 'roll', true, .06, 2); snd('luot'); const x0 = p.x, z0 = p.z, sx = dz * 1.5, sz = -dx * 1.5;
      await tween(.62, u => { const e = ease(u), a = PI * .62 * e, r = Math.hypot(x0 - V.x, z0 - V.z); p.x = V.x - (dx * Math.cos(a) - dz * Math.sin(a)) * r; p.z = V.z - (dz * Math.cos(a) + dx * Math.sin(a)) * r; if (u < .9) dust(p.x, p.z, 1, .5); });
      const nx = V.x - p.x, nz = V.z - p.z, n = Math.hypot(nx, nz), ex = nx / n, ez = nz / n; face(o, ex, ez, .1); act(o, 'jump', true, .06, 1.6); await wait(.12); act(o, 'attack', true, .08, 2); await wait(.24);
      angle(V.clone(), ex, ez, o, v, { ang: 1.9, d: 5.4, h: .45, ly: 1.9, fov: 48 }); swing(p.x, 1.5, p.z, Math.atan2(ex, ez), 1.35); sparks(V.x, 1.5, V.z, 0, 0, 60); orbit.shake = .35; hitStop(.5, .22); snd('chem');
      const f = fall(v, ex, ez, .6, .7, 2.1); await wait(.8); act(o, 'guard', false, .3); angle(new V3(p.x, 0, p.z), ex, ez, o, v, { ang: .7, d: 4.4, h: .75, ly: 1.25, fov: 36, drift: .3 }); await wait(1.2); return f;
    },
    // Hậu, tượng cờ vua: lùi lại, bắn phép dồn dập, nhấc bổng đối thủ rồi quật vỡ
    async 8(o, v, p, vx, vz, dx, dz) {
      const V = v.root.position, c = o.side > 0 ? 0x66c4ff : 0xb25cff, q = o.t === 2, hand = () => new V3(p.x + dx * .5, 2.1, p.z + dz * .5);
      act(v, 'guard', false, .15); act(o, 'guard', false, .15); await shove(o, -dx, -dz, 1.1, .4); angle(mid(p, V), dx, dz, o, v, { ang: 1.3, d: 5.2, h: 1, ly: 1.5, push: .4 });
      for (let i = 0; i < (q ? 3 : 2); i++) { act(o, 'attack', true, .1, 1.8); await wait(.26); const a = hand(), s = rr(1.6); snd('phep'); await tween(.24, u => { const x = a.x + (V.x - a.x) * u + dz * s * Math.sin(PI * u), y = a.y + (1.4 - a.y) * u, z = a.z + (V.z - a.z) * u - dx * s * Math.sin(PI * u); light(x, y, z, 16, c); for (let j = 0; j < 3; j++) puff(x + rr(.15), y + rr(.15), z + rr(.15), { d: .35, a: .85, k0: .5, k1: .06, c, add: true, hot: 2 }); }); act(v, hurt(v), true, .05); light(V.x, 1.5, V.z, 26, c); chips(V.x, 1.3, V.z, 9, .8, dx, dz); for (let j = 0; j < 8; j++) puff(V.x, 1.4, V.z, { vx: rr(5), vy: rr(5), vz: rr(5), drag: 3, d: .4, a: .8, k0: .5, k1: .1, c, add: true, hot: 1.6 }); orbit.shake = .2; hitStop(.08); shove(v, dx, dz, .14, .15); await wait(.3); }
      angle(mid(p, V), dx, dz, o, v, { ang: .7, d: 6, h: .6, ly: 1.9, fov: 44, drift: .5 }); act(o, 'attack', true, .15, .7); snd('phep', { rate: .6 }); const y1 = q ? 2.3 : 1.7;
      await tween(1.1, u => { const e = ease(u); V.y = y1 * e; v.body.rotation.y += .03 + .12 * u; light(V.x, V.y + 1, V.z, 14, c); const a = u * 19; for (const k of [0, PI]) puff(V.x + Math.cos(a + k) * 1.1, V.y + .2 + u * 1.6, V.z + Math.sin(a + k) * 1.1, { d: .5, a: .8, k0: .42, k1: .05, c, add: true, hot: 1.8 }); });
      hitStop(.2, .2); await tween(.16, u => { V.y = y1 * (1 - u * u); }); V.y = 0; ringDust(V.x, V.z, 20, 1.2); light(V.x, 1, V.z, 40, c); orbit.shake = .7; snd('giam'); const f = fall(v, dx, dz, .05, 0, .05); await wait(.9); act(o, 'idle', false, .3); angle(new V3(p.x, 0, p.z), dx, dz, o, v, { ang: .7, d: 4.8, h: .8, ly: 1.4, fov: 38, drift: .3 }); await wait(1.1); return f;
    },
    // Tượng: húc ngã lùi, chồm lên thật cao rồi giậm nát nền đá
    async 3(o, v, p, vx, vz, dx, dz) {
      const V = v.root.position, near = { 3: 2.9, 4: 2.6, 5: 3.2, 6: 2.9 }[v.t] || 1.25, hb = beast(v) ? 1.1 : 0; act(v, 'guard', false, .15); angle(mid(p, V), dx, dz, o, v, { ang: 1.3, d: 6.6, h: 1.0, ly: 1.7, fov: 40, cut: false, push: .5 }); snd('voi'); await wait(.45);
      const x0 = p.x, z0 = p.z; act(o, 'run', false, .1, 1.6); await tween(.24, u => { p.x = x0 + dx * .45 * u; p.z = z0 + dz * .45 * u; }); act(v, hurt(v), true, .05); sparks(V.x - dx * .4, 1.4, V.z - dz * .4, dx, dz, 24); dust(V.x, V.z, 6, 1); orbit.shake = .4; hitStop(.14); snd('huc');
      const a = V.x, b = V.z; await tween(.34, u => { V.x = a + dx * .95 * ease(u); V.z = b + dz * .95 * ease(u); });
      angle(new V3(p.x + dx * 1.3, 0, p.z + dz * 1.3), dx, dz, o, v, { ang: .95, d: 6.8, h: .45, ly: 2.2, fov: 50, push: .5 }); act(o, 'attack', true, .12, 1.0); snd('voi'); const x1 = p.x, z1 = p.z, k = Math.max(0, Math.hypot(V.x - x1, V.z - z1) - near);
      tween(.9, u => { p.x = x1 + dx * k * ease(u); p.z = z1 + dz * k * ease(u); }); await wait(.45); hitStop(.7, .3); await wait(.5);
      angle(V.clone(), dx, dz, o, v, { ang: 1.7, d: 6.2, h: .7, ly: 1.3, fov: 42 }); { const X0 = V.x - dx * hb, Z0 = V.z - dz * hb; ringDust(X0, Z0, 26, 1.5); chips(X0, .15, Z0, 40, 1.5); sparks(X0, .6, Z0, 0, 0, 30); } orbit.shake = .95; hitStop(.26, .08); snd('giam');
      const f = fall(v, dx, dz, .3, .3, .7); await wait(1.0); act(o, 'idle', false, .3); angle(new V3(p.x, 0, p.z), dx, dz, o, v, { ang: .6, d: 7, h: .8, ly: 1.9, fov: 40, drift: .25 }); snd('voi'); await wait(1.2); return f;
    },
    // Mã: phi nước đại, tung mình nhảy qua đầu, quay lại chồm hai vó đạp xuống
    async 4(o, v, p, vx, vz, dx, dz) {
      const V = v.root.position; act(v, 'guard', false, .15); angle(mid(p, V), dx, dz, o, v, { ang: .55, d: 5.8, h: .4, ly: 1.7, fov: 46, cut: false }); act(o, 'attack', true, .1, 1.7); snd('ngua'); await wait(.4);
      act(o, 'run', false, .1, .75); const x0 = p.x, z0 = p.z, far = v.t === 5 || v.t === 3, L = Math.hypot(V.x - x0, V.z - z0) + (v.t === 5 ? 3.7 : far ? 3.1 : v.t === 6 ? 3.1 : beast(v) ? 2.7 : 2.0); const wet = !VUA && Math.abs(z0 + dz * L) < 1.75, e = wet ? 1 : -1, ux = dx * e, uz = dz * e;
      if (wet) {
        await tween(.4, u => { p.x = x0 - dx * 1.3 * ease(u); p.z = z0 - dz * 1.3 * ease(u); }); snd('luot'); hitStop(.4, .5);
        await tween(.42, u => { p.x = x0 - dx * 1.3 * (1 - u); p.z = z0 - dz * 1.3 * (1 - u); p.y = 1.0 * Math.sin(PI * u); o.body.rotation.x = -.3 * Math.cos(PI * u); });
      } else {
        snd('luot'); hitStop(.7, .42);
        await tween(far ? .78 : .62, u => { p.x = x0 + dx * L * u; p.z = z0 + dz * L * u; p.y = (far ? 3.5 : 2.5) * Math.sin(PI * u) ** .75; o.body.rotation.x = -.42 * Math.cos(PI * u); }); 
      }
      p.y = 0; o.body.rotation.x = 0;
      dust(p.x, p.z, 10, 1.2); orbit.shake = .35; face(v, -ux, -uz, .3); await face(o, ux, uz, .3); angle(mid(p, V), ux, uz, o, v, { ang: 1.25, d: 5.2, h: .7, ly: 1.7, fov: 42, push: .4 });
      act(o, 'attack', true, .08, 1.2); snd('ngua'); const x1 = p.x, z1 = p.z; tween(.7, u => { p.x = x1 + ux * .45 * ease(u); p.z = z1 + uz * .45 * ease(u); }); await wait(.42); hitStop(.4, .35); await wait(.36);
      sparks(V.x - ux * .4, 1.5, V.z - uz * .4, ux, uz, 50); ringDust(V.x, V.z, 18, 1); chips(V.x, .15, V.z, 20, 1.1, ux, uz); orbit.shake = .6; hitStop(.24, .08); snd('giam');
      const f = fall(v, ux, uz, .75, .5, 1.6); await wait(.85); act(o, 'attack', true, .2, .9); angle(new V3(p.x, 0, p.z), ux, uz, o, v, { ang: .7, d: 6, h: .5, ly: 1.9, fov: 42, drift: .3 }); await wait(1.3); return f;
    },
    // Tốt: đâm mở đòn, bật nhảy bổ giáo từ trên cao, đứng thủ thế
    async 7(o, v, p, vx, vz, dx, dz) {
      const V = v.root.position;
      act(v, 'guard', false, .15); angle(mid(p, V), dx, dz, o, v, { ang: 1.25, d: 4.3, h: 1.25, ly: 1.25, fov: 36, cut: false, push: .5 });
      act(o, 'attack', true, .1, 1.45); await wait(.4); swing(p.x, 1.45, p.z, Math.atan2(dx, dz), 1, o); sparks(vx - dx * .35, 1.5, vz - dz * .35, dx, dz, 26); orbit.shake = .16; hitStop(.1); snd('chem'); act(v, 'hit2', true, .05);
      { const a = V.x, b = V.z; tween(.3, u => { const e = ease(u) * .55; V.x = a + dx * e; V.z = b + dz * e; }); dust(V.x, V.z, 3, .7); } await wait(.34);
      angle(mid(p, V), dx, dz, o, v, { ang: .5, d: 4.4, h: .42, ly: 1.75, fov: 44, push: .7 }); act(o, 'jump', true, .08, 1.5); await wait(.2); dust(p.x, p.z, 6, .9);
      const x0 = p.x, z0 = p.z, near = { 3: 2.0, 4: 1.9, 5: 2.5, 6: 2.0 }[v.t] || 1.02, x1 = V.x - dx * near, z1 = V.z - dz * near; let struck = false;
      await tween(.62, u => { p.x = x0 + (x1 - x0) * u; p.z = z0 + (z1 - z0) * u; p.y = 1.75 * Math.sin(PI * Math.pow(u, .8)); if (!struck && u > .3) { struck = true; act(o, 'attack', true, .1, 1.75); hitStop(.5, .3); } }); p.y = 0;
      angle(new V3(V.x - dx * .5, 0, V.z - dz * .5), dx, dz, o, v, { ang: 1.75, d: 3.9, h: .8, ly: 1.0, fov: 40 }); swing(p.x, 1.35, p.z, Math.atan2(dx, dz), 1.2, o); sparks(V.x - dx * .3, 1.25, V.z - dz * .3, dx, dz, 60); ringDust(V.x, V.z, 18, .95); chips(V.x, .12, V.z, 18, 1, dx, dz); orbit.shake = .5; hitStop(.24, .08); snd('giam');
      const f = fall(v, dx, dz, .42, .55); await wait(.75); act(o, 'idle', false, .35); angle(new V3(p.x, 0, p.z), dx, dz, o, v, { ang: .75, d: 4.7, h: .7, ly: 1.22, fov: 38, drift: .3 }); await wait(1.35); return f;
    },
  };
  if (VUA) FINISH[2] = FINISH[8];
  const SPEED = [0, 3.4, 4.6, 4.6, 8.5, 9, 4.6, 4.8, 4.6], REACH = [0, 1.25, 1.2, 1.7, 1.75, 0, 0, 1.55, 1.3];
  // Cờ vua: tốt bị bắt qua đường bước lùi về ô bị đánh; nhập thành thì xe đá nhảy qua đầu vua; tốt tới cuối bàn hoá thành quân mới
  async function retreat(a, b) { const v = pieces.get(a); if (!v) return; pieces.delete(a); pieces.set(b, v); const p = v.root.position; if (!flat) { await face(v, X(b) - p.x, Z(b) - p.z); await go(v, X(b), Z(b), 'walk', 5); act(v, 'idle'); } else p.set(X(b), 0, Z(b)); }
  async function vault(a, b) { const o = pieces.get(a); if (!o) return; pieces.delete(a); pieces.set(b, o); const p = o.root.position, x0 = p.x; if (!flat) { await face(o, X(b) - x0, 0); act(o, 'jump', true, .1, 1.3); snd('da'); } await tween(flat ? .35 : .8, u => { p.x = x0 + (X(b) - x0) * ease(u); p.y = (flat ? .8 : 3.1) * Math.sin(PI * u); }); p.y = 0; if (!flat) { ringDust(p.x, p.z, 12, .9); chips(p.x, .1, p.z, 10, .7); orbit.shake = .35; snd('giam'); act(o, 'idle'); await home(o); } }
  API.promote = async function (s, p) {
    const o = pieces.get(s); if (!o) return; const x = X(s), z = Z(s), c = o.side > 0 ? 0x66c4ff : 0xb25cff; if (!flat) { snd('phep', { rate: .7 }); await tween(.7, u => { light(x, 1.4, z, 20 * u, c); o.body.rotation.y += .25 * u; for (let k = 0; k < 2; k++) { const a = u * 22 + k * PI; puff(x + Math.cos(a) * 1.1, u * 2.8, z + Math.sin(a) * 1.1, { d: .6, a: .85, k0: .5, k1: .05, c, add: true, hot: 1.8 }); } }); light(x, 1.6, z, 45, c); }
    if (pieces.get(s) !== o) return; drop(o); const n = makePiece(p); n.root.position.set(x, 0, z); pieces.set(s, n); if (!flat) { ringDust(x, z, 12, .8); act(n, 'attack', true, .1, 1.2); await tween(.35, u => n.body.scale.setScalar(BIG * (.3 + .7 * ease(u)))); await wait(.7); act(n, 'idle', false, .3); }
  };
  // Lật quân úp: vỏ đất rung lên rồi vỡ, quân thật bước ra; bàn phẳng thì lật đĩa
  API.flip = async function (s, p, quick) {
    const o = pieces.get(s); if (!o) return; const put = () => { drop(o); const n = makePiece(p); n.root.position.copy(o.root.position); n.body.rotation.y = o.body.rotation.y; settle(n); pieces.set(s, n); return n; }; snd('lat');
    if (flat) { const y = o.disc.rotation.y; await tween(.14, u => { o.disc.rotation.set(0, y, PI / 2 * u); o.disc.position.y = .9 * u; }); const n = put(); await tween(.14, u => { n.disc.rotation.set(0, y, -PI / 2 * (1 - u)); n.disc.position.y = .9 * (1 - u); }); return; }
    const x = X(s), z = Z(s); await tween(quick ? .12 : .42, u => { o.body.rotation.z = .07 * u * Math.sin(u * 40); }); const n = put(); shatter(x, 1.3, z, o.side, 0, 0); if (!quick) { ringDust(x, z, 10, .6); orbit.shake = .16; act(n, 'attack', true, .05, 1.3); }
    await tween(.22, u => n.body.scale.setScalar(BIG * (.7 + .3 * ease(u)))); await wait(quick ? .05 : .5); act(n, 'idle', false, .2);
  };
  API.move = async function (from, to, fight, x, more) { if (more && more.flip) await API.flip(from, more.flip, fight !== 'day'); if (more && more.ep) await retreat(more.cap, to); await moveOne(from, to, fight); if (more && more.rook) await vault(...more.rook); if (more && more.promo) await API.promote(to, more.promo); };
  const moveOne = async function (from, to, fight) { const war = !flat && pieces.has(to) && fight && fight !== 'nhanh'; if (war) mood('danh'); try { await perform(from, to, fight); } finally { API.speed = 1; if (war) mood('choi'); } };
  // Khoảng cách tâm tới tâm khi mũi ngựa kéo xe vừa chạm đối thủ, theo kích thước thật của mẫu
  const touch = v => v.t === 5 ? 3.85 : v.t === 4 ? 3.3 : v.t === 3 ? 3.5 : v.t === 6 ? 3.6 : 2.4;
  async function charge(o, v, p, L, x, z, dx, dz) {
    const R1 = touch(v), heavy = R1 > 2.5;
    const T = new V3(x, 0, z);
      const k = Math.max(0, L - R1), run = Math.min(k, 7); angle(mid(p, T), dx, dz, o, v, { ang: 2.5, d: 6.5, h: 1.5, ly: 1.1, fov: 44, cut: false }); act(v, 'guard', false, .2); if (k - run > .1) await go(o, p.x + dx * (k - run), p.z + dz * (k - run), 'run', 13); { const h = R1 + 2.5, q = Math.hypot(x - p.x, z - p.z); if (q > h + .1) await go(o, x - dx * h, z - dz * h, 'run', 11); } angle(new V3(x - dx * .4, 0, z - dz * .4), dx, dz, o, v, { ang: .5, d: 5.6, h: .38, ly: 1.35, fov: 50 }); hitStop(.35, .4); await go(o, x - dx * (L - k), z - dz * (L - k), 'run', 11);
      { // cú húc đầu bị chặn lại: hai bên ghì nhau, đối thủ đánh trả, xe lùi lấy đà
        const V = v.root.position, x0 = p.x, z0 = p.z, bx = V.x, bz = V.z; clash(new V3(x - dx * R1 * .45, 1.3, z - dz * R1 * .45), 1.5); orbit.shake = .4; snd('huc', { gain: .6 }); angle(mid(p, V), dx, dz, o, v, { ang: 1.35, d: heavy ? 7 : 5.6, h: .8, ly: 1.4, fov: 42, drift: .3 }); act(o, 'run', false, .1, 1.2); act(v, 'guard', false, .1); let n = 0;
        await tween(.8, u => { const k = .65 * u + .06 * Math.sin(u * 22); p.x = x0 + dx * k; p.z = z0 + dz * k; V.x = bx + dx * k; V.z = bz + dz * k; if (n++ % 4 === 0) { dust(V.x, V.z, 1, .8); for (let i = 0; i < 3; i++) spark1(V.x - dx * .6, 1.2, V.z - dz * .6, rr(5), 1 + Math.random() * 3, rr(5), .3); } });
        await strike(v, o, 'trung'); act(o, 'attack', true, .1, 1.2); snd('ngua'); angle(mid(p, V), dx, dz, o, v, { ang: 2.3, d: heavy ? 7 : 6, h: 1.4, ly: 1.4, fov: 42 }); const a = p.clone(), b = V.clone(); await tween(.55, u => { const e = ease(u); p.x = a.x + (x0 - dx * .5 - a.x) * e; p.z = a.z + (z0 - dz * .5 - a.z) * e; V.x = b.x + (bx - b.x) * e; V.z = b.z + (bz - b.z) * e; });
        act(v, 'attack', true, .1, 1.3); snd('reo', { gain: .25, max: 1.2 }); angle(new V3(x - dx * .4, 0, z - dz * .4), dx, dz, o, v, { ang: .5, d: 5.6, h: .38, ly: 1.35, fov: 50 }); await wait(.35); hitStop(.3, .4); await go(o, x - dx * (R1 - .15), z - dz * (R1 - .15), 'run', 11);
      }
      orbit.shake = .6; sparks(x - dx * .4, 1.1, z - dz * .4, dx, dz, 46); chips(x, .2, z, 16, 1, dx, dz); ringDust(x, z, 12, .9); hitStop(.2); snd('huc');
      hitStop(.45, .22); const V = v.root.position, f = fall(v, dx, dz, heavy ? .9 : 1.9, .9, heavy ? 1.4 : 2.6); angle(new V3(x - dx * .6, 0, z - dz * .6), dx, dz, o, v, { ang: 1.75, d: 6.4, h: .55, ly: 1.7, fov: 46 }); const g = o.body.rotation.y; // xe trượt ngang phanh lại, bánh toé lửa
      act(o, 'run', false, .1, 1.4); const x0 = p.x, z0 = p.z; await tween(.75, u => { const e = 1 - (1 - u) * (1 - u); p.x = x0 + (heavy ? dx * .25 : x - x0) * e; p.z = z0 + (heavy ? dz * .25 : z - z0) * e; o.body.rotation.y = g + (heavy ? .3 : 1.15) * Math.sin(PI / 2 * e); if (u < .8) { dust(p.x, p.z, 1, 1); spark1(p.x - dx * .8, .12, p.z - dz * .8, dx * 3 + rr(4), 1 + Math.random() * 2, dz * 3 + rr(4), .4); } }); ringDust(p.x, p.z, 10, .7); act(o, 'idle', false, .3);
      angle(new V3(p.x, 0, p.z), dx, dz, o, v, { ang: .75, d: 5.8, h: .7, ly: 1.2, fov: 42, drift: .35 }); await wait(1.2); return f;
  }
  async function perform(from, to, fight) {
    const o = pieces.get(from), v = pieces.get(to), x = X(to), z = Z(to), p = o.root.position; pieces.delete(from); pieces.set(to, o); foe = v || null; hunter = o;
    const dx0 = x - p.x, dz0 = z - p.z; let L = Math.hypot(dx0, dz0); const dx = dx0 / L, dz = dz0 / L;
    if (flat || !fight && v || fight === 'nhanh') { // trượt gọn, không diễn
      const x0 = p.x, z0 = p.z; if (!flat) o.body.rotation.y = Math.atan2(dx, dz);
      await tween(clamp(L / 26, .22, .42), u => { const e = ease(u); p.x = x0 + dx0 * e; p.z = z0 + dz0 * e; p.y = Math.sin(PI * u) * .7; }); p.set(x, 0, z); if (v) { drop(v); foe = null; if (!flat) dust(x, z, 6); } API.onSound && API.onSound(v ? 'an' : 'dat', o.t); if (!flat) await home(o); return;
    }
    await face(o, dx, dz);
    if (!v) { await go(o, x, z, o.t >= 7 || o.t < 3 ? 'walk' : 'run', SPEED[o.t] * (L > 8 ? 1.5 : 1)); act(o, 'idle'); await home(o); return; }
    cine.fresh = cine.w < .05; const T = new V3(x, 0, z), done = async f => { await f; unshot(); await home(o); };
    if (o.t === 6) { // pháo: cận cảnh khai hoả, theo đạn, rồi cắt sang chỗ nổ
      face(v, -dx, -dz); const P1 = new V3(p.x + dx * .4, 0, p.z + dz * .4), V = v.root.position, s = new V3(p.x + dx * 1.22, .91, p.z + dz * 1.22), u0 = clamp(1 - 16 / L, 0, .5);
      const fuse = async n => { for (let i = 0; i < n; i++) { sparksFuse(p.x - dx * .41, .95, p.z - dz * .41); await wait(.09); } };
      const fire = () => { o.actors[0] && play(o.actors[0], 'attack', true); boom(s.x, s.y, s.z, 1.15, dx, dz); for (let i = 0; i < 16; i++) { const u = i / 16; puff(s.x + dx * u * 1.5, s.y + rr(.15), s.z + dz * u * 1.5, { vx: dx * 4, vz: dz * 4, drag: 4, d: .3 + u * .15, a: .9, k0: .35 + u * .5, k1: .9 + u * 1.1, c: u < .4 ? 0xffd08a : 0xff7420, add: true, hot: 1.3 }); } ringDust(p.x, p.z, 10, .6); orbit.shake = .4; hitStop(.1); snd('phao'); };
      const shell = async (tx, tz, from, dur, each) => { const ball = new THREE.Mesh(new THREE.SphereGeometry(.2, 20, 14), new THREE.MeshStandardMaterial({ color: 0x1b1b1e, roughness: .45, metalness: .8 })); ball.castShadow = true; scene.add(ball); await tween(dur, w => { const u = from + (1 - from) * w; ball.position.set(s.x + (tx - s.x) * u, s.y + (3 + L * .12) * 4 * u * (1 - u) - (s.y - .5) * u, s.z + (tz - s.z) * u); each && each(ball.position, w); puff(ball.position.x, ball.position.y, ball.position.z, { d: .7, a: .45, k0: .22, k1: .8, c: 0x8a8279 }); }); scene.remove(ball); };
      angle(P1, dx, dz, o, v, { ang: 2.1, d: 4.3, h: 1.5, ly: 1.05, fov: 40, cut: false, push: .4, side: -1 }); await fuse(7); fire(); await wait(.32);
      { // phát đầu rơi cạnh, đối thủ nhảy tránh rồi hô xung phong
        const q = Math.random() < .5 ? 1 : -1, mx = x + dz * q * 1.15, mz = z - dx * q * 1.15; angle(T, dx, dz, o, v, { ang: .7, d: beast(v) ? 7 : 5.4, h: .7, ly: 1.5, fov: 44 }); act(v, 'guard', false, .1); let dodged = false;
        await shell(mx, mz, .55, .5, (b, w) => { if (dodged || w < .45) return; dodged = true; act(v, beast(v) || v.t === 6 ? 'attack' : 'roll', true, .08, 1.7); snd('luot'); tween(.6, u => { V.x = x - dz * q * .75 * ease(u); V.z = z + dx * q * .75 * ease(u); }); });
        boom(mx, .5, mz, .8); ringDust(mx, mz, 12, .8); chips(mx, .2, mz, 18, 1.1); orbit.shake = .55; snd('no', { gain: .7 }); await wait(.55); act(v, 'attack', true, .15, 1.3); snd(v.t === 3 ? 'voi' : v.t === 4 ? 'ngua' : 'reo', { gain: .4, max: 1.6 }); await wait(.5);
        const a = V.clone(); act(v, 'run', false, .12, 1.1); await tween(.6, u => { V.x = a.x + (x - dx * 1.0 - a.x) * u; V.z = a.z + (z - dz * 1.0 - a.z) * u; dust(V.x, V.z, 1, .6); });
      }
      angle(P1, dx, dz, o, v, { ang: .5, d: 4.3, h: .65, ly: 1.15, fov: 44 }); act(v, 'guard', false, .2); await fuse(3); fire(); await wait(.36);
      cine.move = null; cine.hide = new Set(); cine.fov = 46; pieces.forEach(dress); o.lab.visible = v.lab.visible = false; let n = 0, near = false; const hx = V.x, hz = V.z;
      await shell(hx, hz, u0, .62, (b, w) => { if (w < .72) { cine.pos.set(b.x - dx * 2.4 + dz * .7, b.y + .75, b.z - dz * 2.4 - dx * .7); cine.look.set(hx, 1, hz); if (!n) { cine.p.copy(cine.pos); cine.l.copy(cine.look); cine.f = 46; } else cine.p.lerp(cine.pos, .5); } else if (!near) { near = true; angle(new V3(hx, 0, hz), dx, dz, o, v, { ang: 1.35, d: 6.4, h: .55, ly: 1.5, fov: 46 }); hitStop(.35, .4); } n++; });
      boom(hx, .7, hz, 1.15); ringDust(hx, hz, 16, 1.1); chips(hx, .2, hz, 26, 1.3); orbit.shake = .9; hitStop(.5, .2); API.onSound && API.onSound('no'); const f = fall(v, dx, dz, 1, .8, 3.4); await wait(.5); boom(x + dx, .4, z + dz, .6); await wait(1.0); play(o.actors[1], 'jump', true); angle(P1, dx, dz, o, v, { ang: .7, d: 4.6, h: .8, ly: 1.2, fov: 40, drift: .3 }); for (let i = 0; i < 5; i++) puff(s.x, s.y, s.z, { vy: .5, d: 1.6, a: .4, k0: .2, k1: 1, wait: i * .2 }); await wait(1.2); unshot(); await go(o, x, z, 'walk', 9); act(o, 'idle'); await Promise.all([f, home(o)]); return;
    }
    const at = r => new V3(x - dx * r, 0, z - dz * r);
    // Xe bị đánh từ phía trong bờ: thùng xe ở phía sông, nên nó tiến lên cho đuôi xe rời mép nước
    const up = !VUA && (v.t === 5 || v.t === 6) && Math.abs(dz) > .4 && Math.sign(dz) === -Math.sign(z) ? -Math.max(0, 1.75 + (o.t === 3 ? 2.85 : 1.9) * Math.abs(dz) - Math.abs(z)) / Math.abs(dz) : 0;
    if (o.t === 5) { // xe: lao thẳng, húc văng. Sát bờ sông thì đối thủ lùi vào trong, để cả ngựa lẫn thùng xe đứng hẳn trên bờ
      const s = Math.sign(z), R1 = touch(v); let bk = !VUA && Math.abs(dz) > .4 && Math.sign(dz) === s ? Math.max(0, 3.65 + R1 - Math.abs(z)) / Math.abs(dz) : up;
      { // đứng sát nhau quá thì một bên lùi ra cho đủ chỗ hai con ngựa
        const lack = R1 + .3 - L - bk; if (lack > 0) { const ex = x + dx * (bk + lack), ez = z + dz * (bk + lack); if (Math.abs(ex) < HW + .6 && Math.abs(ez) < 12.6 && (Math.abs(dz) < .4 || Math.sign(dz) === s)) bk += lack; else { L += lack; act(o, 'walk', false, .1, 1.3); const a = p.clone(); await tween(.45, u => { p.x = a.x - dx * lack * ease(u); p.z = a.z - dz * lack * ease(u); }); } } }
      const X1 = x + dx * bk, Z1 = z + dz * bk;
      lane = bk ? { x: X1, z: Z1, dx, dz } : null;
      try {
        if (bk) { const q = v.root.position; cine.hide = new Set(blockers(q, q, o, v)); pieces.forEach(dress); face(v, -dx, -dz, .2); act(v, 'walk', false, .1, 1.6); await tween(.25 + Math.abs(bk) * .14, u => { const e = ease(u); q.x = x + dx * bk * e; q.z = z + dz * bk * e; }); act(v, 'guard', false, .15); }
        const f = await charge(o, v, p, L + bk, X1, Z1, dx, dz); await f;
        if (Math.hypot(x - p.x, z - p.z) > .05) { const [hx, hz] = homeDir(o, z); await Promise.all([go(o, x, z, 'run', 5), face(o, hx, hz, .6)]); act(o, 'idle', false, .3); }
      } finally { lane = null; }
      await done(); return;
    }
    const big = o.t === 3 || o.t === 4, R0 = REACH[o.t] + (v.t === 5 ? big ? 1.55 : 1.05 : beast(v) ? big ? .85 : .5 : v.t === 6 ? .75 : 0), sz = Math.sign(z) * (z - dz * R0), bk = !VUA && Math.abs(dz) > .4 && Math.sign(dz) === Math.sign(z) && sz < 1.75 ? (1.75 - sz) / Math.abs(dz) : up, // đánh sát bờ sông: đối thủ lùi lại để người đánh đứng trên bệ đá
      k = L + bk - R0; face(v, -dx, -dz, .3); if (bk) { const q = v.root.position; act(v, 'walk'); tween(.4, u => { q.x = x + dx * bk * u; q.z = z + dz * bk * u; }).then(() => act(v, 'idle')); }
    shot(at(R0 * .5 - bk), dx, dz, o, v, big ? { d: 6.8, back: 1.0, h: 1.35, ly: 1.75, fov: 40 } : { d: 4.7, back: 1.3, h: 1.35, ly: 1.3, fov: 38 });
    if (k > .05) await go(o, p.x + dx * k, p.z + dz * k, 'run', SPEED[o.t] * 1.25); else if (k < -.05 && up) { const a = p.clone(); act(o, 'walk', false, .1, 1.2); await tween(.45, u => { p.x = a.x + dx * k * ease(u); p.z = a.z + dz * k * ease(u); }); act(o, 'idle', false, .15); } else await wait(.35);
    await duel(o, v, dx, dz);
    if (FINISH[o.t]) { const f = await FINISH[o.t](o, v, p, x + dx * bk, z + dz * bk, dx, dz); await go(o, x, z, 'walk', SPEED[o.t]); act(o, 'idle'); await done(f); return; }
    act(o, 'attack', true, .12, big ? 1.1 : 1.25); await wait(big ? .62 : .46); const vx = x + dx * bk, vz = z + dz * bk, cx = vx - dx * .35, cz = vz - dz * .35;
    if (big) { orbit.shake = o.t === 3 ? .6 : .42; ringDust(vx, vz, 14, o.t === 3 ? 1 : .8); chips(vx, .15, vz, o.t === 3 ? 18 : 10, 1, dx, dz); } else { swing(p.x, 1.45, p.z, Math.atan2(dx, dz), 1, o); dust(vx, vz, 4, .9); orbit.shake = .22; }
    sparks(cx, big ? 1.5 : 1.45, cz, dx, dz, big ? 24 : 36); hitStop(big ? .2 : .16); API.onSound && API.onSound(big ? 'giam' : 'chem');
    const f = fall(v, dx, dz, big); await wait(big ? 1.1 : 1.25); await go(o, x, z, 'walk', SPEED[o.t]); act(o, 'idle'); await done(f);
  };
// ---------- Mở màn và kết trận ----------
  let show = null; // cảnh phim đang chạy; bấm để bỏ qua
  API.skip = () => { if (show) { show.cut = true; for (const w of tweens) if (w.film) w.t = w.dur; } else API.speed = 5; };
  function fly(dur, a, b, la, lb, f0 = 40, f1 = f0) { const F = innerWidth < innerHeight ? 20 : 0, A = new V3(...a), B = new V3(...b), C = new V3(...la), D = new V3(...lb); cine.move = null; cine.on = true; cine.hide = new Set(); pieces.forEach(dress); const q = tween(dur, u => { const e = u * .7 + ease(u) * .3; cine.w = 1; cine.p.copy(cine.pos.lerpVectors(A, B, e)); cine.l.copy(cine.look.lerpVectors(C, D, e)); cine.f = cine.fov = f0 + (f1 - f0) * e + F; }); tweens[tweens.length - 1].film = true; tweens[tweens.length - 1].fn(0); return q; }
  const king = s => [...pieces.values()].find(o => o.t === 1 && o.side === s), ZK = VUA ? HW : 4.5 * G + GAP, men = s => [...pieces.values()].filter(o => o.side === s);
  const roar = s => { for (const o of men(s)) wait(Math.random() * .5).then(() => act(o, 'attack', true, .2, .85 + Math.random() * .3)); };
  const calm = () => { for (const o of pieces.values()) if (!o.moving) act(o, 'idle', false, .4); };
  // Mở màn: lướt dọc sông, giới thiệu từng đội rồi hai bên hô xung trận
  API.intro = async function (me, brief) {
    if (flat) return; const t = show = { cut: false }, on = () => show === t && !t.cut, say = (a, b) => API.onCaption && API.onCaption(a, b); cine.all = true; mood('mo'); API.onCine && API.onCine(true); snd('tuva');
    if (!brief && !CALM) {
      if (VUA) await fly(3.6, [-6, 15, -13 * me], [-10.5, 2.2, 0], [0, 4, 6 * me], [3, 1.5, 0], 50, 42); else await fly(3.2, [-18, 1.0, .5], [-8.5, 2.3, 0], [0, 1.6, 0], [3, 1.5, 0], 44, 40);
      for (const s of [-me, me]) { if (!on()) break; const k = king(s); say(s, 0); snd('trong'); snd('giap', { max: 4.6, gain: .7 });
        if (VUA) { await fly(2.7, [-8.6 * s, 2.3, s * 1.6], [-2.2 * s, 2.0, s * 1.9], [-4.6 * s, 1.5, s * ZK], [2.2 * s, 1.5, s * ZK], 46, 44); if (!on()) break; snd('cong', { gain: .6 }); if (k) { const K = k.root.position, A = [K.x + 2.0 * s, 1.0, K.z - 3.6 * s], B = [K.x + .9 * s, 1.2, K.z - 2.9 * s]; act(k, 'guard', false, .2); wait(.45).then(() => { if (on()) { act(k, 'attack', true, .15, 1); snd('luot'); } }); backlight(K, new V3(...B)); const f = fly(2.1, A, B, [K.x, 1.75, K.z], [K.x, 1.85, K.z], 40, 35); cine.hide = new Set(blockers(new V3(...A), K, k, k).concat(blockers(new V3(...B), K, k, k))); pieces.forEach(dress); await f; } continue; }
        await fly(2.7, [-7.4 * s, 1.5, s * 9.0], [-1.2 * s, 1.25, s * 9.3], [-3.6 * s, 1.75, s * ZK], [2.2 * s, 1.7, s * ZK], 46, 44); if (!on()) break;
        snd('cong', { gain: .6 }); if (k) { act(k, 'guard', false, .2); wait(.45).then(() => { if (on()) { act(k, 'attack', true, .15, 1); snd('luot'); } }); } backlight(new V3(0, 0, s * ZK), new V3(1.4 * s, 0, s * 8)); await fly(2.1, [1.7 * s, .75, s * 7.9], [.7 * s, 1.0, s * 8.9], [0, 1.9, s * ZK], [0, 1.95, s * ZK], 38, 34); }
      say(0);
    }
    if (on()) { snd('reo'); snd('trong'); roar(1); roar(-1); await fly(brief ? 2.2 : 2.8, [-5.5 * me, 1.5, me * 2.6], [-1.5 * me, 5.5, me * 17], [2 * me, 1.4, -me * 6], [0, .6, -me * 3], 46, 40); }
    if (show === t) { show = null; say(0); cine.all = false; unshot(); calm(); mood('choi'); API.onCine && API.onCine(false); }
  };
  // Cả đội gục xuống, lan dần từ chỗ Tướng
  function collapse(s, k) { const K = k ? k.root.position : new V3(0, 0, s * ZK); for (const o of men(s)) { if (o === k) continue; o.still = false; const q = o.root.position; wait(.15 + Math.hypot(q.x - K.x, q.z - K.z) * .13 + Math.random() * .25).then(() => { if (!pieces.size) return; o.actors.forEach(a => { if (a.lock === 'idle') a.lock = null; play(a, 'die', true, .12, .9 + Math.random() * .25); }); dust(q.x, q.z, 3, .9); if (o.t === 5 || o.t === 6) tween(.7, u => o.body.rotation.z = (o.t === 5 ? .16 : .1) * ease(u)); if (Math.random() < .3) snd('nga', { gain: .6 }); }); } }
  // Kết trận: Tướng thua khuỵu ngã; bại trận thì trời tối, mưa sấm, quân tan; thắng thì quân mình reo hò
  API.ending = async function (win, sad) {
    if (flat) { mood(sad ? 'thua' : 'thang'); return; } const L = -win, t = show = { cut: false }, on = () => show === t && !t.cut, k = king(L), w = king(win), K = k ? k.root.position : new V3(0, 0, L * ZK); cine.all = true; mood(sad ? 'thua' : 'danh'); API.onCine && API.onCine(true);
    if (sad && !CALM) wait(.5).then(() => show === t && lightning()); const f = L, cx = K.x + 1.5 * f, a = [K.x + 2.2 * f, 1.5, K.z - 5.4 * f], b = [cx, .8, K.z - 3.7 * f]; backlight(K, new V3(...b));
    if (k) { act(k, 'hit2', true, .1, .6); snd('dau', { rate: .85 }); wait(.95).then(() => { act(k, 'die', true, .15, .75); snd('nga'); wait(1.5).then(() => { dust(K.x, K.z, 9, 1.1); orbit.shake = Math.max(orbit.shake, .1); }); }); }
    const q = fly(3.3, a, b, [K.x, 1.75, K.z], [K.x, .75, K.z], 40, 36); if (k) { cine.hide = new Set(blockers(new V3(...b), K, k, k).concat(blockers(new V3(...a), K, k, k))); pieces.forEach(dress); } await q; if (show !== t) return;
    collapse(L, k);
    if (sad) { await fly(on() ? 5 : .01, [-6.5 * f, 1.3, K.z - 8.4 * f], [-10.5 * f, 6.5, K.z - 11.5 * f], [1 * f, 1.0, K.z - 3 * f], [0, .3, K.z - 4 * f], 46, 42); if (show !== t) return; cine.move = { P: new V3(0, 0, K.z - 4 * f), a: Math.atan2(-10.5 * f, -7.5 * f), d: 12.9, h: 6.5, w: .035, push: 0 }; }
    else { await fly(on() ? 2.2 : .01, [6 * f, 2, K.z - 9 * f], [4 * f, 3.4, K.z - 9.5 * f], [0, 1, K.z - 2 * f], [0, .6, K.z - 3 * f], 46, 44); if (show !== t) return; mood('thang'); snd('reo'); const W = w ? w.root.position : new V3(0, 0, win * ZK), g = win; roar(win); const cheer = () => { if (show !== t || !pieces.size) return; roar(win); wait(2.6).then(cheer); }; wait(2.4).then(cheer);
      await fly(on() ? 4 : .01, [W.x + 1.6 * g, .8, W.z - 4.2 * g], [W.x + 5.5 * g, 3.4, W.z - 9.5 * g], [W.x, 1.9, W.z], [W.x, 1.3, W.z - 1 * g], 38, 44); if (show !== t) return; cine.move = { P: new V3(W.x, 0, W.z - 1 * g), a: Math.atan2(5.5 * g, -8.5 * g), d: 10.1, h: 3.4, w: .05, push: 0 }; }
  };

  // ---------- Vòng vẽ ----------
  let fireT = 0;
  API.step = function (dt) {
    dt = Math.min(dt, .1); if (slowT > 0) slowT -= dt; const d = dt * API.speed * (slowT > 0 ? slowK : 1); time += dt;
    for (const w of tweens.slice()) { w.t += d; const u = Math.min(1, w.t / w.dur); w.fn(u); if (u >= 1) { const i = tweens.indexOf(w); if (i >= 0) tweens.splice(i, 1); w.done(); } }
    if (!flat) for (const L of [pieces.values(), dying, foe ? [foe] : []]) for (const o of L) { const r = o.root.position, w = o.moving ? 0 : wadeY(r.z) - Math.min(0, r.y), y = o.body.position.y; o.body.position.y = Math.abs(w - y) < .002 ? w : y + (w - y) * Math.min(1, d * 14); if (y > -.4 && o.body.position.y <= -.4) { splash(r.x, r.z); splash(r.x, r.z); } }
    // Bản nhẹ: lúc không có cảnh đánh, mỗi khung chỉ cử động một nửa số quân
    odd ^= 1; const half = opt.lite && !cine.on && !tweens.length; let pi = 0; if (!flat) for (const o of pieces.values()) { o.lag = (o.lag || 0) + d; if (half && (pi++ & 1) !== odd) continue; if (!o.still) for (const a of o.actors) a.mixer.update(o.lag); o.lag = 0; }
    if (halfShadow) R.shadowMap.needsUpdate = !!odd;
    for (const o of dying) for (const a of o.actors) a.mixer.update(d); if (foe) for (const a of foe.actors) a.mixer.update(d);
    if (!flat && !VUA) { for (const L of [pieces.values(), dying, foe ? [foe] : []]) for (const o of L) { if (o.cart) XE.drive(o, d, BIG, wadeY); if (o.gun) XE.driveGun(o, d, BIG, wadeY); if (o.tower) XE.driveVoi(o, d, BIG); if (o.ride) XE.driveMa(o, d, BIG); } apart(d); XE.step(d); }
    stepBits(d); stepMood(dt); ENV.water.step(dt); ENV.windT.value += dt;
    if ((fireT += dt) > (opt.lite ? .2 : .07)) { fireT = 0; if (!flat) for (const f of fires) if (camps[f.s].visible) puff(f.x + rr(.35), f.y + 1.2, f.z + rr(.35), { vy: 1.5, vx: rr(.3), d: .6, a: .85, k0: .75, k1: .1, c: Math.random() < .6 ? 0xff6a18 : 0xffb648, add: true, hot: 1.5 }); }
    checkRing.material.opacity = .55 + .4 * Math.sin(time * 7); ring.scale.setScalar(1 + .04 * Math.sin(time * 5));
    const e = 1 - Math.exp(-dt * 7), tp = flat ? 1.5708 : orbit.pitch; orbit.cy += (orbit.yaw - orbit.cy) * e; orbit.cp += (tp - orbit.cp) * e; orbit.cz += (orbit.zoom - orbit.cz) * e; orbit.cd = (orbit.cd || orbit.dist) + (orbit.dist - (orbit.cd || orbit.dist)) * e; orbit.co = (orbit.co || 0) + ((orbit.oy || 0) - (orbit.co || 0)) * e;
    aim(orbit.cd * orbit.cz, orbit.cy, orbit.cp, cam);
    cine.w = clamp(cine.w + (cine.on ? dt / .55 : -dt / .7), 0, 1); const cw = ease(cine.w); if (cine.move) { const m = cine.move; m.a += m.w * d; m.d = Math.max(2.4, m.d - m.push * d); cine.pos.set(m.P.x + Math.sin(m.a) * m.d, m.h, m.P.z + Math.cos(m.a) * m.d); } if (cine.w > 0) { const f = 1 - Math.exp(-dt * 5); cine.p.lerp(cine.pos, f); cine.l.lerp(cine.look, f); cine.f += (cine.fov - cine.f) * f; const q0 = cam.quaternion.clone(); cam.position.lerp(cine.p, cw); const at = new V3(0, 0, 0).lerp(cine.l, cw); cam.up.set(0, 1, 0); cam.lookAt(at); if (flat) cam.quaternion.copy(q0); } const fv = 38 + ((cine.f || 38) - 38) * cw; if (Math.abs(cam.fov - fv) > .01) { cam.fov = fv; cam.updateProjectionMatrix(); } if (post) { post.gr.uniforms.get('uC').value = cw; post.gr.uniforms.get('uS').value = mv[7]; post.dp.enabled = cw > .05; post.dof.cocMaterial.worldFocusDistance = cam.position.distanceTo(cine.l); post.dof.bokehScale = 2.6 * cw; }
    if (CALM) orbit.shake = Math.min(orbit.shake, .05); orbit.shake *= Math.exp(-dt * 6); if (orbit.shake > .01) { cam.position.x += rr(orbit.shake); cam.position.y += rr(orbit.shake); }
    cam.setViewOffset(innerWidth, innerHeight, 0, -(orbit.co || 0) * (1 - cw) * innerHeight / 2, innerWidth, innerHeight);
    // trại phía sau lưng người xem che bàn cờ thì ẩn đi
    for (const s of [1, -1]) { const cz = cam.position.z * s; camps[s].visible = cine.all || cz < 16 || cz > 24 && cam.position.y * 5 / (cz - 13) > 4.2; }
  };
  // Máy yếu: bớt dần từng thứ, thứ nặng mà ít thấy khác thì bớt trước. Trả về false khi không còn gì để bớt
  let odd = 0, halfShadow = false; const once = f => { let used = false; return () => { if (used || f() === false) return false; return used = true; }; };
  const botAO = once(() => { if (!post) return false; post.ao.enabled = false; });
  const botShadow = once(() => { if (!R.shadowMap.enabled) return false; const h = sun.shadow; h.mapSize.set(2048, 2048); if (h.map) { h.map.dispose(); h.map = null; } R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = halfShadow = true; });
  const botWater = once(() => { const w = ENV.water; if (opt.lite || !w.mesh) return false; w.mesh.onBeforeRender = () => { }; w.U.uRef.value = 0; });
  const botGrass = once(() => { if (opt.lite || !ENV.grass) return false; ENV.grass.count = ENV.grass.count * .35 | 0; });
  const sharp = lo => { const k = R.getPixelRatio(); if (k <= lo + .01) return false; R.setPixelRatio(Math.max(lo, k > 1.01 ? 1 : k * .82)); API.resize(); return true; };
  API.quality = () => botAO() || sharp(1) || botShadow() || botWater() || botGrass() || sharp(opt.lite ? .55 : .75);
  API.render = () => { if (post) post.C.render(); else R.render(scene, cam); if (anhMo.length && ++khungVe % 120 === 0) traAnh(); };
  // Ảnh đã nằm trên card thì bản giải nén trong RAM là thừa (khoảng 0,7 GB): đóng bớt. Giữ lại ảnh chưa lên card và ảnh màu gốc còn phải nhuộm cho phe chưa có quân
  let khungVe = 0; API.traAnh = traAnh; function traAnh() {
    const dung = new Map(), goc = new Map(), P = R.properties; if (!P) return;
    const xem = m => { for (const k in m) { const t = m[k]; if (t && t.isTexture && t.image) (dung.get(t.image) || dung.set(t.image, new Set()).get(t.image)).add(t); } };
    const di = (o, f) => o.traverse(e => { for (const m of [].concat(e.material || [])) f(m); });
    di(scene, xem); for (const k in matCache) xem(matCache[k]); const dangVe = new Set(); for (const T of dung.values()) for (const t of T) dangVe.add(t);
    const daNhuom = new Set(Object.keys(matCache).map(k => k.slice(-37 - (k.at(-38) === '-' ? 1 : 0)))); // đuôi khoá: phe + uuid (36 ký tự); phân biệt 1 với -1
    for (const n in M) if (M[n] && M[n].scene) di(M[n].scene, m => { xem(m); if (!ENV.models.includes(n) && m.map && m.map.image) { const du = daNhuom.has('1' + m.uuid) && daNhuom.has('-1' + m.uuid); goc.set(m.map.image, (goc.get(m.map.image) ?? true) && du); } });
    for (let i = anhMo.length; i--;) {
      const b = anhMo[i].deref(); if (!b) { anhMo.splice(i, 1); continue; }
      const T = dung.get(b); if (!T || goc.has(b) && !goc.get(b)) continue;
      const len = t => { const q = P.get(t); return q.__webglTexture && q.__version === t.version; };
      if ([...T].every(t => len(t) || goc.get(b) && !dangVe.has(t))) { b.close(); anhMo.splice(i, 1); }
    }
  }
  API.info = () => ({ calls: R.info.render.calls, tris: R.info.render.triangles, pieces: pieces.size, busy: tweens.length });
  // Vẽ trước một lần mọi kiểu vẽ chỉ xuất hiện khi quân ngã, để giữa trận không bị khựng
  let warmed = false; const kept = [];
  function warmup() {
    if (warmed || !pieces.size) return; warmed = true; const back = [], seen = new Map(), tmp = new THREE.Group();
    for (const o of pieces.values()) {
      if (!VUA && (o.t === 5 || o.t === 6 || o.t === 3) && !seen.has('v' + o.t)) { let b; o.actors[0].obj.traverse(e => { if (e.isMesh && !b) b = e.material; }); seen.set('v' + o.t, 1); tmp.add(XE.prep(o.t === 5 ? M.xe : o.t === 3 ? M.voi : M.phao, o.tower ? o.tower.mat : b, o.t === 3 ? 'voi' : o.t === 6, opt.lite, woodTex)); }
      o.body.traverse(e => { if (!e.isMesh || e.material.transparent) return; const m = e.material; if (!seen.has(m)) { const c = banMo(m); seen.set(m, c); kept.push(c); } back.push([e, m, e.frustumCulled]); });
    }
    const dp0 = post && post.dp.enabled; if (post) post.dp.enabled = true; // hiệu ứng mờ hậu cảnh chỉ bật lúc quay cận cảnh: nạp sẵn luôn
    const an = [slash, stab, shock, ...puffs.slice(0, 3).map(p => p.s)].filter(e => e && !e.visible).map(e => [e, e.frustumCulled]); for (const [e] of an) { e.visible = true; e.frustumCulled = false; } // vệt chém, vòng bụi, khói
    scene.add(tmp); API.render(); for (const [e, m] of back) { e.material = seen.get(m); e.frustumCulled = false; } API.render(); if (post) post.dp.enabled = dp0; for (const [e, f] of an) { e.visible = false; e.frustumCulled = f; }
    for (const [e, m, f] of back) { e.material = m; e.frustumCulled = f; } tmp.visible = false;
  }
  // Rời trang (đổi loại cờ, tải lại) thì trả bộ nhớ card đồ hoạ ngay, không thì mở lại vài lần trong một tab là sập. Quay lại bằng nút Back thì nạp lại trang
  // Ảnh đã giải nén (hơn 1 GB) cũng phải tự trả: trình duyệt dọn chậm, mở lại liên tiếp thì dồn đống tới cạn bộ nhớ máy
  addEventListener('pagehide', () => { if (R) R.forceContextLoss(); for (const w of anhMo) { const b = w.deref(); b && b.close(); } anhMo.length = 0; }); addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  API.debug = () => ({ gap, R, scene, cam, orbit, pieces, M });
})();
