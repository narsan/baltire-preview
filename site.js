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

  // Vehicles: choosing a name rolls a tyre over the photo and leaves that vehicle behind it. Without this script they are links to the list.
  const garage = $('.garage');
  if (garage) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)'), stage = $('.stage', garage), roller = $('.roller', stage);
    const tabs = $$('.names a', garage), ride = t => $('#ride-' + t.dataset.ride);
    let on = tabs[0], turn = 0, moving = [];
    $('.names', garage).setAttribute('role', 'tablist');
    const mark = () => tabs.forEach(t => { t.classList.toggle('on', t === on); t.setAttribute('aria-selected', t === on); t.tabIndex = t === on ? 0 : -1; ride(t).lastElementChild.href = on.href; }); // every button follows the chosen name, also while the tyre is still rolling
    const rest = () => {
      moving.forEach(a => a.cancel()); moving = []; roller.hidden = true;
      tabs.forEach(t => { ride(t).classList.toggle('on', t === on); ride(t).classList.remove('next'); });
    };
    const roll = async next => {
      const mine = ++turn, box = ride(next), photo = $('.photo', box);
      rest(); on = next; mark();
      if (calm.matches) return rest();
      photo.loading = 'eager'; $('img', roller).loading = 'eager';
      await Promise.race([Promise.all([photo.decode(), $('img', roller).decode()]).catch(() => {}), new Promise(ok => setTimeout(ok, 700))]);
      if (mine !== turn) return;
      // The photo's edge is always at the tyre's centre, and the tyre turns exactly as far as it travels.
      const w = photo.clientWidth, d = photo.clientHeight, how = { duration: Math.min(1250, 650 + w * .6), easing: 'cubic-bezier(.45, .1, .35, 1)', fill: 'both' };
      roller.style.width = roller.style.height = d + 'px'; roller.hidden = false;
      box.classList.add('on', 'next');
      moving = [
        box.animate([{ clipPath: `inset(0 0 0 ${w + d / 2}px)` }, { clipPath: `inset(0 0 0 ${-d / 2}px)` }], how),
        roller.animate([{ transform: `translateX(${w}px)` }, { transform: `translateX(${-d}px)` }], how),
        $('img', roller).animate([{ transform: 'rotate(0rad)' }, { transform: `rotate(${-(w + d) / (d / 2)}rad)` }], how)];
      stage.classList.remove('wait');
      moving[0].finished.then(() => { if (mine === turn) rest(); }, () => {});
    };
    tabs.forEach((t, n) => {
      t.setAttribute('role', 'tab'); t.setAttribute('aria-controls', ride(t).id); t.parentNode.setAttribute('role', 'presentation');
      ride(t).setAttribute('role', 'tabpanel'); ride(t).setAttribute('aria-labelledby', t.id);
      t.addEventListener('click', e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        if (t !== on) roll(t);
      });
      t.addEventListener('keydown', e => {
        const to = { ArrowDown: n + 1, ArrowLeft: n + 1, ArrowUp: n - 1, ArrowRight: n - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (e.key === ' ') { e.preventDefault(); t.click(); }
        if (to === undefined) return;
        e.preventDefault(); const next = tabs[(to + tabs.length) % tabs.length]; next.focus({ preventScroll: true }); if (next !== on) roll(next);
      });
    });
    mark();
    // The first time the section comes into view, the truck arrives the same way.
    if (!calm.matches && stage.getBoundingClientRect().top > innerHeight) {
      stage.classList.add('wait');
      new IntersectionObserver((seen, o) => { if (seen.some(e => e.isIntersecting)) { o.disconnect(); if (!turn) roll(on); } }, { threshold: .3 }).observe(stage);
    }
  }

  // Drawing units per screen pixel, for the label sizes in style.css.
  const scale = new ResizeObserver(all => all.forEach(({ target: t, contentRect: c }) => { if (c.width) t.style.setProperty('--k', (t.viewBox.baseVal.width / c.width).toFixed(3)); }));
  $$('.map, .axles').forEach(s => scale.observe(s));

  $$('form').forEach(f => f.addEventListener('submit', e => e.preventDefault()));

  // Map: marks one city; each page decides what that shows.
  const cities = $$('.map a');
  const mark = c => cities.forEach(a => a.dataset.city === c ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  const onCity = fn => cities.forEach(a => a.addEventListener('click', e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); fn(a.dataset.city); }));

  const net = $('#net');
  if (net) {
    const all = JSON.parse($('#dealers').textContent);
    mark('تهران');
    onCity(c => {
      mark(c);
      net.innerHTML = all[c];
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
    onCity(pick);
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
    const run = save => {
      const want = keys.map(k => [k, box(k).value]);
      let n = 0;
      cards.forEach(c => { c.hidden = !fits(c, want); if (!c.hidden) n++; });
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
      if (save) address(set.length ? '?' + new URLSearchParams(set) : location.pathname);
    };
    pick.addEventListener('change', e => { if (e.target.name === 'for') { box('axle').value = ''; box('brand').value = ''; } run(true); });
    pick.addEventListener('reset', e => { e.preventDefault(); keys.forEach(k => { box(k).value = ''; }); run(true); box('for').focus(); });
    run();
  }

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
