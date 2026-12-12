#!/usr/bin/env bash
# Render the dense scroll sequence (steps.json) plus the matching stills, resumable (re-run skips done pictures).
# usage: bash tools/scene/render_dense.sh [source-3d-dir]   then: python tools/scene/export_dense.py
set -euo pipefail
SRC=${1:-C:/dev/columbia-quartz-source/3d}
BLENDER=${BLENDER:-C:/dev/tools/blender-5.2.3-windows-x64/blender.exe}
HERE=$(cd "$(dirname "$0")" && pwd)
OUT="$SRC/renders/dense"; LOG="$OUT/render.log"
mkdir -p "$OUT"; touch "$LOG"
run() {
  "$BLENDER" -b "$SRC/scene.blend" --python "$HERE/render_move.py" -- "$@" 2>&1 \
    | grep --line-buffered -E "FRAME_DONE|RENDER_OK|^NOTES|Traceback|Error:" | tee -a "$LOG" | grep -q RENDER_OK
}
EDGE="-0.8,-0.75,-0.7,-0.6,-0.5,-0.45,-0.4,-0.35,-0.3"
[ -f "$OUT/stills/wide/287.png" ] || run --cam wide --res 3840x2160 --frames 0,119,191,287 --samples 512 --out "$OUT/stills/wide" --notes "$EDGE"
[ -f "$OUT/stills/tall/287.png" ] || run --cam tall --res 1440x2560 --frames 0,119,191,287 --samples 512 --out "$OUT/stills/tall" --notes "$EDGE"
run --cam wide --res 1920x1080 --samples 256 --steps "$HERE/steps.json" --out "$OUT/wide"
run --cam tall --res 720x1280 --samples 256 --steps "$HERE/steps.json" --out "$OUT/tall"
echo ALL_DONE | tee -a "$LOG"
