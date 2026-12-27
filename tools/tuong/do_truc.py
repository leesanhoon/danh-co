import bpy,os,math,json
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
D=os.path.expanduser('~/.hermes/cache/scratch/danhco-detail/tuong0')
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=D+'/rig/tuong_viet.glb')
o=max((q for q in bpy.data.objects if q.type=='MESH'),key=lambda q:len(q.data.vertices)); w=o.matrix_world
V=[w@v.co for v in o.data.vertices]; B=BVHTree.FromPolygons(V,[tuple(p.vertices) for p in o.data.polygons])
# doi xung guong vung mui-moi-cam-ma: tim goc quay g va do lech x0 cua mat phang giua
F=[p for p in V if abs(p.x-.008)<.06 and p.y<-.055 and .615<p.z<.72]; print('DIEM',len(F))
def sai(g,x0):
    n=Vector((math.cos(g),math.sin(g),0)); c=Vector((x0,-.10,0)); e=[]
    for p in F:
        q=p-n*(2*(p-c).dot(n)); h=B.find_nearest(q); e.append(min(h[3],.012))
    e.sort(); return sum(e[:int(len(e)*.85)])/(len(e)*.85)
R=sorted((sai(math.radians(g/2),x/1000),g/2,x/1000) for g in range(-10,31) for x in range(-6,21,1))
for r in R[:6]: print('TRUC sai=%.5f goc=%.1f x0=%.3f'%r)
print('CU sai=%.5f'%sai(0,0)); json.dump({'g':R[0][1],'x0':R[0][2]},open(D+'/truc.json','w'))
