(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);

  // Opened straight from a folder, some browsers refuse to change the address; the page works without it.
  const address = u => { try { history.replaceState(null, '', u); } catch { /* keep the old address */ } };

  // Main menu: one heading open at a time. Click opens, Escape or a click elsewhere closes.
  const top = $('.top'), burger = $('.burger'), nav = $('#nav'), heads = $$('button[aria-controls]', nav);
  const wide = matchMedia('(min-width: 1101px)');
  const open = b => heads.forEach(h => h.setAttribute('aria-expanded', h === b));
  const opened = () => heads.find(h => h.getAttribute('aria-expanded') === 'true');
  const menu = on => { nav.classList.toggle('open', on); document.body.classList.toggle('locked', on); burger.setAttribute('aria-expanded', on); burger.textContent = on ? 'بستن' : 'منو'; if (!on) open(); };
  heads.forEach(h => h.addEventListener('click', () => open(h === opened() ? null : h)));
  burger.addEventListener('click', () => menu(!nav.classList.contains('open')));
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const h = opened();
    if (h) { open(); h.focus(); } else if (nav.classList.contains('open')) { menu(false); burger.focus(); }
  });
  addEventListener('pointerdown', e => { if (!top.contains(e.target)) menu(false); });
  top.addEventListener('focusout', e => { if (wide.matches && e.relatedTarget && !nav.contains(e.relatedTarget)) open(); });
  nav.addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
  wide.addEventListener('change', () => menu(false));

  // Hero: choosing a vehicle brings in its own tyre, ground colour, models and link.
  const hero = $('.hero');
  if (hero) $$('.types button').forEach((b, _, all) => b.addEventListener('click', () => {
    const key = b.dataset.tire, old = $$('.scene', hero);
    if (hero.dataset.tire === key) return;
    hero.dataset.tire = key;
    all.forEach(x => x.setAttribute('aria-pressed', x === b));
    $$('[data-panel]', hero).forEach(p => { p.hidden = p.dataset.panel !== key; });
    const scene = document.createElement('div');
    scene.className = 'scene'; scene.dataset.scene = key;
    old[old.length - 1].after(scene);
    const done = () => old.forEach(s => s.remove());
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done();
    else scene.animate([{ clipPath: 'polygon(100% 0, 100% 0, 118% 100%, 118% 100%)' }, { clipPath: 'polygon(-18% 0, 100% 0, 118% 100%, 0 100%)' }], { duration: 750, easing: 'cubic-bezier(.3,.1,.2,1)' }).finished.then(done, done);
    window.showTire?.(key);
  }));
  // The other two roads are fetched once the page is up, so changing vehicle never waits for them.
  if (hero) addEventListener('load', () => ['car', 'otr'].forEach(k => { new Image().src = `img/road-${k}.webp`; }));

  // Vehicles: a circle of stacked photos, the neighbours smaller and tucked behind. On every move a tyre rolls across,
  // and behind it the next photo lies on top.
  // Arrows, names, keyboard and a finger all do the same thing. Without this script the names are links to the list.
  const box = $('.slides');
  if (box) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)'), roller = $('.roller', box), wheel = $('img', roller);
    const tabs = $$('.names a'), rides = $$('.ride', box), count = rides.length;
    let at = 0, end = null, frame = 0, W, w, step, r;
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

    const mark = () => {
      tabs.forEach((t, i) => { const on = i === at; t.classList.toggle('on', on); t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
      rides.forEach((p, i) => { p.classList.toggle('on', i === at); p.setAttribute('aria-hidden', i !== at); });
    };
    // Each photo's place is counted from "from": 0 is in front, 1 the next one, tucked behind it on the left. q: places moved so far.
    // Everything is measured in the direction of the roll. Left of the tyre the photo in front is cut away, and the next one shows.
    const place = (from, dir, by, q, u = -Infinity) => {
      const spot = i => { const n = (((i - from) * dir) % count + count) % count; return (n > Math.max(2, by + 1) ? n - count : n) - q; };
      const look = s => { const a = Math.abs(s), near = Math.min(a, 1); return { x: -Math.sign(s) * step * near, k: 1 - .2 * near - .1 * Math.max(0, a - 1), veil: .5 * near ** 3, show: Math.max(0, Math.min(1, 2 - a)) }; };
      const to = ((from + dir * by) % count + count) % count, next = look(spot(to)), passed = u >= next.x + next.k * w / 2;
      rides.forEach((p, i) => {
        const s = spot(i), { x, k, veil, show } = look(s), gone = i === from && !passed ? clamp((u - x) / k + w / 2, 0, w) : 0;
        p.style.transform = `translateX(${dir * x}px) scale(${k})`;
        p.style.zIndex = i === from ? (passed ? 1 : 3) : i === to ? 2 : Math.abs(s) > 1.5 ? 0 : 1;
        p.style.opacity = show;
        p.style.setProperty('--veil', veil);
        p.style.clipPath = gone ? `inset(0 ${dir < 0 ? gone : -60}px 0 ${dir > 0 ? gone : -60}px)` : '';
      });
    };
    const rest = () => { roller.hidden = true; box.classList.remove('rolling'); place(at, 1, 1, 0); };
    const measure = () => {
      cancelAnimationFrame(frame); end = null; W = box.clientWidth; w = rides[0].offsetWidth; r = rides[0].offsetHeight / 2;
      // The side photos end just inside the screen; on a phone they run off it, so an arrow still fits on what shows.
      step = Math.min(W / 2 - (W < 600 ? -14 : W * .04) - .4 * w, .62 * w);
      box.style.setProperty('--arrow', (w / 2 + Math.min(W / 2, step + .4 * w)) / 2 + 'px');
      roller.style.width = roller.style.height = 2 * r + 'px'; rest();
    };
    // u: how far the tyre's centre is from the middle, counted in the direction it rolls. Its start and end are off the screen.
    const tyre = (dir, u) => { roller.hidden = false; box.classList.add('rolling'); roller.style.transform = `translateX(${dir * u}px)`; wheel.style.transform = `rotate(${dir * u / r}rad)`; };
    const run = (ms, ease, draw, done) => {
      let t0;
      end = () => { cancelAnimationFrame(frame); end = null; done(); };
      const tick = t => { t0 ??= t; const k = clamp((t - t0) / ms, 0, 1); draw(ease(k)); if (k < 1) frame = requestAnimationFrame(tick); else end(); };
      draw(0); frame = requestAnimationFrame(tick);
    };
    // Rolls "by" places in one direction. A finger may already have brought it part of the way (held).
    const part = u => clamp(u / w + .5, 0, 1); // the photos move while the tyre crosses the middle one
    const roll = (dir, by, held = 0, u0 = -(W / 2 + r)) => {
      const from = at, u1 = W / 2 + r;
      at = (((at + dir * by) % count) + count) % count; mark();
      if (calm.matches) return rest();
      const ease = held ? k => 1 - (1 - k) ** 2 : k => k < .5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2;
      run(Math.min(1250, 600 + W * .45) * (held ? .75 : 1), ease, k => {
        const u = u0 + (u1 - u0) * k;
        place(from, dir, by, Math.max(held, part(u) * by), u);
        tyre(dir, u);
      }, rest);
    };
    const go = i => {
      end?.();
      const ahead = (i - at + count) % count;
      if (ahead) ahead <= count / 2 ? roll(1, ahead) : roll(-1, count - ahead);
    };
    const turn = dir => { end?.(); roll(dir, 1); };

    $$('[data-go]', box).forEach(b => b.addEventListener('click', () => turn(+b.dataset.go)));
    $('.names').setAttribute('role', 'tablist');
    tabs.forEach((t, n) => {
      t.setAttribute('role', 'tab'); t.setAttribute('aria-controls', rides[n].id); t.parentNode.setAttribute('role', 'presentation');
      rides[n].setAttribute('role', 'tabpanel'); rides[n].setAttribute('aria-labelledby', t.id);
      t.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(n); });
      t.addEventListener('keydown', e => {
        const dir = { ArrowLeft: 1, ArrowDown: 1, ArrowRight: -1, ArrowUp: -1 }[e.key];
        if (e.key === ' ') { e.preventDefault(); go(n); }
        if (dir) { e.preventDefault(); turn(dir); tabs[at].focus({ preventScroll: true }); }
      });
    });

    // Finger or mouse: the photo follows the hand, and the tyre comes in with it.
    let hand = null, moved = false;
    const at0 = o => { const back = -(W / 2 + r); return back + (o - w / 2 - back) * Math.min(1, o / 60); };
    box.addEventListener('pointerdown', e => { if (e.button) return; moved = false; hand = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0 }; });
    box.addEventListener('pointermove', e => {
      if (!hand || e.pointerId !== hand.id) return;
      const dx = e.clientX - hand.x;
      if (!moved) {
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - hand.y)) return;
        end?.(); moved = true; box.setPointerCapture(e.pointerId);
      }
      hand.dx = dx;
      if (calm.matches) return;
      const dir = dx < 0 ? -1 : 1, o = Math.min(Math.abs(dx), w);
      place(at, dir, 1, o / w, at0(o)); tyre(dir, at0(o));
    });
    const drop = e => {
      if (!hand || e.pointerId !== hand.id) return;
      const { dx, t } = hand, dir = dx < 0 ? -1 : 1, o = Math.min(Math.abs(dx), w);
      hand = null;
      if (!moved) return;
      if (e.type === 'pointerup' && (o > w * .2 || o / (e.timeStamp - t) > .35)) roll(dir, 1, o / w, at0(o));
      else if (calm.matches) rest();
      else run(260, k => 1 - (1 - k) ** 2, k => { const b = o * (1 - k); place(at, dir, 1, b / w, at0(b)); tyre(dir, at0(b)); }, rest);
    };
    box.addEventListener('pointerup', drop); box.addEventListener('pointercancel', drop);
    // A tap on the middle photo opens its tyres; a tap on a neighbour brings it to the front.
    rides.forEach((p, i) => p.addEventListener('click', e => { if (moved) e.preventDefault(); else if (i !== at) go(i); else if (!e.target.closest('a')) location.href = tabs[i].href; }));

    new ResizeObserver(() => { if (box.clientWidth !== W || rides[0].offsetWidth !== w) measure(); }).observe(box);
    measure(); mark();
    new IntersectionObserver((seen, o) => { if (seen.some(e => e.isIntersecting)) { o.disconnect(); $$('img', box).forEach(i => { i.loading = 'eager'; }); } }, { rootMargin: '900px' }).observe(box);
  }

  // Drawing units per screen pixel, for the label sizes in style.css.
  const scale = new ResizeObserver(all => all.forEach(({ target: t, contentRect: c }) => { if (c.width) t.style.setProperty('--k', (t.viewBox.baseVal.width / c.width).toFixed(3)); }));
  $$('.map, .axles').forEach(s => scale.observe(s));

  $$('form').forEach(f => f.addEventListener('submit', e => e.preventDefault()));

  // Map: marks one city; each page decides what that shows.
  const cities = $$('.map a');
  const mark = c => cities.forEach(a => a.dataset.city === c ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  // A tap beside a point counts for the nearest city: on a phone the points are closer together than a fingertip.
  const cityAt = (svg, e) => {
    const link = e.target.closest('a');
    if (link && !e.detail) return link; // chosen with the keyboard
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const gap = (v, from, size) => Math.max(from - v, 0, v - from - size);
    const far = a => { const d = $('.dot', a), t = $('text', a).getBBox(); return Math.min(Math.hypot(d.cx.baseVal.value - p.x, d.cy.baseVal.value - p.y) - 12, Math.hypot(gap(p.x, t.x, t.width), gap(p.y, t.y, t.height))); };
    const best = $$('a', svg).sort((a, b) => far(a) - far(b))[0];
    return far(best) < 70 ? best : null;
  };
  const onCity = fn => $$('.map').forEach(svg => svg.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey) return;
    const a = cityAt(svg, e);
    if (a) { e.preventDefault(); fn(a.dataset.city); }
  }));
  // On a phone the result of a tap can land below the screen: bring it up.
  const reveal = (box, seen) => { if (seen.getBoundingClientRect().bottom > innerHeight) box.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };

  const net = $('#net');
  if (net) {
    const all = JSON.parse($('#dealers').textContent);
    mark('تهران');
    onCity(c => {
      mark(c);
      net.innerHTML = all[c];
      reveal($('.network .map'), $('.dealer', net));
    });
  }

  const list = $('#list');
  if (list) {
    const q = $('#q'), prov = $('#prov'), rows = $$('.dealer', list);
    const plain = s => s.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[آأإ]/g, 'ا').replace(/[\u200c\s]+/g, ' ').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).trim();
    // city is set when a point on the map was chosen: match that city only, not addresses that mention it.
    const run = city => {
      const t = plain(q.value), digits = /^[\d\s-]{3,}$/.test(t) && t.replace(/\D/g, ''); let n = 0;
      rows.forEach(r => {
        const text = city ? r.dataset.city === city : digits ? r.dataset.tel.includes(digits) : plain(r.textContent + ' ' + r.dataset.province).includes(t);
        r.hidden = !(text && (!prov.value || r.dataset.province === prov.value));
        if (!r.hidden) n++;
      });
      $('#count').textContent = n ? `${fa(n)} نماینده` : '';
      $('#none').hidden = n > 0;
      $('#clear').hidden = n === rows.length;
      mark(city || (cities.find(a => plain(a.dataset.city) === t) || { dataset: {} }).dataset.city);
    };
    const pick = c => { q.value = c; prov.value = ''; run(c); };
    q.addEventListener('input', () => run());
    prov.addEventListener('change', () => run());
    $('#clear').addEventListener('click', () => { pick(''); q.focus(); });
    onCity(c => { pick(c); reveal($('.search'), rows.find(r => !r.hidden)); });
    const c = new URLSearchParams(location.search).get('city');
    if (c) pick(c);
  }

  // Tyre finder: the choices live in the address, so a filtered list can be linked to and survives Back.
  const pick = $('#pick');
  if (pick) {
    const cards = $$('#tyres .tyre'), keys = ['for', 'axle', 'brand'], box = k => pick.elements[k];
    const every = Object.fromEntries(keys.map(k => [k, [...box(k).options]]));
    const start = new URLSearchParams(location.search);
    keys.forEach(k => { if (every[k].some(o => o.value === start.get(k))) box(k).value = start.get(k); });
    const fits = (c, want) => want.every(([k, v]) => !v || c.dataset[k].split(' ').includes(v));
    const per = 12, pages = $('#pages');
    let at = Math.max(1, +start.get('page') || 1);
    const run = save => {
      if (save) at = 1;
      const want = keys.map(k => [k, box(k).value]);
      const found = cards.filter(c => fits(c, want)), n = found.length;
      // Numbered pages of 12. Three or fewer left over stay on the same page instead of getting their own.
      const last = n <= per + 3 ? 1 : Math.ceil(n / per);
      at = Math.min(at, last);
      cards.forEach(c => { const i = found.indexOf(c); c.hidden = i < 0 || (last > 1 && Math.ceil((i + 1) / per) !== at); });
      // Offer only the axles and brands that still lead to a tyre.
      ['axle', 'brand'].forEach(k => {
        const rest = want.filter(p => p[0] !== k), now = box(k).value;
        const open = every[k].filter(o => !o.value || o.value === now || cards.some(c => fits(c, [...rest, [k, o.value]])));
        box(k).replaceChildren(...open);
        box(k).value = now;
        box(k).disabled = open.length < 2;
      });
      $('#found').textContent = n ? `${fa(n)} تایر` : 'تایری با این انتخاب‌ها نداریم.';
      const set = want.filter(p => p[1]);
      $('#reset').hidden = !set.length;
      $('#found').classList.toggle('unseen', !set.length && n > 0);
      const to = p => (set.length || p > 1) ? '?' + new URLSearchParams([...set, ...(p > 1 ? [['page', p]] : [])]) : 'products.html';
      const step = (p, t) => p < 1 || p > last ? `<span>${t}</span>` : `<a href="${to(p)}"${t === fa(at) ? ' aria-current="page"' : ''}>${t}</a>`;
      pages.hidden = last < 2;
      pages.innerHTML = step(at - 1, 'قبلی') + Array.from({ length: last }, (_, i) => step(i + 1, fa(i + 1))).join('') + step(at + 1, 'بعدی');
      if (save) address(set.length ? '?' + new URLSearchParams(set) : location.pathname);
      try { sessionStorage.setItem('list', location.search); } catch { /* the way back then opens the whole list */ }
    };
    pick.addEventListener('change', e => { if (e.target.name === 'for') { box('axle').value = ''; box('brand').value = ''; } run(true); });
    pick.addEventListener('reset', e => { e.preventDefault(); keys.forEach(k => { box(k).value = ''; }); run(true); box('for').focus(); });
    run();
  }

  // On a tyre page, the way back returns to the list as it was left.
  const back = $('.tyre-main') && $('.crumbs a');
  if (back) try { back.href += sessionStorage.getItem('list') || ''; } catch { /* plain link */ }

  // Warranty page: one part at a time. Links to #damaged and the like open that part.
  const tabs = $$('.tabs a');
  if (tabs.length) {
    const show = id => tabs.forEach(t => {
      const on = t.hash === '#' + id;
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      $(t.hash).classList.toggle('on', on);
    });
    const go = t => { address(t.hash); show(t.hash.slice(1)); t.focus(); };
    $('.tabs').setAttribute('role', 'tablist');
    tabs.forEach((t, i) => {
      const part = $(t.hash);
      t.id = 'tab-' + part.id; t.setAttribute('role', 'tab'); t.setAttribute('aria-controls', part.id);
      part.setAttribute('role', 'tabpanel'); part.setAttribute('aria-labelledby', t.id);
      t.addEventListener('click', e => { e.preventDefault(); go(t); });
      t.addEventListener('keydown', e => { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d) { e.preventDefault(); go(tabs[(i + d + tabs.length) % tabs.length]); } });
    });
    const read = () => { const t = tabs.find(t => t.hash === location.hash) || tabs[0]; show(t.hash.slice(1)); };
    addEventListener('hashchange', read);
    read();
  }

  // The question form opens over the page and closes with its button, Escape or a click outside.
  $$('[data-open]').forEach(b => b.addEventListener('click', () => document.getElementById(b.dataset.open).showModal()));
  $$('dialog').forEach(d => {
    $('[data-shut]', d).addEventListener('click', () => d.close());
    let out = false;
    d.addEventListener('pointerdown', e => { out = e.target === d; });
    d.addEventListener('click', e => { if (out && e.target === d) d.close(); });
  });

  // Both forms (public question under a tyre, private message) check their fields.
  // Preview only: nothing is sent yet. The chosen backend takes over at the last line.
  $$('.send').forEach(form => {
    const need = $$('[required]', form);
    const check = i => {
      const v = i.value.trim(), bad = !v || (i.type === 'email' && !/^\S+@\S+\.\S+$/.test(v));
      $('#' + i.id + '-e').textContent = bad ? i.dataset.err : ''; i.setAttribute('aria-invalid', bad); return bad;
    };
    need.forEach(i => i.addEventListener('input', () => { if (i.getAttribute('aria-invalid') === 'true') check(i); }));
    form.addEventListener('submit', () => {
      const bad = need.filter(check);
      if (bad[0]) { bad[0].focus(); return; }
      $('.sent', form).textContent = 'این نسخه نمایشی است و پیام فرستاده نشد. در سایت نهایی، پیام شما به بال تایر می‌رسد.';
    });
  });

  // Size guide: each number, its meaning and its measurement in the drawing share one colour.
  const calc = $('#calc');
  if (calc) {
    const plan = $('#plan'), mm = n => `${fa(Math.round(n))} میلی‌متر`, C = { w: '#ff7a6b', a: '#ffc91f', r: '#4fb8f2' };
    // Labels never drop below 14px on screen, however small the drawing gets.
    const pill = (x, y, t, c) => { const f = Math.max(17, 14 * 640 / (plan.clientWidth || 640)), W = (t.length * .5 + 1.3) * f, H = f * 1.75; return `<rect x="${x - W / 2}" y="${y - H / 2}" width="${W}" height="${H}" rx="${H / 2}" fill="${c}"/><text x="${x}" y="${y + f * .33}" font-size="${f}" text-anchor="middle">${t}</text>`; };
    const line = (x1, y1, x2, y2, c) => {
      const v = x1 === x2, a = v ? 9 : 0, b = v ? 0 : 9;
      return `<path d="M${x1} ${y1}L${x2} ${y2}M${x1 - a} ${y1 - b}L${x1 + a} ${y1 + b}M${x2 - a} ${y2 - b}L${x2 + a} ${y2 + b}" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`;
    };
    const draw = () => {
      const w = +calc.w.value, a = +calc.a.value, r = +calc.r.value, side = w * a / 100, od = r * 25.4 + 2 * side;
      const R = 196, k = R / (od / 2), ri = r * 12.7 * k, W = w * k, cx = 210, cy = 212, base = cy + R, fx = 530, wall = R - ri;
      const spokes = [0, 1, 2, 3, 4].map(i => `<g transform="rotate(${i * 72} ${cx} ${cy})"><path d="M${cx - ri * .09} ${cy}L${cx - ri * .2} ${cy - ri * .93}H${cx - ri * .05}L${cx - ri * .015} ${cy - ri * .3}H${cx + ri * .015}L${cx + ri * .05} ${cy - ri * .93}H${cx + ri * .2}L${cx + ri * .09} ${cy}Z" fill="#dfe5e8"/></g>`).join('');
      const x0 = fx - W / 2, y0 = cy - R, rows = Array.from({ length: 13 }, (_, i) => y0 + 14 + i * (2 * R - 28) / 12);
      const cuts = rows.map(y => `M${x0} ${y}l${W * .17} -9M${x0 + W} ${y}l${-W * .17} -9M${x0 + W * .33} ${y + 5}l${W * .13} -8M${x0 + W * .67} ${y + 5}l${-W * .13} -8`).join('');
      const tr = ri + wall * .5, fs = Math.min(34, wall * .56);
      plan.innerHTML = `<defs><radialGradient id="g1" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${R}"><stop offset="${ri / R}" stop-color="#15181a"/><stop offset="${(ri + wall * .45) / R}" stop-color="#33393d"/><stop offset=".93" stop-color="#1d2123"/><stop offset="1" stop-color="#101213"/></radialGradient>
        <linearGradient id="g2"><stop stop-color="#0f1112"/><stop offset=".22" stop-color="#34393d"/><stop offset=".78" stop-color="#34393d"/><stop offset="1" stop-color="#0f1112"/></linearGradient>
        <path id="arc" d="M${cx - tr} ${cy}A${tr} ${tr} 0 0 1 ${cx + tr} ${cy}"/></defs>
        <ellipse cx="${cx}" cy="${base + 3}" rx="${R * .8}" ry="8" fill="#b9c4ca"/><ellipse cx="${fx}" cy="${base + 3}" rx="${W * .56}" ry="6" fill="#b9c4ca"/>
        <circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#g1)"/><circle cx="${cx}" cy="${cy}" r="${R - 9}" fill="none" stroke="#4a5257" stroke-width="1.5"/>
        <circle cx="${cx}" cy="${cy}" r="${ri}" fill="#22272a"/>${spokes}<circle cx="${cx}" cy="${cy}" r="${ri - 5}" fill="none" stroke="#f2f5f7" stroke-width="10"/><circle cx="${cx}" cy="${cy}" r="${ri * .17}" fill="#f2f5f7"/>
        <text font-size="${fs}" class="mark" dy="${fs * .35}"><textPath href="#arc" startOffset="50%" text-anchor="middle"><tspan fill="${C.w}">${w}</tspan>/<tspan fill="${C.a}">${a}</tspan> R<tspan fill="${C.r}">${r}</tspan></textPath></text>
        <rect x="${x0}" y="${y0}" width="${W}" height="${R * 2}" rx="${Math.min(W * .17, 22)}" fill="url(#g2)"/><path d="M${x0 + W * .25} ${y0 + 3}V${base - 3}M${x0 + W * .5} ${y0 + 1}V${base - 1}M${x0 + W * .75} ${y0 + 3}V${base - 3}" stroke="#0b0d0e" stroke-width="${W * .05}"/><path d="${cuts}" stroke="#0b0d0e" stroke-width="3" fill="none"/>
        <g class="d-w">${line(x0, 440, x0 + W, 440, C.w)}${pill(fx, 440, fa(w), C.w)}</g>
        <g class="d-a">${line(cx, cy + ri, cx, base, C.a)}${pill(cx, cy + ri + wall / 2, fa(Math.round(side)), C.a)}</g>
        <g class="d-r">${line(cx - ri, cy, cx + ri, cy, C.r)}${pill(cx, cy, `${fa(r)} اینچ`, C.r)}</g>`;
      const say = { w: mm(w), a: `${fa(a)} درصد پهنا، ${mm(side)}`, r: `${fa(r)} اینچ، برابر رینگ خودرو` };
      $$('.dim', calc).forEach(d => { $('p', d).textContent = say[d.dataset.dim]; });
      $('#mine').textContent = `${w}/${a}R${r}`;
    };
    // Pointing at a row, or choosing in it, singles out its measurement in the drawing.
    const only = d => { if (d) plan.dataset.on = d; else delete plan.dataset.on; };
    $$('.dim', calc).forEach(d => {
      d.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') only(d.dataset.dim); });
      d.addEventListener('pointerleave', () => only());
      d.addEventListener('focusin', () => only(d.dataset.dim));
      d.addEventListener('focusout', () => only());
    });
    calc.addEventListener('change', draw);
    addEventListener('resize', draw);
    draw();
  }
})();
