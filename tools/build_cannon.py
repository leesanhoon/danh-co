# blender -b -P tools/build_cannon.py -- <thư mục ra> : pháo đồng thiết kế riêng, cùng chất liệu với chiến xa.
# Gốc ở giữa ô, đất z=0, nòng hướng y âm. Xuất phao.glb (than = nòng + giá, banh = bánh) và ảnh xem thử.
import os, sys
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build_chariot.py'), encoding='utf-8').read()
A, B, C = SRC.index('# hai bánh lớn'), SRC.index('for g, os_ in parts.items()'), SRC.index('W = bpy.data.worlds')
exec(SRC[:A])
AY, R, TX = .02, .40, .43
# nòng đồng kiểu đốt trúc: đuôi bằng, bầu thuốc phình, các đốt nổi, miệng hình bát, lòng rỗng
PZ, TILT = .70, math.radians(7)
POSE = Matrix.Translation((0, AY, PZ)) @ Matrix.Rotation(-TILT, 4, 'X') @ Matrix.Rotation(-PI / 2, 4, 'Z')
BASE = [(-.66, .115), (-.63, .138), (-.52, .140), (-.45, .162), (-.36, .184), (-.28, .184), (-.20, .160), (-.13, .130), (.74, .108), (.80, .112), (.87, .142), (.94, .166)]
def rad(x):
    for (a, u), (b, v) in zip(BASE, BASE[1:]):
        if a <= x <= b: return u + (v - u) * (x - a) / (b - a)
    return BASE[0][1] if x < BASE[0][0] else BASE[-1][1]
NODES = (-.56, -.10, .10, .28, .46, .64, .78)
keep = [q for q in BASE if all(abs(q[0] - n) > .036 for n in NODES)]
pr = keep + [(n + d, rad(n + d) + e) for n in NODES for d, e in ((-.032, 0), (-.018, .007), (-.007, .018), (.007, .018), (.018, .007), (.032, 0))]
pr = [(-.665, .008), (-.665, .100)] + sorted(pr) + [(.965, .168), (.972, .156), (.965, .130), (.92, .092), (.88, .072), (.45, .070)]
lathe(pr, (0, 0, 0), BRON, seg=56).matrix_world = POSE
for k in range(12):  # cánh hoa đồng quanh khoang thuốc
    a = k * PI / 6; f = lambda x, d: (x, (rad(x) + .003) * math.cos(a + d), (rad(x) + .003) * math.sin(a + d))
    tube([f(-.37 + .18 * math.cos(t * PI / 16) ** .8, t * PI / 96) if abs(t) < 8 else f(-.37, t * PI / 96) for t in range(-8, 9)], .007, BRON, n=6, sub=3).matrix_world = POSE
lathe([(-.382, rad(-.37) - .01), (-.380, rad(-.37) + .008), (-.370, rad(-.37) + .012), (-.360, rad(-.37) + .008), (-.358, rad(-.37) - .01)], (0, 0, 0), BRON, seg=56).matrix_world = POSE   # vành nối chân cánh hoa
tube([(-.48, 0, .13), (-.48, 0, .195)], .020, BRON).matrix_world = POSE   # lỗ ngòi
tube([(-.30, AY, PZ), (0, AY, PZ), (.30, AY, PZ)], .044, BRON, n=16)   # ngõng
# hai dầm giá sơn, đầu và đuôi cong hất lên như mũi thuyền
SIDE = [(-.64, .70), (-.52, .57), (-.32, .55), (-.12, .70), (.16, .70), (.34, .58), (.70, .51), (.88, .59), (.99, .73), (1.03, .66), (.92, .46), (.70, .37), (.30, .38), (-.30, .39), (-.54, .44), (-.69, .62)]
def smooth(c, n=3):  # bo góc, giữ nguyên hai đầu
    for _ in range(n): c = [c[0]] + [((1 - t) * a[0] + t * b[0], (1 - t) * a[1] + t * b[1]) for a, b in zip(c, c[1:]) for t in (.25, .75)] + [c[-1]]
    return c
TOP = smooth(SIDE[:9]); SIDE = TOP + smooth(SIDE[9:])
for s in (-1, 1):
    x0 = s * .235; bm = bmesh.new(); F2 = [[bm.verts.new((x0 + e, y, z)) for y, z in SIDE] for e in (-.032, .032)]
    bm.faces.new(F2[0]); bm.faces.new(F2[1])
    for j in range(len(SIDE)): k = (j + 1) % len(SIDE); bm.faces.new((F2[0][j], F2[0][k], F2[1][k], F2[1][j]))
    obj('ma', bm, WOOD, bevel=.008, grain=lambda i, co: (co.z + co.y * .55, co.y, co.x))
    tube([(x0, y, z + .006) for y, z in TOP[::3] + TOP[-1:]], .013, BRON, n=8)
    box((x0 + s * .034, .02, .475), (.016, .66, .10), LACQ, bevel=.004)
    tube([(x0 + s * .044, -.26 + .56 * t / 8, .475 + .026 * (-1) ** t) for t in range(9)], .007, BRON, n=6, sub=4)
    box((x0, .74, .20), (.055, .07, .40), WOOD); box((x0, .74, .02), (.075, .10, .04), BRON)   # chân chống sau
    for y, z in ((-.46, .50), (.46, .46), (.74, .44)): stud((x0 + s * .034, y, z), .017)
    lathe([(-.03, .062), (.03, .062), (.036, .05), (.036, .01)], (0, 0, 0), BRON).matrix_world = Matrix.Translation((x0 + s * .012, AY, PZ)) @ Matrix.Rotation(0 if s > 0 else PI, 4, 'Z')
for y, z in ((-.40, .47), (.42, .41), (.86, .51)): box((0, y, z), (.45, .07, .07), WOOD)
box((0, .74, .10), (.42, .05, .05), WOOD)
for s in (-1, 1): tube([(s * .10, .87, .51), (s * .10, .98, .49), (s * .04, 1.05, .46), (0, 1.06, .455)], .014, ROPE)
# bánh xe 16 nan như chiến xa, vành bọc đồng
lathe([(-TX, .034), (TX, .034)], (0, AY, R), WOOD)
for s in (-1, 1): box((s * .235, AY, R + .02), (.075, .12, .12), BRON)
for s in (-1, 1):
    c = (s * TX, AY, R)
    lathe([(-.032, R - .075), (.032, R - .075), (.036, R - .012), (-.036, R - .012)], c, WOOD, 'banh', 64)
    lathe([(-.040, R - .016), (.040, R - .016), (.034, R), (-.034, R)], c, BRON, 'banh', 64)
    lathe([(-.085, .045), (-.03, .080), (.03, .080), (.085, .045)], c, WOOD, 'banh')
    lathe([(s * .078, .048), (s * .115, .042), (s * .14, .026), (s * .148, .010)], c, BRON, 'banh')
    for k in range(16):
        a = k * PI / 8; d = V((0, math.cos(a), math.sin(a))); tube([V(c) + d * .06, V(c) + d * .20, V(c) + d * (R - .06)], .017, WOOD, 'banh', 8, 3)
        stud(V(c) + d * (R - .044) + V((s * .036, 0, 0)), .010, 'banh')
exec(SRC[B:C].replace('chien-xa.glb', 'phao.glb'))
P = SRC[C:].replace("(('xe_toan', (3.1, -2.7, 1.9), (0, .25, .72), 45), ('xe_ngang', (4.6, .25, 1.0), (0, .25, .75), 50), ('xe_can', (1.75, 2.35, 1.55), (.15, .95, .75), 45))",
 "(('phao_cheo', (2.1, -2.3, 1.4), (0, .05, .45), 45), ('phao_ngang', (3.4, .1, .75), (0, .1, .45), 50), ('phao_sau', (1.3, 1.9, 1.35), (0, .1, .5), 45))").replace('chien-xa.glb', 'phao.glb')
assert 'phao_cheo' in P
exec(P)
