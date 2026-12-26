# Kiếm Hán: "Chinese Sword - Han Jian" của Zufa (Sketchfab, CC BY). Lấy riêng thanh kiếm trần, dựng đứng, gốc toạ độ ở giữa chuôi.
import bpy, sys
from mathutils import Matrix
vao, ra = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=vao)
o = bpy.data.objects['Sword_Sword_0']; W = o.matrix_world.copy(); o.parent = None; s = .0066
o.data.transform(Matrix(((s, 0, 0, 8.4 * s), (0, 0, -s, 0), (0, s, 0, 69 * s), (0, 0, 0, 1))) @ W); o.matrix_world = Matrix(); o.name = 'kiem'
for x in list(bpy.data.objects):
    if x is not o: bpy.data.objects.remove(x)
v = [p.co for p in o.data.vertices]; print('KIEM', [round(min(p[i] for p in v), 3) for i in range(3)], [round(max(p[i] for p in v), 3) for i in range(3)])
bpy.ops.export_scene.gltf(filepath=ra, export_format='GLB', export_image_format='WEBP', export_image_quality=88, export_animations=False)
