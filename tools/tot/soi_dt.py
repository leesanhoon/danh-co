import bpy, os, math
from mathutils import Vector
D = os.getcwd(); bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; bpy.ops.import_scene.gltf(filepath=D + '/rig/tot.glb')
rig = next(o for o in s.objects if o.type == 'ARMATURE'); TR = {t.name: t for t in rig.animation_data.nla_tracks}; rig.animation_data.action = None
s.render.engine = 'CYCLES'; s.cycles.samples = 12; s.cycles.use_denoising = True; s.render.resolution_x = s.render.resolution_y = 560
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.7, .72, .75, 1)
l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = 2.5; l.rotation_euler = (.8, .2, -.4); s.collection.objects.link(l)
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(c); s.camera = c; c.data.lens = 82; c.location = (-3.6, -4.2, .9); c.rotation_euler = (Vector((0, -.2, .1)) - c.location).to_track_quat('-Z', 'Y').to_euler()
MS = {q.name.split('.')[0]: q for q in s.objects if q.type == 'MESH'}; print('DO luoi', list(MS))
def V(n):
    e = MS[n].evaluated_get(bpy.context.evaluated_depsgraph_get()); return [e.matrix_world @ v.co for v in e.data.vertices]
for k in TR:
    for t in TR.values(): t.mute = t.name != k
    a, b = TR[k].strips[0].frame_start, TR[k].strips[0].frame_end; R = []
    for f in range(int(a), int(b) + 1, 3):
        s.frame_set(f); g, n, t_ = V('giao'), V('non'), V('tot'); lo = min(g, key=lambda p: (p - g[0]).length); xa = max(g, key=lambda p: (p - g[0]).length); m = max(g, key=lambda p: (p - xa).length)
        u = (xa - m).normalized(); R.append((min(p.z for p in g) + .95, min(((p - m) - u * (p - m).dot(u)).length for p in n[::4]), abs(u.z), min(p.y for p in g)))
    print('DO', k, 'giao cach dat', round(min(r[0] for r in R), 3), 'cach non', round(min(r[1] for r in R), 3), 'do dung', round(min(r[2] for r in R), 2), round(max(r[2] for r in R), 2), 'vuon', round(min(r[3] for r in R), 2))
i = 0
for k, U in (('idle', (.0,)), ('walk', (.25, .75)), ('run', (.3,)), ('attack', (.32, .5, .8)), ('hit', (.4,)), ('jump', (.5,)), ('die', (.35, .65, 1))):
    for t in TR.values(): t.mute = t.name != k
    a, b = TR[k].strips[0].frame_start, TR[k].strips[0].frame_end
    for u in U: s.frame_set(round(a + (b - a) * u)); i += 1; s.render.filepath = f'{D}/dt_{i:02d}.png'; bpy.ops.render.render(write_still=True)

def gan(k, u, vi, n):
    for t in TR.values(): t.mute = t.name != k
    a, b = TR[k].strips[0].frame_start, TR[k].strips[0].frame_end; s.frame_set(round(a + (b - a) * u)); q = V('non'); m = sum(q, Vector()) / len(q)
    c.location = m + Vector(vi); c.rotation_euler = (m - c.location).to_track_quat('-Z', 'Y').to_euler(); s.render.filepath = f'{D}/toc_{n}.png'; bpy.ops.render.render(write_still=True)
gan('idle', 0, (-1.2, 1.6, .5), 1); gan('walk', .25, (1.4, 1.4, .9), 2); gan('idle', 0, (.3, -2, -.5), 3); gan('die', 1, (-1.8, -2.2, 1.6), 4)
