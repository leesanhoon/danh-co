# blender -b -P tools/build_chariot.py -- <thư mục ra> : chiến xa thiết kế riêng cho game, dựng hoàn toàn bằng code.
# Đơn vị theo quân cờ: gốc ở giữa ô, đất z=0, đầu xe hướng y âm. Xuất chien-xa.glb (than + banh) và ảnh xem thử.
import bpy, bmesh, math, os, random, sys
from mathutils import Vector as V, Matrix
OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1]); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); PI = math.pi; rnd = random.Random(8); sc = bpy.context.scene
AX, R, TX = .98, .60, .60   # tâm trục, bán kính bánh, nửa khoảng cách hai bánh

def material(name, dark, light, rough, metal, stretch, bump):
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links
    b = next(x for x in n if x.type == 'BSDF_PRINCIPLED'); b.inputs['Metallic'].default_value = metal
    tc = n.new('ShaderNodeAttribute'); tc.attribute_name = 'tho'; mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
    no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 9; no.inputs['Detail'].default_value = 9
    big = n.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = 5; big.inputs['Detail'].default_value = 4
    ra = n.new('ShaderNodeValToRGB'); ra.color_ramp.elements[0].position = .32; ra.color_ramp.elements[1].position = .68
    ra.color_ramp.elements[0].color = (*dark, 1); ra.color_ramp.elements[1].color = (*light, 1)
    ad = n.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .3; ad.inputs[2].default_value = rough - .15
    bu = n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = bump; bu.inputs['Distance'].default_value = .006
    for a, c in ((tc.outputs['Vector'], mp.inputs[0]), (mp.outputs[0], no.inputs['Vector']), (tc.outputs['Vector'], big.inputs['Vector']), (no.outputs[0], ra.inputs[0]),
                 (ra.outputs[0], b.inputs['Base Color']), (big.outputs[0], ad.inputs[0]), (ad.outputs[0], b.inputs['Roughness']), (no.outputs[0], bu.inputs['Height']), (bu.outputs[0], b.inputs['Normal'])): l.new(a, c)
    m['metal'] = metal; return m
WOOD = material('go', (.055, .026, .012), (.20, .105, .050), .62, 0, (9, 1.2, 9), .5)
LACQ = material('son', (.20, .012, .008), (.42, .035, .020), .38, 0, (3, 3, 3), .12)
BRON = material('dong', (.40, .245, .085), (.58, .37, .14), .34, 1, (1.1, 1.1, 1.1), .06)
ROPE = material('day', (.10, .055, .025), (.26, .16, .08), .85, 0, (30, 30, 30), .6)

parts = {'than': [], 'banh': []}
def obj(name, bm, mat, group='than', bevel=0, smooth=40, grain=None):
    me = bpy.data.meshes.new(name); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(mat); parts[group].append(o)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    if bevel:
        m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = 2; m.limit_method = 'ANGLE'; bpy.ops.object.modifier_apply(modifier='b')
    at = o.data.attributes.new('tho', 'FLOAT_VECTOR', 'POINT'); k = V([rnd.uniform(0, 20) for _ in range(3)])
    for i, v in enumerate(o.data.vertices): at.data[i].vector = (V(grain(i, v.co)) if grain else v.co) + k
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(smooth)); return o
def box(c, s, mat, group='than', rot=None, bevel=.008):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.transform(Matrix.Diagonal((*s, 1)))
    if rot: bm.transform(rot)
    bm.transform(Matrix.Translation(c)); 
    q = rot.inverted() if rot else Matrix(); L = max(range(3), key=lambda i: s[i]); a, b = [i for i in range(3) if i != L]
    def g(i, co): d = q @ (co - V(c)); return d[a], d[L], d[b]
    return obj('hop', bm, mat, group, bevel, grain=g)
def lathe(pr, c, mat, group='than', seg=40):   # pr: (vị trí dọc trục x, bán kính)
    bm = bmesh.new(); rings = [[bm.verts.new((x + c[0], c[1] + r * math.cos(a), c[2] + r * math.sin(a))) for a in (i * 2 * PI / seg for i in range(seg))] for x, r in pr]
    for p, q in zip(rings, rings[1:] + ([rings[0]] if pr[0][1] > .2 else [])):
        for i in range(seg): bm.faces.new((p[i], p[(i + 1) % seg], q[(i + 1) % seg], q[i]))
    if pr[0][1] <= .2: bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    return obj('tien', bm, mat, group, grain=lambda i, co: (math.hypot(co.y - c[1], co.z - c[2]), co.y - c[1], co.x - c[0]))
def tube(pts, rad, mat, group='than', n=10, sub=8):
    P = []; p = [V(a) for a in pts]
    for i in range(len(p) - 1):
        a, b, c, d = p[max(0, i - 1)], p[i], p[i + 1], p[min(len(p) - 1, i + 2)]
        for k in range(sub): t = k / sub; P.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    P.append(p[-1]); bm = bmesh.new(); rings = []; side = None
    for i, q in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        side = t.orthogonal().normalized() if side is None else (side - t * side.dot(t)).normalized()
        up = t.cross(side); r = rad(i / (len(P) - 1)) if callable(rad) else rad
        rings.append([bm.verts.new(q + r * (math.cos(a) * side + math.sin(a) * up)) for a in (j * 2 * PI / n for j in range(n))])
    for a, b in zip(rings, rings[1:]):
        for j in range(n): bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1]); 
    D = [0]
    for a, b in zip(P, P[1:]): D.append(D[-1] + (b - a).length)
    def g(i, co): d = co - P[i // n]; j = i % n * 2 * PI / n; return d.length * math.cos(j), D[i // n], d.length * math.sin(j)
    return obj('ong', bm, mat, group, grain=g)
def stud(c, r=.014, group='than'):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=r); bm.transform(Matrix.Translation(c)); obj('dinh', bm, BRON, group)

# hai bánh lớn, 16 nan thon, vành gỗ bọc đồng
for s in (-1, 1):
    c = (s * TX, AX, R)
    lathe([(-.030, R - .085), (.030, R - .085), (.034, R - .012), (-.034, R - .012)], c, WOOD, 'banh', 72)
    lathe([(-.038, R - .016), (.038, R - .016), (.032, R), (-.032, R)], c, BRON, 'banh', 72)
    lathe([(-.10, .050), (-.085, .066), (-.03, .098), (.03, .098), (.085, .066), (.10, .050)], c, WOOD, 'banh')
    for x in (-.078, .078): lathe([(x - .012, .060), (x - .008, .080), (x + .008, .080), (x + .012, .060)], c, BRON, 'banh')
    lathe([(s * .09, .046), (s * .135, .042), (s * .165, .030), (s * .175, .012)], c, BRON, 'banh')
    for k in range(16):
        a = k * PI / 8; d = V((0, math.cos(a), math.sin(a))); tube([V(c) + d * .08, V(c) + d * .30, V(c) + d * (R - .07)], lambda t: .021 - .007 * math.sin(PI * t), WOOD, 'banh', 8, 3)
        stud(V(c) + d * (R - .050) + V((s * .034, 0, 0)), .011, 'banh')
lathe([(-TX, .032), (TX, .032)], (0, AX, R), WOOD)

# sàn và thùng xe: mở phía sau, lan can cong, ván sơn son trong khung gỗ
F, Y0, Y1, X = .70, .58, 1.42, .43
for i in range(7): box((-X + .061 + i * .1235, (Y0 + Y1) / 2, F), (.118, Y1 - Y0, .034), WOOD, bevel=.005)
for y in (Y0 + .02, AX, Y1 - .02): box((0, y, F - .045), (2 * X + .02, .055, .06), WOOD)
for s in (-1, 1):
    box((s * X, (Y0 + Y1) / 2, F + .02), (.045, Y1 - Y0 + .04, .075), WOOD)
    stud((s * X, Y1 + .072, F + .195), .036)
    ys = [Y0, .86, 1.14, Y1]; hs = [.52, .47, .40, .30]
    for y, h in zip(ys, hs): box((s * X, y, F + h / 2), (.042, .042, h), WOOD); stud((s * (X + .024), y, F + .05))
    tube([(s * X, Y0 - .02, F + .54), (s * X, .86, F + .49), (s * X, 1.14, F + .42), (s * X, Y1, F + .31), (s * X, Y1 + .07, F + .20)], .026, WOOD)
    for i in range(3):
        y0, y1 = ys[i] + .025, ys[i + 1] - .025; h = min(hs[i], hs[i + 1]) - .10
        top = lambda y: F - .012 + (lambda j: hs[j] + (hs[j + 1] - hs[j]) * (y - ys[j]) / (ys[j + 1] - ys[j]))(i)
        bm = bmesh.new(); f = [[bm.verts.new((s * X + e, y, z)) for y, z in ((y0, F + .05), (y1, F + .05), (y1, top(y1)), (y0, top(y0)))] for e in (-.009, .009)]
        bm.faces.new(f[0]); bm.faces.new(f[1])
        for j in range(4): bm.faces.new((f[0][j], f[0][(j + 1) % 4], f[1][(j + 1) % 4], f[1][j]))
        obj('van', bm, LACQ, bevel=.003)
        cy, cz = (y0 + y1) / 2, F + .055 + h / 2   # hoa văn sóng nước bằng đồng nổi
        for k in (-1, 0, 1): tube([(s * (X + .011), cy - .085 + .17 * t, cz + k * .075 + .020 * math.sin(2 * PI * t)) for t in (0, .2, .4, .6, .8, 1)], .0065, BRON, n=6, sub=3)
box((0, Y0, F + .27), (2 * X - .04, .020, .44), LACQ, bevel=.004)
tube([(-X, Y0 - .02, F + .54), (0, Y0 - .06, F + .57), (X, Y0 - .02, F + .54)], .028, WOOD)
lathe([(-.006, .13), (.006, .13), (.012, .06), (.012, .01)], (0, 0, 0), BRON).matrix_world = Matrix.Translation((0, Y0 - .016, F + .28)) @ Matrix.Rotation(-PI / 2, 4, 'Z')
for s in (-1, 1):
    for z in (F + .09, F + .46): box((s * (X - .045), Y0 - .012, z), (.09, .012, .055), BRON, bevel=.003); stud((s * (X - .045), Y0 - .021, z), .010)

Q = lambda a, q: (q * math.cos(a), Y0 - .029, F + .28 + q * math.sin(a))
for q, w in ((.128, .008), (.100, .004), (.040, .005)): tube([Q(k * PI / 18, q) for k in range(37)], w, BRON, n=8, sub=2)
for k in range(12): a = k * PI / 6; tube([Q(a - .22, .044), Q(a, .092), Q(a + .22, .044)], .0045, BRON, n=6, sub=4)
stud((0, Y0 - .028, F + .28), .022)

# hai càng ôm hai bên ngựa, cong lên ách đặt trên vai ngựa
YK = (-.90, 1.30)
for s in (-1, 1):
    tube([(s * .34, 1.30, .625), (s * .36, .60, .625), (s * .385, .05, .66), (s * .385, -.45, .84), (s * .33, -.78, 1.10), (s * .27, YK[0], YK[1] - .01)], lambda t: .034 - .010 * t, WOOD, sub=10)
    for y, z in ((.45, .632), (.02, .665)): lathe([(-.018, .036), (.018, .036)], (0, 0, 0), BRON).matrix_world = Matrix.Translation((s * (.365 if y > .3 else .385), y, z)) @ Matrix.Rotation(PI / 2, 4, 'Z')
    tube([(s * .27, YK[0], YK[1]), (s * .20, YK[0] + .02, YK[1] - .22), (s * .235, YK[0] + .07, YK[1] - .38), (s * .29, YK[0] + .22, YK[1] - .42), (s * .345, -.40, .93), (s * .37, .20, .73), (s * .36, Y0, .68)], .013, ROPE)
    lathe([(s * .36, .030), (s * .40, .034), (s * .425, .014)], (0, YK[0], YK[1] - .012), BRON)
tube([(-.38, YK[0], YK[1] - .012), (-.20, YK[0], YK[1] + .035), (0, YK[0], YK[1] + .055), (.20, YK[0], YK[1] + .035), (.38, YK[0], YK[1] - .012)], .027, WOOD)
for x in (-.19, .19): lathe([(-.022, .034), (.022, .034)], (x, YK[0], YK[1] + .035), ROPE)

for g, os_ in parts.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in os_: o.select_set(True)
    bpy.context.view_layer.objects.active = os_[0]; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.join(); bpy.context.object.name = g
than, banh = bpy.data.objects['than'], bpy.data.objects['banh']
for o in (than, banh): print('XE', o.name, 'tris', sum(len(p.vertices) - 2 for p in o.data.polygons), 'box', [round(x, 2) for x in o.dimensions])

# nướng chất liệu vào một bộ ảnh dùng chung
bpy.ops.object.select_all(action='DESELECT'); than.select_set(True); banh.select_set(True); bpy.context.view_layer.objects.active = than
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.002); bpy.ops.object.mode_set(mode='OBJECT')
sc.render.engine = 'CYCLES'; sc.cycles.samples = 16; sc.render.bake.margin = 6
try:
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = True
    sc.cycles.device = 'GPU'
except Exception as e: print('XE khong dung GPU', e)
mats = (WOOD, LACQ, BRON, ROPE)
def bake(kind):
    im = bpy.data.images.new(kind, 2048, 2048); im.colorspace_settings.name = 'sRGB' if kind == 'mau' else 'Non-Color'; undo = []
    for m in mats:
        n, l = m.node_tree.nodes, m.node_tree.links; t = n.new('ShaderNodeTexImage'); t.image = im; n.active = t; b = next(x for x in n if x.type == 'BSDF_PRINCIPLED'); o = next(x for x in n if x.type == 'OUTPUT_MATERIAL')
        if kind != 'phap':
            e = n.new('ShaderNodeEmission'); src = b.inputs['Base Color' if kind == 'mau' else 'Roughness'].links[0].from_socket
            if kind == 'orm':
                c = n.new('ShaderNodeCombineColor'); c.inputs[0].default_value = 1; l.new(src, c.inputs[1]); c.inputs[2].default_value = m['metal']; src = c.outputs[0]
            l.new(src, e.inputs[0]); l.new(e.outputs[0], o.inputs[0]); undo.append((l, b, o))
    bpy.ops.object.bake(type='NORMAL' if kind == 'phap' else 'EMIT')
    for l, b, o in undo: l.new(b.outputs[0], o.inputs[0])
    im.pack(); return im
A, O, N = bake('mau'), bake('orm'), bake('phap')
m = bpy.data.materials.new('Material_0'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
ta, to, tn = (n.new('ShaderNodeTexImage') for _ in range(3)); ta.image, to.image, tn.image = A, O, N; sp = n.new('ShaderNodeSeparateColor'); nm = n.new('ShaderNodeNormalMap')
for a, c in ((ta.outputs[0], b.inputs['Base Color']), (to.outputs[0], sp.inputs[0]), (sp.outputs[1], b.inputs['Roughness']), (sp.outputs[2], b.inputs['Metallic']), (tn.outputs[0], nm.inputs['Color']), (nm.outputs[0], b.inputs['Normal'])): l.new(a, c)
for o in (than, banh): o.data.materials.clear(); o.data.materials.append(m)
bpy.ops.export_scene.gltf(filepath=OUT + '/chien-xa.glb', export_format='GLB', use_selection=True, export_image_format='WEBP')

W = bpy.data.worlds.new('w'); sc.world = W; W.use_nodes = True; bg = next(x for x in W.node_tree.nodes if x.type == 'BACKGROUND'); bg.inputs[0].default_value = (.55, .62, .70, 1); bg.inputs[1].default_value = .7
bpy.ops.mesh.primitive_plane_add(size=30); g = bpy.data.materials.new('dat'); g.use_nodes = True; next(x for x in g.node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (.16, .15, .14, 1); bpy.context.object.data.materials.append(g)
s = bpy.data.lights.new('s', 'SUN'); s.energy = 3.5; s.angle = .03; s.color = (1, .9, .76); q = bpy.data.objects.new('s', s); q.rotation_euler = (math.radians(50), 0, math.radians(35)); sc.collection.objects.link(q)
sc.cycles.samples = 96; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
for name, loc, tgt, lens in (('xe_toan', (3.1, -2.7, 1.9), (0, .25, .72), 45), ('xe_ngang', (4.6, .25, 1.0), (0, .25, .75), 50), ('xe_can', (1.75, 2.35, 1.55), (.15, .95, .75), 45)):
    c = bpy.data.cameras.new(name); c.lens = lens; o = bpy.data.objects.new(name, c); o.location = loc; o.rotation_euler = (V(tgt) - V(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o); sc.camera = o
    sc.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)
print('XE xong', os.path.getsize(OUT + '/chien-xa.glb') // 1024, 'KB')
