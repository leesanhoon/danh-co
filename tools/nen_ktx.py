# Nén ảnh nổi khối và ảnh độ nhám trong GLB sang KTX2: card đọc thẳng, chiếm ít bộ nhớ hơn khoảng 4 lần.
# Ảnh màu giữ WebP vì game còn nhuộm theo phe. Chạy: python3 tools/nen_ktx.py [file.glb ...] (mặc định: mọi mẫu bản đầy đủ)
# Cần ~/tools/ktx (KTX-Software 4.4.2). File đã nén thì bỏ qua.
import sys
if __name__ == '__main__': sys.path.pop(0)  # tools/inspect.py trùng tên thư viện chuẩn
import glob, hashlib, io, json, os, struct, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
KTX = os.path.expanduser('~/tools/ktx/bin/ktx'); ENV = dict(os.environ, LD_LIBRARY_PATH=os.path.expanduser('~/tools/ktx/lib')); NHO = 1024
NHE = ['--encode', 'basis-lz', '--clevel', '2', '--qlevel', '200']
NET = ['--encode', 'uastc', '--uastc-quality', '2', '--uastc-rdo', '--uastc-rdo-l', '1', '--zstd', '18']
KHO = os.path.expanduser('~/.cache/danhco-ktx')

def doc(p):
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20 + n]), b[28 + n:]

def nguon(j, i):
    t = j['textures'][i]; e = t.get('extensions', {}); return t.get('source', e.get('EXT_texture_webp', {}).get('source'))

def anh_so_lieu(j):
    """số ảnh -> 'phap' | 'nham'; ảnh nào còn dùng làm màu hoặc tự sáng thì không có mặt ở đây"""
    mau, sl = set(), {}
    for m in j.get('materials', []):
        p = m.get('pbrMetallicRoughness', {})
        for t in (p.get('baseColorTexture'), m.get('emissiveTexture')):
            if t: mau.add(nguon(j, t['index']))
        for k, t in (('nham', p.get('metallicRoughnessTexture')), ('nham', m.get('occlusionTexture')), ('phap', m.get('normalTexture'))):
            if t: sl[nguon(j, t['index'])] = k
        for e in m.get('extensions', {}).values():
            for t in e.values():
                if isinstance(t, dict) and 'index' in t: mau.add(nguon(j, t['index']))
    return {i: k for i, k in sl.items() if i not in mau and i is not None}

def ktx(d, net=False):
    os.makedirs(KHO, exist_ok=True); kq = NET if net else NHE
    f = os.path.join(KHO, hashlib.sha1(d + repr(kq).encode()).hexdigest() + '.ktx2')
    if not os.path.exists(f):
        with tempfile.TemporaryDirectory() as t:
            im = Image.open(io.BytesIO(d)).convert('RGB'); im.info.clear(); im.save(t + '/a.png')
            r = subprocess.run([KTX, 'create', '--format', 'R8G8B8_UNORM', '--assign-tf', 'linear', '--generate-mipmap', *kq, t + '/a.png', t + '/a.ktx2'], capture_output=True, text=True, env=ENV)
            if r.returncode: raise RuntimeError(r.stderr[:400])
            b = open(t + '/a.ktx2', 'rb').read()
        with open(f + '.tam', 'wb') as g: g.write(b)
        os.replace(f + '.tam', f)
    return open(f, 'rb').read()

def nen_ktx(j, B, ten, net=()):
    """trả về {bufferView: dữ liệu ktx2}, đồng thời sửa j cho đúng định dạng"""
    viec = {}
    for i, k in anh_so_lieu(j).items():
        g = j['images'][i]
        if 'bufferView' not in g or g.get('mimeType') == 'image/ktx2': continue
        v = j['bufferViews'][g['bufferView']]; o = v.get('byteOffset', 0); d = B[o:o + v['byteLength']]; w, h = Image.open(io.BytesIO(d)).size
        if min(w, h) < NHO or w % 4 or h % 4: continue
        viec[i] = (d, k in net)
    with ThreadPoolExecutor(3) as x: ra = dict(zip(viec, x.map(lambda a: ktx(*a), viec.values())))
    for i in ra: j['images'][i]['mimeType'] = 'image/ktx2'
    for t in j.get('textures', []):
        s = t.get('source', t.get('extensions', {}).get('EXT_texture_webp', {}).get('source'))
        if s in ra: t.pop('source', None); t['extensions'] = {'KHR_texture_basisu': {'source': s}}
    if ra:
        for x in ('extensionsUsed', 'extensionsRequired'): j[x] = sorted(set(j.get(x, [])) | {'KHR_texture_basisu'})
        if not any('EXT_texture_webp' in t.get('extensions', {}) for t in j['textures']):
            for x in ('extensionsUsed', 'extensionsRequired'): j[x] = [e for e in j[x] if e != 'EXT_texture_webp']
        print('KTX', ten, len(ra), 'ảnh', sum(len(d) for d, _ in viec.values()) // 1024, '->', sum(map(len, ra.values())) // 1024, 'KB', flush=True)
    return {j['images'][i]['bufferView']: d for i, d in ra.items()}

def ghi(p, j, B, thay):
    ra = b''
    for k, v in enumerate(j['bufferViews']):
        assert not v.get('extensions'), 'bufferView có phần mở rộng: ' + p
        o = v.get('byteOffset', 0); d = thay.get(k, B[o:o + v['byteLength']]); ra += b'\0' * (-len(ra) % 8); v['byteOffset'] = len(ra); v['byteLength'] = len(d); ra += d
    ra += b'\0' * (-len(ra) % 4); j['buffers'] = [{'byteLength': len(ra)}]; J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
    open(p, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(J) + len(ra)) + struct.pack('<I4s', len(J), b'JSON') + J + struct.pack('<I4s', len(ra), b'BIN\0') + ra)

if __name__ == '__main__':
    D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'game', 'models')
    for p in sys.argv[1:] or sorted(glob.glob(D + '/*.glb') + glob.glob(D + '/canh2/*.glb')):
        j, B = doc(p); t = nen_ktx(j, B, os.path.relpath(p, D))
        if t: ghi(p, j, B, t)
