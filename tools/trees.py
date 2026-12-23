# blender -b --python tools/trees.py : tỉa cây Poly Haven (hàng triệu mặt) còn vài nghìn mặt.
# Giữ thân cành chính (giảm lưới), tách lá thành từng chùm rời, giữ ngẫu nhiên một phần và phóng to để tán vẫn dày.
import bpy, os, numpy as np
from mathutils import Vector
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = ROOT + '/game/models/canh2'; os.makedirs(OUT, exist_ok=True)
CFG = [('island_tree_02', 'cay_co', ['leaves'], ['branches'], 9000, 3500, 1024), ('fir_sapling_medium', 'linh_sam', ['twigs'], ['dead'], 7000, 1200, 1024)]
def comps(nv, e):
    lab = np.arange(nv)
    while True:
        m = np.minimum(lab[e[:, 0]], lab[e[:, 1]]); new = lab.copy(); np.minimum.at(new, e[:, 0], m); np.minimum.at(new, e[:, 1], m); new = new[new]
        if (new == lab).all(): return lab
        lab = new
def split(o, mats):
    """trả về vật thể mới chỉ gồm các mặt có vật liệu trong mats"""
    n = o.copy(); n.data = o.data.copy(); bpy.context.scene.collection.objects.link(n)
    bpy.ops.object.select_all(action='DESELECT'); n.select_set(True); bpy.context.view_layer.objects.active = n
    mi = np.empty(len(n.data.polygons), int); n.data.polygons.foreach_get('material_index', mi); keep = np.isin(mi, mats)
    n.data.polygons.foreach_set('select', ~keep); n.data.edges.foreach_set('select', np.zeros(len(n.data.edges), bool)); n.data.vertices.foreach_set('select', np.zeros(len(n.data.vertices), bool)); n.data.polygons.foreach_set('select', ~keep)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE'); bpy.ops.object.mode_set(mode='OBJECT'); n.data.polygons.foreach_set('select', ~keep)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.delete(type='FACE'); bpy.ops.mesh.delete_loose(); bpy.ops.object.mode_set(mode='OBJECT'); return n
def thin(n, target, rng):
    me = n.data; nv = len(me.vertices); e = np.empty(len(me.edges) * 2, int); me.edges.foreach_get('vertices', e); lab = comps(nv, e.reshape(-1, 2))
    co = np.empty(nv * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); ids, inv = np.unique(lab, return_inverse=True); cnt = np.bincount(inv); K = len(ids)
    tri = sum(len(p.vertices) - 2 for p in me.polygons); frac = min(1, target / tri); keep = rng.random(K) < frac; cen = np.stack([np.bincount(inv, co[:, k]) / cnt for k in range(3)], 1)
    s = min(5.5, (1 / max(frac, 1e-4)) ** .5 * .8); print('  chùm', K, 'mặt/chùm', round(tri / K, 1), 'giữ', round(frac, 4), 'phóng', round(s, 2))
    co = cen[inv] + (co - cen[inv]) * s; me.vertices.foreach_set('co', co.ravel()); kv = keep[inv]
    me.polygons.foreach_set('select', np.zeros(len(me.polygons), bool)); me.edges.foreach_set('select', np.zeros(len(me.edges), bool)); me.vertices.foreach_set('select', ~kv)
    bpy.ops.object.select_all(action='DESELECT'); n.select_set(True); bpy.context.view_layer.objects.active = n
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='VERT'); bpy.ops.object.mode_set(mode='OBJECT'); me.vertices.foreach_set('select', ~kv)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.delete(type='VERT'); bpy.ops.object.mode_set(mode='OBJECT')
def dec(n, target):
    t = sum(len(p.vertices) - 2 for p in n.data.polygons)
    if t > target:
        bpy.ops.object.select_all(action='DESELECT'); n.select_set(True); bpy.context.view_layer.objects.active = n; m = n.modifiers.new('d', 'DECIMATE'); m.ratio = target / t; bpy.ops.object.modifier_apply(modifier='d')
for src, out, leaf, drop, tl, tb, px in CFG:
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{ROOT}/assets-src/ph/mod/{src}/{src}.gltf'); rng = np.random.default_rng(7)
    for im in bpy.data.images:
        if im.size[0] > px: im.scale(px, px)
    for i, o in enumerate(sorted([o for o in bpy.data.objects if o.type == 'MESH'], key=lambda o: o.name)):
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw; names = [m.name for m in o.data.materials]
        L = [k for k, m in enumerate(names) if any(m.endswith(x) for x in leaf)]; D = [k for k, m in enumerate(names) if any(m.endswith(x) for x in drop)]; B = [k for k in range(len(names)) if k not in L + D]
        a = split(o, L); thin(a, tl, rng); b = split(o, B); dec(b, tb); parts = [a, b]
        if D and out == 'cay_co': c = split(o, D); dec(c, 3500); parts.append(c)
        bpy.ops.object.select_all(action='DESELECT'); [x.select_set(True) for x in parts]; bpy.context.view_layer.objects.active = b; bpy.ops.object.join(); b.location = (0, 0, 0)
        lo = min(v.co.z for v in b.data.vertices); f = f'{OUT}/{out}_{i}.glb'
        bpy.ops.export_scene.gltf(filepath=f, use_selection=True, export_format='GLB', export_image_format='WEBP', export_image_quality=80, export_animations=False)
        print('XONG', out, i, sum(len(p.vertices) - 2 for p in b.data.polygons), 'mặt', [round(x, 2) for x in b.dimensions], os.path.getsize(f) // 1024, 'KB')
