# blender -b --python tools/rig_beasts.py -- <ngua|voi|xe|phao|all> : gắn xương + động tác tự viết, xuất game/models/<ten>.glb
import bpy, sys, os, math
from mathutils import Vector, Matrix, Quaternion
LITE = bool(os.environ.get('LITE')); OUT = 'game/models/nhe' if LITE else 'game/models'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); FPS = 24
S, C, PI = math.sin, math.cos, math.pi
# Đầu quay về y âm. leg: (x, [(y,z) hông/vai, gối, cổ chân, bàn chân])
CFG = {
 'ngua': dict(src='../ngua-yen', tris=8000, body=((0,.72,.22),(0,-.30,.22)),
   neck=((0,-.36,.28),(0,-.60,.58)), head=((0,-.60,.60),(0,-.88,.40)), tail=((0,.84,.24),(0,.92,-.62)), trunk=None,
   F=(.12,[(-.28,.05),(-.16,-.38),(-.15,-.66),(-.20,-.84)]), B=(.12,[(.68,.05),(.72,-.30),(.76,-.64),(.70,-.84)]), legtop=-.05,
   headlim=lambda p: p.y < -.42 and p.z > .12, taillim=lambda p: p.y > .80 and abs(p.x) < .07 and (p.z < -.32 or p.y > .86)),
 'voi': dict(src='war-elephant', tris=9000, body=((0,.72,.12),(0,-.20,.12)),
   neck=((0,-.22,.22),(0,-.40,.25)), head=((0,-.40,.25),(0,-.66,.12)), tail=None, trunk=[(-.66,.08),(-.68,-.18),(-.67,-.42),(-.55,-.72)],
   F=(.20,[(-.10,-.05),(-.06,-.42),(-.05,-.72),(-.09,-.90)]), B=(.20,[(.66,-.05),(.66,-.42),(.70,-.72),(.66,-.90)]), legtop=-.25,
   headlim=lambda p: p.y < -.30, taillim=None),
 # Cờ vua: kỵ sĩ liền ngựa. rider = thân người, lance = tay phải và giáo
 'cv_ma': dict(src='knight-on-horseback', tris=9000, cut=-.895, body=((0,.42,.0),(0,-.22,.0)),
   neck=((0,-.26,.05),(0,-.48,.26)), head=((0,-.48,.28),(0,-.74,.10)), tail=((0,.45,-.08),(0,.76,-.20)), trunk=None,
   F=(.09,[(-.25,-.12),(-.25,-.45),(-.27,-.72),(-.33,-.86)]), B=(.09,[(.30,-.12),(.30,-.45),(.37,-.72),(.32,-.86)]), legtop=-.34,
   headlim=lambda p: p.y < -.30 and p.z > .02, taillim=lambda p: p.y > .47 and p.z > -.30,
   lance=lambda p: p.x < -.115 and p.y < .0 and p.z > .06 or p.x < -.12 and abs(p.y + .11) < .05 and p.z > -.45 and p.x < -.145 and p.z > .02,
   rider=lambda p: p.z > .12 and -.19 < p.y < .28),
}
def seg(p, a, b):
    d = b - a; t = max(0, min(1, (p - a).dot(d) / d.length_squared)); return (p - a - d * t).length
def load(src, tris, cut=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps = FPS
    bpy.ops.import_scene.gltf(filepath=f'{ROOT}/assets-src/mint/{src}.glb')
    ms = [o for o in bpy.data.objects if o.type == 'MESH']; ob = next((o for o in ms if o.name == 'ngua'), ms[0]); [bpy.data.objects.remove(o) for o in ms if o is not ob]; mw = ob.matrix_world.copy(); ob.parent = None; ob.matrix_world = mw
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT')
    if cut:
        import bmesh
        bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, cut), plane_no=(0, 0, 1), clear_inner=True); bm.to_mesh(ob.data); bm.free()
    if ob.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(50))
    tris = 2600 if LITE else 15000
    n = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if n > tris: m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n; bpy.ops.object.modifier_apply(modifier='d')
    return ob
def armature(name, bones):
    ad = bpy.data.armatures.new(name); rig = bpy.data.objects.new(name, ad); bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
    for b, h, t, par in bones:
        e = ad.edit_bones.new(b); e.head = h; e.tail = t
        if par: e.parent = ad.edit_bones[par]
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'
    return rig
def bind(ob, rig, W):
    for b in rig.data.bones: ob.vertex_groups.new(name=b.name)
    for i, w in enumerate(W):
        for k, x in w.items(): ob.vertex_groups[k].add([i], x, 'REPLACE')
    ob.parent = rig; ob.modifiers.new('rig', 'ARMATURE').object = rig
def clip(rig, name, dur, fn, n=16):
    """fn(u) -> {xương: (góc quanh trục ngang thế giới, góc nghiêng quanh trục dọc y, (dx,dy,dz))}; góc dương = đầu xương phía dưới đưa ra trước"""
    rig.animation_data_create(); act = bpy.data.actions.new(name); rig.animation_data.action = act
    for i in range(n + 1):
        pose = fn(i / n)
        for pb in rig.pose.bones:
            if pb.name == 'banh': continue  # bánh do game lăn theo quãng đường thật
            ax, ay, mv = (tuple(pose.get(pb.name, (0,))) + (0, (0, 0, 0)))[:3] if len(pose.get(pb.name, (0,))) < 3 else pose[pb.name]
            if not isinstance(mv, tuple): mv = (0, 0, 0)
            R = pb.bone.matrix_local.to_3x3(); Q = Matrix.Rotation(ay, 3, 'Y') @ Matrix.Rotation(-ax, 3, 'X')
            pb.rotation_quaternion = (R.inverted() @ Q @ R).to_quaternion(); pb.location = R.inverted() @ Vector(mv)
            T = i / n * dur * FPS; pb.keyframe_insert('rotation_quaternion', frame=T)
            if any(mv) or pb.name == 'root': pb.keyframe_insert('location', frame=T)
    tr = rig.animation_data.nla_tracks.new(); tr.name = name; s = tr.strips.new(name, 0, act); s.name = name
    if hasattr(s, 'action_slot') and act.slots: s.action_slot = act.slots[0]
    rig.animation_data.action = None
def out(name, rig, ob):
    for im in bpy.data.images:
        if im.size[0] > (512 if LITE else 2048): im.scale(*[512 if LITE else 2048] * 2)
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
    if rig: rig.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f'{ROOT}/{OUT}/{name}.glb', use_selection=True, export_format='GLB', export_animation_mode='NLA_TRACKS',
        export_image_format='WEBP', export_image_quality=82, export_force_sampling=False, export_optimize_animation_size=True, export_yup=True)
    print('XONG', name, os.path.getsize(f'{ROOT}/{OUT}/{name}.glb') // 1024, 'KB')
def ease(x): x = max(0, min(1, x)); return x * x * (3 - 2 * x)
def tag(o, part):
    """Chia lưới theo từng khối rời, ghi tên bộ phận vào nhóm đỉnh m_<tên>: game/xe.js đọc dấu này để vỡ đúng bộ phận"""
    P = [v.co.copy() for v in o.data.vertices]; up = list(range(len(P))); seen = {}
    def f(i):
        while up[i] != i: up[i] = up[up[i]]; i = up[i]
        return i
    for i, p in enumerate(P):
        k = tuple(round(c, 4) for c in p)
        if k in seen: up[f(i)] = f(seen[k])
        else: seen[k] = i
    for e in o.data.edges: up[f(e.vertices[0])] = f(e.vertices[1])
    isl = {}
    for i in range(len(P)): isl.setdefault(f(i), []).append(i)
    names = {}
    for ids in isl.values():
        lo = Vector([min(P[i][a] for i in ids) for a in range(3)]); hi = Vector([max(P[i][a] for i in ids) for a in range(3)])
        names.setdefault('m_' + part((lo + hi) / 2, lo, hi), []).extend(ids)
    for k, ids in names.items(): (o.vertex_groups.get(k) or o.vertex_groups.new(name=k)).add(ids, 1, 'REPLACE')
    print('XONG chia', o.name, {k: len(v) for k, v in names.items()})
def part_bones(rig, ob, parent):  # thêm sau khi viết xong động tác để không sinh khoá thừa
    bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True); bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT'); E = rig.data.edit_bones
    for k in sorted(g.name for g in ob.vertex_groups if g.name.startswith('m_')):
        q = E[parent(k)]; b = E.new(k); b.head = q.head; b.tail = q.tail; b.roll = q.roll; b.parent = q
    bpy.ops.object.mode_set(mode='OBJECT')
wheel = lambda c, lo, hi: 'wL' if c.x > 0 else 'wR'
def cart_part(c, lo, hi):
    if lo.y < .3: return 'ach' if abs(c.x) < .24 else 'cangL' if c.x > 0 else 'cangR'
    if c.z < .72: return 'san'
    if c.y < .64 and abs(c.x) < .42: return 'truoc'
    return ('thanhL' if c.x > 0 else 'thanhR') if abs(c.x) > .38 else 'san'
def gun_part(c, lo, hi):
    if c.y < .75 and math.hypot(c.x, c.z - .70 + (c.y - .02) * math.tan(math.radians(7))) < .21: return 'nong'
    return ('maL' if c.x > 0 else 'maR') if abs(c.x) > .15 else 'truc'
def tower_part(c, lo, hi):
    if c.z < 1.04: return 'san'
    return ('vachL' if c.x > 0 else 'vachR') if abs(c.x) > .45 else 'vachT' if c.y < .62 else 'vachS'
def drop_howdah(ob):  # bỏ chòi có sẵn trên mẫu voi
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > .44 and -.06 < v.co.y < .68], context='VERTS'); bm.to_mesh(ob.data); bm.free()
def clean_rump(ob):  # mẫu gốc nhuộm màu vải lên da phía sau tấm phủ: trả vùng đó về màu da voi
    import numpy as np
    me = ob.data; uv = me.uv_layers.active.data; b = next(n for n in me.materials[0].node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    n = b.inputs['Base Color'].links[0].from_node
    while n.type != 'TEX_IMAGE': n = next(i for i in n.inputs if i.is_linked).links[0].from_node
    im = n.image; w, h = im.size; px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(h, w, 4); mask = np.zeros((h, w), bool)
    for p in me.polygons:
        if p.center.y < .54: continue
        q = [uv[l].uv for l in p.loop_indices]; yy = [me.vertices[i].co.y for i in p.vertices]
        for i in range(1, len(q) - 1):
            t = np.array([[a.x * w, a.y * h] for a in (q[0], q[i], q[i + 1])]); lo = np.floor(t.min(0)).astype(int) - 2; hi = np.ceil(t.max(0)).astype(int) + 3
            lo = np.maximum(lo, 0); hi = np.minimum(hi, (w, h)); d = (t[1, 0] - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (t[1, 1] - t[0, 1])
            if abs(d) < 1e-6 or (hi <= lo).any(): continue
            X, Y = np.meshgrid(np.arange(lo[0], hi[0]) + .5, np.arange(lo[1], hi[1]) + .5)
            u = ((X - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (Y - t[0, 1])) / d; v = ((t[1, 0] - t[0, 0]) * (Y - t[0, 1]) - (X - t[0, 0]) * (t[1, 1] - t[0, 1])) / d
            e = 2 / max(abs(d) ** .5, 1); mask[lo[1]:hi[1], lo[0]:hi[0]] |= (u > -e) & (v > -e) & (u + v < 1 + e) & (yy[0] + u * (yy[i] - yy[0]) + v * (yy[i + 1] - yy[0]) > .60)  # cắt thẳng theo từng điểm ảnh
    c = px[..., :3]; mx, mn = c.max(-1), c.min(-1); red = mask & (c[..., 0] >= mx) & (mx - mn > .12 * np.maximum(mx, .05)); L = (mx + mn) / 2
    px[..., :3][red] = (L[red][:, None] * np.array([1.12, 1.0, .90], np.float32)); im.pixels.foreach_set(px.ravel()); im.update(); im.pack(); print('XONG tra mau da', int(red.sum()), 'diem anh')
def add_howdah(ob):  # chòi tự thiết kế: tools/build_howdah.py -> assets-src/choi.glb, gắn cứng vào thân
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{ROOT}/assets-src/choi.glb'); new = [o for o in bpy.data.objects if o not in old and o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in new: tag(o, (lambda *a: 'mai') if o.name.startswith('banh') else tower_part)
    for o in new:
        o.scale = o.scale * .5; o.location = o.location * .5; o.select_set(True); bpy.context.view_layer.objects.active = o
        for m in o.data.materials: m.name = 'choi'
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in new:
        if LITE: bpy.context.view_layer.objects.active = o; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .22; bpy.ops.object.modifier_apply(modifier='d')
    ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.join()
def add_saddle(ob):  # yên gỗ sơn, dây cương: tools/build_horse.py -> assets-src/ngua-yen.glb; yên theo xương thân, dây cương theo xương đầu
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{ROOT}/assets-src/ngua-yen.glb'); new = [o for o in bpy.data.objects if o not in old]
    do = [o for o in new if o.type == 'MESH' and o.name.split('.')[0] in ('yen', 'cuong')]; assert len(do) == 2, [o.name for o in new]
    for o in new:
        if o not in do: bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in do: o.select_set(True)
    bpy.context.view_layer.objects.active = do[0]; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in do:
        k = o.name.split('.')[0]; bpy.context.view_layer.objects.active = o; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .09 if LITE else .42; bpy.ops.object.modifier_apply(modifier='d')
        o.vertex_groups.new(name='body' if k == 'yen' else 'head').add(list(range(len(o.data.vertices))), 1, 'REPLACE')
        for i, m in enumerate(list(o.data.materials)): q = m.copy(); q.name = k + '_' + m.name.split('.')[0]; o.data.materials[i] = q  # tách tên để game ẩn riêng yên
    ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.join()
    print('XONG yen, tam giac', sum(len(p.vertices) - 2 for p in ob.data.polygons), [m.name for m in ob.data.materials])
def beast(name):
    c = CFG[name]; ob = load(c['src'], c['tris'], c.get('cut')); name == 'voi' and (drop_howdah(ob), clean_rump(ob)); V = Vector; bones = [('root', V((0, .25, .0)), V((0, .25, .2)), None), ('body', V(c['body'][0]), V(c['body'][1]), 'root'),
        ('neck', V(c['neck'][0]), V(c['neck'][1]), 'body'), ('head', V(c['head'][0]), V(c['head'][1]), 'neck')]
    for e in 'FB':
        x, P = c[e]
        for s, sg in (('R', -1), ('L', 1)):
            pts = [V((x * sg, y, z)) for y, z in P]
            for i, k in enumerate(('up', 'lo', 'ft')): bones.append((k + e + s, pts[i], pts[i + 1], 'body' if i == 0 else ('up', 'lo')[i - 1] + e + s))
    if c['tail']: bones.append(('tail', V(c['tail'][0]), V(c['tail'][1]), 'body'))
    if c.get('rider'): bones += [('rider', V((0, .03, .08)), V((0, .0, .45)), 'body'), ('lance', V((-.14, -.09, .14)), V((-.14, -.09, .5)), 'rider')]
    if c['trunk']:
        P = [V((0, y, z)) for y, z in c['trunk']]
        for i in range(3): bones.append((f't{i}', P[i], P[i + 1], 'head' if i == 0 else f't{i-1}'))
    rig = armature(name, bones); sg = {b: (h, t) for b, h, t, _ in bones}; W = []
    ym = (c['F'][1][0][0] + c['B'][1][0][0]) / 2
    for v in ob.data.vertices:
        p = v.co; w = {}
        if c.get('rider') and (c['lance'](p) or c['rider'](p)): W.append({'lance' if c['lance'](p) else 'rider': 1}); continue
        if c['taillim'] and c['taillim'](p): W.append({'tail': 1}); continue
        if c['headlim'](p):
            for b in ['neck', 'head'] + (['t0', 't1', 't2'] if c['trunk'] and abs(p.x) < .10 and p.y < (-.40 if p.z < -.5 else -.5) and p.z < .06 and not (p.z < -.33 and p.y < -.71) else []): w[b] = 1 / max(seg(p, *sg[b]), .02) ** 5
            if p.y > c['neck'][0][1] - .1: w['body'] = 1 / max(seg(p, *sg['body']), .02) ** 5
        elif p.z < c['legtop']:
            e, s = ('F' if p.y < ym else 'B'), ('R' if p.x < 0 else 'L')
            for k in ('up', 'lo', 'ft'): w[k + e + s] = 1 / max(seg(p, *sg[k + e + s]), .02) ** 5
            if name == 'voi' and abs(p.x) > .30 or p.z > c['legtop'] - .06 or (name == 'voi' and .08 < p.y < .50) or (name == 'ngua' and -.04 < p.y < .54) or (name == 'cv_ma' and (-.05 < p.y < .09 or p.z > -.40)): w = {'body': 1}
        else: w['body'] = 1
        t = sum(w.values()); W.append({k: x / t for k, x in w.items() if x / t > .01})
    nb = [[] for _ in W]
    for e in ob.data.edges: a, b = e.vertices; nb[a].append(b); nb[b].append(a)
    for _ in range(6):
        N = []
        for i, w in enumerate(W):
            a = {k: x * .5 for k, x in w.items()}
            for j in nb[i]:
                for k, x in W[j].items(): a[k] = a.get(k, 0) + .5 * x / len(nb[i])
            t = sorted(a.items(), key=lambda x: -x[1])[:4]; q = sum(x for _, x in t); N.append({k: x / q for k, x in t})
        W = N
    bind(ob, rig, W); big = name == 'voi'
    if big: add_howdah(ob)
    if name == 'ngua': add_saddle(ob)
    def trunk(d, u, k=1): d.update({f't{i}': (k * .12 * S(2 * PI * u - i * .8),) for i in range(3)} if big else {}); return d
    def gait(ph, amp, knee, bob, pitch):
        def f(u):
            d = {'root': (0, 0, (0, 0, bob * abs(S(2 * PI * u)))), 'body': (pitch * S(2 * PI * u),), 'neck': (-pitch * 1.4 * S(2 * PI * u + .6),), 'tail': (-.25 - .1 * S(4 * PI * u),)}
            for k, p in ph.items():
                a = 2 * PI * (u + p); lift = max(0, C(a)); d['up' + k] = (amp * S(a),)
                d['lo' + k] = ((-knee if k[0] == 'F' or big else -knee * .8) * lift,); d['ft' + k] = (-knee * .5 * lift if not big else .3 * lift,)
            return trunk(d, u)
        return f
    clip(rig, 'idle', 3.0, lambda u: trunk({'root': (0, 0, (0, 0, .004 * S(2 * PI * u))), 'neck': (.05 * S(2 * PI * u),), 'head': (.05 * S(2 * PI * u + 1),), 'tail': (0, .18 * S(4 * PI * u))}, u))
    clip(rig, 'walk', 1.6 if big else 1.1, gait({'FL': 0, 'BR': .25 if big else .05, 'FR': .5, 'BL': .75 if big else .55}, .30 if big else .42, .5 if big else .8, .012, .015))
    clip(rig, 'run', 1.0 if big else .56, gait({'FL': 0, 'BR': .3, 'FR': .5, 'BL': .8} if big else {'FL': 0, 'FR': .12, 'BL': .5, 'BR': .62}, .42 if big else .75, .6 if big else 1.2, .03 if big else .06, .02 if big else .09))
    def attack(u):  # chồm lên rồi giậm xuống
        r = ease(u / .4) * (1 - ease((u - .5) / .2)); a = .42 * r if not big else .26 * r
        d = {'body': (a, 0, (0, .05 * r, .24 * r if not big else .13 * r)), 'neck': (.15 * r,), 'head': (.1 * r,)}
        for s, k in (('L', 1), ('R', .7)): d.update({'upF' + s: (.9 * r * k,), 'loF' + s: (-1.3 * r * k,), 'upB' + s: (-a,), 'loB' + s: (0,)})
        if c.get('rider'): j = ease(u / .3) * (1 - ease((u - .75) / .25)); d.update(lance=(-1.75 * j,), rider=(-.25 * j,))
        if big: d.update({'t0': (.9 * r,), 't1': (.7 * r,), 't2': (.5 * r,)})
        return d
    clip(rig, 'attack', 1.4, attack, 28)
    clip(rig, 'hit', .5, lambda u: {'body': (-.08 * S(PI * u),), 'neck': (.35 * S(PI * u),), 'head': (.2 * S(PI * u),)}, 10)
    if c.get('rider'): # phi nước đại với giáo hạ ngang
        run = gait({'FL': 0, 'FR': .12, 'BL': .5, 'BR': .62}, .55, .9, .05, .07)
        clip(rig, 'charge', .56, lambda u: dict(run(u), lance=(-1.42,), rider=(-.22,)))
    fall = .62 if big else .70
    def die(u):  # khuỵu rồi ngã nghiêng
        k, r = ease(u / .35), ease((u - .25) / .45); d = {'root': (0, 1.45 * r, (0, 0, -(.18 * k * (1 - r) + fall * r))), 'neck': (-.2 * k,), 'head': (-.2 * k,)}
        for s in 'LR': d.update({'upF' + s: (.5 * k * (1 - .5 * r),), 'loF' + s: (-1.1 * k * (1 - .6 * r),), 'upB' + s: (.35 * k,), 'loB' + s: (-.6 * k * (1 - .5 * r),)})
        return d
    clip(rig, 'die', 1.6, die, 30)
    if big: part_bones(rig, ob, lambda k: 'body')
    out(name, rig, ob)
def xe():  # chiến xa tự thiết kế: tools/build_chariot.py -> assets-src/chien-xa.glb (than + banh)
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps = FPS; V = Vector
    bpy.ops.import_scene.gltf(filepath=f'{ROOT}/assets-src/chien-xa.glb')
    obs = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
    for k, o in obs.items():
        tag(o, wheel if k == 'banh' else cart_part)
        if LITE:
            bpy.context.view_layer.objects.active = o; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .24; bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs.values(): o.select_set(True)
    bpy.context.view_layer.objects.active = ob = obs['than']; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.join()
    rig = armature('xe', [('root', V((0, .5, 0)), V((0, .5, .2)), None), ('banh', V((0, .98, .60)), V((0, .98, .70)), 'root')])
    ob.parent = rig; ob.modifiers.new('rig', 'ARMATURE').object = rig
    clip(rig, 'run', 1.0, lambda u: {'banh': (2 * PI * u * -2,), 'root': (.006 * S(4 * PI * u), 0, (0, 0, .006 * abs(S(4 * PI * u))))}, 24)
    part_bones(rig, ob, lambda k: 'banh' if k[:3] == 'm_w' else 'root'); out('xe', rig, ob)
def phao():  # pháo tự thiết kế: tools/build_cannon.py -> assets-src/phao.glb (than + banh)
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps = FPS; V = Vector
    bpy.ops.import_scene.gltf(filepath=f'{ROOT}/assets-src/phao.glb')
    obs = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
    for k, o in obs.items():
        tag(o, wheel if k == 'banh' else gun_part); bpy.context.view_layer.objects.active = o; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .17 if LITE else .72; bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs.values(): o.select_set(True)
    bpy.context.view_layer.objects.active = ob = obs['than']; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.join()
    rig = armature('phao', [('root', V((0, .2, 0)), V((0, .2, .2)), None), ('banh', V((0, .02, .40)), V((0, .02, .50)), 'root')])
    ob.parent = rig; ob.modifiers.new('rig', 'ARMATURE').object = rig
    def fire(u): k = ease(u / .06) * (1 - ease((u - .2) / .7)); return {'root': (-.05 * k * (1 if u < .3 else .3), 0, (0, .30 * k, 0)), 'banh': (.75 * k,)}  # giật lùi, bánh lăn theo
    clip(rig, 'attack', 1.4, fire, 34); part_bones(rig, ob, lambda k: 'banh' if k[:3] == 'm_w' else 'root'); out('phao', rig, ob)
w = sys.argv[sys.argv.index('--') + 1:]
for n in (['ngua', 'voi', 'xe', 'phao'] if w == ['all'] else w): {'xe': xe, 'phao': phao}.get(n, lambda: beast(n))()
