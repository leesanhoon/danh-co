# blender -b --python tools/hall.py : đồ trang trí đại sảnh cờ vua (mint.gg, CC0), bản đẹp và bản nhẹ
import bpy, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = {'cv_canh': 'winged-guardian-statue', 'cv_quy': 'stone-gargoyle-statue', 'cv_denchum': 'medieval-iron-chandelier', 'cv_duoc': 'wall-torch-sconce', 'cv_nen': 'medieval-candle-holder', 'cv_ngai': 'medieval-throne', 'cv_cua': 'castle-door', 'cv_giap': 'medieval-knight-armor'}
for lite in (False, True):
    out = f"{ROOT}/game/models/canh2{'/nhe' if lite else ''}"; os.makedirs(out, exist_ok=True)
    for n, f in SRC.items():
        bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{ROOT}/assets-src/mint/{f}.glb')
        ms = [o for o in bpy.data.objects if o.type == 'MESH']; tot = sum(len(p.vertices) - 2 for o in ms for p in o.data.polygons); want = 1500 if lite else 9000
        for o in ms:
            if tot > want:
                bpy.context.view_layer.objects.active = o; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = want / tot; bpy.ops.object.modifier_apply(modifier='d')
        px = 256 if lite else 1024
        for im in bpy.data.images:
            if im.size[0] > px: im.scale(px, px)
        pts = [o.matrix_world @ v.co for o in ms for v in o.data.vertices]
        bpy.ops.export_scene.gltf(filepath=f'{out}/{n}.glb', export_format='GLB', export_image_format='WEBP', export_image_quality=80, export_yup=True, export_animations=False)
        print('XONG', n, os.path.getsize(f'{out}/{n}.glb') // 1024, 'KB', [(round(min(p[i] for p in pts), 2), round(max(p[i] for p in pts), 2)) for i in range(3)])
