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
def nhuom_xanh(o, mau):  # chi doi mau vai xanh cua ao, giu da, quan, dai lung
    for sl in o.material_slots:
        m = sl.material = sl.material.copy(); n = m.node_tree; b = next(x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'); i = b.inputs['Base Color']
        src = i.links[0].from_socket; N = n.nodes.new; K = n.links.new
        h = N('ShaderNodeSeparateColor'); K(src, h.inputs[0])
        d = N('ShaderNodeMath'); d.operation = 'DIVIDE'; K(h.outputs[2], d.inputs[0]); K(h.outputs[0], d.inputs[1])
        r = N('ShaderNodeMapRange'); r.inputs[1].default_value = .90; r.inputs[2].default_value = 1.04; K(d.outputs[0], r.inputs[0]); th = N('ShaderNodeAttribute'); th.attribute_name = 'vung_ao'; tv = N('ShaderNodeMapRange'); tv.inputs[1].default_value = .35; tv.inputs[2].default_value = .65; K(th.outputs['Fac'], tv.inputs[0]); mk = N('ShaderNodeMath'); mk.operation = 'MULTIPLY'; K(r.outputs[0], mk.inputs[0]); K(tv.outputs[0], mk.inputs[1])
        g = N('ShaderNodeMath'); g.operation = 'MULTIPLY'; g.inputs[1].default_value = 8; K(h.outputs[2], g.inputs[0])
        t = N('ShaderNodeMix'); t.data_type = 'RGBA'; t.blend_type = 'MULTIPLY'; t.inputs[0].default_value = 1; t.inputs[7].default_value = (*mau, 1); K(g.outputs[0], t.inputs[6])
        x = N('ShaderNodeMix'); x.data_type = 'RGBA'; K(mk.outputs[0], x.inputs[0]); K(src, x.inputs[6]); K(t.outputs[2], x.inputs[7]); K(x.outputs[2], i)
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
    cu = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=D + '/rig/linh_viet.glb'); moi = [o for o in bpy.data.objects if o not in cu]
    rig = next(o for o in moi if o.type == 'ARMATURE'); o = max((q for q in moi if q.type == 'MESH'), key=lambda q: len(q.data.vertices))
    for q in moi:
        if q not in (rig, o): bpy.data.objects.remove(q)
    rig.animation_data_clear()
    for pb in rig.pose.bones: pb.matrix_basis = Matrix()
    bpy.context.view_layer.update()
    # nam tay: cuon phan ngon quanh truc di qua long ban tay, chua ngon cai
    ten = {g.name: g.index for g in o.vertex_groups}; nam = {}
    for d, k in ((-1, 'R'), (1, 'L')):
        w = o.matrix_world; wi = w.inverted(); co = Vector((d * .455, -.05, .05)); H = [(v, w @ v.co) for v in o.data.vertices if (w @ v.co).x * d > .40 and (w @ v.co).z < .06]
        ngon = sorted(H, key=lambda q: q[1].z)[:60]; tip = sum((q for _, q in ngon), Vector()) / len(ngon)
        y = (tip - co).normalized(); a = Vector((0, -1, 0)); a = (a - y * a.dot(y)).normalized(); n = a.cross(y); n = n if n.x * d < 0 else -n
        dai = (tip - co).length; goc = dai * .47; r = .024 if k == 'R' else .009; cai = 0
        for v, q in H:
            u = q - co; s_, h, z = u.dot(y), u.dot(a), u.dot(n)
            if s_ <= goc: continue
            if h > .055 and s_ < dai * .80: cai += 1; continue
            g = min((s_ - goc) / (r + .012), 4.3); t = r + .012 - z
            v.co = wi @ (co + y * (goc + math.sin(g) * t) + a * h + n * (r + .012 - math.cos(g) * t))
        nam[k] = (co + y * goc + n * (r + .012), a.copy(), y.copy(), n.copy()); print('NAM', k, 'dai', round(dai, 3), 'dinh', len(H), 'ngon cai', cai, 'tip', tip, 'n', n)
    at = o.data.attributes.new('vung_ao', 'FLOAT', 'POINT'); bo = {ten[k] for k in ('head', 'shinR', 'shinL', 'footR', 'footL') if k in ten}
    for v in o.data.vertices: at.data[v.index].value = 1 - min(1, sum(g.weight for g in v.groups if g.group in bo))
    dx = ten['head']; rau = 0; W_ = [o.matrix_world @ v.co for v in o.data.vertices]
    for i in range(16):
        z = .48 + i * .012; Q = [p.y for p in W_ if abs(p.z - z) < .006 and abs(p.x) < .03]
        if Q: print('CAM z %.3f y truoc %.3f' % (z, min(Q)))
    for v in o.data.vertices:
        q = o.matrix_world @ v.co
        if q.z > .635 or (q.z > .565 and q.y < .0 and abs(q.x) < .075): at.data[v.index].value = 0; rau += 1
    print('RAU', rau)
    o.data.update(); B = rig.pose.bones; rest = {b.name: b.matrix.copy() for b in B}
    def huong(ten_, v, xoay=0):
        b = B[ten_]; m = b.matrix.copy(); q = (m.to_3x3() @ Vector((0, 1, 0))).rotation_difference(Vector(v)); p = m.translation.copy()
        b.matrix = T(p) @ Matrix.Rotation(xoay, 4, Vector(v).normalized()) @ q.to_matrix().to_4x4() @ T(-p) @ m; bpy.context.view_layer.update()
    huong('thighR', (-.16, .10, -1)); huong('shinR', (-.05, .12, -1)); huong('thighL', (.14, -.16, -1)); huong('shinL', (.05, .02, -1))
    for k in 'RL':
        b = B['foot' + k]; p = b.matrix.translation.copy(); m = rest['foot' + k].copy(); m.translation = p; b.matrix = m; bpy.context.view_layer.update()
    huong('armR', (-.42, -.12, -1)); huong('foreR', (-.22, -1, .12)); huong('armL', (.40, -.22, -1)); huong('foreL', (-.18, -1, .10))
    def ban(k, truc):  # xoay ban tay quanh truc cang tay cho nam tay thang voi can
        b = B['hand' + k]; y = (B['fore' + k].matrix.to_3x3() @ Vector((0, 1, 0))).normalized(); huong('hand' + k, y)
        a = (b.matrix @ rest['hand' + k].inverted()).to_3x3() @ nam[k][1]; a = (a - y * a.dot(y)).normalized(); t = Vector(truc); t = (t - y * t.dot(y)).normalized()
        g = math.atan2(a.cross(t).dot(y), a.dot(t)); print('XOAY', k, math.degrees(g)); huong('fore' + k, y, g * .5); huong('hand' + k, y, g * .5)
    ban('R', (0, 0, 1)); ban('L', (0, 0, 1))
    C = {k: (B['hand' + k].matrix @ rest['hand' + k].inverted()) @ nam[k][0] for k in 'RL'}; A_ = {k: ((B['hand' + k].matrix @ rest['hand' + k].inverted()).to_3x3() @ nam[k][1]).normalized() for k in 'RL'}
    M = B['head'].matrix @ rest['head'].inverted()
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); w = o.matrix_world.copy()
    o2 = bpy.data.objects.new('nguoi', me); s.collection.objects.link(o2); me.transform(w); bpy.data.objects.remove(o); bpy.data.objects.remove(rig)
    nhuom_xanh(o2, mau); bot_bong(o2); tat = [o2]; day = min(v.co.z for v in me.vertices)
    N = nap('non_b'); a, b = hop(N); bien(N, M @ T((0, .03, .735)) @ Matrix.Rotation(-.12, 4, 'X') @ S(.60 / max(b.x - a.x, b.y - a.y)) @ T((-(a.x + b.x) / 2, -(a.y + b.y) / 2, -a.z))); tat += N
    # bui toc nam trong non: bo dinh bui toc cao hon vanh khan
    H = nap('khien'); a, b = hop(H); d = b - a; bien(H, T(C['L']) @ Vector((0, 0, 1)).rotation_difference(A_['L']).to_matrix().to_4x4() @ Matrix.Rotation(.12, 4, 'Z') @ S(.70 / max(d)) @ T(-((a + b) / 2 + Vector((.0615, .056, 0))))); tat += H
    G = nap('vukhi', lambda n: n.startswith('Spear_01')); a, b = hop(G); d = b - a; dai = max(range(3), key=lambda i: d[i])
    xo = Matrix() if dai == 2 else Matrix.Rotation(math.pi / 2, 4, 'X' if dai == 1 else 'Y'); k = 2.35 / max(d)
    bien(G, T(C['R']) @ Vector((0, 0, 1)).rotation_difference(A_['R']).to_matrix().to_4x4() @ T((0, 0, day + 1.175 - C['R'].z)) @ xo @ S(k) @ T(-(a + b) / 2)); tat += G
    for q in N: bo_do(q)
    for q in G: tre(q)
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
