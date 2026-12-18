/* Columbia Quartz homepage.
   One requestAnimationFrame loop drives everything (the digitalhorizon.dev pattern): the hero's
   drift, the scrubbed statement, parallax, the velocity marquee and the header. Lenis smooths wheel input and is built lazily.
   html.motion (set before first paint) gates every animated state; without it the page is static. */
(() => {
  const html = document.documentElement;
  const MOTION = html.classList.contains('motion');
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const damp = (c, t, rate, dt) => c + (t - c) * (1 - Math.exp(-rate * dt));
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

  /* ---------- hero: one photograph ----------
     As the page leaves it, the photo drifts a little slower than the page and the copy lifts away, so the
     hero recedes like a print under glass instead of scrolling off as a flat block. */
  const hero = document.querySelector('[data-hero]');
  const heroImg = hero.querySelector('.hero-img');
  const heroCopy = hero.querySelector('.hero-copy');
  /* Touch screens scroll on the compositor, so a transform written from this loop lands a frame behind the
     finger and the photo shudders against the page. There the drift runs as a CSS scroll-driven animation
     (html.hero-css in home.css), which the browser moves in step with the scroll. A touch browser without
     scroll timelines keeps the photo still and only fades the copy, since a late opacity can't be seen. */
  /* Portrait screens lay the tall photo across the full width from the top and lift it just enough that the
     bowl of lemons, leaves and all, sits clear of the copy however the copy wraps. There the copy sinks with
     the photo as the page leaves (it lifts away on landscape screens), so the lemons never slide under it. */
  const PORTRAIT = matchMedia('(max-aspect-ratio: 9/10)');
  const LEMONS_END = 865 / 1600;   // lowest lemon leaf, as a share of the tall render's height
  function liftHero() {
    if (!PORTRAIT.matches) { hero.style.removeProperty('--hero-lift'); return; }
    const photoH = hero.offsetWidth * 16 / 9;
    const lift = Math.max(0, Math.round(photoH * LEMONS_END + 24 - heroCopy.offsetTop));
    hero.style.setProperty('--hero-lift', lift + 'px');
  }
  liftHero();
  if (window.ResizeObserver) new ResizeObserver(liftHero).observe(heroCopy);
  if (document.fonts) document.fonts.ready.then(liftHero);
  const HERO_CSS = MOTION && !FINE;
  const HERO_TIMELINE = HERO_CSS && !!(window.CSS && CSS.supports && CSS.supports('animation-timeline: view()'));
  if (HERO_CSS) html.classList.add('hero-css');
  let heroKey = NaN;
  function updateHero() {
    if (HERO_TIMELINE) return;
    const h = hero.offsetHeight, y = clamp(scrollY, 0, h);
    if (y === heroKey) return;
    heroKey = y;
    if (!HERO_CSS) {
      setStyle(heroImg, 'transform', y ? `translate3d(0, ${(y * 0.3).toFixed(1)}px, 0)` : '');
      setStyle(heroCopy, 'transform', y ? `translate3d(0, ${(y * (PORTRAIT.matches ? 0.3 : -0.1)).toFixed(1)}px, 0)` : '');
    }
    setStyle(heroCopy, 'opacity', (1 - smooth(0.08, 0.45, y / h)).toFixed(3));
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
    const y = scrollY, heroEnd = hero.offsetHeight - head.offsetHeight;
    if (y < heroEnd) {
      head.classList.remove('is-solid', 'is-paper', 'is-hidden');
      head.dataset.on = 'dark';   // the hero carries cream copy on shade
    } else {
      head.classList.add('is-solid');
      head.dataset.on = '';
      const probe = head.offsetHeight / 2;
      const under = toned.find((s) => { const r = s.getBoundingClientRect(); return r.top <= probe && r.bottom > probe; });
      head.classList.toggle('is-paper', !!under && under.dataset.tone === 'paper');
      if (!menuOpen && Math.abs(y - lastY) > 3) head.classList.toggle('is-hidden', y > lastY && y > heroEnd + 200);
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
      updateHero();
      updateStatement();
      updateParallax();
      updateMarquee(dt, velocity);
    }
    updateHead();
    progressBar.style.setProperty('--page', clamp(y / Math.max(1, html.scrollHeight - innerHeight)).toFixed(4));
    requestAnimationFrame(frame);
  }

  function onResize() {
    liftHero();
    if (MOTION) { half = 0; heroKey = NaN; }
  }
  let rz = 0;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(onResize, 120); });

  html.classList.add('ready');
  requestAnimationFrame(frame);
})();
