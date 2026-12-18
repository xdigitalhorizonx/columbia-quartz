# Export the hero renders (render_hero.py) to the homepage's WebP sets, with the scene's lens vignette.
# usage: python tools/scene/export_hero.py <dir with hero-wide.png, hero-tall.png> assets/hero   (Pillow + numpy)
#   hero-wide.png (3840x2160) -> lx-wide-{3840,2560,1920}.webp
#   hero-tall.png (1440x2560) -> lx-tall-{1440,900}.webp
# High quality on purpose: at q80 WebP smooths away the stone's fine grain, which reads as blur on big screens.
import os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from export_frames_vignette import vignette   # the same vignette as the scene's stills

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
for kind, sizes in (('wide', ((3840, 90), (2560, 92), (1920, 92))), ('tall', ((1440, 90), (900, 92)))):
    im = vignette(Image.open(os.path.join(SRC, f'hero-{kind}.png')).convert('RGB'))
    # Tall: turned half a turn (the same straight-down photo, seen from the island's other side) so the props sit
    # at the top of a phone screen and their long shadows fall under the copy at the bottom.
    if kind == 'tall': im = im.rotate(180)
    for w, q in sizes:
        x = im if w == im.width else im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)
        p = os.path.join(OUT, f'lx-{kind}-{w}.webp')
        x.save(p, 'WEBP', quality=q, method=6)
        print(p, x.size, round(os.path.getsize(p) / 1024), 'KB')
