# Dung quan Tuong cho game tu mockup ban 7: than + rau (xuong head) + kiem (xuong rieng 'kiem' trong tay phai)
import bpy, sys, math, os
from mathutils import Vector, Matrix, Quaternion
src = open('ghep_tuong7.py').read(); sys.argv = ['x', '--', os.getcwd(), 'x']
exec(src[:src.index('def nhuom(')])          # nap, hop, bien, D
T, S = Matrix.Translation, lambda k: Matrix.Scale(k, 4); up = bpy.context.view_layer.update
bpy.ops.import_scene.gltf(filepath=D + '/rig/tuong_viet.glb')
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
i = src.index("    bpy.context.view_layer.update(); w = o.matrix_world; wi"); j = src.index("    o.data.update(); B = rig.pose.bones; rest", i)
import textwrap; exec(textwrap.dedent(src[i:j])); o.data.update()
# xuong kiem: goc o giua nam tay, truc Y = luoi kiem khi cam danh (ve phia ngon cai)
A0 = nam['R'][1].normalized(); y_ = B['handR'].matrix.to_3x3() @ Vector((0, 1, 0)); Y0 = (y_ - A0 * y_.dot(A0)).normalized(); G0 = nam['R'][0].copy()
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT'); e = rig.data.edit_bones.new('kiem'); e.head = G0; e.tail = G0 + A0 * .2; e.align_roll(A0.cross(Y0)); e.parent = rig.data.edit_bones['handR']; e.use_deform = True
bpy.ops.object.mode_set(mode='OBJECT'); B = rig.pose.bones; nghi()
rest = {b.name: b.matrix.copy() for b in B}
def dau_cung(o):  # ca mat, toc tren dau theo han xuong head (truoc day 48% theo nguc nen mat truot khoi rau); chuyen dan o co
    H_ = o.vertex_groups['head']; ten_ = {g.index: g for g in o.vertex_groups}; muot = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a)))); n_ = 0
    for v in o.data.vertices:
        p = o.matrix_world @ v.co
        if abs(p.x) > .15: continue
        truoc_ = muot(-.03, -.07, p.y) if p.y < -.03 else 0
        t = muot(.565, .635, p.z) * (1 - truoc_) + muot(.580, .604, p.z) * truoc_
        if t <= 0: continue
        cu_ = [(g.group, g.weight) for g in v.groups]; tong = sum(w for _, w in cu_) or 1; hw = 0
        for g, w in cu_:
            if ten_[g] == H_: hw = w / tong
            else: ten_[g].add([v.index], w / tong * (1 - t), 'REPLACE')
        H_.add([v.index], hw * (1 - t) + t, 'REPLACE'); n_ += 1
    print('DAU CUNG', n_, 'dinh')
dau_cung(o)
def huong(n, v, x=0):
    b = B[n]; m = b.matrix.copy(); q = (m.to_3x3() @ Vector((0, 1, 0))).rotation_difference(Vector(v)); p = m.translation.copy()
    b.matrix = T(p) @ Matrix.Rotation(x, 4, Vector(v).normalized()) @ q.to_matrix().to_4x4() @ T(-p) @ m; up()
de = lambda k: B['hand' + k].matrix @ rest['hand' + k].inverted()
def ban(k, truc):
    y = (B['fore' + k].matrix.to_3x3() @ Vector((0, 1, 0))).normalized(); huong('hand' + k, y)
    a = de(k).to_3x3() @ nam[k][1]; a = (a - y * a.dot(y)).normalized(); t = Vector(truc); t = (t - y * t.dot(y)).normalized(); g = math.atan2(a.cross(t).dot(y), a.dot(t)); huong('fore' + k, y, g * .5); huong('hand' + k, y, g * .5)
def nghieng(k, truc):  # be co tay cho can giao dung huong
    b = B['hand' + k]; m = b.matrix.copy(); p = m.translation.copy(); q = (de(k).to_3x3() @ nam[k][1]).rotation_difference(Vector(truc)); print('CO TAY', k, round(math.degrees(q.angle))); b.matrix = T(p) @ q.to_matrix().to_4x4() @ T(-p) @ m; up()
TAY = [a + k for k in 'RL' for a in ('arm', 'fore', 'hand')] + ['kiem']; HUONG = {}
def luoi(t):  # xoay kiem quanh nam tay trong mat phang ban tay, huong mui ve t
    b = B['kiem']; M = de('R'); a = (M.to_3x3() @ A0).normalized(); y = (M.to_3x3() @ Y0).normalized(); t = Vector(t); g = math.atan2(t.dot(y), t.dot(a)); m = M @ rest['kiem']; p = m.translation.copy()
    b.matrix = T(p) @ Matrix.Rotation(g, 4, a.cross(y)) @ T(-p) @ m; up(); print('LUOI', round(math.degrees(g)))
def chup_tay():
    P = {n: B[n].matrix_basis.to_quaternion() for n in TAY}; HUONG[id(P)] = {k: B['arm' + k].matrix.to_quaternion() for k in 'RL'}; return P
def giu(F, Q):  # dat tu the F roi xoay lai hai canh tay ve huong Q
    for b in B:
        p, q = F[b.name]; b.rotation_mode = 'QUATERNION'; b.location = p; b.rotation_quaternion = q
    up()
    for k in 'RL':
        b = B['arm' + k]; b.matrix = T(b.matrix.translation.copy()) @ Q[k].to_matrix().to_4x4(); up(); F['arm' + k] = (F['arm' + k][0], b.matrix_basis.to_quaternion())
TRAI = ((.42, .06, -1), (.20, -.30, -1))
def the(aR, fR, truc=(0, 0, 1), mui=None, trai=TRAI):
    nghi(); huong('armR', aR); huong('foreR', fR); huong('armL', trai[0]); huong('foreL', trai[1]); ban('R', truc)
    huong('handL', (B['foreL'].matrix.to_3x3() @ Vector((0, 1, 0))).normalized()); luoi(mui or truc); return chup_tay()
CHONG = the((-.50, -.42, -1), (.05, -1, -.12), (0, 0, 1), (0, -.12, -1))
THU_ = the((-.48, -.12, -1), (-.22, -1, -.18), (-.10, -.45, .9), None, ((.50, -.05, -1), (.12, -.75, -.75)))
nghi()
TRUC = T((.0133, -.112, .640)) @ Matrix.Rotation(math.radians(6), 4, 'Z')
NHE = bool(os.environ.get('NHE')); R0 = nap('rau27', lambda n_: n_.startswith('Object_8'))
for q in R0:
    for v in q.data.vertices:
        p = v.co; p.z = p.z if p.z > .022 else .022 - (.022 - p.z) * 5.2; p.x *= .80 if p.z > .022 else .80 * max(.35, 1 - (.022 - p.z) * 7)
def tia_soi(q, dich):  # bot SO SOI, khong giam mat: giam mat lam nat soi rau. Chia deu theo o trai/phai va do cao, soi con lai to them
    import bmesh, random
    from collections import defaultdict
    bm = bmesh.new(); bm.from_mesh(q.data); bm.verts.ensure_lookup_table(); cha = list(range(len(bm.verts)))
    def goc(i):
        while cha[i] != i: cha[i] = cha[cha[i]]; i = cha[i]
        return i
    vt = {}
    for v in bm.verts:
        k = tuple(round(x, 6) for x in v.co)
        if k in vt: cha[goc(v.index)] = goc(vt[k])
        else: vt[k] = v.index
    for e in bm.edges: cha[goc(e.verts[0].index)] = goc(e.verts[1].index)
    I = defaultdict(list)
    for f in bm.faces: I[goc(f.verts[0].index)].append(f)
    tong = len(bm.faces); O = defaultdict(list)
    for i, L in I.items():
        V = {v for f in L for v in f.verts}; c = sum((v.co for v in V), Vector()) / len(V); O[(int((c.x + 1) / .008), int((c.z + 1) / .010))].append((L, V))
    ty = min(1, dich / tong); rd = random.Random(3); xoa = []; giu_ = 0
    for o_ in sorted(O):
        L = O[o_]; rd.shuffle(L); n_ = max(1, round(len(L) * ty))
        for j_, (fs, V) in enumerate(L):
            if j_ >= n_: xoa += list(V); continue
            giu_ += len(fs)
            if ty < .9:
                c = sum((v.co for v in V), Vector()) / len(V); P_ = [v.co - c for v in V]; d_ = max(P_, key=lambda p: p.length).normalized(); m_ = min(2.4, ty ** -.5)
                for v in V: p = v.co - c; u = d_ * p.dot(d_); v.co = c + u + (p - u) * m_
    print('SOI', len(I), 'soi, mat', tong, '->', giu_); bmesh.ops.delete(bm, geom=list(set(xoa)), context='VERTS'); bm.to_mesh(q.data); bm.free(); q.data.update()
for q in R0: tia_soi(q, 9000 if NHE else 21000)
for q in R0: X_ = [v.co.x for v in q.data.vertices]; print('CAN RAU trai', sum(x < 0 for x in X_), 'phai', sum(x > 0 for x in X_), 'tb %.4f' % (sum(X_) / len(X_)))
bien(R0, TRUC @ S(1.55) @ T((0, -.013, -.045))); N = list(R0)
for dx, dy, dz, kx in ():  # hai lop rau phu do game tu nhan ra (rauDay trong gfx.js) cho nhe file
    for q in R0:
        c_ = q.copy(); c_.data = q.data.copy(); s.collection.objects.link(c_); c_.data.transform(TRUC @ T((dx, dy, dz)) @ Matrix.Diagonal((kx, 1, 1, 1)) @ TRUC.inverted()); N.append(c_)
vr = bpy.data.materials.new('rau'); vr.use_nodes = True; pr = vr.node_tree.nodes['Principled BSDF']; pr.inputs['Base Color'].default_value = (.50, .49, .46, 1); pr.inputs['Roughness'].default_value = .7
for q in N: q.data.materials.clear(); q.data.materials.append(vr)
G = nap('kiem60'); kk = 1.127 / 833.6
MK = Matrix((A0.cross(Y0), -A0, Y0)).transposed()  # truc -y cua mau (mui) -> A0; mat phang ban luoi vuong goc long tay
if MK.determinant() < 0: MK = Matrix((-A0.cross(Y0), -A0, Y0)).transposed()
bien(G, T(G0) @ MK.to_4x4() @ S(kk) @ T((0, -165, 10.8)))
tr_ = [(v.co - G0).dot(A0) for q in G for v in q.data.vertices]; LT, LB = max(tr_), -min(tr_); print('KIEM mui', round(LT, 3), 'chuoi', round(LB, 3))
def truc_kiem(): b = B['kiem'].matrix; return b.translation.copy(), (b.to_3x3() @ Vector((0, 1, 0))).normalized()
def xoay_kiem(q, F): b = B['kiem']; m = b.matrix.copy(); p = m.translation.copy(); b.matrix = T(p) @ q.to_matrix().to_4x4() @ T(-p) @ m; up(); F['kiem'] = (F['kiem'][0], b.matrix_basis.to_quaternion())
def ha(F):  # khong de mui/chuoi kiem cam xuong dat
    for b in B: b.rotation_mode = 'QUATERNION'; b.location, b.rotation_quaternion = F[b.name]
    up(); P, d = truc_kiem(); h = max(P.z + .945, 0); z = max(-h / LT, min(h / LB, d.z))
    if abs(z - d.z) < 1e-4: return 0
    n = Vector((d.x, d.y, 0)); n = n.normalized() if n.length > .05 else Vector((-.5, -1, 0)).normalized(); q = d.rotation_difference(n * math.sqrt(max(0, 1 - z * z)) + Vector((0, 0, z))); xoay_kiem(q, F); return math.degrees(q.angle)
for q in G:  # anh be mat kiem khong can qua lon
    for sl in q.material_slots:
        for n in sl.material.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image and max(n.image.size) > (512 if NHE else 1024): n.image.scale(*[max(1, round(x * (512 if NHE else 1024) / max(n.image.size))) for x in n.image.size]); n.image.pack()
for L, xg, ten_ in ((N, 'head', 'rau'), (G, 'kiem', 'kiem')):
    for q in L:
        n = sum(len(p.vertices) - 2 for p in q.data.polygons); print('DO', ten_, n, 'tam giac')
        if n > 9000 and ten_ != 'rau':
            bpy.context.view_layer.objects.active = q; m = q.modifiers.new('d', 'DECIMATE'); m.ratio = 9000 / n; bpy.ops.object.modifier_apply(modifier='d')
        q.name = ten_; q.vertex_groups.clear(); g = q.vertex_groups.new(name=xg); g.add(range(len(q.data.vertices)), 1, 'REPLACE'); q.parent = rig; q.modifiers.new('rig', 'ARMATURE').object = rig
        for sl in q.material_slots: sl.material.name = ten_
RA = D + ('/rig/tuong_nhe.glb' if NHE else '/rig/tuong.glb')
# số mặt: bản thường giữ dáng khi quay cận, bản nhẹ ngang lính cũ để máy yếu chạy được
for q, dich in ((o, 8000 if NHE else 24000), *((q, 500 if NHE else 3000) for q in G)):
    n_ = sum(len(p.vertices) - 2 for p in q.data.polygons)
    if n_ <= dich: continue
    # hàn đỉnh trùng ở đường nối UV, không thì giảm mặt làm hở lưới
    import bmesh
    if q is o: # chỉ thân; nón hàn đỉnh rồi giảm mặt thì nát
        bm = bmesh.new(); bm.from_mesh(q.data); t0 = len(bm.verts); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); print('HAN', q.name, t0, len(bm.verts)); bm.to_mesh(q.data); bm.free(); q.data.update()
    bpy.context.view_layer.objects.active = q; m = q.modifiers.new('d', 'DECIMATE'); m.ratio = dich / n_; bpy.ops.object.modifier_move_to_index(modifier='d', index=0); bpy.ops.object.modifier_apply(modifier='d')
o.name = 'tuong'; o.material_slots[0].material.name = 'tuong'
o.data.attributes.active_color = None if not o.data.color_attributes else o.data.attributes.active_color
nv = len(o.data.vertices); BO = {t: [x.value for x in o.data.attributes[t].data] for t in ('vung_ao', 'vung_toc', 'vung_thap', 'vung_bo', 'vung_da')}
for t in BO: o.data.attributes.remove(o.data.attributes[t])
for ten_, ds in (('_vunga', ('vung_ao', 'vung_toc', 'vung_thap')), ('_vungb', ('vung_bo', 'vung_da'))):
    o.data.attributes.new(ten_, 'FLOAT_VECTOR', 'POINT')
    for i in range(nv): o.data.attributes[ten_].data[i].vector = [BO[t][i] for t in ds] + [0] * (3 - len(ds))
# dam: thu giao ve, dam thang ra truoc, ve the cam
GIO = the((-.70, -.10, .70), (.15, .30, 1), (-.15, .80, .60), None, ((.50, -.50, -.7), (-.05, -.9, -.1)))
CHEM = the((-.16, -1, .05), (.06, -1, -.16), (.04, -1, .35), (.05, -1, -.05), ((.55, .30, -.9), (.25, -.25, -1)))
THEO = the((.02, -.85, -.55), (.25, -.90, -.45), (.20, -1, .10), (.25, -.90, -.42), ((.55, .35, -.9), (.25, -.15, -1))); nghi()
def lay(act, f):
    rig.animation_data.action = act
    if act.slots: rig.animation_data.action_slot = act.slots[0]
    s.frame_set(f); return {b.name: (b.location.copy(), b.rotation_quaternion.copy()) for b in B}
def dat0(F):
    for b in B: b.rotation_mode = 'QUATERNION'; b.location, b.rotation_quaternion = F[b.name]
    up()
fps = s.render.fps; moi = {}
for k, act in CL.items():
    f0, f1 = map(round, act.frame_range); moi[k] = [lay(act, f) for f in range(f0, f1 + 1)]
    if k in ('walk', 'run', 'jump', 'guard', 'hit', 'hit2'):  # buoc ngan lai: ao dai, dui khong loi qua vat
        for F in moi[k]:
            for n in ('thighR', 'thighL', 'shinR', 'shinL'): F[n] = (F[n][0], Quaternion().slerp(F[n][1], .80))
    if k not in ('die', 'roll'):
        for F in moi[k]:
            Pz = CHONG if k == 'idle' else THU_
            for n in TAY:
                if k in ('walk', 'run') and n.endswith('L'): continue  # tay trai vung theo buoc
                F[n] = (F[n][0], Pz[n].copy())
            Hz = dict(HUONG[id(Pz)])
            if k in ('walk', 'run'): dat0(F); Hz['L'] = B['armL'].matrix.to_quaternion()
            giu(F, Hz)
for k in moi:
    if k != 'attack': print('HA GIAO', k, 'do lon nhat', round(max(ha(F) for F in moi[k])))
idle0 = moi['idle'][0]; n = round(1.15 * fps); K = [(0, THU_, 0), (.30, GIO, 1), (.46, CHEM, 2), (.55, THEO, 3), (.68, THEO, 3), (1, THU_, 0)]; moi['attack'] = []
XO = {0: (0, 0), 1: (-.32, -.12), 2: (.18, .16), 3: (.34, .24)}
for i in range(n + 1):
    t = i / n; a, b = next((x, y) for x, y in zip(K, K[1:]) if t <= y[0] + 1e-6); u = (t - a[0]) / (b[0] - a[0]); u = u * u * (3 - 2 * u); F = {k: (p.copy(), q.copy()) for k, (p, q) in idle0.items()}
    for m in TAY: F[m] = (F[m][0], a[1][m].slerp(b[1][m], u))
    x, c = (XO[a[2]][w] * (1 - u) + XO[b[2]][w] * u for w in (0, 1)); r = rest['chest'].to_3x3(); w = (Matrix.Rotation(x, 3, 'Z') @ Matrix.Rotation(c, 3, 'X')); F['chest'] = (F['chest'][0], (r.inverted() @ w @ r).to_quaternion() @ F['chest'][1]); giu(F, {k: HUONG[id(a[1])][k].slerp(HUONG[id(b[1])][k], u) for k in 'RL'}); moi['attack'].append(F)
rig.animation_data.action = None
# ne: khung nao truong cham nguoi thi nghieng truong quanh tay cam mot goc nho nhat, roi lam muot theo thoi gian
import numpy as np
_t = {g.index: g.name for g in o.vertex_groups}
_giu = np.array([_t[max(v.groups, key=lambda g: g.weight).group] not in ('handR', 'foreR', 'kiem') if v.groups else False for v in o.data.vertices])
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
        dat(F); P = diem(); g, d = map(np.array, truc_kiem())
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
        dat(F); d = truc_kiem()[1]; q = d.rotation_difference((d + Vector(x)).normalized()); lon = max(lon, math.degrees(q.angle))
        xoay_kiem(q, F)
    print('NE', k, 'nghieng lon nhat', round(lon), 'do; khung khong tim duoc cho', bi)
for k in moi:
    if k not in ('die', 'roll'): ne_nguoi(k, moi[k])
# rau khong lun vao co ao: do mat truoc cua than trong he xuong dau, dua chom rau ra truoc vua du
_than = np.array([_t[max(v.groups, key=lambda g: g.weight).group] in ('chest', 'hips', 'neck') if v.groups else False for v in o.data.vertices])
Zb = np.arange(.34, .62, .02); truoc_than = np.full(len(Zb), 9.)
for k in ('idle', 'walk', 'guard', 'attack'):
    for F in moi[k][::5]:
        dat(F); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); a = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', a); e.to_mesh_clear()
        W = np.array(rest['head'] @ B['head'].matrix.inverted() @ o.matrix_world); a = a.reshape(-1, 3)[_than] @ W[:3, :3].T + W[:3, 3]; a = a[abs(a[:, 0] - .013) < .045]
        for i, z in enumerate(Zb):
            y = a[abs(a[:, 2] - z) < .012][:, 1]
            if len(y): truoc_than[i] = min(truoc_than[i], y.min())
RV = np.array([v.co for v in N[0].data.vertices]); day_ = np.zeros(len(Zb))
for i, z in enumerate(Zb):
    y = RV[abs(RV[:, 2] - z) < .012][:, 1]
    if len(y) and truoc_than[i] < 8: day_[i] = max(0, np.percentile(y, 85) - (truoc_than[i] - .008))
day_[Zb > .595] = 0; day_ = np.maximum.accumulate(day_[::-1])[::-1]; day_ = np.minimum(day_, .11)
for _ in range(2): p_ = np.pad(day_, 1, 'edge'); day_ = (p_[:-2] + 2 * p_[1:-1] + p_[2:]) / 4
print('DAY RAU', [(round(float(z), 2), round(float(t), 3), round(float(d), 3)) for z, t, d in zip(Zb, truoc_than, day_)])
for q in N:
    for v in q.data.vertices:
        if v.co.z < .61: v.co.y -= float(np.interp(v.co.z, Zb, day_))
    q.data.update()
# lop rau dac, muot nam duoi soi: soi manh hon mot diem anh nen nhin xa bi lom dom. Dung mat theo o (x, z) trong he truc mat
def lop_lot(q):
    I_ = np.array(TRUC.inverted()); M_ = np.array(TRUC); P = np.array([v.co for v in q.data.vertices]); P = P @ I_[:3, :3].T + I_[:3, 3]
    F_ = np.array([list(p.vertices)[:3] for p in q.data.polygons]); A_ = P[F_]; A_ = np.concatenate([A_[:, i] * a + A_[:, (i + 1) % 3] * (1 - a) for i in range(3) for a in (0, .25, .5, .75)])
    h = .0025; lo = A_.min(0) - 5 * h; nx, nz = (int((A_[:, i].max() - lo[i]) / h) + 6 for i in (0, 2)); ix = ((A_[:, 0] - lo[0]) / h).round().astype(int); iz = ((A_[:, 2] - lo[2]) / h).round().astype(int)
    D_ = np.zeros((nx, nz)); Y_ = np.zeros((nx, nz)); np.add.at(D_, (ix, iz), 1); np.add.at(Y_, (ix, iz), A_[:, 1])
    def mo(a, n):
        for _ in range(n):
            for t in (0, 1): p_ = np.pad(a, [(1, 1) if t == u else (0, 0) for u in (0, 1)]); a = (np.take(p_, range(0, a.shape[t]), t) + 2 * np.take(p_, range(1, a.shape[t] + 1), t) + np.take(p_, range(2, a.shape[t] + 2), t)) / 4
        return a
    Ym = mo(Y_, 6) / np.maximum(mo(D_, 6), 1e-9); d2 = mo((D_ > 0).astype(float), 2); co = d2 > .42
    ids = {}; V = []; F = []
    for i in range(nx - 1):
        for j in range(nz - 1):
            c = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            if not all(co[a] for a in c): continue
            for a in c:
                if a not in ids: ids[a] = len(V); V.append((lo[0] + a[0] * h, Ym[a] + .001, lo[2] + a[1] * h))
            F.append([ids[a] for a in c])
    V = np.array(V) @ M_[:3, :3].T + M_[:3, 3]; m = bpy.data.meshes.new('raulot'); m.from_pydata(V.tolist(), [], F); m.update()
    for p in m.polygons: p.use_smooth = True
    print('LOP LOT dinh', len(V), 'mat', len(F) * 2); return m
ml = lop_lot(N[0]); vl = vr.copy(); vl.name = 'raulot'; vl.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.36, .35, .33, 1); ml.materials.append(vl)
ql = bpy.data.objects.new('raulot', ml); s.collection.objects.link(ql); ql.matrix_world = N[0].matrix_world.copy(); g = ql.vertex_groups.new(name='head'); g.add(range(len(ml.vertices)), 1, 'REPLACE'); ql.parent = rig; ql.matrix_parent_inverse = N[0].matrix_parent_inverse.copy(); ql.modifiers.new('rig', 'ARMATURE').object = rig
from mathutils.kdtree import KDTree  # soi lay huong sang cua lop dac: het lap lanh
kt = KDTree(len(ml.vertices)); [kt.insert(v.co, v.index) for v in ml.vertices]; kt.balance(); nl = [v.normal.copy() for v in ml.vertices]
for q in N:
    for p in q.data.polygons: p.use_smooth = True
    q.data.normals_split_custom_set_from_vertices([nl[kt.find(v.co)[1]] for v in q.data.vertices]); q.data.update()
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
