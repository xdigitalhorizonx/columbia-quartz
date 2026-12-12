/* Columbia Quartz homepage.
   One requestAnimationFrame loop drives everything (the digitalhorizon.dev pattern): the scrubbed
   plan-to-elevation frame sequence, story beats, veils, annotations, the scrubbed statement, parallax,
   the velocity marquee and the header. Lenis smooths wheel input and is built lazily.
   html.motion (set before first paint) gates every animated state; without it the page is static. */
(() => {
  const html = document.documentElement;
  const MOTION = html.classList.contains('motion');
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const damp = (c, t, rate, dt) => c + (t - c) * (1 - Math.exp(-rate * dt));
  const isTall = () => innerWidth / innerHeight < 0.9;
  const styleCache = new WeakMap();
  const setStyle = (el, prop, val) => {            // skip writes that would not change anything
    let c = styleCache.get(el); if (!c) styleCache.set(el, (c = {}));
    if (c[prop] === val) return; c[prop] = val; el.style[prop] = val;
  };

  /* ---------- masked words ---------- */
  function splitWords(el) {
    el.setAttribute('aria-label', el.textContent.trim().replace(/\s+/g, ' '));
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
            const wi = document.createElement('span'); wi.className = 'wi'; wi.textContent = part;
            wi.style.setProperty('--i', i++);
            w.appendChild(wi); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(el);
    return [...el.querySelectorAll('.wi')];
  }

  /* ---------- reveals on enter ---------- */
  if (MOTION) {
    document.querySelectorAll('[data-words]').forEach(splitWords);
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in'); io.unobserve(e.target);
    }), { rootMargin: '0px 0px -6% 0px' });
    document.querySelectorAll('[data-reveal], [data-words]').forEach((el) => io.observe(el));
  }

  /* ---------- Lenis, built on idle or first input ---------- */
  let lenis = null;
  function startLenis() {
    if (lenis || !MOTION || !window.Lenis) return;
    lenis = new window.Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
    if (menuOpen) lenis.stop();
  }
  if (MOTION) {
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((ev) => addEventListener(ev, startLenis, { once: true, passive: true }));
    (window.requestIdleCallback || ((f) => setTimeout(f, 1200)))(startLenis, { timeout: 2000 });
  }
  const scrollToY = (y) => {
    if (lenis) lenis.scrollTo(y, { duration: 1.4 });
    else scrollTo({ top: y, behavior: MOTION ? 'smooth' : 'auto' });
  };

  /* ---------- header + menu ---------- */
  const head = document.querySelector('[data-head]');
  const menuBtn = document.querySelector('[data-menu]');
  let menuOpen = false;
  function setMenu(open) {
    menuOpen = open;
    head.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    if (lenis) open ? lenis.stop() : lenis.start();
    document.body.style.overflow = open ? 'hidden' : '';
  }
  menuBtn.addEventListener('click', () => setMenu(!menuOpen));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) { setMenu(false); menuBtn.focus(); } });

  document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (id === '#') return;
    const target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    if (menuOpen) setMenu(false);
    scrollToY(target.getBoundingClientRect().top + scrollY);
    history.replaceState(null, '', id);
  }));

  /* ---------- the scene ---------- */
  const scene = document.querySelector('[data-scene]');
  const pin = scene.querySelector('.scene-pin');
  const canvas = scene.querySelector('.scene-canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const planStill = scene.querySelector('.scene-still--plan');
  const planVeil = scene.querySelector('.plan-veil');
  // stills that swap in where the camera stops: in over a..b, out over c..d (data-hold="a,b,c,d")
  const holds = [...scene.querySelectorAll('[data-hold]')].map((el) => ({ el, r: el.dataset.hold.split(',').map(Number), late: el.hasAttribute('data-late') }));
  const beats = [...scene.querySelectorAll('[data-beat]')].map((el) => ({
    el, a: +el.dataset.in, b: +el.dataset.out,
    parts: [...el.querySelectorAll('[data-part]')], hero: el.classList.contains('beat--hero'),
  }));
  const coda = scene.querySelector('[data-coda]'), codaMark = coda.querySelector('.coda-mark');
  const kitchenStill = scene.querySelector('.scene-layer--kitchen .scene-still');
  const closingBeat = scene.querySelector('.beat--whole');

  // Choreography (scene progress 0..1). One continuous camera move in three legs (render_move.py):
  // [start, end, first frame, last frame]. Leg 1 starts with the first scroll: the plan still hands over to
  // the frames at once (frame 0 is the same picture) and lands on the island's edge, where the edge copy and
  // callouts hold; leg 2 glides across to the Polaris sink run, leg 3 pulls back to the whole kitchen. Each
  // stop swaps in its 4K still (data-hold in index.html) and shows the stones' name tags.
  const LEGS = [[0.0093, 0.2333, 0, 119], [0.3833, 0.5833, 119, 191], [0.6833, 0.9167, 191, 287]];
  const PLAN_OUT = [0.0047, 0.0117], SHADE_OUT = [0, 0.056];
  // the shade under the story copy leads each beat in and trails it out, so back-to-back beats share one veil
  const VEIL_LEAD = 0.035, VEIL_TRAIL = 0.02;
  const LINES = [0.27, 0.3067, 0.353, 0.375], LABELS = [0.29, 0.3267, 0.353, 0.375];
  const TAG_AT = { 119: [0.29, 0.3267, 0.353, 0.375], 191: [0.6, 0.627, 0.66, 0.683], 287: [0.933, 0.96, 2, 2] };
  const BEAT_IN = 0.035, BEAT_OUT = 0.03, PART_STAGGER = 0.01, PART_RISE = 16;
  // The coda is extra scroll after the story (--coda in home.css), so the story keeps its timing. Over it (0..1)
  // the kitchen's name tags step aside, the logo comes into focus while the camera eases in a touch, and it
  // holds; once the pin lets go, it fades over the first CODA_EXIT of a screen as the next section arrives,
  // lagging the scroll a little, and the header's logo takes over again.
  const CODA_TAGS_OUT = [0, 0.3], CODA_IN = [0.12, 0.62], CODA_EXIT = 0.55, CODA_LAG = 0.35, CODA_PUSH = 0.025;
  let codaShare = 0;
  function readCoda() {
    const cs = getComputedStyle(scene), s = parseFloat(cs.getPropertyValue('--story')), c = parseFloat(cs.getPropertyValue('--coda'));
    codaShare = s > 0 && c > 0 ? c / (s + c) : 0;
    coda.style.setProperty('--coda-bottom', `${closingBeat.offsetHeight}px`);   // centre the logo above the closing copy
  }
  const inOut = (r, p) => smooth(r[0], r[1], p) * (1 - smooth(r[2], r[3], p));
  function frameAt(p) {                      // frames are spaced by camera motion; ease each leg's ends
    for (let i = LEGS.length - 1; i > 0; i--) if (p >= LEGS[i][0]) return LEGS[i][2] + smooth(LEGS[i][0], LEGS[i][1], p) * (LEGS[i][3] - LEGS[i][2]);
    return smooth(LEGS[0][0], LEGS[0][1], p) * LEGS[0][3];
  }

  // Frames arrive as encoded blobs, leg by leg. Only a small window around the playhead is decoded, off the
  // main thread, into canvas-sized ImageBitmaps, so a draw is a plain blit.
  // The camera path counts in camera frames 0..287 (LEGS, stops, curF). The pictures are denser: camera step
  // k -> k+1 is split into STEPS[k] evenly spaced pictures, so nothing on screen moves more than ~10 px between
  // neighbours (tools/scene/dense_steps.py writes the table from the camera path; render_move.py --steps renders it).
  const STEPS = [2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,1,1,1,1,1,1,1,1,1,1,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,7,7,7,7,7,7,7,7,7,7,7,7,7,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,5,5,5,5,5,5,5,5,5,4,4,4,4,4,4,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,3,3,3,3,3,3,3,3,3,3,3,3,3,3];
  const KMAX = STEPS.length, BASE = [0];
  STEPS.forEach((n, k) => BASE.push(BASE[k] + n));
  const N = BASE[KMAX] + 1;                                   // pictures
  // STEP_PX[k]: the most anything on screen moves over camera step k, in px (1920-wide 16:9 or 720-wide 9:16,
  // whichever is more); PX[i] is the running total at picture i, so PX[j] - PX[i] is how far apart two pictures are.
  const STEP_PX = [11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,11,10,10,10,10,10,10,10,10,10,10,13,13,13,14,14,14,14,15,15,15,15,16,16,16,17,17,17,18,18,18,18,19,19,21,21,21,22,22,22,23,23,23,23,24,24,24,24,24,24,24,25,25,25,25,25,25,25,26,26,26,26,26,26,26,26,69,69,68,68,67,66,66,65,64,64,63,62,60,60,59,59,59,59,59,58,58,58,58,57,57,56,56,56,55,55,55,54,54,54,53,53,52,52,52,51,51,50,50,49,49,48,48,47,47,46,45,32,32,32,31,31,30,30,29,29,29,28,28,28,28,27,27,27,26,26,26,26,27,27,27,27,27,27,27,26,26,27,27,27,27,28,28,28,28,28,44,44,45,45,45,45,46,46,46,46,45,45,45,45,45,45,45,45,44,44,44,44,43,43,43,43,42,42,42,42,42,41,41,41,40,40,40,40,39,39,39,38,38,38,37,37,37,36,36,36,35,35,34,34,34,33,33,33,32,32,32,31,31,30,30,29,28,28,27,27,27,26,26,26,26,25,25,24];
  const PX = [0];
  STEPS.forEach((n, k) => { for (let j = 0; j < n; j++) PX.push(PX[PX.length - 1] + STEP_PX[k] / n); });
  const picAt = (k) => { const i = Math.min(KMAX - 1, Math.floor(k)); return BASE[i] + (k - i) * STEPS[i]; };
  if (+canvas.dataset.frames !== N) console.warn('scene: data-frames', canvas.dataset.frames, '!= pictures', N);
  const SRC = { wide: canvas.dataset.sizeWide.split('x').map(Number), tall: canvas.dataset.sizeTall.split('x').map(Number) };
  const WINDOW = 7, MAX_DECODES = 2;   // two decodes in flight: decoding runs off the main thread, more hitches it
  const SAVE_DATA = !!(navigator.connection && navigator.connection.saveData);   // keep the stills, skip the sequence
  let tall = isTall();
  let blobs = [], bitmaps = new Map(), decoding = new Set(), loadGen = 0, bmpGen = 0, loadingStarted = false;
  let curF = 0, lastDrawn = -1, needsDraw = true, canvasReady = false, cw = 0, ch = 0, crop = [0, 0, 1, 1];

  function frameOrder() {                    // the stops first, then every leg coarse, then finer and finer
    const order = [], seen = new Set();
    const add = (i) => { if (i < N && !seen.has(i)) { seen.add(i); order.push(i); } };
    const legs = LEGS.map((l) => [BASE[l[2]], l[3] >= KMAX ? N - 1 : BASE[l[3]]]);
    legs.forEach(([a, b]) => { add(a); add(b); });
    for (let s = 64; s >= 1; s >>= 1) for (const [f0, f1] of legs) for (let i = f0; i <= f1; i += s) add(i);   // all legs coarse first
    return order;
  }
  function loadFrames() {
    loadingStarted = true;
    if (SAVE_DATA) return;
    const gen = ++loadGen, dir = tall ? canvas.dataset.framesTall : canvas.dataset.framesWide;
    blobs = new Array(N); dropBitmaps();
    warp = null;
    fetch(`${canvas.dataset.warp}${tall ? 'tall' : 'wide'}.json?v=${canvas.dataset.rev}`).then((r) => (r.ok ? r.json() : null))
      .then((w) => {
        if (gen !== loadGen || !w || !w.m || w.m.length !== N - 1) return;
        warp = w.m; RES = [0]; w.r.forEach((r) => RES.push(RES[RES.length - 1] + r)); needsDraw = true;
      }).catch(() => {});
    const queue = frameOrder(); let active = 0;
    const pump = () => {
      while (active < 6 && queue.length) {
        const i = queue.shift(); active++;
        fetch(`${dir}${String(i).padStart(4, '0')}.webp?v=${canvas.dataset.rev}`).then((r) => (r.ok ? r.blob() : null)).then((b) => {
          if (gen === loadGen && b) blobs[i] = b;
        }).catch(() => {}).finally(() => { active--; if (gen === loadGen) pump(); });
      }
    };
    pump();
  }
  function dropBitmaps() {
    bmpGen++; bitmaps.forEach((b) => b.close()); bitmaps.clear(); decoding.clear();
    lastDrawn = -1; lastMix = -1; needsDraw = true; canvasReady = false;
  }
  function sizeCanvas() {
    const w = pin.clientWidth, h = pin.clientHeight, [iw, ih] = tall ? SRC.tall : SRC.wide;
    const s = Math.max(w / iw, h / ih);                         // CSS px per source px (cover)
    const scale = Math.min(window.devicePixelRatio || 1, 2, 1 / s); // never upsample in the backing store
    cw = Math.round(w * scale); ch = Math.round(h * scale);
    canvas.width = cw; canvas.height = ch;
    const sw = w / s, sh = h / s; crop = [(iw - sw) / 2, (ih - sh) / 2, sw, sh];
    dropBitmaps();
  }
  // Decode outward from the playhead, the way it is heading first (AHEAD pictures that side, WINDOW the other).
  // On a fast scroll there isn't time to decode every picture it passes, so it decodes a coarser grid: every
  // `stride`-th picture (a power of two, so the grids nest and a change of speed keeps what is decoded), with
  // stride set by how many pictures per second the decoders are actually managing.
  const AHEAD = 12;
  let heading = 1, lastF = 0, stride = 1, decodeMs = 12;
  function decodeAround(center) {
    const g = bmpGen, ahead = heading >= 0 ? AHEAD : WINDOW, behind = heading >= 0 ? WINDOW : AHEAD;
    center = Math.round(center / stride) * stride;
    for (let d = 0; d <= Math.max(ahead, behind) && decoding.size < MAX_DECODES; d++) {
      const fwd = d <= ahead ? center + heading * d * stride : -1, back = d && d <= behind ? center - heading * d * stride : -1;
      for (const i of d ? [fwd, back] : [center]) {
        if (i < 0 || i >= N || !blobs[i] || bitmaps.has(i) || decoding.has(i) || decoding.size >= MAX_DECODES) continue;
        decoding.add(i);
        const t0 = performance.now();
        createImageBitmap(blobs[i], crop[0], crop[1], crop[2], crop[3], { resizeWidth: cw, resizeHeight: ch, resizeQuality: 'high' })
          .then((bmp) => {
            decodeMs += (performance.now() - t0 - decodeMs) * 0.2;
            if (g !== bmpGen) return bmp.close();
            bitmaps.set(i, bmp); needsDraw = true;
          })
          .catch(() => {}).finally(() => decoding.delete(i));
      }
    }
    bitmaps.forEach((b, i) => { const k = (i - center) * heading / stride; if (k > AHEAD + 2 || k < -(WINDOW + 2)) { b.close(); bitmaps.delete(i); } });
  }
  // f is a fractional picture index; the picture should move on every refresh, even on a 120-180 Hz screen and
  // even when the decoders can't keep up. So each decoded picture is WARPED to f: warp-{wide,tall}.json holds, per
  // picture, the 2D affine that carries it onto the next one (fitted to the camera path by warp_table.py; what it
  // can't express, parallax, is ~1 px per picture). The nearest decoded pictures either side of f are warped to f
  // and cross-faded by where f sits between them; aligned like that, their small leftover misfit reads as a touch
  // of softness, not a double outline. Where the camera path has strong parallax (late leg 1, tilting to eye
  // level) the misfit adds up fast, so a pair is only cross-faded when neighbours or when their summed misfit
  // (RES, from the table) is at most BLEND_RES px; otherwise the nearest of the two is warped to f alone.
  // Pictures further than WARP_PX of motion from f aren't warped at all: the nearest one is drawn as it is.
  const WARP_PX = 40, BLEND_RES = 2.5;
  let warp = null, RES = null, lastMix = -1, frameSpeed = 0;
  const I6 = [1, 0, 0, 0, 1, 0];
  const mul = (p, q) => [                                    // p after q (2x3 affines [a b c; d e f])
    p[0] * q[0] + p[1] * q[3], p[0] * q[1] + p[1] * q[4], p[0] * q[2] + p[1] * q[5] + p[2],
    p[3] * q[0] + p[4] * q[3], p[3] * q[1] + p[4] * q[4], p[3] * q[2] + p[4] * q[5] + p[5]];
  const part = (m, t) => m.map((v, i) => I6[i] + (v - I6[i]) * t);   // a fraction t of a small affine
  const inv = (m) => {
    const det = m[0] * m[4] - m[1] * m[3], a = m[4] / det, b = -m[1] / det, d = -m[3] / det, e = m[0] / det;
    return [a, b, -(a * m[2] + b * m[5]), d, e, -(d * m[2] + e * m[5])];
  };
  function toF(j, f) {                                      // picture j -> the view at f (normalized coords)
    const i0 = Math.floor(f), t = f - i0;
    if (j <= i0) {
      let m = I6;
      for (let i = j; i < i0; i++) m = mul(warp[i], m);
      return t > 0 && warp[i0] ? mul(part(warp[i0], t), m) : m;
    }
    let m = warp[i0] && t > 0 ? part(warp[i0], 1 - t) : I6;      // f -> i0+1 ... -> j, then inverted
    for (let i = i0 + 1; i < j; i++) m = mul(warp[i], m);
    return inv(m);
  }
  function drawWarped(j, f, alpha) {
    const m = warp ? toF(j, f) : I6, [iw, ih] = tall ? SRC.tall : SRC.wide;
    const sx = iw * cw / crop[2], sy = ih * ch / crop[3], ox = -crop[0] * cw / crop[2], oy = -crop[1] * ch / crop[3];
    ctx.setTransform(m[0], (sy / sx) * m[3], (sx / sy) * m[1], m[4],
      sx * m[2] + ox - m[0] * ox - (sx / sy) * m[1] * oy, sy * m[5] + oy - (sy / sx) * m[3] * ox - m[4] * oy);
    ctx.globalAlpha = alpha; ctx.drawImage(bitmaps.get(j), 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
  }
  function drawPair(lo, hi, f) {
    const a = hi > lo ? (f - lo) / (hi - lo) : 0;
    const mix = lo * 4096 + hi + Math.round(f * 256) / 256;  // skips no-op redraws
    if (mix === lastMix && !needsDraw) return;
    // the picture that is enlarged by its warp goes first, so a shrunk one never leaves the canvas edge bare
    const first = a < 0.5 ? lo : hi, second = first === lo ? hi : lo;
    drawWarped(first, f, 1);
    if (second !== first) drawWarped(second, f, first === lo ? a : 1 - a);
    lastMix = mix; lastDrawn = -1; needsDraw = false; canvasReady = true;
  }
  function drawFrame(f, speed = 0) {
    if (f !== lastF) { heading = f > lastF ? 1 : -1; lastF = f; }
    const rate = MAX_DECODES * 1000 / Math.max(2, decodeMs);            // pictures/s the decoders keep up with
    const want = speed / (rate * 0.7);
    stride = want <= 1 ? 1 : Math.min(16, 2 ** Math.ceil(Math.log2(want)));
    decodeAround(f + heading * stride * 0.5);
    let lo = -1, hi = -1;
    const i0 = Math.floor(f), pf = PX[Math.min(N - 1, i0)] + (f - i0) * ((PX[i0 + 1] ?? PX[i0]) - PX[i0]);
    for (let d = 0; i0 - d >= 0 && pf - PX[i0 - d] <= WARP_PX && lo < 0; d++) if (bitmaps.has(i0 - d)) lo = i0 - d;
    for (let d = i0 === f ? 0 : 1; i0 + d < N && PX[i0 + d] - pf <= WARP_PX && hi < 0; d++) if (bitmaps.has(i0 + d)) hi = i0 + d;
    if (warp && lo >= 0 && hi >= 0 && hi - lo > 1 && RES[hi] - RES[lo] > BLEND_RES) {
      const near = f - lo <= hi - f ? lo : hi;
      return drawPair(near, near, f);
    }
    if (warp && (lo >= 0 || hi >= 0)) return drawPair(lo >= 0 ? lo : hi, hi >= 0 ? hi : lo, f);
    if (!warp && lo >= 0 && hi >= 0 && hi - lo <= 1) return drawPair(lo, hi, f);
    const idx = Math.round(f);                              // nothing to blend: nearest decoded picture
    let j = -1;
    for (let d = 0; d < N && j < 0; d++) { if (bitmaps.has(idx - d)) j = idx - d; else if (bitmaps.has(idx + d)) j = idx + d; }
    if (j < 0 || (j === lastDrawn && !needsDraw)) return;
    ctx.globalAlpha = 1; ctx.drawImage(bitmaps.get(j), 0, 0);
    lastDrawn = j; lastMix = -1; needsDraw = false; canvasReady = true;
  }

  /* annotation callouts and name tags, in fractions of the hold frames (16:9 wide, 9:16 tall);
     render_move.py --notes projects the island's front edge and a spot on each stone into those frames,
     so these sit exactly on the rendered surfaces */
  const notesEl = scene.querySelector('[data-notes]');
  const notesSvg = notesEl.querySelector('svg');
  const noteLabels = Object.fromEntries([...notesEl.querySelectorAll('[data-note]')].map((n) => [n.dataset.note, n]));
  const NOTES = {
    wide: { aspect: 16 / 9, thickness: { x: 0.12, y0: 0.595, y1: 0.717 }, vein: { x: 0.312, y: 0.648, ex: 0.37, ey: 0.55 },
            tags: { 119: { gold: [0.8252, 0.534] }, 191: { noir: [0.3257, 0.5405] }, 287: { gold: [0.6742, 0.4796], noir: [0.2208, 0.4291] } } },
    tall: { aspect: 9 / 16, thickness: { x: 0.2, y0: 0.59, y1: 0.688 }, vein: null,
            tags: { 119: { gold: [0.7425, 0.5699] }, 191: { noir: [0.2293, 0.5128] }, 287: { gold: [0.7677, 0.6854], noir: [0.7094, 0.484] } } },
  };
  const tagEls = Object.fromEntries([...scene.querySelectorAll('[data-tag]')].map((t) => [t.dataset.tag, t]));
  const TAG_DOT = 12, TAG_RISE = 62;     // the dot's place in the tag box (home.css .tag)
  let tagStop = 0, tagPos = {};
  let notePaths = [];
  function layoutNotes() {
    readCoda();
    const W = pin.clientWidth, H = pin.clientHeight;
    const cfg = tall ? NOTES.tall : NOTES.wide;
    const dw = W / H > cfg.aspect ? W : H * cfg.aspect, dh = dw / cfg.aspect;
    const ox = (W - dw) / 2, oy = (H - dh) / 2;
    const P = (x, y) => [ox + x * dw, oy + y * dh];
    let svg = '';
    const t = cfg.thickness, [tx, ty0] = P(t.x, t.y0), [, ty1] = P(t.x, t.y1);
    svg += `<path d="M${tx - 6} ${ty0}H${tx + 6}M${tx} ${ty0}V${ty1}M${tx - 6} ${ty1}H${tx + 6}"/>`;
    place(noteLabels.thickness, tx + 16, (ty0 + ty1) / 2, 'left');
    if (cfg.vein) {
      const v = cfg.vein, [vx, vy] = P(v.x, v.y), [ex, ey] = P(v.ex, v.ey);
      svg += `<circle class="ring" cx="${vx}" cy="${vy}" r="9"/><circle cx="${vx}" cy="${vy}" r="2.5"/>`;
      svg += `<path d="M${vx} ${vy}L${ex} ${ey}H${ex + 18}"/>`;
      place(noteLabels.vein, ex + 22, ey, 'left');
      noteLabels.vein.hidden = false;
    } else noteLabels.vein.hidden = true;
    tagPos = {};                       // per stop: where each label box goes, its dot on the anchor below it
    for (const [stop, tags] of Object.entries(cfg.tags)) {
      tagPos[stop] = {};
      for (const [name, [fx, fy]] of Object.entries(tags)) {
        const [x, y] = P(fx, fy), w = tagEls[name].offsetWidth;
        const flip = x + w - TAG_DOT > W - 16;       // near the right edge the label hangs to the left
        tagPos[stop][name] = [flip ? x - w + TAG_DOT : x - TAG_DOT, y - TAG_RISE, flip];
      }
    }
    tagStop = 0;
    notesSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    notesSvg.innerHTML = svg;
    notePaths = [...notesSvg.querySelectorAll('path, circle')].map((el) => {
      const len = el.tagName === 'path' ? el.getTotalLength() : 0;
      if (len) { el.style.strokeDasharray = len; el.style.strokeDashoffset = len; }
      return { el, len };
    });
  }
  function place(label, x, y, side) {
    const r = label.getBoundingClientRect();
    label.style.transform = `translate3d(${Math.round(side === 'left' ? x : x - r.width)}px, ${Math.round(y - r.height / 2)}px, 0)`;
  }

  let sceneKey = NaN, brandOff = -1;
  function setBrandOff(v) {
    if (v === brandOff) return;
    brandOff = v; head.style.setProperty('--brand-off', String(v));
  }
  function updateScene(dt) {
    const r = scene.getBoundingClientRect(), vh = innerHeight;
    if (r.bottom < 0 || r.top > vh) { setBrandOff(0); return; }
    const travel = Math.max(1, r.height - vh), codaPx = r.height * codaShare, story = Math.max(1, travel - codaPx);
    const p = clamp(-r.top / story);                                     // the camera move and its copy
    const q = codaPx > 0 ? clamp((-r.top - story) / codaPx) : 1;          // the closing logo
    const gone = Math.max(0, -r.top - travel);                           // px the scene has scrolled away
    const target = frameAt(p), prevF = curF;
    curF = Math.abs(target - curF) > KMAX / 3 ? target : damp(curF, target, 16, dt);
    const pic = picAt(curF);
    if (dt > 0) frameSpeed = damp(frameSpeed, Math.abs(pic - picAt(prevF)) / dt, 12, dt);   // eased, so the blend never flickers
    if (!loadingStarted && p > 0) loadFrames();
    drawFrame(pic, frameSpeed);

    if (r.top === sceneKey && !needsDraw) return;
    sceneKey = r.top;
    setStyle(planStill, 'opacity', canvasReady ? String(1 - smooth(PLAN_OUT[0], PLAN_OUT[1], p)) : '1');
    for (const h of holds) {
      // a still leaves only once frames are drawing; without them (Save-Data, slow link) it stays until the next one
      if (h.late) h.el.classList.toggle('is-near', p > h.r[0] - 0.25);
      setStyle(h.el, 'opacity', String(canvasReady ? inOut(h.r, p) : smooth(h.r[0], h.r[1], p)));
    }
    setStyle(planVeil, 'opacity', (1 - smooth(SHADE_OUT[0], SHADE_OUT[1], p)).toFixed(3));

    let veil = 0, heroShade = 0;
    for (const bt of beats) {
      if (bt.hero) {
        const out = smooth(0, bt.b, p);
        setStyle(bt.el, 'transform', `translate3d(0, ${(-90 * out).toFixed(1)}px, 0)`);
        setStyle(bt.el, 'opacity', String(clamp(1 - 1.15 * out)));
        bt.el.inert = out > 0.98;
        heroShade = 1 - smooth(bt.b, bt.b + VEIL_LEAD, p);
        continue;
      }
      veil = Math.max(veil, smooth(bt.a - VEIL_LEAD, bt.a + 0.005, p) * (1 - smooth(bt.b - 0.01, bt.b + VEIL_TRAIL, p)));
      let any = 0;
      bt.parts.forEach((el, k) => {
        const vin = smooth(bt.a + k * PART_STAGGER, bt.a + k * PART_STAGGER + BEAT_IN, p);
        const vout = smooth(bt.b - BEAT_OUT, bt.b, p);
        const v = vin * (1 - vout); any = Math.max(any, v);
        setStyle(el, 'opacity', v.toFixed(3));
        setStyle(el, 'transform', `translate3d(0, ${((1 - vin) * PART_RISE - vout * PART_RISE).toFixed(1)}px, 0)`);
      });
      bt.el.inert = any < 0.02;
    }
    pin.style.setProperty('--veil', veil.toFixed(3));
    pin.style.setProperty('--veil-tall', Math.max(veil, heroShade).toFixed(3));   // phones: the hero copy sits low too

    const ln = inOut(LINES, p), lb = inOut(LABELS, p);
    notePaths.forEach(({ el, len }) => {
      if (len) setStyle(el, 'strokeDashoffset', String(len * (1 - ln)));
      else setStyle(el, 'opacity', String(ln));
    });
    Object.values(noteLabels).forEach((l) => setStyle(l, 'opacity', String(lb)));

    const stop = p < LEGS[1][0] ? 119 : p < LEGS[2][0] ? 191 : 287;
    const tv = inOut(TAG_AT[stop], p) * (stop === 287 ? 1 - smooth(CODA_TAGS_OUT[0], CODA_TAGS_OUT[1], q) : 1);
    for (const [name, el] of Object.entries(tagEls)) {
      const at = tagPos[stop] && tagPos[stop][name];
      if (at && stop !== tagStop) {
        setStyle(el, 'transform', `translate3d(${Math.round(at[0])}px, ${Math.round(at[1])}px, 0)`);
        el.classList.toggle('is-flip', at[2]);
      }
      setStyle(el, 'opacity', at ? tv.toFixed(3) : '0');
    }
    tagStop = stop;

    const lin = smooth(CODA_IN[0], CODA_IN[1], q), lv = lin * (1 - smooth(0, CODA_EXIT * vh, gone));
    setStyle(coda, 'opacity', lv.toFixed(3));
    if (lv > 0) {
      setStyle(codaMark, 'transform', `translate3d(0, ${(gone * CODA_LAG).toFixed(1)}px, 0) scale(${(0.94 + 0.06 * lin).toFixed(4)})`);
      setStyle(codaMark, 'filter', lin < 0.999 ? `blur(${((1 - lin) * 9).toFixed(2)}px)` : 'none');
    }
    setStyle(kitchenStill, 'transform', q > 0 ? `scale(${(1 + CODA_PUSH * smooth(0, 1, q)).toFixed(4)})` : '');
    setBrandOff(Math.round(lv * 100) / 100);
  }

  /* ---------- scrubbed statement ---------- */
  const statement = document.querySelector('.statement');
  const scrubWords = MOTION ? splitWords(statement.querySelector('[data-scrub]')) : [];
  function updateStatement() {
    if (!scrubWords.length) return;
    const r = statement.getBoundingClientRect(), vh = innerHeight;
    if (r.bottom < 0 || r.top > vh) return;
    const p = clamp((vh * 0.85 - r.top) / (vh * 1.2));   // fills while the section arrives, then holds
    const n = scrubWords.length;
    scrubWords.forEach((w, i) => {
      const e = clamp((p - (i / n) * 0.6) / 0.3);
      setStyle(w, 'transform', `translate3d(0, ${((1 - e * (2 - e)) * 112).toFixed(1)}%, 0)`);
    });
  }

  /* ---------- parallax ---------- */
  const parallax = new Set();
  if (MOTION) {
    const pio = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? parallax.add(e.target) : parallax.delete(e.target))), { rootMargin: '20% 0px' });
    document.querySelectorAll('[data-parallax]').forEach((img) => pio.observe(img));
  }
  function updateParallax() {
    const vh = innerHeight;
    parallax.forEach((img) => {
      const r = img.parentElement.getBoundingClientRect();
      const prog = clamp((r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2), -1, 1);
      setStyle(img, 'transform', `translate3d(0, ${(prog * +img.dataset.parallax * 0.55 * r.height).toFixed(1)}px, 0)`);
    });
  }

  /* ---------- velocity marquee ---------- */
  const marquee = document.querySelector('[data-marquee]');
  const track = marquee.querySelector('.marquee-track');
  const marqueeToggle = marquee.querySelector('[data-marquee-toggle]');
  let mx = 0, skew = 0, half = 0, marqueeOn = false, paused = false;
  if (MOTION) {
    track.append(...[...track.children].map((n) => n.cloneNode(true)));
    new IntersectionObserver(([e]) => { marqueeOn = e.isIntersecting; }).observe(marquee);
  }
  marqueeToggle.addEventListener('click', () => {
    paused = !paused;
    html.classList.toggle('paused', paused);
    marqueeToggle.setAttribute('aria-pressed', String(paused));
    marqueeToggle.textContent = paused ? 'Play motion' : 'Pause motion';
  });
  function updateMarquee(dt, velocity) {
    if (!MOTION || !marqueeOn) return;
    if (!half) half = track.scrollWidth / 2;
    const speed = paused ? 0 : 38 + Math.min(Math.abs(velocity) * 9, 520);
    mx -= speed * dt; if (-mx >= half) mx += half;
    skew = paused ? damp(skew, 0, 8, dt) : skew + (clamp(velocity * -0.55, -9, 9) - skew) * 0.12;
    setStyle(track, 'transform', `translate3d(${mx.toFixed(1)}px, 0, 0) skewX(${skew.toFixed(2)}deg)`);
  }

  /* ---------- magnetic buttons + lit card borders ---------- */
  if (MOTION && FINE) {
    document.querySelectorAll('[data-magnetic]').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.transform = `translate3d(${((e.clientX - r.left - r.width / 2) * 0.32).toFixed(1)}px, ${((e.clientY - r.top - r.height / 2) * 0.32).toFixed(1)}px, 0)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }
  if (FINE) {
    document.querySelectorAll('[data-spotlight]').forEach((grid) => {
      const cards = [...grid.children]; let raf = 0, ex = 0, ey = 0;
      grid.addEventListener('pointermove', (e) => {
        ex = e.clientX; ey = e.clientY;
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          cards.forEach((c) => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', `${ex - r.left}px`); c.style.setProperty('--my', `${ey - r.top}px`); });
        });
      });
      grid.addEventListener('pointerleave', () => cards.forEach((c) => { c.style.setProperty('--mx', '-999px'); c.style.setProperty('--my', '-999px'); }));
    });
  }

  /* ---------- header state ---------- */
  const toned = [...document.querySelectorAll('[data-tone]')];
  let lastY = scrollY;
  function updateHead() {
    const y = scrollY, pinnedUntil = scene.offsetTop + scene.offsetHeight - innerHeight;
    if (MOTION ? y < pinnedUntil + 4 : y < 8) {   // the static layout scrolls like any other section
      head.classList.remove('is-solid', 'is-paper', 'is-hidden');
      head.dataset.on = 'dark';   // the whole scene carries cream copy on shade
    } else {
      head.classList.add('is-solid');
      head.dataset.on = '';
      const probe = head.offsetHeight / 2;
      const under = toned.find((s) => { const r = s.getBoundingClientRect(); return r.top <= probe && r.bottom > probe; });
      head.classList.toggle('is-paper', !!under && under.dataset.tone === 'paper');
      if (!menuOpen && Math.abs(y - lastY) > 3) head.classList.toggle('is-hidden', y > lastY && y > pinnedUntil + 200);
    }
    lastY = y;
  }

  /* ---------- loop ---------- */
  const progressBar = document.querySelector('.progress');
  let lastT = performance.now(), lastScroll = scrollY;
  function frame(t) {
    const dt = Math.min(0.1, (t - lastT) / 1000); lastT = t;
    if (lenis) lenis.raf(t);
    const y = scrollY;
    const velocity = lenis ? lenis.velocity : (y - lastScroll) / Math.max(dt * 60, 1e-3);
    lastScroll = y;
    if (MOTION) {
      updateScene(dt);
      updateStatement();
      updateParallax();
      updateMarquee(dt, velocity);
    }
    updateHead();
    progressBar.style.setProperty('--page', clamp(y / Math.max(1, html.scrollHeight - innerHeight)).toFixed(4));
    requestAnimationFrame(frame);
  }

  function onResize() {
    const nowTall = isTall();
    if (MOTION) {
      if (nowTall !== tall) { tall = nowTall; sizeCanvas(); if (loadingStarted) loadFrames(); } else sizeCanvas(); layoutNotes(); half = 0; sceneKey = NaN;
    }
  }
  let rz = 0;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(onResize, 120); });

  if (MOTION) {
    sizeCanvas();
    document.fonts.ready.then(layoutNotes);
    layoutNotes();
    // frames start after the hero has painted, or as soon as the visitor scrolls
    const kick = () => { if (!loadingStarted) loadFrames(); };
    if (document.readyState === 'complete') setTimeout(kick, 300); else addEventListener('load', () => setTimeout(kick, 300), { once: true });
  }
  html.classList.add('ready');
  requestAnimationFrame(frame);
})();
