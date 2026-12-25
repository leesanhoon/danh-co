# blender -b -P tools/build_howdah.py -- <thư mục ra> <voi.glb> : chòi voi thiết kế riêng, cùng chất liệu với chiến xa.
# Dựng ở tỉ lệ gấp đôi mẫu voi (thu .5 khi gắn). Xuất choi.glb (than = khung, banh = mái) và ảnh xem thử.
import os, sys
VOI = os.path.abspath(sys.argv[sys.argv.index('--') + 2])
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build_chariot.py'), encoding='utf-8').read()
A, B, C = SRC.index('# hai bánh lớn'), SRC.index('for g, os_ in parts.items()'), SRC.index('W = bpy.data.worlds')
exec(SRC[:A])
LACQ = material('son_choi', (.29, .020, .013), (.37, .030, .018), .40, 0, (2, 2, 2), .05)
X, Y0, Y1, F = .50, -.02, 1.26, 1.00; YM = (Y0 + Y1) / 2
# đệm và khung đỡ ôm lưng voi
for s in (-1, 1):
    box((s * .46, YM, .80), (.13, Y1 - Y0 + .04, .34), LACQ, bevel=.05)
    box((s * .50, YM, F - .05), (.07, Y1 - Y0 + .12, .09), WOOD)
    for y in (.375, .755): tube([(s * .47, y, F), (s * .56, y, F - .06), (s * .565, y, .80), (s * .555, y, .64)], .020, ROPE)
for y in (Y0, YM, Y1): box((0, y, F - .04), (2 * X + .10, .07, .08), WOOD)
for y in (Y0 + .03, Y1 - .03): box((0, y, .82), (2 * X - .08, .05, .30), LACQ, bevel=.015)
for i in range(9): box((-X + .055 + i * .111, YM, F + .015), (.105, Y1 - Y0 + .06, .03), WOOD, bevel=.005)
# cuộn đệm trước và sau, che chỗ cắt chòi cũ trên lưng voi
for y, h in ((Y0 - .07, 0), (Y1 + .07, -.21)): tube([(-.46, y, .80 + h), (-.24, y, .93 + h), (0, y, .97 + h), (.24, y, .93 + h), (.46, y, .80 + h)], .095, LACQ, n=18)  # lưng voi thấp dần về sau
# cột, ván sơn thấp, lan can chấn song
H = .98
for s in (-1, 1):
    for y in (Y0, Y1):
        tube([(s * X, y, F), (s * X, y, F + H * .5), (s * X, y, F + H + .11)], .034, WOOD, n=14)
        for z in (F + .05, F + H - .05): box((s * X, y, z), (.082, .082, .05), BRON, bevel=.008)
    box((s * X, YM, F + .15), (.022, Y1 - Y0 - .06, .22), LACQ, bevel=.004)
    for z in (F + .27, F + .43): tube([(s * X, Y0, z), (s * X, YM, z), (s * X, Y1, z)], .022, WOOD)
    for k in range(1, 8): y = Y0 + (Y1 - Y0) * k / 8; tube([(s * X, y, F + .27), (s * X, y, F + .43)], .012, WOOD, n=8, sub=2)
    for k in (-1, 0, 1):
        yc = YM + k * .38; tube([(s * (X + .014), yc - .13 + .26 * t, F + .15 + .035 * math.sin(2 * PI * t)) for t in (0, .2, .4, .6, .8, 1)], .009, BRON, n=6, sub=3)
for y, e in ((Y0, -1), (Y1, 1)):
    box((0, y, F + .15), (2 * X - .06, .022, .22), LACQ, bevel=.004)
    for z in (F + .27, F + .43): tube([(-X, y, z), (0, y, z), (X, y, z)], .022, WOOD)
    for k in range(1, 6): x = -X + 2 * X * k / 6; tube([(x, y, F + .27), (x, y, F + .43)], .012, WOOD, n=8, sub=2)
    for x in (-.32, 0, .32): stud((x, y + e * .013, F + .15), .026)
for s in (-1, 1): box((s * X, YM, F + H - .01), (.045, Y1 - Y0, .06), WOOD)
for y in (Y0, Y1): box((0, y, F + H - .01), (2 * X, .045, .06), WOOD)
# mái cong bốn mặt, góc hất lên, ngói gỗ và nẹp đồng
EX, EY, Z0, RH, RY = .70, .84, F + H, .42, .30
def roof(u, v, lift=0):  # u quanh mép 0..4, v từ mép lên nóc
    k = int(u) % 4; t = u - int(u); c = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; a, b = c[k], c[(k + 1) % 4]
    x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t; w = (1 - v)
    z = Z0 + RH * v ** 1.5 + .13 * abs(2 * t - 1) ** 4 * w ** 2
    return V((x * EX * w, YM + y * (EY * w + RY * v), z + lift))
bm = bmesh.new(); NU, NV = 96, 14
top = [[bm.verts.new(roof(4 * i / NU, j / NV)) for i in range(NU)] for j in range(NV)]
low = [[bm.verts.new(roof(4 * i / NU, j / NV, -.035)) for i in range(NU)] for j in range(NV)]
for g, f in ((top, 0), (low, 1)):
    for j in range(NV - 1):
        for i in range(NU): bm.faces.new((g[j][i], g[j][(i + 1) % NU], g[j + 1][(i + 1) % NU], g[j + 1][i]))
for i in range(NU): bm.faces.new((top[0][i], low[0][i], low[0][(i + 1) % NU], top[0][(i + 1) % NU]))
obj('mai', bm, LACQ, 'banh')
for i in range(48):
    if i % 12: tube([roof(i / 12, v, .008) for v in [q * (.92 if i // 12 % 2 else .45 if i % 2 else .74) for q in (0, .2, .4, .6, .8, 1)]], .013, WOOD, 'banh', 6, 3)
for k in range(4): tube([roof(k, v, .014) for v in (0, .15, .35, .6, .8, .93)], .024, BRON, 'banh', 10, 4); stud(roof(k, 0, .02), .038, 'banh')
tube([roof(i / 12, 0, -.012) for i in range(49)], .021, BRON, 'banh', 8, 2)
tube([(0, YM - RY - .08, Z0 + RH + .02), (0, YM - RY, Z0 + RH - .02), (0, YM, Z0 + RH - .03), (0, YM + RY, Z0 + RH - .02), (0, YM + RY + .08, Z0 + RH + .02)], .042, WOOD, 'banh', 12)
for s in (-1, 1): stud((0, YM + s * (RY + .09), Z0 + RH + .03), .05, 'banh')
exec(SRC[B:C].replace('chien-xa.glb', 'choi.glb'))
# xem thử trên lưng voi đã bỏ chòi cũ
than.scale = banh.scale = (.5, .5, .5)
old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=VOI); new = [o for o in bpy.data.objects if o not in old]
for o in new:
    if o.type != 'MESH': continue
    if o.name.startswith('Icosphere'): o.hide_render = True; continue
    M = o.matrix_world.copy(); bm = bmesh.new(); bm.from_mesh(o.data); L = [v for v in bm.verts if (M @ v.co).z > .44 and -.06 < (M @ v.co).y < .68]
    bmesh.ops.delete(bm, geom=L, context='VERTS'); bm.to_mesh(o.data); bm.free(); print('XE bo', len(L), 'dinh choi cu')
P = SRC[C:].replace("primitive_plane_add(size=30)", "primitive_plane_add(size=30, location=(0, 0, -.93))")
P = P.replace("(('xe_toan', (3.1, -2.7, 1.9), (0, .25, .72), 45), ('xe_ngang', (4.6, .25, 1.0), (0, .25, .75), 50), ('xe_can', (1.75, 2.35, 1.55), (.15, .95, .75), 45))",
 "(('voi_cheo', (3.0, -3.3, 1.5), (0, .05, .2), 45), ('voi_sau', (2.2, 3.4, 1.5), (0, .3, .35), 45), ('voi_can', (1.7, -1.3, 1.35), (0, .3, .72), 45))").replace('chien-xa.glb', 'choi.glb')
assert 'voi_cheo' in P
exec(P)
