/* Columbia Quartz contact page: the in-home consultation request.
   A month calendar of open one-hour visits, the visitor's details, a search-and-pick list of sample stones
   and a notes box. Every part is required (apt/unit aside). Online booking is not wired yet: a valid
   request builds the payload (buildPayload) and shows the visitor a summary with a call-to-confirm,
   and nothing is sent. To wire it, set data-endpoint on the form and POST buildPayload() there. */
(() => {
  const form = document.querySelector('[data-book]');
  if (!form) return;

  /* ---------- stones (same names, numbers and thumbs as the catalog) ---------- */
  const STONES = [
    ['lx', 'LX', '01', 'Warm veined'], ['heritage', 'Heritage', '02', 'Warm veined'],
    ['surface-elite', 'Surface Elite', '03', 'Warm veined'], ['polaris', 'Polaris', '04', 'Soft white'],
    ['prestige', 'Prestige', '05', 'Soft white'], ['summit', 'Summit', '06', 'Soft white'],
    ['metropolitan', 'Metropolitan', '07', 'Statement'], ['tuscan', 'Tuscan', '08', 'Statement'],
  ].map(([slug, name, no, look]) => ({ slug, name, no, look, thumb: `/assets/img/catalog/${slug}-thumb-640.webp` }));

  /* ---------- availability: DEMO rule until a real calendar is connected ----------
     One-hour visits starting Mon–Fri 9, 10, 11, 1, 2, 3, 4 and Sat 10, 11, 12; closed Sunday;
     from tomorrow, up to eight weeks out. */
  const DEMO_HOURS = { 1: [9, 10, 11, 13, 14, 15, 16], 2: [9, 10, 11, 13, 14, 15, 16], 3: [9, 10, 11, 13, 14, 15, 16],
    4: [9, 10, 11, 13, 14, 15, 16], 5: [9, 10, 11, 13, 14, 15, 16], 6: [10, 11, 12] };
  const DAYS_AHEAD = 56;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const first = new Date(today); first.setDate(first.getDate() + 1);
  const last = new Date(today); last.setDate(last.getDate() + DAYS_AHEAD);
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hoursFor = (d) => (d < first || d > last ? [] : DEMO_HOURS[d.getDay()] || []);
  const hourLabel = (h) => `${((h + 11) % 12) + 1}:00 ${h < 12 ? 'AM' : 'PM'}`;
  const slotLabel = (h) => `${hourLabel(h)} – ${hourLabel(h + 1)}`;
  const longDate = (d) => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  /* ---------- calendar ---------- */
  const daysEl = form.querySelector('[data-cal-days]'), monthEl = form.querySelector('[data-cal-month]');
  const prevBtn = form.querySelector('[data-cal-prev]'), nextBtn = form.querySelector('[data-cal-next]');
  const slotsTitle = form.querySelector('[data-slots-title]'), slotsList = form.querySelector('[data-slots-list]');
  const dateIn = form.querySelector('[data-date]'), timeIn = form.querySelector('[data-time]');
  let view = new Date(first.getFullYear(), first.getMonth(), 1), picked = null;

  function renderMonth(focusDay) {
    monthEl.textContent = view.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    prevBtn.disabled = view <= new Date(first.getFullYear(), first.getMonth(), 1);
    nextBtn.disabled = view >= new Date(last.getFullYear(), last.getMonth(), 1);
    daysEl.innerHTML = '';
    const lead = view.getDay(), n = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
    for (let i = 0; i < lead; i++) daysEl.appendChild(Object.assign(document.createElement('span'), { className: 'cal-pad' }));
    let toFocus = null;
    for (let day = 1; day <= n; day++) {
      const d = new Date(view.getFullYear(), view.getMonth(), day), open = hoursFor(d).length > 0;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'cal-day'; b.textContent = day; b.dataset.date = iso(d);
      b.disabled = !open;
      b.setAttribute('aria-label', `${longDate(d)}${open ? `, ${hoursFor(d).length} open times` : ', unavailable'}`);
      if (iso(d) === iso(today)) b.classList.add('is-today');
      if (picked && iso(d) === iso(picked)) { b.classList.add('is-picked'); b.setAttribute('aria-pressed', 'true'); }
      b.addEventListener('click', () => pickDay(d));
      b.addEventListener('keydown', (e) => moveFocus(e, d));
      daysEl.appendChild(b);
      if (focusDay && iso(d) === iso(focusDay)) toFocus = b;
    }
    if (toFocus) toFocus.focus();
  }
  function moveFocus(e, d) {                 // arrow keys walk the open days, across months
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    const t = new Date(d);
    for (let k = 0; k < 60; k++) {
      t.setDate(t.getDate() + step);
      if (t < first || t > last) return;
      if (hoursFor(t).length) break;
    }
    if (!hoursFor(t).length) return;
    if (t.getMonth() !== view.getMonth() || t.getFullYear() !== view.getFullYear()) view = new Date(t.getFullYear(), t.getMonth(), 1);
    renderMonth(t);
  }
  function pickDay(d) {
    picked = d; dateIn.value = iso(d); timeIn.value = '';
    renderMonth();
    slotsTitle.textContent = longDate(d);
    slotsList.innerHTML = '';
    hoursFor(d).forEach((h) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'slot'; b.textContent = slotLabel(h);
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false'); b.dataset.hour = h;
      b.addEventListener('click', () => {
        slotsList.querySelectorAll('.slot').forEach((s) => s.setAttribute('aria-checked', String(s === b)));
        timeIn.value = `${String(h).padStart(2, '0')}:00`;
        clearError('time');
      });
      slotsList.appendChild(b);
    });
    clearError('time');
  }
  prevBtn.addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); renderMonth(); });
  nextBtn.addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); renderMonth(); });
  renderMonth();

  /* ---------- sample picker (combobox + chips) ---------- */
  const pickInput = form.querySelector('[data-pick-input]'), pickList = form.querySelector('[data-pick-list]');
  const chosenEl = form.querySelector('[data-pick-chosen]'), emptyEl = form.querySelector('[data-pick-empty]');
  const chosen = new Set();
  let active = -1, shown = [];
  const matches = (s, q) => !q || [s.name, s.look, `No. ${s.no}`, s.no].some((t) => t.toLowerCase().includes(q));
  function renderList() {
    const q = pickInput.value.trim().toLowerCase();
    shown = STONES.filter((s) => matches(s, q));
    pickList.innerHTML = shown.length ? '' : '<li class="pick-none" role="presentation">No stone matches that.</li>';
    shown.forEach((s, i) => {
      const li = document.createElement('li');
      li.id = `pick-opt-${s.slug}`; li.className = 'pick-opt'; li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(chosen.has(s.slug)));
      li.classList.toggle('is-active', i === active);
      li.innerHTML = `<img src="${s.thumb}" alt="" width="40" height="50" loading="lazy"><span class="pick-name">${s.name}<small>No. ${s.no} · ${s.look}</small></span><span class="pick-tick" aria-hidden="true"></span>`;
      li.addEventListener('mousedown', (e) => e.preventDefault());   // keep focus in the input
      li.addEventListener('click', () => toggle(s.slug));
      pickList.appendChild(li);
    });
    pickInput.setAttribute('aria-activedescendant', active >= 0 && shown[active] ? `pick-opt-${shown[active].slug}` : '');
  }
  function openList(open) {
    pickList.hidden = !open; pickInput.setAttribute('aria-expanded', String(open));
    if (open) renderList(); else active = -1;
  }
  function toggle(slug) {
    chosen.has(slug) ? chosen.delete(slug) : chosen.add(slug);
    renderChosen(); renderList(); clearError('samples');
  }
  function renderChosen() {
    chosenEl.innerHTML = '';
    STONES.filter((s) => chosen.has(s.slug)).forEach((s) => {
      const li = document.createElement('li');
      li.className = 'chip';
      li.innerHTML = `<img src="${s.thumb}" alt="" width="28" height="35"><span>${s.name}</span><button type="button" aria-label="Remove ${s.name}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>`;
      li.querySelector('button').addEventListener('click', () => { toggle(s.slug); pickInput.focus(); });
      chosenEl.appendChild(li);
    });
    emptyEl.hidden = chosen.size > 0;
  }
  pickInput.addEventListener('focus', () => openList(true));
  pickInput.addEventListener('input', () => { active = 0; openList(true); });
  pickInput.addEventListener('blur', () => openList(false));
  pickInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (pickList.hidden) openList(true);
      active = shown.length ? (active + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length : -1;
      renderList();
      const el = active >= 0 && pickList.children[active]; if (el) el.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();                       // Enter picks, never submits from here
      if (!pickList.hidden && shown[active]) toggle(shown[active].slug);
    } else if (e.key === 'Escape') openList(false);
    else if (e.key === 'Backspace' && !pickInput.value && chosen.size) toggle([...chosen].pop());
  });
  renderChosen();

  /* ---------- light input help ---------- */
  const phoneIn = form.querySelector('[data-phone]');
  phoneIn.addEventListener('blur', () => {
    const d = phoneIn.value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
    if (d.length === 10) phoneIn.value = `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  });
  const stateIn = form.querySelector('[data-state]');
  stateIn.addEventListener('input', () => { stateIn.value = stateIn.value.toUpperCase().replace(/[^A-Z]/g, ''); });

  /* ---------- validation ---------- */
  const errorsEl = form.querySelector('[data-errors]');
  const NAMES = { first_name: 'First name', last_name: 'Last name', phone: 'Phone', email: 'Email', street: 'Street address',
    city: 'City', state: 'State', zip: 'ZIP', notes: 'Special instructions or requests' };
  function fieldError(el) {
    const v = el.value.trim();
    if (!v) return `${NAMES[el.name]} is required.`;
    if (el.name === 'phone' && v.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '').length !== 10) return 'Enter a 10-digit phone number.';
    if (el.name === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Enter a valid email address.';
    if (el.name === 'state' && !/^[A-Z]{2}$/.test(v)) return 'Use the two-letter state, like OR.';
    if (el.name === 'zip' && !/^\d{5}(-\d{4})?$/.test(v)) return 'Enter a 5-digit ZIP code.';
    return '';
  }
  function setError(el, msg) {
    const field = el.closest('.field'); let m = field.querySelector('.field-msg');
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (!msg) { if (m) m.remove(); el.removeAttribute('aria-describedby'); return; }
    if (!m) { m = document.createElement('small'); m.className = 'field-msg'; m.id = `msg-${el.name}`; field.appendChild(m); }
    m.textContent = msg; el.setAttribute('aria-describedby', m.id);
  }
  function clearError(which) {
    const box = which === 'time' ? form.querySelector('[data-step="time"]') : form.querySelector('[data-pick]');
    box.classList.remove('is-invalid');
  }
  const inputs = [...form.querySelectorAll('input[required], textarea[required]')].filter((el) => el.type !== 'hidden' && el.name);
  inputs.forEach((el) => el.addEventListener('blur', () => { if (el.getAttribute('aria-invalid') === 'true' || el.value) setError(el, fieldError(el)); }));

  function validate() {
    const problems = [];
    const timeBox = form.querySelector('[data-step="time"]');
    const timeOk = !!(dateIn.value && timeIn.value);
    timeBox.classList.toggle('is-invalid', !timeOk);
    if (!timeOk) problems.push({ msg: dateIn.value ? 'Choose a time on that day.' : 'Choose a day and time for the visit.', el: dateIn.value ? slotsList.querySelector('.slot') : daysEl.querySelector('.cal-day:not(:disabled)') });
    const check = (el) => { const msg = fieldError(el); setError(el, msg); if (msg) problems.push({ msg, el }); };
    inputs.filter((el) => el.name !== 'notes').forEach(check);           // in page order: details, samples, notes
    form.querySelector('[data-pick]').classList.toggle('is-invalid', !chosen.size);
    if (!chosen.size) problems.push({ msg: 'Choose at least one sample stone.', el: pickInput });
    inputs.filter((el) => el.name === 'notes').forEach(check);
    return problems;
  }

  /* ---------- the request ---------- */
  function buildPayload() {
    const f = new FormData(form), get = (k) => String(f.get(k) || '').trim();
    return {
      appointment: { date: get('date'), start: get('time'), minutes: 60, timezone: 'America/Los_Angeles' },
      contact: { first_name: get('first_name'), last_name: get('last_name'), phone: get('phone'), email: get('email') },
      address: { street: get('street'), unit: get('unit'), city: get('city'), state: get('state'), zip: get('zip') },
      samples: STONES.filter((s) => chosen.has(s.slug)).map((s) => s.slug),
      notes: get('notes'),
    };
  }
  window.CQ_buildBookingPayload = buildPayload;   // for wiring + tests

  const done = document.querySelector('[data-done]'), summary = done.querySelector('[data-summary]');
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const problems = validate();
    if (problems.length) {
      errorsEl.hidden = false;
      errorsEl.innerHTML = `<p>Please fix ${problems.length === 1 ? 'one thing' : `${problems.length} things`} before sending:</p><ul>${problems.map((p) => `<li>${esc(p.msg)}</li>`).join('')}</ul>`;
      errorsEl.focus();
      return;
    }
    errorsEl.hidden = true;
    const p = buildPayload(), [y, mo, da] = p.appointment.date.split('-').map(Number);
    const rows = [
      ['When', `${longDate(new Date(y, mo - 1, da))}, ${slotLabel(+p.appointment.start.slice(0, 2))} (Pacific)`],
      ['Name', `${p.contact.first_name} ${p.contact.last_name}`],
      ['Phone', p.contact.phone], ['Email', p.contact.email],
      ['Address', `${p.address.street}${p.address.unit ? `, ${p.address.unit}` : ''}, ${p.address.city}, ${p.address.state} ${p.address.zip}`],
      ['Samples', STONES.filter((s) => chosen.has(s.slug)).map((s) => s.name).join(', ')],
      ['Notes', p.notes],
    ];
    summary.innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');
    form.hidden = true; done.hidden = false; done.focus();
    done.scrollIntoView({ block: 'start' });
  });
  done.querySelector('[data-edit]').addEventListener('click', () => {
    done.hidden = true; form.hidden = false;
    form.querySelector('[data-step="time"]').scrollIntoView({ block: 'start' });
  });
})();
