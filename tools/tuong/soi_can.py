# soi can mat (theo truc mat that) va tay cam kiem trong nhieu dong tac
import bpy,sys,math
from mathutils import Vector,Matrix
src,out,tag=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); s=bpy.context.scene
rig=next(o for o in bpy.data.objects if o.type=='ARMATURE'); B=rig.pose.bones
for o in bpy.data.objects:
    if o.type=='MESH': print('LUOI',o.name,len(o.data.vertices),len(o.data.polygons),[m.name for m in o.data.materials],'nhom',[g.name for g in o.vertex_groups][:3])
    if o.type=='MESH' and not o.vertex_groups: o.hide_render=True
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.6,.65,.7,1); w.node_tree.nodes['Background'].inputs[1].default_value=.8
l=bpy.data.objects.new('l',bpy.data.lights.new('l','SUN')); l.data.energy=2.5; l.rotation_euler=(math.radians(50),0,math.radians(-30)); s.collection.objects.link(l)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); cam.data.type='ORTHO'; s.collection.objects.link(cam); s.camera=cam
s.render.engine='CYCLES'; s.cycles.samples=20; s.cycles.use_denoising=False; s.render.resolution_x=s.render.resolution_y=480
T=Matrix.Translation; TRUC=T((.0133,-.112,.640))@Matrix.Rotation(math.radians(6),4,'Z')
A={a.name.split('_')[0]:a for a in bpy.data.actions}
for t in rig.animation_data.nla_tracks: t.mute=True
def chup(t,d,k,f): d=d.normalized(); cam.location=t+d*4; cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); cam.data.ortho_scale=k; s.render.filepath=f'{out}/{f}.png'; bpy.ops.render.render(write_still=True)
i=0
for n,f in (('idle',0),('run',.3),('attack',.30),('attack',.55)):
    a=A[n]; rig.animation_data.action=a
    if a.slots: rig.animation_data.action_slot=a.slots[0]
    lo,hi=a.frame_range; s.frame_set(int(lo+(hi-lo)*f)); bpy.context.view_layer.update()
    M=rig.matrix_world@B['head'].matrix@B['head'].bone.matrix_local.inverted()@TRUC; R=M.to_3x3()
    for g in ((0,-40,40) if n=='idle' else (0,)):
        chup(M@Vector((0,.03,.02)),R@Matrix.Rotation(math.radians(g),3,'Z')@Vector((0,-1,0)),.42,f'cm_{tag}{i:02d}_{n}{int(f*100)}_mat{g}'); i+=1
    p=rig.matrix_world@B['kiem'].head
    for d in ((Vector((-.7,-1,.3)),Vector((.9,-.6,.2))) if n=='idle' else (Vector((-.7,-1,.3)),)): chup(p,d,.5,f'cm_{tag}{i:02d}_{n}{int(f*100)}_tay'); i+=1
