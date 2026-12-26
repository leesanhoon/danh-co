# Dung quan Tot cho game: than + non + khien + giao theo xuong, giu tu the cam vu khi, dong tac dam giao rieng
import bpy, sys, math, os
from mathutils import Vector, Matrix, Quaternion
src = open('ghep_tot8.py').read(); sys.argv = ['x', '--', os.getcwd(), 'x']
exec(src[:src.index('def nhuom(')])          # nap, hop, bien, D
T, S = Matrix.Translation, lambda k: Matrix.Scale(k, 4); up = bpy.context.view_layer.update
bpy.ops.import_scene.gltf(filepath=D + '/rig/linh_viet.glb')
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
def the(aR, fR, truc=(0, 0, 1), be=False):
    nghi(); huong('armR', aR); huong('foreR', fR); huong('armL', (.40, -.22, -1)); huong('foreL', (-.18, -1, .10)); ban('R', truc); ban('L', (0, 0, 1))
    if be: nghieng('R', truc)
    return chup_tay()
CAM = the((-.42, -.12, -1), (-.22, -1, .12)); C = {k: de(k) @ nam[k][0] for k in 'RL'}; A_ = {k: (de(k).to_3x3() @ nam[k][1]).normalized() for k in 'RL'}; hR, hL = de('R').inverted(), de('L').inverted()
N = nap('non_b'); a, b = hop(N); bien(N, T((0, .03, .735)) @ Matrix.Rotation(-.12, 4, 'X') @ S(.60 / max(b.x - a.x, b.y - a.y)) @ T((-(a.x + b.x) / 2, -(a.y + b.y) / 2, -a.z)))
kn = .60 / max(b.x - a.x, b.y - a.y); cao = (b.z - a.z) * kn; MN = T((0, .03, .735)) @ Matrix.Rotation(-.12, 4, 'X'); MI = MN.inverted(); mw = o.matrix_world.copy(); mi = mw.inverted(); ep = 0
for v in o.data.vertices:
    p = MI @ (mw @ v.co); r_ = math.hypot(p.x, p.y)
    if p.z < -.02: continue
    if r_ > .24: p.x *= .24 / r_; p.y *= .24 / r_; r_ = .24
    tran = cao * (1 - r_ / .30) - .025
    if p.z > tran or r_ >= .24: p.z = min(p.z, tran); v.co = mi @ (MN @ p); ep += 1
o.data.update(); print('EP TOC', ep, 'non cao', round(cao, 3))
H = nap('khien'); a, b = hop(H); d = b - a; bien(H, hL @ T(C['L']) @ Vector((0, 0, 1)).rotation_difference(A_['L']).to_matrix().to_4x4() @ Matrix.Rotation(.12, 4, 'Z') @ S(.70 / max(d)) @ T(-((a + b) / 2 + Vector((.0615, .056, 0)))))
G = nap('vukhi', lambda n: n.startswith('Spear_01')); a, b = hop(G); d = b - a; dai = max(range(3), key=lambda i: d[i]); xo = Matrix() if dai == 2 else Matrix.Rotation(math.pi / 2, 4, 'X' if dai == 1 else 'Y')
bien(G, hR @ T(C['R']) @ Vector((0, 0, 1)).rotation_difference(A_['R']).to_matrix().to_4x4() @ T((0, 0, -.95 + .10 + 1.175 - C['R'].z)) @ xo @ S(2.35 / max(d)) @ T(-(a + b) / 2))
tr_ = [((q.matrix_world @ v.co) - nam['R'][0]).dot(nam['R'][1]) for q in G for v in q.data.vertices]; LT, LB = max(tr_), -min(tr_); print('GIAO', round(LT, 2), round(LB, 2))
def ha(F):
    for b in B: b.rotation_mode = 'QUATERNION'; b.location, b.rotation_quaternion = F[b.name]
    up(); M = de('R'); P = M @ nam['R'][0]; d = (M.to_3x3() @ nam['R'][1]).normalized(); h = max(P.z + .95 - .03, 0); z = max(-h / LT, min(h / LB, d.z))
    if abs(z - d.z) < 1e-4: return 0
    n = Vector((d.x, d.y, 0)); n = n.normalized() if n.length > .05 else Vector((0, -1, 0)); e = n * math.sqrt(max(0, 1 - z * z)) + Vector((0, 0, z)); q = d.rotation_difference(e)
    b = B['handR']; m = b.matrix.copy(); p = m.translation.copy(); b.matrix = T(p) @ q.to_matrix().to_4x4() @ T(-p) @ m; up(); F['handR'] = (F['handR'][0], b.matrix_basis.to_quaternion()); return math.degrees(q.angle)
for L, xg, ten_ in ((N, 'head', 'non'), (H, 'handL', 'khien'), (G, 'handR', 'giao')):
    for q in L:
        n = sum(len(p.vertices) - 2 for p in q.data.polygons); print('DO', ten_, n, 'tam giac')
        if n > 9000:
            bpy.context.view_layer.objects.active = q; m = q.modifiers.new('d', 'DECIMATE'); m.ratio = 9000 / n; bpy.ops.object.modifier_apply(modifier='d')
        q.name = ten_; q.vertex_groups.clear(); g = q.vertex_groups.new(name=xg); g.add(range(len(q.data.vertices)), 1, 'REPLACE'); q.parent = rig; q.modifiers.new('rig', 'ARMATURE').object = rig
        for sl in q.material_slots: sl.material.name = ten_
NHE = bool(os.environ.get('NHE')); RA = D + ('/rig/tot_nhe.glb' if NHE else '/rig/tot.glb')
# số mặt: bản thường giữ dáng khi quay cận, bản nhẹ ngang lính cũ để máy yếu chạy được
for q, dich in ((o, 5000 if NHE else 24000), *((q, 420 if NHE else 3000) for q in N), *((q, 802) for q in H), *((q, 340) for q in G)):
    n_ = sum(len(p.vertices) - 2 for p in q.data.polygons)
    if n_ <= dich: continue
    # hàn đỉnh trùng ở đường nối UV, không thì giảm mặt làm hở lưới
    import bmesh
    if q is o: # chỉ thân; nón hàn đỉnh rồi giảm mặt thì nát
        bm = bmesh.new(); bm.from_mesh(q.data); t0 = len(bm.verts); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); print('HAN', q.name, t0, len(bm.verts)); bm.to_mesh(q.data); bm.free(); q.data.update()
    bpy.context.view_layer.objects.active = q; m = q.modifiers.new('d', 'DECIMATE'); m.ratio = dich / n_; bpy.ops.object.modifier_move_to_index(modifier='d', index=0); bpy.ops.object.modifier_apply(modifier='d')
o.name = 'tot'; o.material_slots[0].material.name = 'tot'
o.data.attributes.active_color = None if not o.data.color_attributes else o.data.attributes.active_color
o.data.attributes['vung_ao'].name = '_vung'
# dam: thu giao ve, dam thang ra truoc, ve the cam
THU = the((-.45, .75, -.75), (-.10, -.75, -.65), (0, -1, .10), True); DAM = the((-.25, -.95, -.35), (-.02, -.95, -.35), (.05, -1, .04), True); nghi()
def lay(act, f):
    rig.animation_data.action = act
    if act.slots: rig.animation_data.action_slot = act.slots[0]
    s.frame_set(f); return {b.name: (b.location.copy(), b.rotation_quaternion.copy()) for b in B}
fps = s.render.fps; moi = {}
for k, act in CL.items():
    f0, f1 = map(round, act.frame_range); moi[k] = [lay(act, f) for f in range(f0, f1 + 1)]
    if k not in ('die', 'roll'):
        for F in moi[k]:
            for n in TAY: F[n] = (F[n][0], CAM[n].copy())
            giu(F, HUONG[id(CAM)])
for k in moi:
    if k != 'attack': print('HA GIAO', k, 'do lon nhat', round(max(ha(F) for F in moi[k])))
idle0 = moi['idle'][0]; n = round(1.1 * fps); K = [(0, CAM, 0), (.32, THU, 1), (.46, DAM, 2), (.62, DAM, 2), (1, CAM, 0)]; moi['attack'] = []
XO = {0: (0, 0), 1: (-.35, -.05), 2: (.38, .16)}
for i in range(n + 1):
    t = i / n; a, b = next((x, y) for x, y in zip(K, K[1:]) if t <= y[0] + 1e-6); u = (t - a[0]) / (b[0] - a[0]); u = u * u * (3 - 2 * u); F = {k: (p.copy(), q.copy()) for k, (p, q) in idle0.items()}
    for m in TAY: F[m] = (F[m][0], a[1][m].slerp(b[1][m], u))
    x, c = (XO[a[2]][w] * (1 - u) + XO[b[2]][w] * u for w in (0, 1)); r = rest['chest'].to_3x3(); w = (Matrix.Rotation(x, 3, 'Z') @ Matrix.Rotation(c, 3, 'X')); F['chest'] = (F['chest'][0], (r.inverted() @ w @ r).to_quaternion() @ F['chest'][1]); giu(F, {k: HUONG[id(a[1])][k].slerp(HUONG[id(b[1])][k], u) for k in 'RL'}); moi['attack'].append(F)
rig.animation_data.action = None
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
