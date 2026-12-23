# blender -b --python tools/scenery_ph.py -- [ten ...] : rút gọn mẫu Poly Haven (CC0) cho cảnh nền, mỗi vật thể con thành một GLB
import bpy, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = ROOT + '/game/models/canh2'; os.makedirs(OUT, exist_ok=True)
CFG = {'rock_moss_set_01': (2500, 1024), 'rock_face_01': (6000, 1024), 'rock_face_02': (6000, 1024),
       'namaqualand_cliff_02': (14000, 1024), 'mountainside': (14000, 1024), 'fern_02': (0, 512), 'shrub_03': (0, 512), 'periwinkle_plant': (6000, 512)}
a = sys.argv; want = a[a.index('--') + 1:] if '--' in a else list(CFG)
for n in want:
    tris, px = CFG[n]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{ROOT}/assets-src/ph/mod/{n}/{n}.gltf')
    obs = [o for o in bpy.data.objects if o.type == 'MESH']
    for im in bpy.data.images:
        if im.size[0] > px: im.scale(px, px)
    for i, o in enumerate(sorted(obs, key=lambda o: o.name)):
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw; bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        t0 = sum(len(p.vertices) - 2 for p in o.data.polygons)
        if tris and t0 > tris:
            # Hàn đỉnh trùng ở đường nối vân, nếu không giảm lưới xong bị thủng lỗ
            bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-4); bpy.ops.object.mode_set(mode='OBJECT')
            if o.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
            bpy.ops.object.shade_smooth()
            m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / t0; bpy.ops.object.modifier_apply(modifier='d')
        c = [v.co for v in o.data.vertices]; lo = [min(v[k] for v in c) for k in range(3)]; hi = [max(v[k] for v in c) for k in range(3)]
        mid = ((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2])
        for v in o.data.vertices: v.co = [v.co[k] - mid[k] for k in range(3)]
        o.location = (0, 0, 0); f = f'{OUT}/{n}_{i}.glb'
        bpy.ops.export_scene.gltf(filepath=f, use_selection=True, export_format='GLB', export_image_format='WEBP', export_image_quality=80, export_animations=False)
        print('XONG', n, i, 'tri', t0, '->', sum(len(p.vertices) - 2 for p in o.data.polygons), 'cỡ', [round(hi[k] - lo[k], 2) for k in range(3)], os.path.getsize(f) // 1024, 'KB', [m.name for m in o.data.materials], [m.blend_method for m in o.data.materials])
