# Homepage scene — how the imagery is made

> **2026-12-17: the homepage hero is now one still photograph, not the scroll move.** `render_hero.py` renders
> it from this scene (straight down on the LX island, 70 mm f/8, napkin hidden, leaf UVs pulled inside the scan),
> `export_hero.py` writes `assets/hero/lx-{wide,tall}-*.webp` (tall turned 180 degrees so the props sit at the top
> of a phone). The scroll-move notes below describe the retired hero; `assets/scene/` is no longer loaded.

The hero was one scroll-scrubbed camera move through one kitchen, in three legs: from a top-down plan view of
a Calacatta LX Gold island down to its mitred edge, across the aisle to the sink run in Calacatta LX Noir,
then back to show the whole kitchen. It is a real 3D render (Blender 5.2, Cycles), so the veining, the lemons
and the leaves are identical in every frame and nothing drifts while the camera moves.

## What is in the scene

| Piece | Source |
|---|---|
| Island top | Columbia's own LX Gold slab photo (`tex/slab-lx-gold-tex.png`, the site's slab image upscaled 4x). The 10 cm mitred apron is UV-unfolded from the top, so a vein that reaches the edge carries straight down the apron, as it does on a real mitred edge cut from one slab. `SLAB_OFF` places the slab's strongest vein over the front edge. |
| Sink run top and backsplash | Columbia's LX Noir slab photo (`tex/slab-lx-noir-x4.png`, upscaled 4x with Real-ESRGAN). Counter, sink cut-out and the 600 mm backsplash up to the wall cabinets are unfolded from one slab, so the black veins fold up the backsplash; past 3.2 m the slab mirrors, as a bookmatched second slab does. |
| Wall cabinets | Modelled: handleless walnut doors to the ceiling in two tiers, over the base units' divisions, with a 12 mm shadow gap at the ceiling and the doors dropping 25 mm below the carcass as a finger pull. An integrated walnut hood with a brass band stands 160 mm proud over the cooktop. A 3000 K LED strip under them washes the backsplash and shows in the polished stone. |
| Lemons | Poly Haven `lemon` scan (CC0), dropped into the bowl with a rigid-body sim |
| Lemon and olive leaves | ambientCG `Leaf001` scan (CC0) for colour and veins, on modelled leaf outlines; olive leaves in opposite pairs, each pair turned about 90 degrees |
| Napkin | Cloth sim draped over the front edge; Poly Haven `rough_linen` weave and height map (CC0), recoloured to oatmeal, with slubs |
| Wear on the props | ambientCG `Fingerprints002`, `SurfaceImperfections003`, `Scratches005` (CC0) on the brass, porcelain, glass and stone; `Metal009` brushing on the steel sink |
| Cutting board, crock | Poly Haven `wooden_cutting_board`, `ceramic_pot` (CC0) |
| Floor, walnut | Poly Haven `herringbone_parquet` and `smoked_walnut_veneer` (CC0), darkened |
| Walls | ambientCG `Plaster001` scan (CC0) for the trowel marks, mottling and sheen, under our own warm limewash tone; satin-painted 80 mm skirting |
| Plants on the run | Poly Haven `potted_plant_02` (syngonium, scaled to 55%) and `potted_plant_04` (haworthia) (CC0) |
| Print | Modelled: a procedural ink-wash landscape on cotton rag with a red seal, in a wide mat |
| Light | Poly Haven `meadow` HDRI through steel-framed windows and a glass wall, plus a low warm sun (0.8 degrees wide, like the real sun). Eight recessed 2700 K downlights are on, dimmed low, as most kitchens are by day. The glass reflects the room faintly for the camera only, so it never dims the daylight. A fog-glow pass in the compositor gives the windows a lens's soft halation; its size is relative to the frame, so the stills and the frames match |
| Bowl, vase, tray, cups, faucet, sink, room | Modelled in `build_scene.py`: thrown stoneware with throwing rings, iron specks, pinholes and an unglazed foot; spun and brushed brass; porcelain with an unglazed foot ring |

Every prop is seated on the surface below it after its wobble and subdivision (`seat()`), because even a
half-millimetre gap lets light under it and kills the contact shadow.

Assets are not in git (about 260 MB with the slab textures). They live in `C:\dev\columbia-quartz-source\3d\`:
`assets/` (each folder has the downloader's `LICENSE.txt`), `tex/`, `scene.blend` and `renders/`.
Re-download with the `cc0-assets` skill if needed. The two slab textures are the site's own slab photos
(`assets/img/slab-lx-gold.jpg`, `slab-lx-noir.jpg`) upscaled 4x with Real-ESRGAN (`realesrgan-ncnn-vulkan`,
model `realesrgan-x4plus`), saved as `tex/slab-lx-gold-tex.png` and `tex/slab-lx-noir-x4.png`.

## Rebuild

```bash
B=C:/dev/tools/blender-5.2.3-windows-x64/blender.exe
SRC=C:/dev/columbia-quartz-source/3d
"$B" -b --factory-startup --python tools/scene/build_scene.py -- --src $SRC   # ~4 min, writes $SRC/scene.blend
bash tools/scene/render_all.sh $SRC                                           # ~2 hours on an RTX 4070 SUPER
```

`render_all.sh` renders, then runs `export_frames.py` (needs Pillow + numpy), which writes:

- `assets/scene/d/000–287.webp`: the move, 1920×1080, for landscape screens
- `assets/scene/m/000–287.webp`: the move rendered in true 9:16 with its own framing, 720×1280, for phones
- `{plan,elevation,sink,kitchen}-*.webp`: the four stops rendered again at 3840×2160 and 1440×2560,
  exported at 3840/2560/1600 wide and 2400/1800/1200 tall

Every image gets the same gentle vignette in `export_frames.py`, so a still and the frame it stands in for
match exactly and the page can swap between them with no visible seam.

## Camera

`render_move.py` holds the whole move. Frames 0–119 are leg 1 (`PATHS`): straight down from 2.6 m, craning
down to a view 2.7 m out and 0.63 m above the top, with a slight lens shift (as an architectural
photographer would) so the edge sits low in frame; focal length and aperture ease from 50 mm f/11 to
70 mm f/5.6 (tall: 58 mm to 100 mm). Frames 120–191 glide to the sink view and 192–287 pull back to the
kitchen view (`SHOTS`: position, aim, lens, shift). Wide ends on a three-quarter view of the whole room;
tall pulls straight back from the sink to look down the island at the sink wall, which suits a 9:16 frame.
The ceiling is hidden from the camera only in leg 1, while the camera is above it.

Frames are evenly spaced along each leg; `home.js` eases each leg's ends.

## How the page uses them

`LEGS` in `assets/js/home.js` maps scroll progress to frames: leg 1 starts with the first scroll, and each
leg lands on a stop where its 4K still swaps in (`data-hold` on the layers in `index.html`). The plan still
is layered above the frame canvas and fades out only once the move starts, so the first view is always the
sharp 4K render; each stop's frame is the same picture as its still, so the hand-overs are invisible.

- Frame count or sizes change: update `data-frames` / `data-size-*` on the canvas in `index.html`.
- Any image changes: bump `data-rev` and every `?v=` on scene images; `/assets/` is cached for 7 days by URL.
- Callouts and name tags: `render_move.py --notes x1,x2,...` (with the `--res` of the framing, since the
  projection depends on the aspect) prints where points on the island's front edge
  land in its stop frame, and where each name tag's spot (`TAGS`) lands at each stop. `render_all.sh` writes
  these lines to `renders/render.log`; copy them into `NOTES` in `home.js`.
- Timing: `LEGS` and the in/out ranges next to it in `home.js`, the finale's `data-in`/`data-out` and the
  `data-hold` ranges in `index.html`.
- Closing logo: extra scroll after the story (`--coda` on `.scene` in `home.css`, in vh; the story's own
  length is `--story`), so the story's timing never changes with it. Its choreography is `CODA_*` in
  `home.js`.

## Patching a few props without a full re-render

The lemons (rigid-body) and the napkin (cloth) don't settle identically on every rebuild, so a rebuilt scene
differs from the shipped frames in more than the change you made. To change only a few props:

```bash
# render only where a world-space box lands in each frame; Bowl/Lemon/Napkin cut out as transparent holes
"$B" -b $SRC/scene.blend --python tools/scene/render_move.py -- --cam wide --res 1920x1080 --frames 0-287 \
     --samples 256 --box x0,x1,y0,y1,z0,z1 --holdout Bowl,Lemon,Napkin --out $SRC/renders/patch/wide
# blend each patch into the shipped WebP, only where the picture changed (feathered, clear of the holes)
python tools/scene/patch_frames.py $SRC/renders/patch/wide assets/scene/d 84
```

Stills: run `patch_frames.py` once per size with `--map 000=plan-3840.webp,119=elevation-3840.webp,...`.
2026-12-10: used to move the two espresso saucers fully inside the tray (Cup A's saucer ran through its rim),
box `-0.43,-0.02,-0.50,-0.10,0.92,0.99`.

## Dense scroll sequence (2026-12-11, live)

The hero now plays 1028 pictures per framing (`assets/scene/w/NNNN.webp` 1920x1080, `assets/scene/t/` 720x1280),
spaced so nothing on screen moves more than ~10 px between neighbours. Camera frames 0..287 still drive LEGS,
stops and copy timing in home.js; STEPS maps them to pictures.

1. `motion_probe.py` (blender, per framing) -> `motion-{wide,tall}.txt`: px of motion per camera step.
2. `dense_steps.py [budget]` -> `steps.json` (paste into home.js STEPS; STEP_PX comes from motion.json).
3. `render_dense.sh` -> renders stills + both sequences (resumable: re-run skips finished pictures).
4. `warp_table.py` (per framing) -> `assets/scene/warp-{wide,tall}.json`: per-picture affine + fit residual;
   home.js warps decoded pictures to the playhead and only cross-fades pairs with a small residual.
5. `export_dense.py` -> vignette + WebP into w/, t/ and the stills.
`export_frames.py` is the old 288-frame path (d/, m/), kept for reference.
