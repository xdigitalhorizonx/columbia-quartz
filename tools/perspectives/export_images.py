# Export Perspectives featured images to web sizes.
# usage: python tools/perspectives/export_images.py [masters-dir]   (needs Pillow)
#   masters-dir defaults to C:/dev/columbia-quartz-source/perspectives (one <image>.png per post, 16:9)
#   -> assets/img/perspectives/<image>-{960,1800}.webp and <image>-og.jpg (1200x630, for link previews)
import os, sys
from PIL import Image
SRC = sys.argv[1] if len(sys.argv) > 1 else 'C:/dev/columbia-quartz-source/perspectives'
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'img', 'perspectives')
os.makedirs(OUT, exist_ok=True)
for f in sorted(os.listdir(SRC)):
    if not f.endswith('.png'): continue
    name, im = f[:-4], Image.open(os.path.join(SRC, f)).convert('RGB')
    w, h = im.size; nh = round(w * 1013 / 1800); im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    for width in (960, 1800):
        im.resize((width, round(width * 1013 / 1800)), Image.LANCZOS).save(os.path.join(OUT, f'{name}-{width}.webp'), 'WEBP', quality=84, method=6)
    W, H = im.size; oh = round(W * 630 / 1200)
    im.crop((0, (H - oh) // 2, W, (H - oh) // 2 + oh)).resize((1200, 630), Image.LANCZOS).save(os.path.join(OUT, f'{name}-og.jpg'), 'JPEG', quality=86, optimize=True, progressive=True)
    print('exported', name)
