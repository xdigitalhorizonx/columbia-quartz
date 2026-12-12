# Apply the 2026-12-10 saucer fix to an EXISTING scene.blend without rebuilding it (a rebuild re-settles the
# lemons and napkin, so its frames would not match the shipped ones). Same result as build_scene.py's cup() now:
# saucers scaled 0.88 radially, both cups moved onto the tray's diagonal.
# usage: blender -b old.blend --python tools/scene/fix_saucers_blend.py -- <out.blend>
import bpy, sys
from mathutils import Vector
TRAY = (-0.166, -0.262)
OLD = {'Cup A': (-0.126, -0.2), 'Cup B': (-0.205, -0.305)}
NEW = {'Cup A': (TRAY[0] + 0.0348, TRAY[1] + 0.0464), 'Cup B': (TRAY[0] - 0.0348, TRAY[1] - 0.0464)}
for n in OLD:
    d = Vector((NEW[n][0] - OLD[n][0], NEW[n][1] - OLD[n][1], 0))
    s, body = bpy.data.objects[n + ' saucer'], bpy.data.objects[n]
    assert abs(s.location.x - OLD[n][0]) < 1e-4 and abs(s.location.y - OLD[n][1]) < 1e-4, (n, tuple(s.location))
    s.location += d; body.location += d
    s.scale.x *= 0.88; s.scale.y *= 0.88
    print('MOVED', n, tuple(round(v, 4) for v in s.location))
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[sys.argv.index('--') + 1])
print('SAVED')
