// Sinh cây rừng bằng EZ-Tree (MIT) thành GLB: bash tools/forest.sh
import { Tree } from '../assets-src/eztree/lib/tree.js';
import TreeOptions from '../assets-src/eztree/lib/options.js';
import { TreePreset, loadPreset } from '../assets-src/eztree/lib/presets/index.js';
import fs from 'fs';
const SRC = 'assets-src/eztree/', OUT = 'game/models/canh2/';
// tên, mẫu, hạt giống, cao (đơn vị game), giữ 1/n lá, phóng lá, ảnh lá, ảnh vỏ
const LIST = [
  ['soi_0', 'Oak Medium', 35729, 7.5, 3, 1.75, 'oak', 'Bark001'], ['soi_1', 'Oak Medium', 1207, 8.4, 3, 1.75, 'oak', 'Bark001'], ['soi_2', 'Oak Small', 4411, 5.6, 2, 1.5, 'oak', 'Bark001'],
  ['tanbi_0', 'Ash Medium', 777, 8.0, 3, 1.75, 'ash', 'Bark012'], ['tanbi_1', 'Ash Small', 90210, 5.4, 2, 1.5, 'ash', 'Bark012'],
  ['phong_do', 'Ash Medium', 2024, 7.4, 3, 1.8, 'do', 'Bark012'], ['phong_vang', 'Oak Medium', 88, 7.0, 3, 1.8, 'vang', 'Bark001'],
  ['thongr_0', 'Pine Medium', 12, 9.5, 2, 1.45, 'pine', 'Bark007'], ['thongr_1', 'Pine Medium', 5150, 8.2, 2, 1.45, 'pine', 'Bark007'], ['thongr_2', 'Pine Small', 321, 5.6, 2, 1.4, 'pine', 'Bark007'],
  ['bui_0', 'Bush 1', 5, 1.5, 2, 1.5, 'oak', 'Bark001'], ['bui_1', 'Bush 2', 9, 1.3, 2, 1.5, 'ash', 'Bark012'],
];
for (const [name, preset, seed, H, stride, k, leaf, bark] of LIST) {
  if (!TreePreset[preset]) throw new Error('Không có mẫu ' + preset);
  const t = new Tree(new TreeOptions()), j = JSON.parse(JSON.stringify(loadPreset(preset))); j.seed = seed; t.options.copy(j);
  const g = t.createGeometry({ sectionStride: 2, segmentFactor: .8, leafStride: stride, leafScale: k }), B = g.branches, L = g.leaves;
  L.computeBoundingBox(); const bb = L.boundingBox, s = H / bb.max.y, c = bb.getCenter(bb.min.clone()), h = bb.getSize(bb.min.clone()).multiplyScalar(.5);
  const lp = L.attributes.position, ln = L.attributes.normal, col = new Float32Array(lp.count * 3); c.y -= h.y * .25;
  for (let i = 0; i < lp.count; i++) { // pháp tuyến phồng theo tán; lá sâu trong tán và phía dưới tối hơn
    const x = (lp.getX(i) - c.x) / h.x, y = (lp.getY(i) - c.y) / h.y, z = (lp.getZ(i) - c.z) / h.z, r = Math.hypot(x, y, z) || 1, n = [x / r * .8 + ln.getX(i) * .35, y / r * .8 + .25 + ln.getY(i) * .35, z / r * .8 + ln.getZ(i) * .35], q = Math.hypot(...n) || 1;
    ln.setXYZ(i, n[0] / q, n[1] / q, n[2] / q); const a = Math.min(1, .28 + .62 * Math.min(1, r) ** 1.6 + .18 * Math.max(0, y)); col.set([a, a, a * .96], i * 3);
  }
  const buf = [], views = [], acc = []; let off = 0;
  const push = (d, target) => { const b = Buffer.from(d.buffer, d.byteOffset, d.byteLength); views.push({ buffer: 0, byteOffset: off, byteLength: b.length, ...(target ? { target } : {}) }); buf.push(b); off += b.length; const p = (4 - off % 4) % 4; if (p) { buf.push(Buffer.alloc(p)); off += p; } return views.length - 1; };
  const at = (arr, type, box) => { const n = { VEC3: 3, VEC2: 2, SCALAR: 1 }[type], a = { bufferView: push(arr, type === 'SCALAR' ? 34963 : 34962), componentType: arr instanceof Uint32Array ? 5125 : 5126, count: arr.length / n, type }; if (box) { a.min = [1e9, 1e9, 1e9]; a.max = [-1e9, -1e9, -1e9]; arr.forEach((v, i) => { a.min[i % 3] = Math.min(a.min[i % 3], v); a.max[i % 3] = Math.max(a.max[i % 3], v); }); } acc.push(a); return acc.length - 1; };
  const prim = (G, m, color, flip) => { const u = G.attributes.uv.array.slice(); for (let i = 1; i < u.length; i += 2) u[i] = 1 - u[i]; const at_ = { POSITION: at(G.attributes.position.array.map(v => v * s), 'VEC3', true), NORMAL: at(G.attributes.normal.array, 'VEC3'), TEXCOORD_0: at(u, 'VEC2') }; if (color) at_.COLOR_0 = at(color, 'VEC3'); return { attributes: at_, indices: at(Uint32Array.from(G.index.array), 'SCALAR'), material: m }; };
  if (Math.max(...B.index.array) >= 65535 || B.attributes.position.count > 65535 || lp.count > 65535) throw new Error(name + ' quá 65535 đỉnh');
  const prims = [prim(B, 0), prim(L, 1, col)], img = f => ({ bufferView: push(new Uint8Array(fs.readFileSync(SRC + f))), mimeType: 'image/webp' });
  const images = [img(bark + '_col.webp'), img(bark + '_nor.webp'), img(leaf + '_la.webp')], tex = i => ({ extensions: { EXT_texture_webp: { source: i } }, sampler: 0 });
  const gltf = { asset: { version: '2.0', generator: 'EZ-Tree + forest.mjs' }, extensionsUsed: ['EXT_texture_webp'], extensionsRequired: ['EXT_texture_webp'], scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name }], meshes: [{ primitives: prims }], samplers: [{ wrapS: 10497, wrapT: 10497, magFilter: 9729, minFilter: 9987 }], textures: [tex(0), tex(1), tex(2)], images,
    materials: [{ name: 'vo', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 1 }, normalTexture: { index: 1 } }, { name: 'la', pbrMetallicRoughness: { baseColorTexture: { index: 2 }, metallicFactor: 0, roughnessFactor: .8 }, alphaMode: 'MASK', alphaCutoff: .4, doubleSided: true }], accessors: acc, bufferViews: views, buffers: [{ byteLength: off }] };
  let J = Buffer.from(JSON.stringify(gltf)); J = Buffer.concat([J, Buffer.alloc((4 - J.length % 4) % 4, 32)]); const D = Buffer.concat(buf), H0 = Buffer.alloc(20), H1 = Buffer.alloc(8);
  H0.writeUInt32LE(0x46546c67, 0); H0.writeUInt32LE(2, 4); H0.writeUInt32LE(28 + J.length + D.length, 8); H0.writeUInt32LE(J.length, 12); H0.writeUInt32LE(0x4e4f534a, 16); H1.writeUInt32LE(D.length, 0); H1.writeUInt32LE(0x004e4942, 4);
  fs.writeFileSync(OUT + name + '.glb', Buffer.concat([H0, J, H1, D])); console.log(name, 'thân', B.index.count / 3, 'lá', L.index.count / 3, 'mặt; rộng', (h.x * 2 * s).toFixed(1), 'cao', H, (D.length / 1024 | 0) + ' KB');
}
