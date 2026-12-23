import bpy,sys,bmesh
from mathutils import Vector
for n in sys.argv[sys.argv.index('--')+1:]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f'assets-src/mint/{n}.glb')
    o=[x for x in bpy.data.objects if x.type=='MESH'][0]
    bpy.context.view_layer.objects.active=o;o.select_set(True)
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5);bm.verts.ensure_lookup_table()
    seen=set();cs=[]
    for v in bm.verts:
        if v in seen: continue
        st=[v];seen.add(v);c=[]
        while st:
            x=st.pop();c.append(x.co)
            for e in x.link_edges:
                y=e.other_vert(x)
                if y not in seen: seen.add(y);st.append(y)
        cs.append(c)
    cs.sort(key=len,reverse=True)
    print('##',n,'dinh',len(bm.verts),'khoi',len(cs))
    for c in cs[:9]: print('  ',len(c),'min',[round(min(p[i] for p in c),2) for i in range(3)],'max',[round(max(p[i] for p in c),2) for i in range(3)])
    # be ngang tung lat cat theo chieu cao: cac cum x
    H=max(v.co.z for v in bm.verts);L=min(v.co.z for v in bm.verts)
    for k in range(1,20,2):
        z=L+(H-L)*k/20;xs=sorted(v.co.x for v in bm.verts if abs(v.co.z-z)<.02);g=[]
        for x in xs:
            if g and x-g[-1][1]<.035: g[-1][1]=x
            else: g.append([x,x])
        print('   z%.2f'%z,[(round(a,2),round(b,2)) for a,b in g])
