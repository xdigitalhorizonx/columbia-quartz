/* Columbia Quartz catalog: filter the stone grid by look, and open any stone in a detail sheet
   (four photos, the label's specifications and characteristics). Deep links: #stone-<slug>.
   The cards are plain HTML, so the catalog reads fine without this script. */
(() => {
  const SPECS = { finish: 'Polished', thickness: '3 cm (1-1/4″)', size: '138″ × 79″ (Jumbo)' };
  const TRAITS = [
    ['gem', 'Durable & Strong', 'Engineered quartz stands up to chips, scratches and years of everyday use.'],
    ['droplets', 'Stain Resistant', 'A non-porous surface: wine, coffee and oil stay on top, not in the stone.'],
    ['shield', 'Hygienic', 'No pores for bacteria to settle into, so it wipes truly clean.'],
    ['sparkles', 'Low Maintenance', 'Warm water and mild soap is all it asks. It never needs sealing.'],
  ];
  // [slug, name, look, one-line look, longer note, room caption, second-view caption]
  const STONES = [
    ['lx', 'LX', 'Warm veined', 'Ivory ground with fine gold and taupe veins on the diagonal.',
      'A soft ivory field crossed by hairline veins of gold and warm grey that drift corner to corner, with wisps of cloud between them. Quietly luxurious on an island or a full run.',
      'A waterfall island with pale oak cabinets', 'The island from the other side'],
    ['heritage', 'Heritage', 'Warm veined', 'Bright white with long, gold-threaded veins in calm lines.',
      'Long veins run in near-parallel lines across a bright white ground, each a fine gold thread beside a soft grey shadow. Ordered and calm, at home in a bath or a classic kitchen.',
      'A floating walnut double vanity with a full-height backsplash', 'The vanity edge and basin, up close'],
    ['surface-elite', 'Surface Elite', 'Warm veined', 'Warm white with flowing taupe bands that sweep across the slab.',
      'Broad, soft bands of taupe and beige sweep across a warm white ground, with thinner veins alongside. A relaxed, natural movement that suits open-plan living.',
      'An island in a soft greige kitchen', 'The mitred waterfall corner, up close'],
    ['polaris', 'Polaris', 'Soft white', 'Clean white with a fine, branching web of charcoal veins.',
      'A crisp white ground holds an open web of charcoal veins, some fine and sharp, some softly blurred. Striking enough for a feature wall, light enough for every day.',
      'A floating vanity and a full stone wall in a minimal bath', 'A second view of the same bath'],
    ['prestige', 'Prestige', 'Soft white', 'Cool white with sparse, long grey veins and plenty of quiet space.',
      'Sparse grey veins run long and thin across a cool white ground, leaving wide, clean space between them. Understated and bright, a natural partner for painted cabinetry.',
      'A waterfall island with navy shaker cabinets', 'The island corner, with the slab backsplash behind'],
    ['summit', 'Summit', 'Soft white', 'Soft white with drifting grey clouds and fine veining.',
      'Soft grey clouds gather and drift across a white ground, threaded with finer darker veins, in the spirit of classic Carrara. Gentle and timeless.',
      'A sage-green butler’s pantry and coffee bar', 'The counter beside the sink, up close'],
    ['metropolitan', 'Metropolitan', 'Statement', 'Deep black crossed by crisp white veins that fork like lightning.',
      'A deep black ground split by bright white veins that fork and branch, from bold strokes to fine hairlines. High contrast with real drama, superb against warm wood.',
      'A waterfall island and backsplash with walnut cabinetry', 'The island’s waterfall edge, up close'],
    ['tuscan', 'Tuscan', 'Statement', 'Honey and amber tones with deep golden veins and a warm glow.',
      'Honey, amber and cream layer into a warm, glowing depth, cut through by deep burnt-amber veins. A bold, sunlit stone for a powder room, a bar or a feature.',
      'A floating vanity and stone wall in a powder room', 'The floating counter’s edge, up close'],
  ].map(([slug, name, look, line, note, room, detail], i) => ({ slug, name, look, line, note, room, detail, no: String(i + 1).padStart(2, '0') }));

  const root = document.querySelector('[data-catalog]');
  if (!root) return;
  const grid = root.querySelector('[data-catalog-grid]');
  const cards = [...grid.querySelectorAll('[data-stone]')];
  const tabs = [...root.querySelectorAll('[data-look]')];
  const status = root.querySelector('[data-catalog-status]');
  const icon = (id) => `<svg class="ico" aria-hidden="true"><use href="#ico-${id}"/></svg>`;
  const src = (slug, v, w) => `/assets/img/catalog/${slug}-${v}-${w}.webp`;

  /* ---------- filter ---------- */
  function filter(look) {
    tabs.forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.look === look)));
    let n = 0;
    cards.forEach((c) => { const on = look === 'all' || c.dataset.look === look; c.hidden = !on; n += on; });
    status.textContent = look === 'all' ? `Showing all ${n} stones` : `Showing ${n} ${look.toLowerCase()} stones`;
  }
  tabs.forEach((t) => t.addEventListener('click', () => filter(t.dataset.look)));

  /* ---------- detail sheet ---------- */
  const dlg = document.createElement('dialog');
  dlg.className = 'stone';
  dlg.setAttribute('aria-labelledby', 'stone-name');
  dlg.setAttribute('data-lenis-prevent', '');
  dlg.innerHTML = `
    <div class="stone-inner">
      <button class="stone-close" type="button" data-close aria-label="Close">${icon('x')}</button>
      <div class="stone-gallery">
        <figure class="stone-stage"><img alt="" decoding="async" data-main><figcaption data-cap></figcaption></figure>
        <div class="stone-thumbs" role="group" aria-label="Photos" data-thumbs></div>
      </div>
      <div class="stone-info">
        <p class="eyebrow eyebrow--gold"><span data-no></span> <span class="dot" aria-hidden="true"></span> <span data-look></span></p>
        <h3 class="stone-name" id="stone-name" data-name></h3>
        <p class="stone-note" data-note></p>
        <dl class="stone-specs" data-specs></dl>
        <ul class="stone-traits">${TRAITS.map(([id, t, d]) => `<li>${icon(id)}<div><b>${t}</b><span>${d}</span></div></li>`).join('')}</ul>
        <div class="stone-actions">
          <a class="btn btn--solid" href="#contact" data-close-link><span>Request a sample</span></a>
          <a class="btn btn--line" href="/#showroom" data-close-link><span>See it in the showroom</span></a>
        </div>
        <nav class="stone-nav" aria-label="Other stones">
          <button type="button" data-step="-1">${icon('chevron-left')}<span data-prev></span></button>
          <button type="button" data-step="1"><span data-next></span>${icon('chevron-right')}</button>
        </nav>
      </div>
    </div>`;
  root.appendChild(dlg);
  const $ = (s) => dlg.querySelector(s);
  const main = $('[data-main]'), cap = $('[data-cap]'), thumbs = $('[data-thumbs]');
  let cur = 0, shot = 0, lastFocus = null;

  const views = (s) => [
    ['thumb', 'Slab', `${s.name}, the polished slab face`, 'portrait'],
    ['angle', 'Edge', `${s.name}, the 3 cm polished edge`, 'portrait'],
    ['room-a', 'In the room', `${s.name}: ${s.room.charAt(0).toLowerCase()}${s.room.slice(1)}`, 'wide'],
    ['room-b', 'Detail', `${s.name}: ${s.detail.charAt(0).toLowerCase()}${s.detail.slice(1)}`, 'wide'],
  ];
  function showShot(i) {
    const s = STONES[cur], v = views(s);
    shot = (i + v.length) % v.length;
    const [key, , alt, shape] = v[shot], wide = shape === 'wide';
    main.src = src(s.slug, key, wide ? 1800 : 1200);
    main.srcset = wide ? `${src(s.slug, key, 960)} 960w, ${src(s.slug, key, 1800)} 1800w` : `${src(s.slug, key, 640)} 640w, ${src(s.slug, key, 1200)} 1200w`;
    main.sizes = '(max-width: 900px) 100vw, 58vw';
    main.alt = alt;
    main.parentElement.dataset.shape = shape;
    cap.textContent = key === 'room-a' ? s.room : key === 'room-b' ? s.detail : key === 'thumb' ? 'The slab face, polished' : 'The 3 cm (1-1/4″) edge';
    [...thumbs.children].forEach((b, k) => b.setAttribute('aria-current', String(k === shot)));
  }
  function render(i) {
    cur = (i + STONES.length) % STONES.length;
    const s = STONES[cur];
    $('[data-no]').textContent = `No. ${s.no}`;
    $('[data-look]').textContent = s.look;
    $('[data-name]').textContent = s.name;
    $('[data-note]').textContent = s.note;
    $('[data-specs]').innerHTML = [['Finish', SPECS.finish], ['Thickness', SPECS.thickness], ['Slab size', SPECS.size]]
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    thumbs.innerHTML = views(s).map(([key, label, , shape]) =>
      `<button type="button" class="stone-thumb" data-shape="${shape}"><img src="${src(s.slug, key, shape === 'wide' ? 960 : 640)}" alt="" loading="lazy"><span>${label}</span></button>`).join('');
    [...thumbs.children].forEach((b, k) => b.addEventListener('click', () => showShot(k)));
    $('[data-prev]').textContent = STONES[(cur - 1 + STONES.length) % STONES.length].name;
    $('[data-next]').textContent = STONES[(cur + 1) % STONES.length].name;
    showShot(0);
    history.replaceState(null, '', `#stone-${s.slug}`);
  }
  function open(slug) {
    const i = STONES.findIndex((s) => s.slug === slug);
    if (i < 0) return;
    lastFocus = document.activeElement;
    render(i);
    if (!dlg.open) { dlg.showModal(); document.documentElement.classList.add('sheet-open'); }
    $('[data-close]').focus();
  }
  function close() { if (dlg.open) dlg.close(); }
  dlg.addEventListener('close', () => {
    document.documentElement.classList.remove('sheet-open');
    if (location.hash.startsWith('#stone-')) history.replaceState(null, '', '#collections');
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.closest('[data-close]')) close();
    const step = e.target.closest('[data-step]');
    if (step) { render(cur + +step.dataset.step); }
  });
  dlg.querySelectorAll('[data-close-link]').forEach((a) => a.addEventListener('click', () => { lastFocus = null; close(); }));
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); showShot(shot + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); showShot(shot - 1); }
  });
  let x0 = null;   // swipe between photos on touch screens
  main.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  main.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) showShot(shot + (dx < 0 ? 1 : -1));
  });

  cards.forEach((c) => c.querySelector('[data-open]').addEventListener('click', (e) => { e.preventDefault(); open(c.dataset.stone); }));
  const fromHash = () => { const m = location.hash.match(/^#stone-([a-z-]+)$/); if (m) open(m[1]); };
  addEventListener('hashchange', fromHash);
  fromHash();
})();
