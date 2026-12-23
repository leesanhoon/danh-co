# blender -b --python tools/camp.py : đồ trại lính mint.gg (CC0) -> game/models/canh2/
import bpy, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for src, out, tris, px in [('bedouin-tent', 'leu_den', 6000, 1024), ('a-frame-canvas-tent', 'leu_vai', 4000, 1024), ('burning-campfire', 'lua_trai', 4000, 512), ('campfire-tripod-cooking-pot', 'noi', 3000, 512), ('wooden-military-crate', 'hom', 1500, 512), ('wooden-garden-bridge', 'cau', 4000, 1024), ('bamboo-hut', 'nha_tre', 8000, 1024)]:
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{ROOT}/assets-src/mint/{src}.glb')
    obs = [x for x in bpy.data.objects if x.type == 'MESH']; bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    o = obs[0]; bpy.context.view_layer.objects.active = o
    if len(obs) > 1: bpy.ops.object.join()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT')
    if o.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bpy.ops.object.shade_smooth_by_angle(angle=.9); n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > tris: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n; bpy.ops.object.modifier_apply(modifier='d')
    for im in bpy.data.images:
        if im.size[0] > px: im.scale(px, px)
    f = f'{ROOT}/game/models/canh2/{out}.glb'; bpy.ops.export_scene.gltf(filepath=f, use_selection=True, export_format='GLB', export_image_format='WEBP', export_image_quality=80); print('XONG', out, n, [round(v, 2) for v in o.dimensions], os.path.getsize(f) // 1024, 'KB')
