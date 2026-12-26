# Dung quan Tot cho game: than + non + khien + giao theo xuong, giu tu the cam vu khi, dong tac dam giao rieng
import bpy, sys, math, os
from mathutils import Vector, Matrix, Quaternion
src = open('ghep_si5.py').read(); sys.argv = ['x', '--', os.getcwd(), 'x']
exec(src[:src.index('def nhuom(')])          # nap, hop, bien, D
T, S = Matrix.Translation, lambda k: Matrix.Scale(k, 4); up = bpy.context.view_layer.update
bpy.ops.import_scene.gltf(filepath=D + '/rig/si_viet.glb')
rig = next(o for o in s.objects if o.type == 'ARMATURE'); o = max((q for q in s.objects if q.type == 'MESH'), key=lambda q: len(q.data.vertices))
for q in list(s.objects):
    if q not in (rig, o): bpy.data.objects.remove(q)
CL = {t.name: t.strips[0].action for t in rig.animation_data.nla_tracks}; print('CLIP', {k: tuple(a.frame_range) for k, a in CL.items()})
for t in list(rig.animation_data.nla_tracks): rig.animation_data.nla_tracks.remove(t)
rig.animation_data.action = None; B = rig.pose.bones
def nghi():
    for b in B: b.matrix_basis = Matrix()
    up()
nghi()
# doan cuon ngon va vung nhuom: dung lai dung ma cua mockup da duyet
i = src.index("    ten = {g.name: g.index for g in o.vertex_groups}"); j = src.index("    o.data.update(); B = rig.pose.bones;", i)
import textwrap; exec(textwrap.dedent(src[i:j])); o.data.update()
rest = {b.name: b.matrix.copy() for b in B}
def huong(n, v, x=0):
    b = B[n]; m = b.matrix.copy(); q = (m.to_3x3() @ Vector((0, 1, 0))).rotation_difference(Vector(v)); p = m.translation.copy()
    b.matrix = T(p) @ Matrix.Rotation(x, 4, Vector(v).normalized()) @ q.to_matrix().to_4x4() @ T(-p) @ m; up()
de = lambda k: B['hand' + k].matrix @ rest['hand' + k].inverted()
def ban(k, truc):
    y = (B['fore' + k].matrix.to_3x3() @ Vector((0, 1, 0))).normalized(); huong('hand' + k, y)
    a = de(k).to_3x3() @ nam[k][1]; a = (a - y * a.dot(y)).normalized(); t = Vector(truc); t = (t - y * t.dot(y)).normalized(); g = math.atan2(a.cross(t).dot(y), a.dot(t)); huong('fore' + k, y, g * .5); huong('hand' + k, y, g * .5)
def nghieng(k, truc):  # be co tay cho can giao dung huong
    b = B['hand' + k]; m = b.matrix.copy(); p = m.translation.copy(); q = (de(k).to_3x3() @ nam[k][1]).rotation_difference(Vector(truc)); print('CO TAY', k, round(math.degrees(q.angle))); b.matrix = T(p) @ q.to_matrix().to_4x4() @ T(-p) @ m; up()
TAY = [a + k for k in 'RL' for a in ('arm', 'fore', 'hand')]; HUONG = {}
def chup_tay():
    P = {n: B[n].matrix_basis.to_quaternion() for n in TAY}; HUONG[id(P)] = {k: B['arm' + k].matrix.to_quaternion() for k in 'RL'}; return P
def giu(F, Q):  # dat tu the F roi xoay lai hai canh tay ve huong Q
    for b in B:
        p, q = F[b.name]; b.rotation_mode = 'QUATERNION'; b.location = p; b.rotation_quaternion = q
    up()
    for k in 'RL':
        b = B['arm' + k]; b.matrix = T(b.matrix.translation.copy()) @ Q[k].to_matrix().to_4x4(); up(); F['arm' + k] = (F['arm' + k][0], b.matrix_basis.to_quaternion())
TRAI = ((.34, -.05, -1), (.10, -.42, -1))
def the(aR, fR, truc=(0, 0, 1), be=False, trai=TRAI):
    nghi(); huong('armR', aR); huong('foreR', fR); huong('armL', trai[0]); huong('foreL', trai[1]); ban('R', truc)
    huong('handL', (B['foreL'].matrix.to_3x3() @ Vector((0, 1, 0))).normalized())
    if be: nghieng('R', truc)
    return chup_tay()
CAM = the((-.58, -.20, -1), (-.48, -1, .06)); C = de('R') @ nam['R'][0]; A_ = (de('R').to_3x3() @ nam['R'][1]).normalized(); hR = de('R').inverted()
N = nap('mu_den'); a, b = hop(N); bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=12, radius=1); ch = bpy.context.object; ch.data.transform(T((0, 0, a.z + .92 * (b.z - a.z))) @ Matrix.Diagonal((.188, .186, .035, 1)))
vd = bpy.data.materials.new('vai den'); vd.use_nodes = True; pb_ = vd.node_tree.nodes['Principled BSDF']; pb_.inputs['Base Color'].default_value = (.006, .006, .007, 1); pb_.inputs['Roughness'].default_value = .85; ch.data.materials.append(vd)
for f in ch.data.polygons: f.use_smooth = True
N.append(ch); bien(N, T((0, .008, .765)) @ Matrix.Rotation(-.10, 4, 'X') @ S(.57) @ T((0, 0, -a.z)))
G = nap('gay17'); a, b = hop(G); k = 1.95 / (b.z - a.z); z1 = (C.z + .95) / k + a.z; Q = [v.co for q in G for v in q.data.vertices if abs(v.co.z - z1) < .05]; cx = sum(q.x for q in Q) / len(Q); cy = sum(q.y for q in Q) / len(Q)
HT = ((A_ if A_.z > 0 else -A_) * .25 + Vector((0, 0, .75))).normalized()
bien(G, hR @ T(C) @ Vector((0, 0, 1)).rotation_difference(HT).to_matrix().to_4x4() @ Matrix.Diagonal((k * .68, k * .68, k, 1)) @ T((-cx, -cy, -z1)))
TR = (hR.to_3x3() @ HT).normalized(); nam['R'] = (nam['R'][0], TR, nam['R'][2], nam['R'][3])  # tu day truc tay = truc truong
tr_ = [(v.co - nam['R'][0]).dot(TR) for q in G for v in q.data.vertices]; LT, LB = max(tr_), -min(tr_); print('TRUONG', round(LT, 2), round(LB, 2))
def ha(F):  # khong de dau truong cam xuong dat
    for b in B: b.rotation_mode = 'QUATERNION'; b.location, b.rotation_quaternion = F[b.name]
    up(); M = de('R'); P = M @ nam['R'][0]; d = (M.to_3x3() @ TR).normalized(); h = max(P.z + .95, 0); z = max(-h / LT, min(h / LB, d.z))
    if abs(z - d.z) < 1e-4: return 0
    n = Vector((d.x, d.y, 0)); n = n.normalized() if n.length > .05 else Vector((-.5, -1, 0)).normalized(); e = n * math.sqrt(max(0, 1 - z * z)) + Vector((0, 0, z)); q = d.rotation_difference(e)
    b = B['handR']; m = b.matrix.copy(); p = m.translation.copy(); b.matrix = T(p) @ q.to_matrix().to_4x4() @ T(-p) @ m; up(); F['handR'] = (F['handR'][0], b.matrix_basis.to_quaternion()); return math.degrees(q.angle)
for L, xg, ten_ in ((N, 'head', 'mu'), (G, 'handR', 'truong')):
    for q in L:
        n = sum(len(p.vertices) - 2 for p in q.data.polygons); print('DO', ten_, n, 'tam giac')
        if n > 9000:
            bpy.context.view_layer.objects.active = q; m = q.modifiers.new('d', 'DECIMATE'); m.ratio = 9000 / n; bpy.ops.object.modifier_apply(modifier='d')
        q.name = ten_; q.vertex_groups.clear(); g = q.vertex_groups.new(name=xg); g.add(range(len(q.data.vertices)), 1, 'REPLACE'); q.parent = rig; q.modifiers.new('rig', 'ARMATURE').object = rig
        for sl in q.material_slots: sl.material.name = ten_
NHE = bool(os.environ.get('NHE')); RA = D + ('/rig/si_nhe.glb' if NHE else '/rig/si.glb')
# số mặt: bản thường giữ dáng khi quay cận, bản nhẹ ngang lính cũ để máy yếu chạy được
for q, dich in ((o, 5000 if NHE else 24000), *((q, 420 if NHE else 3000) for q in N), *((q, 160 if NHE else 900) for q in G)):
    n_ = sum(len(p.vertices) - 2 for p in q.data.polygons)
    if n_ <= dich: continue
    # hàn đỉnh trùng ở đường nối UV, không thì giảm mặt làm hở lưới
    import bmesh
    if q is o: # chỉ thân; nón hàn đỉnh rồi giảm mặt thì nát
        bm = bmesh.new(); bm.from_mesh(q.data); t0 = len(bm.verts); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); print('HAN', q.name, t0, len(bm.verts)); bm.to_mesh(q.data); bm.free(); q.data.update()
    bpy.context.view_layer.objects.active = q; m = q.modifiers.new('d', 'DECIMATE'); m.ratio = dich / n_; bpy.ops.object.modifier_move_to_index(modifier='d', index=0); bpy.ops.object.modifier_apply(modifier='d')
o.name = 'si'; o.material_slots[0].material.name = 'si'
o.data.attributes.active_color = None if not o.data.color_attributes else o.data.attributes.active_color
o.data.attributes['vung_ao'].name = '_vung'; o.data.attributes['vung_toc'].name = '_toc'
# dam: thu giao ve, dam thang ra truoc, ve the cam
THU = the((-.75, .10, .55), (-.05, .25, 1), (-.10, .75, .65), True, ((.45, -.55, -.8), (-.10, -.9, -.25))); DAM = the((-.30, -.95, -.20), (-.06, -1, -.22), (.22, -1, -.12), True, ((.55, .35, -.9), (.25, -.15, -1))); nghi()
def lay(act, f):
    rig.animation_data.action = act
    if act.slots: rig.animation_data.action_slot = act.slots[0]
    s.frame_set(f); return {b.name: (b.location.copy(), b.rotation_quaternion.copy()) for b in B}
fps = s.render.fps; moi = {}
for k, act in CL.items():
    f0, f1 = map(round, act.frame_range); moi[k] = [lay(act, f) for f in range(f0, f1 + 1)]
    if k in ('walk', 'run', 'jump', 'guard', 'hit', 'hit2'):  # buoc ngan lai: ao dai, dui khong loi qua vat
        for F in moi[k]:
            for n in ('thighR', 'thighL', 'shinR', 'shinL'): F[n] = (F[n][0], Quaternion().slerp(F[n][1], .62))
    if k not in ('die', 'roll'):
        for F in moi[k]:
            for n in TAY: F[n] = (F[n][0], CAM[n].copy())
            giu(F, HUONG[id(CAM)])
for k in moi:
    if k != 'attack': print('HA GIAO', k, 'do lon nhat', round(max(ha(F) for F in moi[k])))
idle0 = moi['idle'][0]; n = round(1.15 * fps); K = [(0, CAM, 0), (.32, THU, 1), (.46, DAM, 2), (.62, DAM, 2), (1, CAM, 0)]; moi['attack'] = []
XO = {0: (0, 0), 1: (-.30, -.10), 2: (.30, .22)}
for i in range(n + 1):
    t = i / n; a, b = next((x, y) for x, y in zip(K, K[1:]) if t <= y[0] + 1e-6); u = (t - a[0]) / (b[0] - a[0]); u = u * u * (3 - 2 * u); F = {k: (p.copy(), q.copy()) for k, (p, q) in idle0.items()}
    for m in TAY: F[m] = (F[m][0], a[1][m].slerp(b[1][m], u))
    x, c = (XO[a[2]][w] * (1 - u) + XO[b[2]][w] * u for w in (0, 1)); r = rest['chest'].to_3x3(); w = (Matrix.Rotation(x, 3, 'Z') @ Matrix.Rotation(c, 3, 'X')); F['chest'] = (F['chest'][0], (r.inverted() @ w @ r).to_quaternion() @ F['chest'][1]); giu(F, {k: HUONG[id(a[1])][k].slerp(HUONG[id(b[1])][k], u) for k in 'RL'}); moi['attack'].append(F)
rig.animation_data.action = None
# ne: khung nao truong cham nguoi thi nghieng truong quanh tay cam mot goc nho nhat, roi lam muot theo thoi gian
import numpy as np
_t = {g.index: g.name for g in o.vertex_groups}
_giu = np.array([_t[max(v.groups, key=lambda g: g.weight).group] not in ('handR', 'foreR') if v.groups else False for v in o.data.vertices])
def diem():
    dg = bpy.context.evaluated_depsgraph_get(); R = []
    for q in [o] + N:
        e = q.evaluated_get(dg); m = e.to_mesh(); a = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', a); a = a.reshape(-1, 3); w = np.array(e.matrix_world)
        a = a @ w[:3, :3].T + w[:3, 3]; R.append(a[_giu][::2] if q is o else a[::4]); e.to_mesh_clear()
    return np.concatenate(R)
def dat(F):
    for b in B: b.rotation_mode = 'QUATERNION'; b.location, b.rotation_quaternion = F[b.name]
    up()
def ho(P, g, d):  # khoang ho tu truc truong toi nguoi
    t = np.clip((P - g) @ d, -LB, LT); return float(np.linalg.norm(P - g - np.outer(t, d), axis=1).min())
LECH = [(0., 0.)] + [(math.radians(a), h * math.pi / 8) for a in range(4, 61, 4) for h in range(16)]
def ne_nguoi(k, L):
    X = []; truoc = np.zeros(3); bi = 0
    for F in L:
        dat(F); P = diem(); M = de('R'); g = np.array(M @ nam['R'][0]); d = np.array((M.to_3x3() @ TR).normalized())
        u = np.cross(d, (0, 0, 1) if abs(d[2]) < .9 else (0, 1, 0)); u /= np.linalg.norm(u); v = np.cross(d, u); best = None
        for a, h in LECH:
            if best and a > best[0]: continue
            e = d * math.cos(a) + (u * math.cos(h) + v * math.sin(h)) * math.sin(a); gia = a + .6 * float(np.linalg.norm(e - d - truoc))
            if best and gia >= best[0]: continue
            if min(g[2] + LT * e[2], g[2] - LB * e[2]) < -.965: continue
            if ho(P, g, e) >= .045: best = (gia, e)
        if best is None: bi += 1; e = d + truoc
        else: e = best[1]
        truoc = e - d; X.append(truoc)
    X = np.array(X)
    for _ in range(2):
        Y = np.pad(X, ((1, 1), (0, 0)), 'edge'); X = (Y[:-2] + 2 * Y[1:-1] + Y[2:]) / 4
    lon = 0
    for F, x in zip(L, X):
        if np.linalg.norm(x) < 1e-3: continue
        dat(F); d = (de('R').to_3x3() @ TR).normalized(); q = d.rotation_difference((d + Vector(x)).normalized()); lon = max(lon, math.degrees(q.angle))
        b = B['handR']; m = b.matrix.copy(); p = m.translation.copy(); b.matrix = T(p) @ q.to_matrix().to_4x4() @ T(-p) @ m; up(); F['handR'] = (F['handR'][0], b.matrix_basis.to_quaternion())
    print('NE', k, 'nghieng lon nhat', round(lon), 'do; khung khong tim duoc cho', bi)
for k in moi:
    if k not in ('die', 'roll'): ne_nguoi(k, moi[k])
for act in list(bpy.data.actions): bpy.data.actions.remove(act)
for k, L in moi.items():
    act = bpy.data.actions.new(k); rig.animation_data.action = act; truoc = {}
    for i, F in enumerate(L):
        for b in B:
            p, q = F[b.name]; b.rotation_mode = 'QUATERNION'
            if b.name in truoc and truoc[b.name].dot(q) < 0: q = -q
            truoc[b.name] = q; b.rotation_quaternion = q; b.keyframe_insert('rotation_quaternion', frame=i)
            if b.name == 'hips': b.location = p; b.keyframe_insert('location', frame=i)
    tr = rig.animation_data.nla_tracks.new(); tr.name = k; st = tr.strips.new(k, 0, act); st.name = k
    if act.slots: st.action_slot = act.slots[0]
    rig.animation_data.action = None
nghi(); bpy.ops.object.select_all(action='DESELECT')
for q in s.objects: q.select_set(True)
bpy.ops.export_scene.gltf(filepath=RA, use_selection=True, export_format='GLB', export_animation_mode='NLA_TRACKS', export_attributes=True, export_image_format='WEBP', export_image_quality=88, export_force_sampling=False, export_yup=True)
print('XUAT', os.path.getsize(RA) // 1024, 'KB', {k: len(L) for k, L in moi.items()})
