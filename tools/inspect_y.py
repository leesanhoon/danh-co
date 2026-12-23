import bpy,sys
for n in sys.argv[sys.argv.index('--')+1:]:
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=f'assets-src/mint/{n}.glb')
    o=[x for x in bpy.data.objects if x.type=='MESH'][0];V=[o.matrix_world@v.co for v in o.data.vertices];print('##',n)
    L=min(v.z for v in V);H=max(v.z for v in V)
    for k in range(1,20,2):
        z=L+(H-L)*k/20;P=[v for v in V if abs(v.z-z)<.025];out=[]
        for side in (-1,1):
            ys=sorted(v.y for v in P if v.x*side>0);g=[]
            for y in ys:
                if g and y-g[-1][1]<.05:g[-1][1]=y
                else:g.append([y,y])
            out.append([(round(a,2),round(b,2)) for a,b in g])
        print('   z%.2f'%z,'P',out[0],'T',out[1])
