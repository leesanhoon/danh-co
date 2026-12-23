import sys,json,struct
for p in sys.argv[1:]:
    d=open(p,'rb').read();n=struct.unpack('<I',d[12:16])[0];j=json.loads(d[20:20+n])
    a=j['accessors'];tri=0;mn=[9e9]*3;mx=[-9e9]*3
    for m in j['meshes']:
        for q in m['primitives']:
            tri+=a[q['indices']]['count']//3 if 'indices' in q else 0
            b=a[q['attributes']['POSITION']];mn=[min(x,y) for x,y in zip(mn,b['min'])];mx=[max(x,y) for x,y in zip(mx,b['max'])]
    print(p.split('/')[-1],len(d)//1024,'KB tri',tri,'box',[round(y-x,2) for x,y in zip(mn,mx)],'mats',[m.get('name') for m in j.get('materials',[])],'clips',[(c['name'],round(max(a[s['input']]['max'][0] for s in c['samplers']),2)) for c in j.get('animations',[])],'joints',len(j['skins'][0]['joints']) if j.get('skins') else 0)
