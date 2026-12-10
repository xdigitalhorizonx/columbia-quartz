# Export the catalog's master photos to web WebP sets.
# usage: python tools/catalog/export_images.py [masters-dir]   (needs Pillow)
#   masters-dir defaults to C:/dev/columbia-quartz-source/catalog/masters
#   <masters>/<slug>/thumb.png   4:5 face-on slab        -> assets/img/catalog/<slug>-thumb-{640,1200}.webp
#   <masters>/<slug>/angle.png   4:5 sample at an angle  -> assets/img/catalog/<slug>-angle-{640,1200}.webp
#   <masters>/<slug>/room-a.png  4:3 room, wide view     -> assets/img/catalog/<slug>-room-a-{960,1800}.webp
#   <masters>/<slug>/room-b.png  4:3 room, second view   -> assets/img/catalog/<slug>-room-b-{960,1800}.webp
# How the masters were made: tools/catalog/README.md.
import os, sys
from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 else 'C:/dev/columbia-quartz-source/catalog/masters'
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'img', 'catalog')
SLUGS = ('lx', 'heritage', 'metropolitan', 'polaris', 'prestige', 'summit', 'surface-elite', 'tuscan')
SETS = (('thumb', 4 / 5, (640, 1200)), ('angle', 4 / 5, (640, 1200)), ('room-a', 4 / 3, (960, 1800)), ('room-b', 4 / 3, (960, 1800)))

os.makedirs(OUT, exist_ok=True)
total = 0
for slug in SLUGS:
    for name, ratio, widths in SETS:
        im = Image.open(os.path.join(SRC, slug, f'{name}.png')).convert('RGB')
        w, h = im.size                                   # centre-crop to the exact ratio
        if w / h > ratio:
            nw = round(h * ratio); im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
        else:
            nh = round(w / ratio); im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
        for width in widths:
            x = im.resize((width, round(width / ratio)), Image.LANCZOS)
            p = os.path.join(OUT, f'{slug}-{name}-{width}.webp')
            x.save(p, 'WEBP', quality=86 if width <= 960 else 84, method=6)
            total += os.path.getsize(p)
print(f'{len(SLUGS)} stones, {round(total / 1e6, 1)} MB in {os.path.normpath(OUT)}')
