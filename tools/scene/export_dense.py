# Export the dense scroll sequence (render_dense.sh) to the site: vignette + WebP, in parallel.
#   <src>/wide/NNNN.png -> assets/scene/w/NNNN.webp (1920x1080)   <src>/tall/NNNN.png -> assets/scene/t/NNNN.webp
#   <src>/stills/{wide,tall}/{000,119,191,287}.png -> the hold stills, as export_frames.py makes them
# usage: python tools/scene/export_dense.py [src] [site-scene-dir] [--only wide|tall|stills]
# Frames use q76: they are seen moving (a still takes over at every stop), and there are ~1000 per framing.
import os, sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from export_frames_vignette import vignette   # noqa: E402

argv = sys.argv[1:]
if '--only' in argv: i = argv.index('--only'); argv = argv[:i] + argv[i + 2:]
args = argv
SRC = args[0] if args else 'C:/dev/columbia-quartz-source/3d/renders/dense'
OUT = args[1] if len(args) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'scene')
ONLY = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
FRAMES = (('wide', 'w', 76), ('tall', 't', 76))

def one(job):
    src, dst, q = job
    vignette(Image.open(src).convert('RGB')).save(dst, 'WEBP', quality=q, method=6)
    return os.path.getsize(dst)

if __name__ == '__main__':
    for kind, d, q in FRAMES:
        if ONLY and ONLY != kind: continue
        os.makedirs(os.path.join(OUT, d), exist_ok=True)
        files = sorted(f for f in os.listdir(os.path.join(SRC, kind)) if f.endswith('.png'))
        jobs = [(os.path.join(SRC, kind, f), os.path.join(OUT, d, f[:-4] + '.webp'), q) for f in files]
        with ProcessPoolExecutor() as ex: sizes = list(ex.map(one, jobs, chunksize=8))
        print(kind, len(files), 'pictures', round(sum(sizes) / 1e6, 1), 'MB', round(sum(sizes) / len(sizes) / 1024), 'KB avg', flush=True)
    if not ONLY or ONLY == 'stills':
        for kind, sizes in (('wide', ((3840, 90), (2560, 92), (1600, 92))), ('tall', ((2400, 90), (1800, 92), (1200, 92)))):
            for name, f in (('plan', '000.png'), ('elevation', '119.png'), ('sink', '191.png'), ('kitchen', '287.png')):
                im = vignette(Image.open(os.path.join(SRC, 'stills', kind, f)).convert('RGB'))
                for size, q in sizes:
                    if kind == 'wide':
                        im.resize((size, round(size * im.height / im.width)), Image.LANCZOS).save(os.path.join(OUT, f'{name}-{size}.webp'), 'WEBP', quality=q, method=6)
                    else:
                        im.resize((round(size * im.width / im.height), size), Image.LANCZOS).save(os.path.join(OUT, f'{name}-portrait-{size}.webp'), 'WEBP', quality=q, method=6)
        print('stills done')
