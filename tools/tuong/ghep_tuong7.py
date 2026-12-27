# Mockup quan Tuong: chien_binh + rau27 + kiem60
import bpy, sys, math
from mathutils import Vector, Matrix
D, out = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
def nap(ten, loc=None):
    cu = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{D}/mau/{ten}.glb'); bpy.context.view_layer.update()
    moi = [o for o in bpy.data.objects if o not in cu]; L = [o for o in moi if o.type == 'MESH' and (loc is None or loc(o.name))]
    for o in L:
        w = o.matrix_world.copy(); o.data = o.data.copy(); o.parent = None; o.matrix_world = Matrix(); o.data.transform(w)
    for o in moi:
        if o not in L: bpy.data.objects.remove(o)
    return L
def hop(L):
    P = [v.co for o in L for v in o.data.vertices]
    return Vector([min(p[i] for p in P) for i in range(3)]), Vector([max(p[i] for p in P) for i in range(3)])
def bien(L, m):
    for o in L: o.data.transform(m); o.data.update()
def nhuom(o, mau, vai):  # vai=True: chi nhuom phan vai trang; False: nhuom ca
    for sl in o.material_slots:
        m = sl.material = sl.material.copy(); n = m.node_tree; b = next(x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'); i = b.inputs['Base Color']
        if not i.is_linked: continue
        src = i.links[0].from_socket; N = n.nodes.new; K = n.links.new
        h = N('ShaderNodeSeparateColor'); h.mode = 'HSV'; K(src, h.inputs[0])
        g = N('ShaderNodeMath'); g.operation = 'MULTIPLY'; g.inputs[1].default_value = 1.25 if vai else 3.2; K(h.outputs[2], g.inputs[0])
        t = N('ShaderNodeMix'); t.data_type = 'RGBA'; t.blend_type = 'MULTIPLY'; t.inputs[0].default_value = 1; t.inputs[7].default_value = (*mau, 1); K(g.outputs[0], t.inputs[6])
        x = N('ShaderNodeMix'); x.data_type = 'RGBA'; K(src, x.inputs[6]); K(t.outputs[2], x.inputs[7])
        if vai:
            r = N('ShaderNodeMapRange'); r.inputs[1].default_value = .30; r.inputs[2].default_value = .42; r.inputs[3].default_value = 1; r.inputs[4].default_value = 0; K(h.outputs[1], r.inputs[0])
            v = N('ShaderNodeMapRange'); v.inputs[1].default_value = .03; v.inputs[2].default_value = .09; K(h.outputs[2], v.inputs[0])
            q = N('ShaderNodeMath'); q.operation = 'MULTIPLY'; K(r.outputs[0], q.inputs[0]); K(v.outputs[0], q.inputs[1]); K(q.outputs[0], x.inputs[0])
        else: x.inputs[0].default_value = 1
        K(x.outputs[2], i)
T, S = Matrix.Translation, lambda k: Matrix.Scale(k, 4)
lin = lambda c: tuple((v / 255 / 12.92 if v / 255 <= .04045 else ((v / 255 + .055) / 1.055) ** 2.4) for v in c)
DO, XANH = lin((179, 31, 22)), lin((26, 49, 112))

from mathutils import Quaternion
def nhuom_xanh(o, mau):
    for sl in o.material_slots:
        m = sl.material = sl.material.copy(); n = m.node_tree; b = next(x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'); i = b.inputs['Base Color']
        src = i.links[0].from_socket; N = n.nodes.new; K = n.links.new
        h = N('ShaderNodeSeparateColor'); K(src, h.inputs[0])
        def chia(p, q, lo, hi, dao):
            d = N('ShaderNodeMath'); d.operation = 'DIVIDE'; K(h.outputs[p], d.inputs[0]); K(h.outputs[q], d.inputs[1])
            e = N('ShaderNodeMapRange'); e.inputs[1].default_value = lo; e.inputs[2].default_value = hi; e.inputs[3].default_value = dao; e.inputs[4].default_value = 1 - dao; K(d.outputs[0], e.inputs[0]); return e.outputs[0]
        def nhan(p, q):
            d = N('ShaderNodeMath'); d.operation = 'MULTIPLY'; K(p, d.inputs[0]); K(q, d.inputs[1]); return d.outputs[0]
        th = N('ShaderNodeAttribute'); th.attribute_name = 'vung_ao'
        mk = nhan(nhan(chia(0, 2, 1.05, 1.25, 0), chia(0, 1, 2.8, 3.4, 1)), th.outputs['Fac'])
        sg = N('ShaderNodeMapRange'); sg.inputs[1].default_value = .22; sg.inputs[2].default_value = .32; sg.inputs[3].default_value = 1; sg.inputs[4].default_value = 0; K(h.outputs[1], sg.inputs[0])
        tc = N('ShaderNodeAttribute'); tc.attribute_name = 'vung_toc'; lo = N('ShaderNodeMix'); lo.data_type = 'FLOAT'; K(tc.outputs['Fac'], lo.inputs[0]); lo.inputs[2].default_value = 1; K(sg.outputs[0], lo.inputs[3]); mk = nhan(mk, lo.outputs[0])
        g = N('ShaderNodeMath'); g.operation = 'MULTIPLY'; g.inputs[1].default_value = 6; K(h.outputs[1], g.inputs[0])
        t = N('ShaderNodeMix'); t.data_type = 'RGBA'; t.blend_type = 'MULTIPLY'; t.inputs[0].default_value = 1; t.inputs[7].default_value = (*mau, 1); K(g.outputs[0], t.inputs[6])
        x = N('ShaderNodeMix'); x.data_type = 'RGBA'; K(mk, x.inputs[0]); K(src, x.inputs[6]); K(t.outputs[2], x.inputs[7]); K(x.outputs[2], i)
def tre(o):
    for sl in o.material_slots:
        m = sl.material = sl.material.copy(); n = m.node_tree; b = next(x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'); N = n.nodes.new; K = n.links.new
        ge = N('ShaderNodeNewGeometry'); sx = N('ShaderNodeSeparateXYZ'); K(ge.outputs['Position'], sx.inputs[0]); z = sx.outputs[2]
        th = N('ShaderNodeMath'); th.operation = 'LESS_THAN'; th.inputs[1].default_value = 2.06; K(z, th.inputs[0])
        md = N('ShaderNodeMath'); md.operation = 'MODULO'; md.inputs[1].default_value = .26; K(z, md.inputs[0]); dot = N('ShaderNodeMath'); dot.operation = 'LESS_THAN'; dot.inputs[1].default_value = .012; K(md.outputs[0], dot.inputs[0])
        no = N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 9; K(ge.outputs['Position'], no.inputs['Vector'])
        def tron(f, c1, c2):
            x = N('ShaderNodeMix'); x.data_type = 'RGBA'
            for v, i in ((f, 0), (c1, 6), (c2, 7)):
                if isinstance(v, tuple): x.inputs[i].default_value = v
                else: K(v, x.inputs[i])
            return x.outputs[2]
        c = tron(dot.outputs[0], tron(no.outputs[0], (.36, .24, .08, 1), (.55, .41, .17, 1)), (.13, .08, .03, 1))
        for ten_, moi_ in (('Base Color', c), ('Metallic', (0, 0, 0, 1)), ('Roughness', (.55, .55, .55, 1))):
            i = b.inputs[ten_]; goc_ = i.links[0].from_socket if i.is_linked else (tuple(i.default_value) if ten_ == 'Base Color' else (i.default_value,) * 3 + (1,)); K(tron(th.outputs[0], goc_, moi_), i)
def bo_do(o):  # non: mau do cua mau goc doi sang mau la
    for sl in o.material_slots:
        if not sl.material: continue
        m = sl.material = sl.material.copy(); n = m.node_tree; b = next((x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'), None)
        if not b: print('NON khong co BSDF', m.name); continue
        i = b.inputs['Base Color']; print('NON', o.name, m.name, 'anh' if i.is_linked else tuple(i.default_value))
        if not i.is_linked:
            c = i.default_value
            if c[0] > 2.5 * max(c[1], .001): i.default_value = (.30, .20, .10, 1)
            continue
        src = i.links[0].from_socket; N = n.nodes.new; K = n.links.new
        h = N('ShaderNodeSeparateColor'); K(src, h.inputs[0]); d = N('ShaderNodeMath'); d.operation = 'DIVIDE'; K(h.outputs[0], d.inputs[0]); K(h.outputs[1], d.inputs[1])
        g = N('ShaderNodeMapRange'); g.inputs[1].default_value = 3; g.inputs[2].default_value = 4.5; K(d.outputs[0], g.inputs[0])
        x = N('ShaderNodeMix'); x.data_type = 'RGBA'; K(g.outputs[0], x.inputs[0]); K(src, x.inputs[6]); x.inputs[7].default_value = (.30, .20, .10, 1); K(x.outputs[2], i)
def bot_bong(o):  # da, vai: khong nham duoi .6, khong kim loai
    for sl in o.material_slots:
        n = sl.material.node_tree; b = next(x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'); i = b.inputs['Roughness']
        if i.is_linked:
            src = i.links[0].from_socket; q = n.nodes.new('ShaderNodeMath'); q.operation = 'MAXIMUM'; q.inputs[1].default_value = .6; n.links.new(src, q.inputs[0]); n.links.new(q.outputs[0], i)
        else: i.default_value = max(i.default_value, .6)
        k = b.inputs['Metallic']
        for l in list(k.links): n.links.remove(l)
        k.default_value = 0

def nhuom_tuong(o, mau):  # vai do -> mau phe (giu theu vang, da, dong); toc den -> bac
    for sl in o.material_slots:
        m = sl.material = sl.material.copy(); n = m.node_tree; b = next(x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'); i = b.inputs['Base Color']
        src = i.links[0].from_socket; N = n.nodes.new; K = n.links.new; h = N('ShaderNodeSeparateColor'); K(src, h.inputs[0])
        def toan(op, p, q):
            d = N('ShaderNodeMath'); d.operation = op
            for v, k in ((p, 0), (q, 1)):
                if isinstance(v, (int, float)): d.inputs[k].default_value = v
                else: K(v, d.inputs[k])
            return d.outputs[0]
        def doc(v, a, c, dao=0):
            e = N('ShaderNodeMapRange'); e.inputs[1].default_value = a; e.inputs[2].default_value = c; e.inputs[3].default_value = dao; e.inputs[4].default_value = 1 - dao; K(v, e.inputs[0]); return e.outputs[0]
        def tron(f, p, q):
            x = N('ShaderNodeMix'); x.data_type = 'RGBA'; K(f, x.inputs[0]); K(p, x.inputs[6]); K(q, x.inputs[7]); return x.outputs[2]
        def vung(t): a = N('ShaderNodeAttribute'); a.attribute_name = t; return a.outputs['Fac']
        def nhan_mau(f, c):
            k = N('ShaderNodeCombineColor')
            for j in range(3): K(toan('MULTIPLY', f, c[j]), k.inputs[j])
            return k.outputs[0]
        r, g_, bl = h.outputs[0], h.outputs[1], h.outputs[2]
        me_ = b.inputs['Metallic']; ti = toan('DIVIDE', r, toan('ADD', g_, .002)); th = vung('vung_thap')
        cao, thap = doc(ti, 3.2, 4.6), doc(ti, 2.3, 3.3); ng = toan('ADD', toan('MULTIPLY', thap, th), toan('MULTIPLY', cao, toan('SUBTRACT', 1, th)))
        mk = toan('MULTIPLY', toan('MULTIPLY', ng, doc(r, .010, .035)), vung('vung_ao'))
        if me_.is_linked: mk = toan('MULTIPLY', mk, toan('MAXIMUM', doc(me_.links[0].from_socket, .30, .55, 1), toan('MAXIMUM', doc(ti, 5.0, 7.0), toan('MULTIPLY', vung('vung_bo'), doc(ti, 3.0, 4.2)))))
        else: print('CANH BAO: khong co anh kim loai')
        c1 = tron(mk, src, nhan_mau(toan('MINIMUM', toan('MULTIPLY', r, 2.4), 1.5), mau))
        toc = toan('MULTIPLY', toan('MULTIPLY', doc(r, .08, .20, 1), vung('vung_toc')), 1)
        c2 = tron(toc, c1, nhan_mau(toan('MINIMUM', toan('ADD', toan('MULTIPLY', g_, 7), .10), .62), (1, .98, .94)))
        td = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (30, 30, 38); K(td.outputs['Object'], mp.inputs[0])
        nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.0; nz.inputs['Detail'].default_value = 4; K(mp.outputs[0], nz.inputs['Vector']); nh = nz.outputs[0]
        fd = toan('MULTIPLY', vung('vung_da'), doc(r, .20, .34)); dam = toan('ADD', .66, toan('MULTIPLY', doc(nh, .30, .70), .08))
        dk = N('ShaderNodeMix'); dk.data_type = 'RGBA'; dk.blend_type = 'MULTIPLY'; dk.inputs[0].default_value = 1; K(c2, dk.inputs[6]); K(nhan_mau(dam, (1, .93, .86)), dk.inputs[7])
        c2 = tron(fd, c2, dk.outputs[2]); K(c2, i)
        ro = b.inputs['Roughness']
        if ro.is_linked: q0 = ro.links[0].from_socket; K(toan('MAXIMUM', q0, .46), ro)
        else: ro.default_value = max(ro.default_value, .46)
def linh(x0, mau):
    cu = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=D + '/rig/tuong_viet.glb'); moi = [o for o in bpy.data.objects if o not in cu]
    rig = next(o for o in moi if o.type == 'ARMATURE'); o = max((q for q in moi if q.type == 'MESH'), key=lambda q: len(q.data.vertices))
    for q in moi:
        if q not in (rig, o): bpy.data.objects.remove(q)
    rig.animation_data_clear()
    for pb in rig.pose.bones: pb.matrix_basis = Matrix()
    bpy.context.view_layer.update(); w = o.matrix_world; wi = w.inverted(); nam = {}
    for d, k, co in ((-1, 'R', Vector((-.525, -.135, .135))), (1, 'L', Vector((.545, -.028, .135)))):
        H = [(v, w @ v.co) for v in o.data.vertices if (w @ v.co).x * d > .50 and (w @ v.co).z < .15]
        ngon = sorted(H, key=lambda q: -(q[1] - co).length)[:60]; tip = sum((q for _, q in ngon), Vector()) / len(ngon)
        y = (tip - co).normalized(); a = Vector((0, -1, 0)); a = (a - y * a.dot(y)).normalized(); n = a.cross(y); n = n if n.x * d < 0 else -n
        dai = (tip - co).length; goc = dai * .50; r = .017; cai = 0
        for v, q in H:
            u = q - co; s_, h, z = u.dot(y), u.dot(a), u.dot(n)
            if s_ <= goc or k == 'L': continue
            if h > .05 and s_ < dai * .80: cai += 1; continue
            g = min((s_ - goc) / (r + .012), 4.3); t = r + .012 - z; v.co = wi @ (co + y * (goc + math.sin(g) * t) + a * h + n * (r + .012 - math.cos(g) * t))
        nam[k] = (co + y * goc + n * (r + .012), a.copy()); print('NAM', k, 'dai', round(dai, 3), 'dinh', len(H), 'cai', cai, 'tip', tip, 'n', n)
    A1 = o.data.attributes.new('vung_ao', 'FLOAT', 'POINT'); A2 = o.data.attributes.new('vung_toc', 'FLOAT', 'POINT')
    A3 = o.data.attributes.new('vung_thap', 'FLOAT', 'POINT')
    for t_ in ('vung_bo', 'vung_da'): o.data.attributes.new(t_, 'FLOAT', 'POINT')
    A1, A2, A3, A4, A5 = (o.data.attributes[t_] for t_ in ('vung_ao', 'vung_toc', 'vung_thap', 'vung_bo', 'vung_da'))
    for v in o.data.vertices:
        q = w @ v.co; da = abs(q.x) < .115 and q.y < .045 and .597 < q.z < .775; A3.data[v.index].value = float((abs(q.x) < .17 and q.y < -.05 and q.z < -.08) or (.50 < q.z < .597 and abs(q.x) < .12) or (q.z > .775 and abs(q.x) < .12) or (.13 < q.z < .27 and abs(q.x) < .24)); A4.data[v.index].value = float((.13 < q.z < .27 and abs(q.x) < .24) or (q.z > .50 and abs(q.x) < .13)); A5.data[v.index].value = float(da and q.y < .02); mat = abs(q.x) < .085 and q.y < -.03 and q.z > .597
        A1.data[v.index].value = float((not da or (q.z < .66 and q.y > -.065)) and not (abs(q.x) > .50 and q.z < .15)); A2.data[v.index].value = float(q.z > .54 and (not mat or q.z > .723) or (abs(q.x) < .14 and q.y > .10 and q.z > .28))
    o.data.update(); B = rig.pose.bones; rest = {b.name: b.matrix.copy() for b in B}
    def huong(ten_, v, xoay=0):
        b = B[ten_]; m = b.matrix.copy(); q = (m.to_3x3() @ Vector((0, 1, 0))).rotation_difference(Vector(v)); p = m.translation.copy()
        b.matrix = T(p) @ Matrix.Rotation(xoay, 4, Vector(v).normalized()) @ q.to_matrix().to_4x4() @ T(-p) @ m; bpy.context.view_layer.update()
    huong('thighR', (-.17, .02, -1)); huong('shinR', (-.10, .05, -1)); huong('thighL', (.17, -.05, -1)); huong('shinL', (.10, .05, -1))
    for k in 'RL':
        b = B['foot' + k]; p = b.matrix.translation.copy(); m = rest['foot' + k].copy(); m.translation = p; b.matrix = m; bpy.context.view_layer.update()
    huong('armR', (-.50, -.42, -1)); huong('foreR', (.05, -1, -.12)); huong('armL', (.42, .06, -1)); huong('foreL', (.20, -.30, -1))
    b = B['handR']; y = (B['foreR'].matrix.to_3x3() @ Vector((0, 1, 0))).normalized(); huong('handR', y)
    a = (b.matrix @ rest['handR'].inverted()).to_3x3() @ nam['R'][1]; a = (a - y * a.dot(y)).normalized(); t = Vector((0, 0, 1)); t = (t - y * t.dot(y)).normalized()
    g = math.atan2(a.cross(t).dot(y), a.dot(t)); print('XOAY', math.degrees(g)); huong('foreR', y, g * .5); huong('handR', y, g * .5)
    huong('handL', (B['foreL'].matrix.to_3x3() @ Vector((0, 1, 0))).normalized())
    C = (B['handR'].matrix @ rest['handR'].inverted()) @ nam['R'][0]; M = B['head'].matrix @ rest['head'].inverted()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); ww = o.matrix_world.copy()
    o2 = bpy.data.objects.new('nguoi', me); s.collection.objects.link(o2); me.transform(ww); bpy.data.objects.remove(o); bpy.data.objects.remove(rig)
    nhuom_tuong(o2, mau); tat = [o2]; day = min(v.co.z for v in me.vertices)
    TRUC = T((.0133, -.112, .640)) @ Matrix.Rotation(math.radians(6), 4, 'Z')  # truc giua mat that, do bang do_truc.py
    R = nap('rau27', lambda n_: n_.startswith('Object_8')); a, b_ = hop(R); k = 1.55; print('RAU', a, b_)
    for q in R:  # keo dai chom rau duoi cam
        for v in q.data.vertices:
            p = v.co; p.z = p.z if p.z > .022 else .022 - (.022 - p.z) * 5.2; p.x *= .80 if p.z > .022 else .80 * max(.35, 1 - (.022 - p.z) * 7)
        q.data.update()
    bien(R, M @ TRUC @ S(k) @ T((0, -.013, -.045)))
    goc_rau = list(R)
    for dx, dy, dz, kx in ((.0025, .003, -.002, .95), (-.0025, .003, .002, 1.04), (.0012, .007, -.004, .88), (-.0015, -.002, .003, .98)):
        for q in goc_rau:
            c_ = q.copy(); c_.data = q.data.copy(); s.collection.objects.link(c_); tm = M @ TRUC; c_.data.transform(tm @ T((dx, dy, dz)) @ Matrix.Diagonal((kx, 1, 1, 1)) @ tm.inverted()); R.append(c_)
    vr = bpy.data.materials.new('rau'); vr.use_nodes = True; pr = vr.node_tree.nodes['Principled BSDF']; pr.inputs['Base Color'].default_value = (.50, .49, .46, 1); pr.inputs['Roughness'].default_value = .7
    for q in R: q.data.materials.clear(); q.data.materials.append(vr)
    tat += R
    G = nap('kiem60'); a, b_ = hop(G); P = [v.co for q in G for v in q.data.vertices]; doc_ = max(range(3), key=lambda i: b_[i] - a[i]); print('KIEM', a, b_, 'truc', doc_)
    # truc doc y: luoi -668, can 92..237; quay cho mui xuong dat, giua can nam trong long tay
    k = (C.z - day - .015) / (165 + 668.6); cz = (a.z + b_.z) / 2 if doc_ == 1 else 0
    bien(G, T(C) @ Matrix.Rotation(math.radians(90), 4, 'X') @ S(k) @ T((0, -165, 10.8))); tat += G; print('TAM', C, 'day', day, 'dai kiem', k * 974)
    bien(tat, T((x0, 0, -day)) @ Matrix.Rotation(math.radians(10), 4, 'Z')); K_ = T((x0, 0, -day)) @ Matrix.Rotation(math.radians(10), 4, 'Z'); MAT.append(K_ @ M @ TRUC); return K_ @ C
MAT = []
tay = linh(-.85, DO); linh(.85, XANH)
def den(d, e, c):
    l = bpy.data.lights.new('l', 'SUN'); l.energy = e; l.angle = .12; l.color = c; o = bpy.data.objects.new('l', l); s.collection.objects.link(o); o.rotation_euler = Vector(d).to_track_quat('-Z', 'Y').to_euler()
den((.6, .7, -1), 3.4, (1, .93, .84)); den((-.8, .3, -.4), 1.1, (.8, .88, 1)); den((.2, -1, -.5), 1.6, (1, .9, .8)); den((.15, 1, .35), 1.5, (1, .95, .9))
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.2, .21, .23, 1)
bpy.ops.mesh.primitive_plane_add(size=40); m = bpy.data.materials.new('san'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.12, .12, .13, 1); bpy.context.object.data.materials.append(m)
c = bpy.data.cameras.new('c'); c.lens = 70; co = bpy.data.objects.new('c', c); s.collection.objects.link(co); s.camera = co
for x_ in (-.85, .85):
    l = bpy.data.lights.new('mat', 'AREA'); l.energy = 9; l.size = .7; l.use_shadow = False; q_ = bpy.data.objects.new('mat', l); s.collection.objects.link(q_)
    q_.location = (x_ + .1, -1.5, 1.35); q_.rotation_euler = (Vector((x_, 0, 1.62)) - q_.location).to_track_quat('-Z', 'Y').to_euler()
s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 64; s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = 1920, 1080
def chup(vt, nham, f): co.location = vt; co.rotation_euler = (Vector(nham) - Vector(vt)).to_track_quat('-Z', 'Y').to_euler(); s.render.filepath = f'{D}/{f}'; bpy.ops.render.render(write_still=True)

s.cycles.samples = 32
chup((0, -8.9, 1.75), (0, 0, 1.0), out + '.png')
s.render.resolution_x = s.render.resolution_y = 700
for m_, t_ in zip(MAT, ('do', 'xanh')):
    c_ = m_ @ Vector((0, .03, .02))
    for g_, n_ in ((0, ''), (-40, '_trai'), (40, '_phai')):
        d_ = (m_.to_3x3() @ Matrix.Rotation(math.radians(g_), 3, 'Z') @ Vector((0, -1, 0))); d_.z = .03
        chup(tuple(c_ + d_.normalized() * .95), tuple(c_), out + '_' + t_ + n_ + '.png')
chup((tay.x - .9, tay.y - 1.3, tay.z + .25), tuple(tay), out + '_tay.png')
chup((.85, 5, 1.7), (.85, 0, 1.0), out + '_sau.png')
