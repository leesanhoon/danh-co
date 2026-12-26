# blender -b --python tools/rig_people.py -- <ten|all> : gắn xương + chuyển động tác Quaternius sang mẫu mint.gg, xuất game/models/<ten>.glb
import bpy, sys, os, math
from mathutils import Vector, Matrix, Quaternion
LITE = bool(os.environ.get('LITE')); OUT = 'game/models/nhe' if LITE else 'game/models'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UAL = ROOT + '/assets-src/ual/glTF/AnimationLibrary_Godot_Standard.gltf'
# Khớp theo toạ độ Blender: x ngang (phải của nhân vật = x âm), y trước = âm, z cao. weapon: hộp chứa vũ khí cứng theo tay phải.
# Ranh giới áo choàng / thân của võ tướng: y nhỏ nhất của áo choàng theo độ cao (hàng) và |x| (cột), đo từ các lớp vải của mẫu gốc
AC_Z = (.35, .25, .15, .05, -.05, -.15, -.25, -.35, -.45); AC_X = (0, .08, .14, .18, .22, .26, .30)
AC = ((.155,.150,.158,.110,.150,.122,.200), (.120,.118,.100,.090,.070,.100,.120), (.127,.116,.100,.080,.060,.060,.050), (.143,.127,.130,.107,.055,.050,.060), (.160,.140,.133,.114,.080,.070,.060),
      (.125,.165,.165,.168,.124,.070,.060), (.060,.076,.106,.170,.133,.091,.060), (.060,.086,.112,.126,.118,.075,.060), (.110,.110,.120,.122,.112,.100,.060))
def ao_choang(v):
    if not -.6 < v.z < .44: return False
    def o(A, t):
        if (t - A[0]) * (A[-1] - A[0]) <= 0: return 0, 0
        for i in range(len(A) - 1):
            if (t - A[i]) * (t - A[i + 1]) <= 0: return i, (t - A[i]) / (A[i + 1] - A[i])
        return len(A) - 2, 1
    i, a = o(AC_Z, v.z); j, b = o(AC_X, abs(v.x))
    return v.y > (AC[i][j] * (1 - b) + AC[i][j + 1] * b) * (1 - a) + (AC[i + 1][j] * (1 - b) + AC[i + 1][j + 1] * b) * a
CFG = {
 'linh': dict(src='ancient-chinese-warrior', tris=9000, hold=True,
   hips=(0,.02,.0), chest=(0,.03,.30), neck=(0,.02,.52), head=(0,.0,.60), top=(0,.0,.88),
   shR=(-.20,.03,.43), elR=(-.29,.0,.20), haR=(-.33,-.17,.13), shL=(.20,.03,.43), elL=(.31,.03,.16), haL=(.34,-.05,-.12),
   hipR=(-.12,.03,-.08), knR=(-.16,.02,-.48), anR=(-.19,.05,-.84), hipL=(.12,.03,-.08), knL=(.17,.02,-.48), anL=(.20,.05,-.84),
   weapon=lambda v: v.x < -.315 and (v.z > .19 or v.z < .07),
   belt=lambda v: v.x > .26 and v.z < .22 and (v.y < -.15 or v.y > .10)),
 'vua': dict(src='chinese-emperor', tris=9000, hold=False,
   hips=(0,.0,.0), chest=(0,.0,.28), neck=(0,.02,.52), head=(0,.02,.60), top=(0,.0,.93),
   shR=(-.20,.03,.46), elR=(-.36,.0,.20), haR=(-.48,-.08,-.10), shL=(.20,.03,.46), elL=(.36,.0,.20), haL=(.48,-.08,-.10),
   hipR=(-.11,.02,-.08), knR=(-.13,.0,-.48), anR=(-.145,.04,-.84), hipL=(.11,.02,-.08), knL=(.13,.0,-.48), anL=(.145,.04,-.84),
   weapon=None),
 'si': dict(src='anime-wuxia-swordsman', tris=9000, hold=False,
   hips=(0,.0,.02), chest=(0,.0,.32), neck=(0,.02,.59), head=(0,.0,.67), top=(0,.0,.92),
   shR=(-.175,.01,.51), elR=(-.30,.01,.23), haR=(-.40,-.05,-.0), shL=(.175,.01,.51), elL=(.30,.01,.23), haL=(.40,-.05,-.0),
   hipR=(-.10,.02,-.04), knR=(-.15,.0,-.44), anR=(-.19,.04,-.83), hipL=(.10,.02,-.04), knL=(.15,.0,-.44), anL=(.19,.04,-.83),
   weapon=None, belt=lambda v: v.x > .33 and v.z < -.14),
 # Võ tướng 3DLabTools (cấm đăng lại file gốc): nguồn và bản xuất nằm trong thư mục rieng, không commit. cape: áo choàng có xương riêng
 'tuong': dict(src='vo_tuong', rieng=True, keep=42000, scale=1.9, hold=False,
   hips=(0,.0,.0), chest=(0,.0,.26), neck=(0,.01,.55), head=(0,-.01,.62), top=(0,.0,.90),
   shR=(-.225,.02,.43), elR=(-.36,-.01,.19), haR=(-.446,-.115,.0), shL=(.225,.02,.43), elL=(.36,-.01,.19), haL=(.446,-.115,.0),
   hipR=(-.105,.0,-.06), knR=(-.155,-.015,-.49), anR=(-.18,.01,-.83), hipL=(.105,.0,-.06), knL=(.155,-.015,-.49), anL=(.18,.01,-.83),
   weapon=None, cape=lambda v: ao_choang(v)),
 # Lính bộ (quân Tốt) từ mẫu nông dân 3DLabTools (cấm đăng lại file gốc), nguồn và bản xuất nằm trong thư mục rieng, không commit
 'linh_viet': dict(src='nong_dan', rieng=True, keep=42000, scale=1.9, hold=False,
   hips=(0,.02,.0), chest=(0,.03,.26), neck=(0,.03,.53), head=(0,.02,.60), top=(0,.02,.88),
   shR=(-.215,.04,.44), elR=(-.365,.05,.20), haR=(-.455,-.05,.05), shL=(.215,.04,.44), elL=(.365,.05,.20), haL=(.455,-.05,.05),
   hipR=(-.11,.03,-.08), knR=(-.14,.03,-.46), anR=(-.165,.09,-.82), hipL=(.11,.03,-.08), knL=(.14,.03,-.46), anL=(.165,.09,-.82),
   weapon=None, cuff=.066,
   belt=lambda v: -.22 < v.x < -.03 and v.y < -.125 and -.55 < v.z < .06),
 # Quân Sĩ từ mẫu võ sư 3DLabTools (cấm đăng lại file gốc), nguồn và bản xuất nằm trong thư mục rieng, không commit
 'si_viet': dict(src='vo_su', rieng=True, keep=42000, scale=1.9, hold=False,
   hips=(0,.0,.0), chest=(0,.01,.28), neck=(0,.04,.54), head=(0,.02,.62), top=(0,.02,.88),
   shR=(-.205,.045,.45), elR=(-.325,.035,.21), haR=(-.408,-.09,.035), shL=(.205,.045,.45), elL=(.325,.035,.21), haL=(.408,-.09,.035),
   hipR=(-.11,.0,-.08), knR=(-.144,.034,-.50), anR=(-.162,.074,-.82), hipL=(.11,.0,-.08), knL=(.144,.034,-.50), anL=(.162,.074,-.82),
   weapon=None, cuff=.050, cuff_t=.62,
   ranh=lambda z: .176 if z > .40 else .176 + (.40 - z) / .15 * .049 if z > .25 else .225 + (.25 - z) / .20 * .105 if z > .05 else .33,
   belt=lambda v: -.16 < v.x < .0 and v.y < -.15 and -.42 < v.z < .16,
   vat=lambda v: -.43 < v.z < .02 and abs(v.x) < .33 and (v.z > -.20 or math.hypot((abs(v.x) - .125) / .115, (v.y - .015) / .125) > 1)),
 # Quân Tướng từ mẫu chiến binh 3DLabTools (cấm đăng lại file gốc), nguồn và bản xuất nằm trong thư mục rieng, không commit
 'tuong_viet': dict(src='chien_binh', rieng=True, keep=48000, scale=1.9, hold=False,
   hips=(0,-.02,.0), chest=(0,-.02,.28), neck=(0,.03,.53), head=(0,.02,.60), top=(0,.03,.86),
   shR=(-.215,.01,.45), elR=(-.40,-.035,.275), haR=(-.525,-.135,.135), shL=(.215,.03,.45), elL=(.40,.043,.28), haL=(.545,-.028,.135),
   hipR=(-.11,-.02,-.08), knR=(-.18,-.015,-.49), anR=(-.235,.0,-.82), hipL=(.11,-.02,-.08), knL=(.18,-.005,-.49), anL=(.235,.03,-.82),
   weapon=None,
   ranh=lambda z: .20 if z > .31 else .20 + (.31 - z) / .25 * .23 if z > .06 else .43,
   vat=lambda v: -.55 < v.z < .02 and abs(v.x) < .36 and (v.z > -.20 or math.hypot((abs(v.x) - .15) / .10, v.y / .12) > 1)),
 # ---- Cờ vua: tượng đá. cut: bỏ đế tròn dưới độ cao này; mirror: lật gương để vũ khí nằm tay phải
 'cv_tot': dict(src='medieval-town-guard', hold=True, cut=-.868, feet=(-.80, ((-.18,-.03),(.18,-.03)), .19),
   hips=(0,.03,-.03), chest=(0,.03,.28), neck=(0,.02,.50), head=(0,.0,.57), top=(0,.0,.84),
   shR=(-.20,.03,.43), elR=(-.27,.0,.22), haR=(-.33,-.36,.27), shL=(.20,.03,.43), elL=(.28,.03,.16), haL=(.34,.01,-.06),
   hipR=(-.11,.03,-.10), knR=(-.15,.02,-.48), anR=(-.17,.05,-.80), hipL=(.11,.03,-.10), knL=(.15,.02,-.48), anL=(.17,.05,-.80),
   weapon=lambda v: v.x < -.27 and v.y < -.23 and v.z > -.80),
 'cv_xe': dict(src='stone-golem', hold=False,
   hips=(0,.02,.0), chest=(0,.02,.32), neck=(0,-.08,.56), head=(0,-.18,.62), top=(0,-.22,.90),
   shR=(-.48,.05,.56), elR=(-.62,.05,.24), haR=(-.74,.0,-.20), shL=(.48,.05,.56), elL=(.62,.05,.24), haL=(.74,.0,-.20),
   hipR=(-.20,.02,-.10), knR=(-.27,.0,-.46), anR=(-.32,.03,-.76), hipL=(.20,.02,-.10), knL=(.27,.0,-.46), anL=(.32,.03,-.76),
   weapon=None),
 'cv_tuong': dict(src='old-wizard-with-staff', hold=True, cut=-.848, feet=(-.77, ((0,0),(-.14,0),(.14,0),(0,.12),(0,-.12)), .2), mirror=True,
   hips=(0,.03,.0), chest=(0,.03,.26), neck=(0,.0,.48), head=(0,-.02,.56), top=(0,.05,.93),
   shR=(-.19,.03,.42), elR=(-.29,-.03,.20), haR=(-.33,-.31,.28), shL=(.19,.03,.42), elL=(.29,.03,.14), haL=(.33,-.06,-.12),
   hipR=(-.10,.02,-.08), knR=(-.12,.0,-.46), anR=(-.13,.03,-.80), hipL=(.10,.02,-.08), knL=(.12,.0,-.46), anL=(.13,.03,-.80),
   weapon=lambda v: v.x < -.24 and v.y < -.215 and (v.z > -.1 or v.x < -.285 and v.y < -.265),
   belt=lambda v: v.z < -.02 and not (v.x > .24 and v.z > -.24 and v.y < .06)),
 'cv_hau': dict(src='medieval-queen-character', hold=True,
   hips=(0,-.20,.0), chest=(0,-.20,.30), neck=(0,-.20,.56), head=(0,-.20,.64), top=(0,-.18,.94),
   shR=(-.17,-.18,.50), elR=(-.29,-.24,.26), haR=(-.43,-.55,.29), shL=(.17,-.18,.50), elL=(.29,-.18,.20), haL=(.35,-.25,-.03),
   hipR=(-.10,-.20,-.08), knR=(-.12,-.22,-.46), anR=(-.13,-.20,-.84), hipL=(.10,-.20,-.08), knL=(.12,-.22,-.46), anL=(.13,-.20,-.84),
   weapon=lambda v: v.x < -.29 and v.y < -.33 and v.z > -.46,
   belt=lambda v: (v.z < 0 or v.y > .02 and v.z < .1) and not (v.x > .27 and v.y < -.10 and v.z > -.16)),
 'cv_vua': dict(src='medieval-king-character', hold=True,
   hips=(0,.0,.0), chest=(0,.0,.28), neck=(0,.0,.52), head=(0,-.03,.60), top=(0,.0,.94),
   shR=(-.24,.03,.44), elR=(-.33,-.02,.22), haR=(-.40,-.30,.28), shL=(.24,.03,.44), elL=(.38,.03,.22), haL=(.42,.0,-.06),
   hipR=(-.11,.02,-.08), knR=(-.14,.0,-.48), anR=(-.16,.04,-.84), hipL=(.11,.02,-.08), knL=(.14,.0,-.48), anL=(.16,.04,-.84),
   weapon=lambda v: v.x < -.29 and v.y < -.24),
}
BONES = [('hips','hips','chest',None),('chest','chest','neck','hips'),('neck','neck','head','chest'),('head','head','top','neck')]
for s in 'RL': BONES += [('arm'+s,'sh'+s,'el'+s,'chest'),('fore'+s,'el'+s,'ha'+s,'arm'+s),('hand'+s,'ha'+s,None,'fore'+s),
                         ('thigh'+s,'hip'+s,'kn'+s,'hips'),('shin'+s,'kn'+s,'an'+s,'thigh'+s),('foot'+s,'an'+s,None,'shin'+s)]
MAP = {'hips':'DEF-hips','chest':'DEF-spine.003','neck':'DEF-neck','head':'DEF-head'}
for s in 'RL': MAP.update({'arm'+s:'DEF-upper_arm.'+s,'fore'+s:'DEF-forearm.'+s,'hand'+s:'DEF-hand.'+s,'thigh'+s:'DEF-thigh.'+s,'shin'+s:'DEF-shin.'+s,'foot'+s:'DEF-foot.'+s})
CLIPS = [('idle','Idle_Loop',15),('walk','Walk_Loop',24),('run','Jog_Fwd_Loop',24),('attack','Sword_Attack',24),('hit','Hit_Chest',24),('die','Death01',24),('sit','Sitting_Idle_Loop',15),
         ('guard','Sword_Idle',15),('hit2','Hit_Head',24),('jump','Jump_Start',24),('roll','Roll',24)]

def seg(p, a, b):
    d = b - a; t = max(0, min(1, (p - a).dot(d) / d.length_squared)); return (p - a - d * t).length

def build(name):
    c = CFG[name]; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=UAL)
    src = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
    for o in list(bpy.data.objects):
        if o.type == 'MESH': bpy.data.objects.remove(o)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.environ['RIENG'] + f"/{c['src']}.glb" if c.get('rieng') else f"{ROOT}/assets-src/mint/{c['src']}.glb")
    ob = [o for o in set(bpy.data.objects) - before if o.type == 'MESH'][0]
    ob.parent = None if not ob.parent else ob.parent
    mw = ob.matrix_world.copy(); ob.parent = None; ob.matrix_world = mw
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if c.get('scale'):
        for v in ob.data.vertices: v.co = v.co * c['scale'] - Vector((0, 0, .95))
    if c.get('mirror'):
        for v in ob.data.vertices: v.co.x *= -1
        ob.data.flip_normals()
    # Hàn các đỉnh trùng ở đường nối UV, nếu không áo giáp rách khi cử động
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT')
    if c.get('cut'):
        import bmesh
        bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, c['cut']), plane_no=(0, 0, 1), clear_inner=True)
        if c.get('feet'): # mảnh đế còn sót quanh bàn chân
            bad = [v for v in bm.verts if v.co.z < c['feet'][0] and min(math.hypot(v.co.x - x, v.co.y - y) for x, y in c['feet'][1]) > c['feet'][2]]
            bmesh.ops.delete(bm, geom=bad, context='VERTS')
        bm.to_mesh(ob.data); bm.free()
    if ob.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bpy.ops.object.shade_smooth()
    n = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    want = 2600 if LITE else c.get('keep', 15000)
    if n > want:
        m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = want / n; bpy.ops.object.modifier_apply(modifier='d')
    if c.get('cape'):
        # mẫu gốc dính áo choàng với vạt giáp sau: bỏ các mặt bắc cầu dưới thắt lưng để hai lớp cử động riêng
        import bmesh
        bm = bmesh.new(); bm.from_mesh(ob.data); la = {v: bool(c['cape'](v.co)) for v in bm.verts}
        cau = [f for f in bm.faces if len({la[v] for v in f.verts}) > 1 and min(v.co.z for v in f.verts) < .16]
        print('CAT CAU', len(cau), '/', len(bm.faces)); bmesh.ops.delete(bm, geom=cau, context='FACES')
        seen = set(); bo = []
        for v in bm.verts: # mảnh vụn rời ra sau khi cắt
            if v in seen: continue
            st = [v]; seen.add(v); C = []
            while st:
                x = st.pop(); C.append(x)
                for e in x.link_edges:
                    y = e.other_vert(x)
                    if y not in seen: seen.add(y); st.append(y)
            if len(C) < 60: bo += C
        print('BO VUN', len(bo)); bmesh.ops.delete(bm, geom=bo, context='VERTS')
        # vá kín các lỗ trên áo choàng do vết cắt để lại; mặt vá lấy màu của một đỉnh kề
        uvl = bm.loops.layers.uv.active; ky = lambda v: tuple(round(x, 5) for x in v.co); dem = {}
        for f in bm.faces:
            q = [ky(v) for v in f.verts]
            for x, y in zip(q, q[1:] + q[:1]):
                if x != y: dem[frozenset((x, y))] = dem.get(frozenset((x, y)), 0) + 1
        mau = {ky(v): v.link_loops[0][uvl].uv.copy() for v in bm.verts if v.link_loops and c['cape'](v.co)}
        ho = [tuple(e) for e, n in dem.items() if n == 1 and all(x in mau for x in e)]; ke = {}
        for x, y in ho: ke.setdefault(x, set()).add(y); ke.setdefault(y, set()).add(x)
        xong = set(); va = 0
        for s0 in list(ke):
            if s0 in xong: continue
            st = [s0]; xong.add(s0); C = []
            while st:
                x = st.pop(); C.append(x)
                for y in ke[x]:
                    if y not in xong: xong.add(y); st.append(y)
            if len(C) < 3: continue
            nv = {x: bm.verts.new(x) for x in C}; ne = [bm.edges.new((nv[x], nv[y])) for x, y in ho if x in nv]
            r = bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=ne, normal=(0, 1, 0))
            for f in [g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)]:
                va += 1; f.smooth = True; u = mau[ky(f.verts[0])]
                for l in f.loops: l[uvl].uv = u
        # khe hẹp còn sót: đi theo từng vòng cạnh hở rồi lấp hình quạt
        for lan in range(4):
            dem = {}
            for f in bm.faces:
                q = [ky(v) for v in f.verts]
                for x, y in zip(q, q[1:] + q[:1]):
                    if x != y: dem[frozenset((x, y))] = dem.get(frozenset((x, y)), 0) + 1
            con = {e for e, n in dem.items() if n == 1 and all(x in mau for x in e)}; ke = {}
            for e in con:
                x, y = tuple(e); ke.setdefault(x, set()).add(y); ke.setdefault(y, set()).add(x)
            if not con: break
            while con:
                x0, x = tuple(next(iter(con))); con.discard(frozenset((x0, x))); D = [x0, x]
                while D[-1] != x0:
                    y = next((y for y in ke[D[-1]] if frozenset((D[-1], y)) in con), None)
                    if y is None: break
                    con.discard(frozenset((D[-1], y))); D.append(y)
                    if y in D[:-1]: D = D[D.index(y):]; break
                if D[0] != D[-1] or len(D) < 4: continue
                D = D[:-1]
                for i in range(1, len(D) - 1):
                    f = bm.faces.new([bm.verts.new(x) for x in (D[0], D[i], D[i + 1])]); va += 1; f.smooth = True
                    for l in f.loops: l[uvl].uv = mau[D[0]]
        print('VA LO', len(ho), 'canh ho,', va, 'mat va'); bm.to_mesh(ob.data); bm.free()
    J = {k: Vector(v) for k, v in c.items() if isinstance(v, tuple) and k != 'feet'}
    ad = bpy.data.armatures.new(name); rig = bpy.data.objects.new(name, ad); sc.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT'); segs = {}
    for b, h, t, par in BONES:
        e = ad.edit_bones.new(b); e.head = J[h]
        e.tail = J[t] if t else J[h] + (Vector((0, -.13, -.06)) if b.startswith('foot') else (J[h] - J['el' + b[-1]]).normalized() * .09)
        if par: e.parent = ad.edit_bones[par]
        segs[b] = (e.head.copy(), e.tail.copy())
    RB = list(segs)
    if c.get('cape'):
        for b, h, t, par in (('capeU', (0, .15, .42), (0, .22, -.02), 'chest'), ('capeL', (0, .22, -.02), (0, .27, -.5), 'capeU')):
            e = ad.edit_bones.new(b); e.head = h; e.tail = t; e.parent = ad.edit_bones[par]
    bpy.ops.object.mode_set(mode='OBJECT')
    # Trọng số theo khoảng cách tới xương, có luật bên trái/phải và trên/dưới để không kéo nhầm
    vg = {b: ob.vertex_groups.new(name=b) for b in RB + (['capeU', 'capeL'] if c.get('cape') else [])}; W = []
    for v in ob.data.vertices:
        p = v.co; w = {}
        if c['weapon'] and c['weapon'](p): W.append({'handR': 1.0}); continue
        if c.get('belt') and c['belt'](p): W.append({'hips': 1.0}); continue
        if c.get('cuff') and abs(p.x) > (max(.225, c['ranh'](p.z)) if c.get('ranh') else .25): # gấu tay áo xắn: đi liền với cánh tay trên, không chia cho cẳng tay
            k = 'R' if p.x < 0 else 'L'; e, h = J['el' + k], J['ha' + k]; t = (p - e).dot(h - e) / (h - e).length_squared
            if -.1 < t < c.get('cuff_t', .5) and (p - e - (h - e) * t).length > c['cuff']: W.append({'arm' + k: 1.0}); continue
        if c.get('cape') and c['cape'](p):
            u = max(0, min(1, (.46 - p.z) / .2)); l = max(0, min(1, (.10 - p.z) / .24)); W.append({'chest': 1 - u + 1e-6, 'capeU': u * (1 - l) + 1e-6, 'capeL': u * l + 1e-6}); continue
        for b, (a, t) in segs.items():
            s = b[-1] if b[-1] in 'RL' and b != 'head' else None; d = seg(p, a, t)
            mid = J['hips'].x
            if s and (p.x - mid) * (-1 if s == 'R' else 1) < -.03: continue
            if b.startswith(('arm', 'fore', 'hand')):
                # chỉ nhận đỉnh nằm ngoài đường nối vai - hông
                lim = abs(J['sh' + s].x - mid) * (.86 if p.z > J['el' + s].z else 1.12)
                if c.get('ranh'): lim = c['ranh'](p.z)
                if abs(p.x - mid) < lim: continue
                d *= .8
            if b.startswith(('thigh', 'shin', 'foot')) and p.z > J['hip' + s].z + .06: continue
            if b in ('hips', 'chest'): d *= .62
            if b == 'hips' and p.z < J['knR'].z + .08: continue
            w[b] = 1 / max(d, .012) ** 5
        if c.get('vat') and c['vat'](p):
            k = 'R' if p.x < 0 else 'L'; u = max(0, min(1, (-.04 - p.z) / .36)) * .55; m = max(0, min(1, .5 + abs(p.x) / .12)); o = 'L' if k == 'R' else 'R'
            w = {'hips': 1 - u + 1e-6, 'thigh' + k: u * m + 1e-6, 'thigh' + o: u * (1 - m) + 1e-6}
        if not w: w = {'hips': 1}
        W.append(w)
    # làm mượt qua cạnh
    nb = [[] for _ in W]
    for e in ob.data.edges: a, b = e.vertices; nb[a].append(b); nb[b].append(a)
    def norm(w):
        t = sorted(w.items(), key=lambda x: -x[1])[:4]; s = sum(x for _, x in t); return {k: x / s for k, x in t if x / s > .01}
    W = [norm(w) for w in W]; rigid = [bool((c['weapon'] and c['weapon'](v.co)) or (c.get('belt') and c['belt'](v.co))) for v in ob.data.vertices]
    for _ in range(5):
        N = []
        for i, w in enumerate(W):
            if rigid[i] or not nb[i]: N.append(w); continue
            a = {k: x * .5 for k, x in w.items()}
            for j in nb[i]:
                for k, x in W[j].items(): a[k] = a.get(k, 0) + .5 * x / len(nb[i])
            N.append(norm(a))
        W = N
    for i, w in enumerate(W):
        for k, x in w.items(): vg[k].add([i], x, 'REPLACE')
    ob.parent = rig; ob.modifiers.new('rig', 'ARMATURE').object = rig; ob.name = name + '_mesh'
    # Chuyển động tác: quay theo hệ thế giới, bù chênh lệch tư thế nghỉ
    sm = src.matrix_world.to_3x3().normalized()
    rs = {b: (sm @ src.data.bones[MAP[b]].matrix_local.to_3x3()).normalized() for b in segs}
    rt = {b: ad.bones[b].matrix_local.copy() for b in segs}
    sd = {}
    for b in segs:
        kid = {'hips': 'chest', 'chest': 'neck', 'neck': 'head'}.get(b) or {'arm': 'fore', 'fore': 'hand', 'thigh': 'shin', 'shin': 'foot'}.get(b[:-1], '') + b[-1]
        if kid in MAP: sd[b] = ((src.matrix_world @ src.data.bones[MAP[kid]].head_local) - (src.matrix_world @ src.data.bones[MAP[b]].head_local)).normalized()
    A = {}
    for b in segs:
        if b in sd and not b.startswith(('hips', 'chest', 'neck')): A[b] = (rt[b].to_3x3() @ Vector((0, 1, 0))).rotation_difference(sd[b]).to_matrix()
        elif b.startswith('hand'): A[b] = A['fore' + b[-1]]
        else: A[b] = Matrix.Identity(3)
    hipS = (src.matrix_world @ src.data.bones['DEF-hips'].head_local); k = (J['hips'].z + .95) / hipS.z
    rig.animation_data_create(); src.animation_data_create()
    for tr in list(src.animation_data.nla_tracks): src.animation_data.nla_tracks.remove(tr)
    acts = {a.name.split('.')[0] if a.name not in [c[1] for c in CLIPS] else a.name: a for a in bpy.data.actions}
    for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'
    for clip, sname, fps in CLIPS:
        a = bpy.data.actions.get(sname) or next(x for x in bpy.data.actions if x.name.startswith(sname))
        src.animation_data.action = a
        if hasattr(src.animation_data, 'action_slot') and a.slots: src.animation_data.action_slot = a.slots[0]
        f0, f1 = a.frame_range; dur = (f1 - f0) / sc.render.fps; cnt = max(2, round(dur * fps)); act = bpy.data.actions.new(clip); rig.animation_data.action = act
        for i in range(cnt + 1):
            f = f0 + (f1 - f0) * i / cnt; sc.frame_set(int(f), subframe=f - int(f)); G = {}
            for b, _, _, par in BONES:
                R = (sm @ src.pose.bones[MAP[b]].matrix.to_3x3()).normalized() @ rs[b].inverted() @ A[b] @ rt[b].to_3x3()
                base = G[par] @ rt[par].inverted() @ rt[b] if par else rt[b]
                # lính cầm giáo: tay phải giữ nguyên thế cầm khi đứng/đi; đi đứng bớt vung
                if c['hold'] and b in ('armR', 'foreR', 'handR') and clip in ('idle', 'walk', 'run', 'hit', 'sit', 'jump', 'hit2'): R = base.to_3x3()
                loc = base.translation.copy()
                if not par: loc += ((src.matrix_world @ src.pose.bones['DEF-hips'].head) - hipS) * k
                G[b] = Matrix.Translation(loc) @ R.normalized().to_4x4()
                pb = rig.pose.bones[b]; q = (base.inverted() @ G[b]); r = q.to_quaternion()
                if i and r.dot(pb.rotation_quaternion) < 0: r.negate()
                pb.rotation_quaternion = r; T = i * sc.render.fps / fps
                pb.keyframe_insert('rotation_quaternion', frame=T)
                if not par: pb.location = q.translation; pb.keyframe_insert('location', frame=T)
        tr = rig.animation_data.nla_tracks.new(); tr.name = clip; s = tr.strips.new(clip, 0, act); s.name = clip
        if hasattr(s, 'action_slot') and act.slots: s.action_slot = act.slots[0]
        rig.animation_data.action = None
    bpy.data.objects.remove(src)
    for a in list(bpy.data.actions):
        if a.name not in [x[0] for x in CLIPS]: bpy.data.actions.remove(a)
    for im in bpy.data.images:
        if im.size[0] > (512 if LITE else 2048): im.scale(*[512 if LITE else 2048] * 2)
    bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True); ob.select_set(True)
    out = os.environ.get('RA') or f'{ROOT}/game/models/rieng' if c.get('rieng') else f'{ROOT}/{OUT}'; os.makedirs(out, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb', use_selection=True, export_format='GLB', export_animation_mode='NLA_TRACKS',
        export_image_format='WEBP', export_image_quality=82, export_force_sampling=False, export_optimize_animation_size=True, export_yup=True)
    print('XONG', name, os.path.getsize(f'{out}/{name}.glb') // 1024, 'KB')
w = sys.argv[sys.argv.index('--') + 1:]
for n in (CFG if w == ['all'] else w): build(n)
