# do truong co xuyen dau/mu/than khong, tung khung cua moi dong tac
import bpy,sys
import numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=sys.argv[sys.argv.index('--')+1])
rig=next(o for o in s.objects if o.type=='ARMATURE'); CL={t.name:t.strips[0].action for t in rig.animation_data.nla_tracks}
for t in rig.animation_data.nla_tracks: t.mute=True
M=[o for o in s.objects if o.type=='MESH' and o.vertex_groups]
def loai(o):
    m=o.material_slots[0].material.name.split('.')[0] if o.material_slots else ''
    return m if m in ('si','mu','truong') else None
print('LUOI',[(o.name,loai(o),len(o.data.vertices)) for o in M])
than=[o for o in M if loai(o)=='si']; mu=[o for o in M if loai(o)=='mu']; tr=[o for o in M if loai(o)=='truong']
def nhom(o):
    ten={g.index:g.name for g in o.vertex_groups}; R=[]
    for v in o.data.vertices:
        g=max(v.groups,key=lambda g:g.weight,default=None); R.append(ten[g.group] if g else '')
    return np.array(R)
NH=np.concatenate([nhom(o) for o in than])
def lay(L):
    dg=bpy.context.evaluated_depsgraph_get(); R=[]
    for o in L:
        e=o.evaluated_get(dg); m=e.to_mesh(); a=np.empty(len(m.vertices)*3,np.float32); m.vertices.foreach_get('co',a); a=a.reshape(-1,3); w=np.array(e.matrix_world); R.append(a@w[:3,:3].T+w[:3,3]); e.to_mesh_clear()
    return np.concatenate(R)
bo=np.isin(NH,['handR','foreR'])
for k,a in CL.items():
    rig.animation_data.action=a
    if a.slots: rig.animation_data.action_slot=a.slots[0]
    f0,f1=map(round,a.frame_range); X=[]
    for f in range(f0,f1+1):
        s.frame_set(f); T=lay(tr); c=T.mean(0); u=np.linalg.svd(T-c,full_matrices=False)[2][0]; t=(T-c)@u; lo,hi=t.min(),t.max(); r=np.median(np.linalg.norm(T-c-np.outer(t,u),axis=1))
        def gan(P):
            q=np.clip((P-c)@u,lo,hi); return np.linalg.norm(P-c-np.outer(q,u),axis=1)
        dm=gan(lay(mu)); P=lay(than); d=gan(P); d[bo]=9; i=d.argmin()
        X.append((f,dm.min()-r,d[i]-r,NH[i],int((d<r).sum()),T[:,2].min()+.95))
    m=min(X,key=lambda x:x[1]); b=min(X,key=lambda x:x[2]); z=min(X,key=lambda x:x[5])
    print('DO',k,'| mu gan nhat %.3f khung %d'%(m[1],m[0]),'| than %.3f khung %d %s'%(b[2],b[0],b[3]),'| khung cham than',[(x[0],x[3],x[4]) for x in X if x[4]>0][:14],'| thap nhat %.3f khung %d'%(z[5],z[0]))
