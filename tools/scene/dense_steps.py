# Frame spacing for the scroll sequence: each 1-frame step of the camera path (k -> k+1, k = 0..286, the
# "camera frames" home.js's LEGS and stops count in) is split into enough pictures that nothing on screen moves
# more than BUDGET px between neighbouring pictures, at 1920 wide (16:9) and at 720 wide (9:16).
# Input: motion_probe.py output for both framings. Output: steps.json, the split count per step (home.js
# rebuilds the k of every picture from it, render_move.py --steps renders exactly those k).
import json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
BUDGET = float(sys.argv[1]) if len(sys.argv) > 1 else 10
def load(n):
    return {float(l.split()[1]): float(l.split()[2]) for l in open(os.path.join(HERE, f'motion-{n}.txt')) if l.startswith('MOTION')}
w, t = load('wide'), load('tall')
steps = [max(1, math.ceil(max(w[k], t[k]) / BUDGET)) for k in range(287)]
json.dump(steps, open(os.path.join(HERE, 'steps.json'), 'w'), separators=(',', ':'))
print('pictures', sum(steps) + 1, 'per leg', sum(steps[:119]), sum(steps[119:191]), sum(steps[191:]))
