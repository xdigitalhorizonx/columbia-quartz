/* Columbia Quartz — shell for inner pages without the hero scene (the catalog page).
   Same motion language as assets/js/home.js: masked word reveals, Lenis, the header and menu,
   magnetic buttons and cursor-lit card borders. html.motion gates every animated state. */
(() => {
  const html = document.documentElement;
  const MOTION = html.classList.contains('motion');
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ---------- masked words + reveals on enter ---------- */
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
  }
  if (MOTION) {
    document.querySelectorAll('[data-words]').forEach(splitWords);
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in'); io.unobserve(e.target);
    }), { rootMargin: '0px 0px -6% 0px' });
    document.querySelectorAll('[data-reveal], [data-words]').forEach((el) => io.observe(el));
  }

  /* ---------- Lenis, built on idle or first input ---------- */
  let lenis = null, menuOpen = false;
  function startLenis() {
    if (lenis || !MOTION || !window.Lenis) return;
    lenis = new window.Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
    if (menuOpen) lenis.stop();
  }
  if (MOTION) {
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((ev) => addEventListener(ev, startLenis, { once: true, passive: true }));
    (window.requestIdleCallback || ((f) => setTimeout(f, 1200)))(startLenis, { timeout: 2000 });
  }

  /* ---------- header + menu ---------- */
  const head = document.querySelector('[data-head]');
  const menuBtn = document.querySelector('[data-menu]');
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
    if (id === '#' || id.startsWith('#stone-')) return;   // stone links are handled by catalog.js
    const target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    if (menuOpen) setMenu(false);
    const y = target.getBoundingClientRect().top + scrollY;
    if (lenis) lenis.scrollTo(y, { duration: 1.4 }); else scrollTo({ top: y, behavior: MOTION ? 'smooth' : 'auto' });
    history.replaceState(null, '', id);
  }));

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

  /* ---------- header state + progress, one loop ---------- */
  const toned = [...document.querySelectorAll('[data-tone]')];
  const progressBar = document.querySelector('.progress');
  let lastY = scrollY;
  function frame(t) {
    if (lenis) lenis.raf(t);
    const y = scrollY;
    head.classList.toggle('is-solid', y > 8);
    const probe = head.offsetHeight / 2;
    const under = toned.find((s) => { const r = s.getBoundingClientRect(); return r.top <= probe && r.bottom > probe; });
    head.classList.toggle('is-paper', y > 8 && !!under && under.dataset.tone === 'paper');
    if (!menuOpen && Math.abs(y - lastY) > 3) head.classList.toggle('is-hidden', y > lastY && y > 200);
    lastY = y;
    if (progressBar) progressBar.style.setProperty('--page', clamp(y / Math.max(1, html.scrollHeight - innerHeight)).toFixed(4));
    requestAnimationFrame(frame);
  }
  html.classList.add('ready');
  requestAnimationFrame(frame);
})();
