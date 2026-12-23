# blender -b --python tools/lite_scene.py : bản nhẹ của cảnh nền cho điện thoại -> game/models/canh2/nhe/ (giảm lưới, ảnh 512)
import bpy, re, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = R + '/game/models/canh2/'; os.makedirs(D + 'nhe', exist_ok=True)
names = re.findall(r"'([^']+)'", re.search(r"E\.models = \[(.*?)\]", open(R + '/game/env.js').read()).group(1))
for n in names:
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=D + n + '.glb'); a = b = 0
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and len(o.data.materials) > 1]: # thân và lá chung lưới: tách ra để không giảm nhầm lá
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        t = sum(len(p.vertices) - 2 for p in o.data.polygons); a += t; m = o.data.materials[0].name if o.data.materials else ''
        goal = t if m.startswith('la') or re.search('fern|periwinkle|shrub', n) else 700 if m.startswith('vo') else 2500 if re.search('cliff|mountain', n) else 700 if 'rock' in n else 1500
        if t > goal:
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
            bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-4); bpy.ops.object.mode_set(mode='OBJECT')
            if o.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
            bpy.ops.object.shade_smooth(); q = sum(len(p.vertices) - 2 for p in o.data.polygons); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, goal / q); bpy.ops.object.modifier_apply(modifier='d')
        b += sum(len(p.vertices) - 2 for p in o.data.polygons)
    for im in bpy.data.images:
        if max(im.size) > 512: im.scale(512, 512)
    bpy.ops.export_scene.gltf(filepath=D + 'nhe/' + n + '.glb', export_format='GLB', export_image_format='WEBP', export_image_quality=80, export_yup=True, export_animations=False)
    print('XONG', n, a, '->', b, os.path.getsize(D + 'nhe/' + n + '.glb') // 1024, 'KB')
