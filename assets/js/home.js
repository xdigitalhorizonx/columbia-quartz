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
  const N = +canvas.dataset.frames;
  const SRC = { wide: canvas.dataset.sizeWide.split('x').map(Number), tall: canvas.dataset.sizeTall.split('x').map(Number) };
  const WINDOW = 7, MAX_DECODES = 1;   // one decode at a time: parallel decodes hitch the main thread on a fast scroll
  const SAVE_DATA = !!(navigator.connection && navigator.connection.saveData);   // keep the stills, skip the sequence
  let tall = isTall();
  let blobs = [], bitmaps = new Map(), decoding = new Set(), loadGen = 0, bmpGen = 0, loadingStarted = false;
  let curF = 0, lastDrawn = -1, needsDraw = true, canvasReady = false, cw = 0, ch = 0, crop = [0, 0, 1, 1];

  function frameOrder() {                    // the stops first, then leg by leg, each coarse to fine
    const order = [], seen = new Set();
    const add = (i) => { if (i < N && !seen.has(i)) { seen.add(i); order.push(i); } };
    LEGS.forEach((l) => { add(l[2]); add(l[3]); });
    for (const [, , f0, f1] of LEGS) for (let s = 32; s >= 1; s >>= 1) for (let i = f0; i <= f1; i += s) add(i);
    return order;
  }
  function loadFrames() {
    loadingStarted = true;
    if (SAVE_DATA) return;
    const gen = ++loadGen, dir = tall ? canvas.dataset.framesTall : canvas.dataset.framesWide;
    blobs = new Array(N); dropBitmaps();
    const queue = frameOrder(); let active = 0;
    const pump = () => {
      while (active < 6 && queue.length) {
        const i = queue.shift(); active++;
        fetch(`${dir}${String(i).padStart(3, '0')}.webp?v=${canvas.dataset.rev}`).then((r) => (r.ok ? r.blob() : null)).then((b) => {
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
  // Decode outward from the playhead, the way it is heading first (AHEAD frames that side, WINDOW the other).
  const AHEAD = 12;
  let heading = 1, lastF = 0;
  function decodeAround(center) {
    const g = bmpGen, ahead = heading >= 0 ? AHEAD : WINDOW, behind = heading >= 0 ? WINDOW : AHEAD;
    for (let d = 0; d <= Math.max(ahead, behind) && decoding.size < MAX_DECODES; d++) {
      const fwd = d <= ahead ? center + heading * d : -1, back = d && d <= behind ? center - heading * d : -1;
      for (const i of d ? [fwd, back] : [center]) {
        if (i < 0 || i >= N || !blobs[i] || bitmaps.has(i) || decoding.has(i) || decoding.size >= MAX_DECODES) continue;
        decoding.add(i);
        createImageBitmap(blobs[i], crop[0], crop[1], crop[2], crop[3], { resizeWidth: cw, resizeHeight: ch, resizeQuality: 'high' })
          .then((bmp) => { if (g !== bmpGen) return bmp.close(); bitmaps.set(i, bmp); needsDraw = true; })
          .catch(() => {}).finally(() => decoding.delete(i));
      }
    }
    bitmaps.forEach((b, i) => { const k = (i - center) * heading; if (k > AHEAD + 2 || k < -(WINDOW + 2)) { b.close(); bitmaps.delete(i); } });
  }
  // f is fractional. When the camera creeps (the eased ends of each leg, where one frame would otherwise sit
  // for several refreshes and then jump) the two frames either side are cross-faded by how far f sits between
  // them, so the picture moves on every refresh. Neighbours there differ by a sliver, so the blend can't be seen.
  // When it moves fast, neighbours differ more and a blend would double edges, so it draws crisp frames: at that
  // speed a new frame arrives about every refresh anyway. speed is in frames per second.
  const BLEND_FULL = 12, BLEND_NONE = 28;
  let lastMix = -1, frameSpeed = 0;
  function drawFrame(f, speed = 0) {
    if (f !== lastF) { heading = f > lastF ? 1 : -1; lastF = f; }
    const i0 = Math.floor(f), raw = f - i0, i1 = Math.min(N - 1, i0 + 1);
    const k = 1 - smooth(BLEND_FULL, BLEND_NONE, speed), a = Math.round(raw) + (raw - Math.round(raw)) * k;
    decodeAround(a > 0.5 ? i1 : i0);
    if (bitmaps.has(i0) && bitmaps.has(i1)) {
      const mix = i0 + Math.round(a * 32) / 32;            // 1/32 steps: invisible, and skips no-op redraws
      if (mix === lastMix && !needsDraw) return;
      ctx.globalAlpha = 1; ctx.drawImage(bitmaps.get(i0), 0, 0);
      if (a >= 1 / 64 && i1 !== i0) { ctx.globalAlpha = a; ctx.drawImage(bitmaps.get(i1), 0, 0); ctx.globalAlpha = 1; }
      lastMix = mix; lastDrawn = -1; needsDraw = false; canvasReady = true;
      return;
    }
    const idx = Math.round(f);                              // a neighbour is still decoding: nearest frame, as before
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
    curF = Math.abs(target - curF) > N / 3 ? target : damp(curF, target, 16, dt);
    if (dt > 0) frameSpeed = damp(frameSpeed, Math.abs(curF - prevF) / dt, 12, dt);   // eased, so the blend never flickers
    if (!loadingStarted && p > 0) loadFrames();
    drawFrame(curF, frameSpeed);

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

  /* ---------- hero autoplay: one scroll plays the camera to the next stop ----------
     Inside the scene a wheel flick, a swipe or an arrow/page key no longer scrubs the move: it starts a calm,
     fixed-length play to the next stop (the island edge, the sink run, then the whole kitchen with the logo in)
     and every input during the play is swallowed, so trackpad momentum can't skip a stop. Scrolling up plays
     back to the previous stop. Past the last stop, scrolling is ordinary again. Scrollbar drags still scrub. */
  // The path, stop to stop, as [where, seconds to get there]: 'p' = story progress, 'q' = coda progress. The camera
  // legs get most of the time; the copy-only stretches (camera still) go quicker. Speed may jump where the camera
  // is still, never mid-move, because each leg's frames already ease in and out (frameAt).
  const PATH = [
    [['p', 0]],
    [['p', 0.0093, 0.3], ['p', 0.2333, 3.0], ['p', 0.335, 0.9]],                      // to the island edge
    [['p', 0.3833, 0.6], ['p', 0.5833, 2.6], ['p', 0.64, 0.8]],                       // across to the sink run
    [['p', 0.6833, 0.6], ['p', 0.9167, 2.9], ['p', 1, 0.7], ['q', 0.66, 1.2]],         // back to the whole kitchen, logo in
  ];
  const BACK = 0.8;                         // playing back up is a little quicker
  const SPEED = 1.15;                       // every play runs this much faster than the PATH seconds
  const QUIET_MS = 240, SETTLE_MS = 450;     // a new flick needs a pause in the wheel stream, and the stop a beat
  const easePlay = (k) => 0.75 * k + 0.25 * (1 - Math.cos(Math.PI * k)) / 2;   // nearly even, softened at the ends
  let play = null, lastWheel = 0, settledAt = 0;
  function knots() {                        // [y, seconds from the previous knot, stop index or -1]
    const r = scene.getBoundingClientRect(), top = r.top + scrollY;
    const travel = Math.max(1, r.height - innerHeight), codaPx = r.height * codaShare, story = Math.max(1, travel - codaPx);
    const Y = (k, v) => Math.round(k === 'p' ? top + v * story : top + story + v * codaPx);
    const out = [];
    PATH.forEach((seg, i) => seg.forEach(([k, v, sec], j) => out.push([Y(k, v), sec || 0, j === seg.length - 1 ? i : -1])));
    return out;
  }
  const stopsY = () => knots().filter((k) => k[2] >= 0).map((k) => k[0]);
  function setScroll(y) {
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else scrollTo(0, y);
  }
  // the stop to play to for an intent (+1 down, -1 up), or -1 to let the browser scroll as usual
  function stopFor(dir) {
    if (!MOTION || menuOpen) return -1;
    const S = stopsY(), y = scrollY, last = S.length - 1;
    if (y > S[last] + 4 || y < S[0] - 4) return -1;
    if (dir > 0) { for (let i = 0; i <= last; i++) if (S[i] > y + 2) return i; return -1; }
    for (let i = last; i >= 0; i--) if (S[i] < y - 2) return i;
    return -1;
  }
  // play from here to stop i: the knots between become a time map, eased as a whole
  function startPlay(i, dir) {
    const K = knots(), S = K.filter((k) => k[2] >= 0), from = scrollY, to = S[i][0];
    const ys = [from], ts = [0];
    if (dir > 0) {
      for (let j = 1; j < K.length; j++) {
        const [y0] = K[j - 1], [y1, sec] = K[j];
        if (y1 <= from || y0 >= to) continue;
        const a = Math.max(y0, from), b2 = Math.min(y1, to);
        ys.push(b2); ts.push(ts[ts.length - 1] + sec * (b2 - a) / Math.max(1, y1 - y0));
      }
    } else {
      for (let j = K.length - 1; j > 0; j--) {
        const [y0] = K[j - 1], [y1, sec] = K[j];
        if (y0 >= from || y1 <= to) continue;
        const a = Math.min(y1, from), b2 = Math.max(y0, to);
        ys.push(b2); ts.push(ts[ts.length - 1] + BACK * sec * (a - b2) / Math.max(1, y1 - y0));
      }
    }
    const total = Math.max(0.4, ts[ts.length - 1] / SPEED);
    play = { ys, ts, total, t0: performance.now() };
  }
  function tickPlay(t) {
    if (!play) return;
    const k = clamp((t - play.t0) / (play.total * 1000)), at = easePlay(k) * play.total * SPEED, { ys, ts } = play;
    let j = 1; while (j < ts.length - 1 && ts[j] < at) j++;
    const f = ts[j] > ts[j - 1] ? clamp((at - ts[j - 1]) / (ts[j] - ts[j - 1])) : 1;
    setScroll(ys[j - 1] + (ys[j] - ys[j - 1]) * f);
    if (k >= 1) { setScroll(ys[ys.length - 1]); play = null; settledAt = t; }
  }
  // true when the input was taken over (or swallowed)
  function intent(dir) {
    if (play) return true;
    if (stopFor(dir) < 0) return false;
    if (performance.now() - settledAt < SETTLE_MS) return true;
    startPlay(stopFor(dir), dir);
    return true;
  }
  if (MOTION) {
    addEventListener('wheel', (e) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;   // pinch-zoom and sideways swipes pass
      const now = performance.now(), quiet = now - lastWheel > QUIET_MS; lastWheel = now;
      const dir = Math.sign(e.deltaY); if (!dir) return;
      if (!play && stopFor(dir) < 0) return;
      e.preventDefault(); e.stopImmediatePropagation();                    // keep Lenis out of it
      if (quiet || play) intent(dir);
    }, { capture: true, passive: false });

    let ty = null, tTaken = null;
    addEventListener('touchstart', (e) => { ty = e.touches.length === 1 ? e.touches[0].clientY : null; tTaken = null; }, { passive: true });
    addEventListener('touchmove', (e) => {
      if (ty === null) return;
      const dy = ty - e.touches[0].clientY;
      if (tTaken === null) {
        if (Math.abs(dy) < 6) return;
        tTaken = play ? true : stopFor(Math.sign(dy)) >= 0;
      }
      if (!tTaken) return;
      if (e.cancelable) e.preventDefault();
      if (Math.abs(dy) > 28 && ty !== null) { intent(Math.sign(dy)); ty = null; }
    }, { passive: false });

    const KEYS = { ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1 };
    addEventListener('keydown', (e) => {
      const dir = KEYS[e.key];
      if (!dir || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input, textarea, select, [contenteditable]')) return;
      if (e.key === ' ' && e.target.closest('button, a')) return;   // Space still presses a focused button
      if (intent(e.key === ' ' && e.shiftKey ? -1 : dir)) e.preventDefault();
    });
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
    tickPlay(t);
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
