# For each picture of the dense sequence (steps.json), the 2D affine that carries it onto the next picture:
# casts a 32x18 ray grid at picture i, projects the hits at picture i+1, least-squares fit (normalized image
# coords, y down). home.js warps the nearest decoded picture by these so the image moves on every refresh even
# when the decoders can't keep up, with no cross-fade double outline. Output {m: affines, r: residual px per
# picture, the 90th-percentile parallax the affine can't express}; home.js only cross-fades pairs whose summed
# residual is small. Prints the residual per leg.
# usage: blender -b scene.blend --python tools/scene/warp_table.py -- --cam wide --res 1920x1080 --out warp-wide.json
import bpy, sys, os, json
import numpy as np
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
exec(open(os.path.join(os.path.dirname(__file__), 'render_move.py'), encoding='utf-8').read().split("prefs = bpy.context.preferences")[0])
W, H = map(int, opt.get('res', '1920x1080').split('x'))
scene.render.resolution_x, scene.render.resolution_y = W, H
steps = json.load(open(os.path.join(os.path.dirname(__file__), 'steps.json')))
KS = [k + j / n for k, n in enumerate(steps) for j in range(n)] + [float(len(steps))]
dg = bpy.context.evaluated_depsgraph_get()
GRID = [((i + .5) / 32, (j + .5) / 18) for i in range(32) for j in range(18)]
def hits(k):
    pose(k); bpy.context.view_layer.update()
    tr, br, bl, tl = [cam.matrix_world @ v for v in cam.data.view_frame(scene=scene)]; o = cam.matrix_world.translation
    out = []
    for u, v in GRID:
        p = bl.lerp(br, u).lerp(tl.lerp(tr, u), v); d_ = (p - o).normalized(); org = o
        for _ in range(8):
            ok, loc, _n, _i, ob, _m = scene.ray_cast(dg, org, d_)
            if not ok: break
            if ob.hide_render or not ob.visible_camera or ob.type == 'LIGHT': org = loc + d_ * 1e-4; continue
            out.append((u, 1 - v, loc.copy())); break          # image coords: y down
    return out
table, resid = [], []
for i in range(len(KS) - 1):
    pts = hits(KS[i]); pose(KS[i + 1]); bpy.context.view_layer.update()
    src, dst = [], []
    for x, y, p in pts:
        q = world_to_camera_view(scene, cam, p)
        if q.z > 0: src.append((x, y)); dst.append((q.x, 1 - q.y))
    S, D = np.array(src), np.array(dst)
    A = np.c_[S, np.ones(len(S))]
    cx, *_ = np.linalg.lstsq(A, D[:, 0], rcond=None); cy, *_ = np.linalg.lstsq(A, D[:, 1], rcond=None)
    r = np.hypot((A @ cx - D[:, 0]) * W, (A @ cy - D[:, 1]) * H)
    table.append([round(float(v), 7) for v in (*cx, *cy)]); resid.append(float(np.percentile(r, 90)))
    if i % 100 == 0: print('WARP', i, round(resid[-1], 2), flush=True)
json.dump({'m': table, 'r': [round(v, 1) for v in resid]}, open(opt['out'], 'w'), separators=(',', ':'))
legs = [0, sum(steps[:119]), sum(steps[:191]), len(table)]
for a, b in zip(legs, legs[1:]): print('RESID leg', a, b, 'p90 max', round(max(resid[a:b]), 2), 'mean', round(sum(resid[a:b]) / (b - a), 2))
print('WARP_OK', len(table))
