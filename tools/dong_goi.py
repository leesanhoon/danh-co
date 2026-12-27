# Đóng gói mẫu có giấy phép cấm đăng lại file gốc (ngựa Literock, võ tướng 3DLabTools) thành một file chỉ game đọc được.
# File gốc nằm ở game/models/rieng/ (không commit). Chạy: python3 tools/dong_goi.py
import sys; sys.path.pop(0)  # tools/inspect.py trùng tên thư viện chuẩn, làm Pillow không đọc được ảnh
import io, json, os, struct
from PIL import Image
import importlib.util as _u; _s = _u.spec_from_file_location('nen_ktx', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'nen_ktx.py')); NK = _u.module_from_spec(_s); _s.loader.exec_module(NK)
D = os.path.join(os.path.dirname(__file__), '..', 'game', 'models'); K = b'danh-co-3d'
def nen(p, canh):
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]; anh = {i['bufferView']: i for i in j.get('images', []) if 'bufferView' in i}; ra = b''; co = {}; KT = NK.nen_ktx(j, B, os.path.basename(p), ('phap',) if 'ngua2' in p else ()) if canh >= 1024 else {}  # lông ngựa: kiểu nhẹ bị vỡ ô nên dùng kiểu nét
    for k, v in enumerate(j['bufferViews']):
        o = v.get('byteOffset', 0); d = B[o:o + v['byteLength']]
        if k in KT: d = KT[k]
        elif k in anh:
            im = Image.open(io.BytesIO(d)); im = im.convert('RGBA' if 'A' in im.getbands() else 'RGB'); im.thumbnail((canh, canh), Image.LANCZOS); f = io.BytesIO(); im.save(f, 'WEBP', quality=88, method=6); d = f.getvalue(); anh[k]['mimeType'] = 'image/webp'
        if k in anh and d in co: v['byteOffset'] = co[d]; v['byteLength'] = len(d); continue  # ảnh trùng: trỏ chung một chỗ
        ra += b'\0' * (-len(ra) % 4); co[d] = len(ra); v['byteOffset'] = len(ra); v['byteLength'] = len(d); ra += d
    for t in j.get('textures', []):
        if 'source' in t and 'KHR_texture_basisu' not in t.get('extensions', {}): t.setdefault('extensions', {})['EXT_texture_webp'] = {'source': t.pop('source')}
    for x in ('extensionsUsed', 'extensionsRequired'): j[x] = sorted(set(j.get(x, [])) | {'EXT_texture_webp'})
    ra += b'\0' * (-len(ra) % 4); j['buffers'] = [{'byteLength': len(ra)}]; J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
    return struct.pack('<4sII', b'glTF', 2, 28 + len(J) + len(ra)) + struct.pack('<I4s', len(J), b'JSON') + J + struct.pack('<I4s', len(ra), b'BIN\0') + ra
P = [('ngua2', nen(D + '/rieng/ngua2.glb', 2048)), ('tuong', nen(D + '/rieng/tuong.glb', 2048)), ('yen', open(D + '/rieng/yen_mask.webp', 'rb').read())]
def goi(ten, P):
    h = json.dumps([[n, len(d)] for n, d in P]).encode(); g = struct.pack('<I', len(h)) + h + b''.join(d for _, d in P)
    g = bytes(c ^ K[i % len(K)] ^ (i * 7 & 255) for i, c in enumerate(g)); open(D + '/' + ten, 'wb').write(g); print('GOI', ten, [(n, len(d)) for n, d in P], len(g))
goi('ma.goi', P)
goi('tot.goi', [('tot', nen(D + '/rieng/tot.glb', 2048))]); goi('tot_nhe.goi', [('tot', nen(D + '/rieng/tot_nhe.glb', 512))])
goi('si.goi', [('si', nen(D + '/rieng/si.glb', 2048))]); goi('si_nhe.goi', [('si', nen(D + '/rieng/si_nhe.glb', 512))])
goi('vua.goi', [('vua', nen(D + '/rieng/vua.glb', 2048))]); goi('vua_nhe.goi', [('vua', nen(D + '/rieng/vua_nhe.glb', 512))])
