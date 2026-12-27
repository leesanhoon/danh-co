# rau co bam mat khong: so vi tri da mat that (skin) voi vi tri neu mat cung theo xuong head, tung dong tac
import bpy,sys
from mathutils import Vector
from collections import Counter
src=sys.argv[sys.argv.index('--')+1]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); s=bpy.context.scene
rig=next(o for o in bpy.data.objects if o.type=='ARMATURE'); B=rig.pose.bones
M=[o for o in bpy.data.objects if o.type=='MESH' and o.vertex_groups]
than=max((o for o in M if not o.name.startswith(('rau','kiem'))),key=lambda o:len(o.data.vertices)); rau=[o for o in M if o.name.startswith('rau')][:1]
for t in rig.animation_data.nla_tracks: t.mute=True
A={a.name.split('_')[0]:a for a in bpy.data.actions}
print('REST head',[round(x,3) for x in B['head'].bone.head_local],'neck',[round(x,3) for x in B['neck'].bone.head_local],'rig',[round(x,3) for x in rig.matrix_world.translation],'than',[round(x,3) for x in than.matrix_world.translation])
def nhom(o,I):
    ten={g.index:g.name for g in o.vertex_groups}; c=Counter()
    for i in I:
        for g in o.data.vertices[i].groups: c[ten[g.group]]+=g.weight
    return {k:round(v/len(I),3) for k,v in c.most_common(4)}
V=[than.matrix_world@v.co for v in than.data.vertices]
VUNG={'mui-moi':[i for i,p in enumerate(V) if abs(p.x-.013)<.03 and p.y<-.09 and .635<p.z<.69],'cam':[i for i,p in enumerate(V) if abs(p.x-.013)<.03 and p.y<-.07 and .60<p.z<.63],'tran':[i for i,p in enumerate(V) if abs(p.x)<.05 and p.y<-.07 and .74<p.z<.78]}
for k,I in VUNG.items(): print('TRONG SO',k,len(I),nhom(than,I) if I else '')
for o in rau: print('TRONG SO',o.name,nhom(o,range(len(o.data.vertices))),'tam nghi',[round(x,3) for x in sum((o.matrix_world@v.co for v in o.data.vertices),Vector())/len(o.data.vertices)])
for n,f in (('idle',0),('idle',.5),('walk',.25),('run',.3),('guard',.5),('attack',.3),('attack',.55),('hit',.5),('jump',.5),('die',.7)):
    a=A[n]; rig.animation_data.action=a
    if a.slots: rig.animation_data.action_slot=a.slots[0]
    lo,hi=a.frame_range; s.frame_set(int(lo+(hi-lo)*f)); bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
    H=rig.matrix_world@B['head'].matrix@B['head'].bone.matrix_local.inverted()@rig.matrix_world.inverted(); Hi=H.to_3x3().inverted()
    def lech(o,I):
        e=o.evaluated_get(dg); m=e.to_mesh(); d=sum((e.matrix_world@m.vertices[i].co-H@(o.matrix_world@o.data.vertices[i].co) for i in I),Vector())/len(I); e.to_mesh_clear(); return [round(x,3) for x in Hi@d]
    print('LECH %s%d'%(n,f*100),{k:lech(than,I) for k,I in VUNG.items() if I},{o.name:lech(o,range(0,len(o.data.vertices),20)) for o in rau})
