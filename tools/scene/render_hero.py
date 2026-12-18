# Renders the homepage hero stills from scene.blend (build_scene.py): one camera per shot, each from a spec
#   name[@WxH]:loc:look-at:lens:fstop[:shift[:focus point[:extra roll deg]]]   (points are x,y,z in metres)
# --ceiling 0 hides the ceiling from the camera (it is above the island for the straight-down hero).
# The shipped hero (assets/hero/, exported by export_hero.py):
#   B=C:/dev/tools/blender-5.2.3-windows-x64/blender.exe
#   "$B" -b $SRC/scene.blend --python tools/scene/render_hero.py -- --res 960x540 --samples 1024 --ceiling 0 \
#     --out $SRC/renders/hero --shots "hero-wide@3840x2160:-0.59,-0.05,4.264:-0.59,-0.05,0:70:8:0:-0.3,-0.15,0.95;\
#     hero-tall@1440x2560:-0.61,-0.083,4.15:-0.61,-0.083,0:70:8:0:-0.3,-0.15,0.95:90"
# Wide: 70 mm from 3.34 m above the top, so the frame (1.72 x 0.97 m) stays inside the island's 2.95 x 1.10 m top
# and shows only stone, edge to edge. Tall: the same, turned 90 degrees, open stone above the props.
import bpy, math, os, sys
from mathutils import Vector
argv = sys.argv[sys.argv.index('--') + 1:]
opt = {argv[i][2:]: argv[i + 1] for i in range(0, len(argv) - 1, 2)}
W, H = map(int, opt['res'].split('x'))
RES = {}
sc = bpy.context.scene
cd = bpy.data.cameras.new('HeroCam'); cd.sensor_width = 36; cd.clip_start = 0.05; cd.clip_end = 60
cd.dof.use_dof = True; cd.dof.aperture_blades = 7; cd.dof.aperture_rotation = 0.3
cam = bpy.data.objects.new('HeroCam', cd); sc.collection.objects.link(cam); sc.camera = cam
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100
sc.cycles.samples = int(opt['samples']); sc.cycles.use_denoising = True
for o in sc.objects:
    if o.name.startswith('Ceiling'): o.visible_camera = opt.get('ceiling','1')=='1'
# At 4K from above the leaves are seen close. Their UVs reach past the scanned leaf's outline near the edges and
# tip (the modelled outlines are fuller than the scan), so the scan's black backdrop showed as a dark rim. Pull the
# UVs in toward the midrib so every leaf samples only leaf.
for o in sc.objects:
    k = 0.5 if o.name.startswith('Olive leaf') else 0.62 if o.name.startswith('Lemon leaf') else 0
    if k and o.type == 'MESH':
        uv = o.data.uv_layers.get('UV')
        if uv:
            for d in uv.data: d.uv = (0.25 + (d.uv.x - 0.25) * k, 0.3 + (d.uv.y - 0.25) / 0.62 * 0.5)
# The draped napkin's cloth sim leaves rounded, board-like corners that read as fake from straight above: not in
# the hero.
nap = sc.objects.get('Napkin')
if nap: nap.hide_render = True
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
for d in prefs.devices: d.use = d.type == 'OPTIX'
sc.cycles.device = 'GPU'
sc.render.image_settings.file_format = opt.get('fmt', 'PNG')
if sc.render.image_settings.file_format == 'PNG': sc.render.image_settings.color_depth = '16'
os.makedirs(opt['out'], exist_ok=True)
for spec in opt['shots'].split(';'):
    p = spec.split(':'); name = p[0]
    if '@' in name: name, r = name.split('@'); sc.render.resolution_x, sc.render.resolution_y = map(int, r.split('x'))
    else: sc.render.resolution_x, sc.render.resolution_y = W, H
    loc = Vector(map(float, p[1].split(','))); at = Vector(map(float, p[2].split(',')))
    d = (at - loc).normalized()
    cam.location = loc
    cam.rotation_euler = (math.acos(max(-1, min(1, -d.z))), 0, math.atan2(-d.x, d.y) + (math.radians(float(p[7])) if len(p) > 7 else 0))
    cd.lens = float(p[3]); cd.dof.aperture_fstop = float(p[4])
    cd.shift_y = float(p[5]) if len(p) > 5 and p[5] else 0.0
    f = Vector(map(float, p[6].split(','))) if len(p) > 6 else at
    cd.dof.focus_distance = (f - loc).length
    sc.render.filepath = os.path.join(opt['out'], name)
    bpy.ops.render.render(write_still=True)
    print('DONE', name)
