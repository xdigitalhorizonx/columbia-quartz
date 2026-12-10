# The export's vignette, importable (kept identical to export_frames.py's).
# Export the rendered camera move and its hold stills to the homepage's WebP sets.
# usage: python tools/scene/export_frames.py <renders-dir> assets/scene     (needs Pillow + numpy)
#   <renders-dir>/wide/NNN.png    the move, 16:9 (1920x1080)        -> assets/scene/d/NNN.webp
#   <renders-dir>/tall/NNN.png    the move, 9:16 (720x1280)         -> assets/scene/m/NNN.webp
#   <renders-dir>/stills/{wide,tall}/000, 119, 191, 287.png  the four holds at 4K
#       -> {plan,elevation,sink,kitchen}-{3840,2560,1600}.webp and -portrait-{2400,1800,1200}.webp
# Every image gets the same gentle lens vignette, so a still and the frame it stands in for match exactly.
import os, sys
import numpy as np
from PIL import Image


def vignette(im, amount=0.16):
    a = np.asarray(im).astype(np.float32) / 255.0
    h, w = a.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2)) / np.sqrt(2)   # 0 centre .. 1 corner
    lin = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)     # darken in linear light
    lin *= (1 - amount * d ** 2.4)[..., None]
    a = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - 0.055)
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))

