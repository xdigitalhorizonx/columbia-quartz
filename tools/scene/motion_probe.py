# On-screen motion between neighbouring frames, from the camera path alone (no rendering).
# Casts a 32x18 grid of rays at frame k, then projects the hit points at frame k+step: prints the biggest
# move in px at the given width. usage: blender -b scene.blend --python render_move.py -- --cam wide
#   --only-notes 1 ... is not needed: run this INSTEAD, it imports render_move's camera path.
import bpy, sys, os
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
sys.argv += ['--only-notes', '1'] if '--only-notes' not in sys.argv else []
exec(open(os.path.join(os.path.dirname(__file__), 'render_move.py'), encoding='utf-8').read().split("prefs = bpy.context.preferences")[0])
W = int(opt.get('res', '1920x1080').split('x')[0]); H = int(opt.get('res', '1920x1080').split('x')[1])
scene.render.resolution_x, scene.render.resolution_y = W, H
dg = bpy.context.evaluated_depsgraph_get()
def hits(k):
    pose(k); bpy.context.view_layer.update()
    fr = cam.data.view_frame(scene=scene); mw = cam.matrix_world
    tr, br, bl, tl = [mw @ v for v in fr]; o = mw.translation
    pts = []
    for i in range(32):
        for j in range(18):
            u, v = (i + .5) / 32, (j + .5) / 18
            p = bl.lerp(br, u).lerp(tl.lerp(tr, u), v)
            d_ = (p - o).normalized(); org = o
            for _ in range(8):                                   # step through objects the camera can't see
                ok, loc, _n, _i, ob, _m = scene.ray_cast(dg, org, d_)
                if not ok: break
                if ob.hide_render or not ob.visible_camera or ob.type == 'LIGHT': org = loc + d_ * 1e-4; continue
                pts.append((loc.copy(), u, v)); break
    return pts
step = float(opt.get('step', '1'))
k, end = 0.0, TOTAL - 1
while k < end:
    pts = hits(k); pose(k + step); bpy.context.view_layer.update()
    ms = []
    for p, u, v in pts:
        q = world_to_camera_view(scene, cam, p)
        if q.z > 0 and -0.2 < q.x < 1.2 and -0.2 < q.y < 1.2: ms.append((((q.x - u) * W) ** 2 + ((q.y - v) * H) ** 2) ** .5)
    ms.sort()
    print('MOTION', round(k, 3), round(ms[-1], 1) if ms else 0, round(ms[int(len(ms) * .95)], 1) if ms else 0, len(pts), flush=True)
    k += step
