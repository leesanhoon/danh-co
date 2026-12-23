# blender -b --python tools/scenery.py : giảm lưới mẫu cảnh nền mint.gg, xuất game/models/canh/
import bpy,os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for src,out,tris,px in [('nomad-yurt-tent','leu',5000,1024),('low-poly-wooden-watchtower','choi',7000,1024),('japanese-black-pine-tree','thong',7000,1024),('medieval-banner-flag','co',3500,1024),
    ('forbidden-city-gate','cong',12000,1024),('chinese-pagoda','thap',9000,1024),('chinese-garden-pavilion','dinh',10000,1024),('taiko-drum','trong',6000,1024),('great-wall-section','thanh',8000,1024)]:
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=f'{ROOT}/assets-src/mint/{src}.glb')
    o=[x for x in bpy.data.objects if x.type=='MESH'][0];bpy.context.view_layer.objects.active=o;o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=1e-5);bpy.ops.object.mode_set(mode='OBJECT')
    if o.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bpy.ops.object.shade_smooth_by_angle(angle=.9)
    n=sum(len(p.vertices)-2 for p in o.data.polygons);m=o.modifiers.new('d','DECIMATE');m.ratio=tris/n;bpy.ops.object.modifier_apply(modifier='d')
    for im in bpy.data.images:
        if im.size[0]>px: im.scale(px,px)
    f=f'{ROOT}/game/models/canh2/{out}.glb';bpy.ops.export_scene.gltf(filepath=f,use_selection=True,export_format='GLB',export_image_format='WEBP',export_image_quality=80);print('XONG',out,os.path.getsize(f)//1024,'KB')
