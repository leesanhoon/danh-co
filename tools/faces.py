# ~/douyin-vi/.venv/bin/python -P tools/faces.py : nắn ảnh mặt trong assets-src/mat khớp mắt, mũi, miệng, cằm của mẫu 3D
# rồi xuất game/tex/mat/<ten>.webp (512, có nền trong suốt). gfx.js chiếu ảnh này thẳng từ trước vào mặt.
# Ảnh ra phủ ô vuông 0.28 đơn vị, tâm (0, cy). Toạ độ mẫu theo ô 600px chụp bằng dev/mat.html?h=.28 với tâm đó.
import os, sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); N = 512
# m: mẫu, a: ảnh vẽ (hệ 1024) = (mắt trái x, mắt phải x, y mắt, y chân mũi, y miệng, y cằm); vung: đa giác vùng mặt trên mẫu
CFG = {
 'linh': dict(m=(247, 383, 270, 370, 407, 500), a=(388, 635, 458, 635, 738, 915), vung=[(186, 246), (436, 246), (436, 350), (412, 430), (360, 484), (312, 496), (262, 484), (210, 430), (186, 350)]),
 'vua': dict(m=(236, 364, 118, 255, 298, 402), a=(396, 628, 454, 625, 722, 905), vung=[(216, 52), (376, 52), (376, 360), (345, 396), (300, 404), (255, 396), (216, 360)]),
 'si': dict(m=(222, 380, 328, 415, 465, 556), a=(390, 632, 455, 632, 728, 885), vung=[(204, 222), (392, 222), (412, 330), (410, 450), (370, 515), (302, 552), (235, 515), (190, 450), (190, 330)], toi=.84),
 'cv_vua': dict(m=(290, 440, 132, 255, 300, 480), a=(381, 643, 442, 624, 717, 960), vung=[(215, 50), (515, 50), (530, 130), (520, 220), (480, 268), (425, 255), (365, 262), (305, 255), (245, 268), (200, 220), (195, 130)]),
 'cv_hau': dict(m=(216, 380, 160, 270, 320, 412), a=(397, 634, 467, 630, 714, 870), vung=[(200, 62), (400, 62), (440, 150), (440, 260), (400, 350), (345, 402), (300, 412), (255, 402), (200, 350), (150, 260), (150, 150)]),
 'cv_tuong': dict(m=(225, 370, 268, 345, 395, 520), a=(358, 666, 400, 621, 752, 1000), vung=[(165, 226), (435, 226), (430, 325), (370, 345), (300, 352), (230, 345), (170, 325)]),
 'cv_tot': dict(m=(245, 357, 232, 300, 335, 425), a=(390, 634, 455, 630, 730, 910), vung=[(168, 203), (436, 203), (425, 300), (400, 370), (360, 415), (300, 424), (240, 415), (200, 370), (175, 300)]),
}
def bake(n):
    c = CFG[n]; src = f'{ROOT}/assets-src/mat/{n}.png'
    if not c['a'] or not os.path.exists(src): return print('bo qua', n)
    im = Image.open(src).convert('RGB').resize((1024, 1024), Image.LANCZOS); A = np.asarray(im).astype(float)
    m, a = c['m'], c['a']; kx = (a[1] - a[0]) / (m[1] - m[0]); g = (np.arange(N) + .5) * 600 / N; X, Y = np.meshgrid(g, g)
    U = (a[0] + a[1]) / 2 + (X - (m[0] + m[1]) / 2) * kx
    my, ay = list(m[2:]), list(a[2:]); my = [my[0] - 200] + my + [my[-1] + 100]; ay = [ay[0] - 200 * kx] + ay + [ay[-1] + 100 * kx]
    V = np.interp(Y, my, ay); U = U.clip(0, 1022); V = V.clip(0, 1022); u, v = U.astype(int), V.astype(int); fu, fv = (U - u)[..., None], (V - v)[..., None]
    out = (A[v, u] * (1 - fu) + A[v, u + 1] * fu) * (1 - fv) + (A[v + 1, u] * (1 - fu) + A[v + 1, u + 1] * fu) * fv
    out = out * c.get('toi', 1)
    k = Image.new('L', (N, N), 0); ImageDraw.Draw(k).polygon([(x * N / 600, y * N / 600) for x, y in c['vung']], fill=255)
    k = k.filter(ImageFilter.MinFilter(9)).filter(ImageFilter.GaussianBlur(5))
    r = Image.fromarray(out.clip(0, 255).astype('uint8')).filter(ImageFilter.UnsharpMask(1.2, 70, 2)); r.putalpha(k)
    os.makedirs(f'{ROOT}/game/tex/mat', exist_ok=True); f = f'{ROOT}/game/tex/mat/{n}.webp'; r.save(f, quality=88, exact=True); print('xong', n, os.path.getsize(f) // 1024, 'KB')
for n in sys.argv[1:] or CFG: bake(n)
