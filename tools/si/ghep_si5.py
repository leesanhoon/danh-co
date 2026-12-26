# Mockup quan Tot: ghep than nguoi + non + khien + giao (+ ao) tu dung cac mau se dung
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
def linh(x0, mau):
    cu = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=D + '/rig/si_viet.glb'); moi = [o for o in bpy.data.objects if o not in cu]
    rig = next(o for o in moi if o.type == 'ARMATURE'); o = max((q for q in moi if q.type == 'MESH'), key=lambda q: len(q.data.vertices))
    for q in moi:
        if q not in (rig, o): bpy.data.objects.remove(q)
    rig.animation_data_clear()
    for pb in rig.pose.bones: pb.matrix_basis = Matrix()
    bpy.context.view_layer.update()
    # nam tay: cuon phan ngon quanh truc di qua long ban tay, chua ngon cai
    ten = {g.name: g.index for g in o.vertex_groups}; nam = {}
    for d, k in ((-1, 'R'), (1, 'L')):
        w = o.matrix_world; wi = w.inverted(); co = Vector((d * .408, -.09, .035)); H = [(v, w @ v.co) for v in o.data.vertices if (w @ v.co).x * d > .36 and (w @ v.co).z < .045]
        ngon = sorted(H, key=lambda q: q[1].z)[:60]; tip = sum((q for _, q in ngon), Vector()) / len(ngon)
        y = (tip - co).normalized(); a = Vector((0, -1, 0)); a = (a - y * a.dot(y)).normalized(); n = a.cross(y); n = n if n.x * d < 0 else -n
        dai = (tip - co).length; goc = dai * .47; r = .024 if k == 'R' else .009; cai = 0
        for v, q in H:
            u = q - co; s_, h, z = u.dot(y), u.dot(a), u.dot(n)
            if s_ <= goc or k == 'L': continue
            if h > .055 and s_ < dai * .80: cai += 1; continue
            g = min((s_ - goc) / (r + .012), 4.3); t = r + .012 - z
            v.co = wi @ (co + y * (goc + math.sin(g) * t) + a * h + n * (r + .012 - math.cos(g) * t))
        nam[k] = (co + y * goc + n * (r + .012), a.copy(), y.copy(), n.copy()); print('NAM', k, 'dai', round(dai, 3), 'dinh', len(H), 'ngon cai', cai, 'tip', tip, 'n', n)
    at = o.data.attributes.new('vung_ao', 'FLOAT', 'POINT'); ep = 0; chan = {ten[k] for k in ('thighR', 'thighL', 'shinR', 'shinL', 'footR', 'footL') if k in ten}
    toc = o.data.attributes.new('vung_toc', 'FLOAT', 'POINT')
    def da_tay(q):  # da va bang quan co tay: nam sat truc cang tay
        e = Vector((math.copysign(.325, q.x), .035, .21)); h = Vector((math.copysign(.408, q.x), -.09, .035)); t = (q - e).dot(h - e) / (h - e).length_squared
        l = (q - e - (h - e) * t).length; return abs(q.x) > .28 and ((t > .05 and l < .060) or (t > .22 and l < .095))
    for v in o.data.vertices:
        q = o.matrix_world @ v.co
        toc.data[v.index].value = float((abs(q.x) < .15 and q.z > .28 and (q.y > .06 or q.z > .50)) or (abs(q.x) > .27 and q.z < .27))
        at.data[v.index].value = 0. if da_tay(q) else float(-.56 < q.z < .60 and not (abs(q.x) > .30 and q.z < .15) and not (q.z > .50 and abs(q.x) < .07 and q.y < .05) and not (q.y > .09 and abs(q.x) < .15 and q.z > .30 and False) and sum(g.weight for g in v.groups if g.group in chan) < .62)
        if q.z > .80:  # ep bui toc vao trong mu
            q.z = .80 + (q.z - .80) * .5; q.y = .02 + max(-.085, min(.085, (q.y - .02) * .7)); q.x *= .85; v.co = o.matrix_world.inverted() @ q; ep += 1
    print('EP TOC', ep)
    o.data.update(); B = rig.pose.bones; rest = {b.name: b.matrix.copy() for b in B}
    def huong(ten_, v, xoay=0):
        b = B[ten_]; m = b.matrix.copy(); q = (m.to_3x3() @ Vector((0, 1, 0))).rotation_difference(Vector(v)); p = m.translation.copy()
        b.matrix = T(p) @ Matrix.Rotation(xoay, 4, Vector(v).normalized()) @ q.to_matrix().to_4x4() @ T(-p) @ m; bpy.context.view_layer.update()
    huong('thighR', (-.10, .04, -1)); huong('shinR', (-.05, .08, -1)); huong('thighL', (.10, -.08, -1)); huong('shinL', (.05, .04, -1))
    for k in 'RL':
        b = B['foot' + k]; p = b.matrix.translation.copy(); m = rest['foot' + k].copy(); m.translation = p; b.matrix = m; bpy.context.view_layer.update()
    huong('armR', (-.58, -.20, -1)); huong('foreR', (-.48, -1, .06)); huong('armL', (.34, -.05, -1)); huong('foreL', (.10, -.42, -1))
    def ban(k, truc):  # xoay ban tay quanh truc cang tay cho nam tay thang voi can
        b = B['hand' + k]; y = (B['fore' + k].matrix.to_3x3() @ Vector((0, 1, 0))).normalized(); huong('hand' + k, y)
        a = (b.matrix @ rest['hand' + k].inverted()).to_3x3() @ nam[k][1]; a = (a - y * a.dot(y)).normalized(); t = Vector(truc); t = (t - y * t.dot(y)).normalized()
        g = math.atan2(a.cross(t).dot(y), a.dot(t)); print('XOAY', k, math.degrees(g)); huong('fore' + k, y, g * .5); huong('hand' + k, y, g * .5)
    ban('R', (0, 0, 1)); huong('handL', (B['foreL'].matrix.to_3x3() @ Vector((0, 1, 0))).normalized())
    C = {k: (B['hand' + k].matrix @ rest['hand' + k].inverted()) @ nam[k][0] for k in 'RL'}; A_ = {k: ((B['hand' + k].matrix @ rest['hand' + k].inverted()).to_3x3() @ nam[k][1]).normalized() for k in 'RL'}
    M = B['head'].matrix @ rest['head'].inverted()
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); w = o.matrix_world.copy()
    o2 = bpy.data.objects.new('nguoi', me); s.collection.objects.link(o2); me.transform(w); bpy.data.objects.remove(o); bpy.data.objects.remove(rig)
    nhuom_xanh(o2, mau); bot_bong(o2); tat = [o2]; day = min(v.co.z for v in me.vertices)
    N = nap('mu_den'); a, b = hop(N); day_mu = a.z; r_ = .57
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=16, radius=1); ch = bpy.context.object; ch.data.transform(T((0, 0, a.z + .92 * (b.z - a.z))) @ Matrix.Diagonal((.188, .186, .035, 1)))
    vd = bpy.data.materials.new('vai den'); vd.use_nodes = True; pb_ = vd.node_tree.nodes['Principled BSDF']; pb_.inputs['Base Color'].default_value = (.006, .006, .007, 1); pb_.inputs['Roughness'].default_value = .85; ch.data.materials.append(vd)
    for f in ch.data.polygons: f.use_smooth = True
    N.append(ch); bien(N, M @ T((0, .008, .765)) @ Matrix.Rotation(-.10, 4, 'X') @ S(r_) @ T((0, 0, -day_mu))); tat += N
    G = nap('gay17'); a, b = hop(G); k = 1.95 / (b.z - a.z); z1 = (C['R'].z - day) / k + a.z
    Q = [v.co for q in G for v in q.data.vertices if abs(v.co.z - z1) < .05]; cx = sum((q.x for q in Q)) / len(Q); cy = sum((q.y for q in Q)) / len(Q)
    bien(G, T(C['R']) @ Vector((0, 0, 1)).rotation_difference(((A_['R'] if A_['R'].z > 0 else -A_['R']) * .25 + Vector((0, 0, .75))).normalized()).to_matrix().to_4x4() @ Matrix.Diagonal((k * .68, k * .68, k, 1)) @ T((-cx, -cy, -z1))); tat += G
    print('TAM', C, A_, 'day', day); bien(tat, T((x0, 0, -day)) @ Matrix.Rotation(math.radians(14), 4, 'Z')); return [T((x0, 0, -day)) @ Matrix.Rotation(math.radians(14), 4, 'Z') @ C[k] for k in 'RL']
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

s.cycles.samples = 48
s.cycles.samples = 40
chup((0, -8.9, 1.75), (0, 0, 1.2), out + '.png')
s.render.resolution_x = s.render.resolution_y = 900
chup((-.75, -1.5, 1.5), (-.85, 0, 1.6), out + '_do.png')
chup((.95, -1.5, 1.5), (.85, 0, 1.6), out + '_xanh.png')
chup((.35, -1.9, 1.35), (-.52, 0, 1.12), out + '_khuyu_do.png')
chup((2.05, -1.9, 1.35), (1.18, 0, 1.12), out + '_khuyu_xanh.png')
chup((-2.2, -2.0, 1.5), (-.95, -.2, 1.2), out + '_tay.png')
chup((.85, 5, 1.7), (.85, 0, 1.15), out + '_sau.png')
