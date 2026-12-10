# Blend a patch render (render_move.py --box) into existing exported frames, only where the picture changed.
# usage: python tools/scene/patch_frames.py <patch-png-dir> <webp-dir> [quality] [--size WxH]
#   <patch-png-dir>/NNN.png: Cycles renders with a render border (black outside it), same camera and size
#   <webp-dir>/NNN.webp:     the exported frames, rewritten in place where a patch exists
# The patch gets the export's vignette, then goes in through a mask: pixels that differ from the old frame by
# more than render noise, grown and feathered, and kept well inside the render border so no edge shows.
# Prints, per frame, how many pixels changed.
import os, sys
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(__file__))
from export_frames_vignette import vignette   # noqa: E402

PATCH, DST = sys.argv[1], sys.argv[2]
Q = int(sys.argv[3]) if len(sys.argv) > 3 and sys.argv[3].isdigit() else 86
SIZE = sys.argv[sys.argv.index('--size') + 1] if '--size' in sys.argv else None   # e.g. stills: name map below
NAME = {}   # patch name -> webp name, for stills (000.png -> plan-3840.webp etc.), from --map a=b,c=d
if '--map' in sys.argv:
    NAME = dict(kv.split('=') for kv in sys.argv[sys.argv.index('--map') + 1].split(','))

def blur(a, r):
    return np.asarray(Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255

def grow(m, r):
    return np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * r + 1))).astype(np.float32) / 255

for f in sorted(os.listdir(PATCH)):
    if not f.endswith('.png'): continue
    dst = os.path.join(DST, NAME.get(f[:-4], f[:-4] + '.webp'))
    if not os.path.exists(dst): print('NO_TARGET', dst); continue
    rgba = Image.open(os.path.join(PATCH, f)).convert('RGBA')
    raw, alpha = rgba.convert('RGB'), np.asarray(rgba)[..., 3].astype(np.float32) / 255   # holdouts are alpha 0
    old_im = Image.open(dst).convert('RGB')
    rendered = alpha > 0                                                        # inside the render border
    new = vignette(raw)
    if new.size != old_im.size:
        new = new.resize(old_im.size, Image.LANCZOS)
        alpha = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8)).resize(old_im.size, Image.LANCZOS)).astype(np.float32) / 255
        rendered = alpha > 0
    n, o = np.asarray(new).astype(np.float32) / 255, np.asarray(old_im).astype(np.float32) / 255
    s = max(1, round(old_im.size[0] / 1920 * 4))                                  # scale radii with the frame
    ys, xs = np.where(rendered)
    inside = np.zeros(rendered.shape, np.float32)
    if len(ys): inside[ys.min():ys.max() + 1, xs.min():xs.max() + 1] = 1
    inside = blur(1 - grow(1 - inside, 6 * s), 3 * s)                             # stay clear of the border edge
    d = blur(np.abs(n - o).max(axis=2), 1.5 * s)
    keep = 1 - blur(grow((alpha < 0.99).astype(np.float32), 4 * s), 2 * s)          # stay off the holdouts' edges
    m = blur(grow((d > 0.07).astype(np.float32), 5 * s), 3 * s) * inside * keep
    out = o * (1 - m[..., None]) + n * m[..., None]
    Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)).save(dst, 'WEBP', quality=Q, method=6)
    print('PATCHED', os.path.basename(dst), 'changed px', int((m > 0.5).sum()))
