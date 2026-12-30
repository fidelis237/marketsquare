/* Market Square - public site + seller account (hash routing) */
(function () {
  const MS = window.MS, API = window.MS_API, $ = MS.$, $$ = MS.$$, esc = MS.esc, t = MS.t;
  const S = { me: null, favs: { l: [], s: [] }, settings: null };
  const view = () => $('#view');
  const go = (h) => { if (location.hash === h) route(); else location.hash = h; };
  const demoWarn = () => MS.toast(t('demo_contact'), 'info');

  /* ---------- small building blocks ---------- */
  const badges = (u) => (u ? (u.waVerified ? '<i class="fa-solid fa-circle-check b-wa" title="' + esc(t('b_wa')) + '"></i>' : '') + (u.verifiedBadge ? '<i class="fa-solid fa-award b-gold" title="' + esc(t('b_verified')) + '"></i>' : '') : '');
  const avatar = (u, cls) => { const p = MS.safeImg(u.photo); return '<span class="avatar ' + (cls || '') + '">' + (p ? '<img src="' + p + '" alt="" loading="lazy">' : esc(MS.initial(u.first || u.name))) + '</span>'; };
  const place = (l) => esc(l.town) + ', ' + esc(MS.regionName(l.region));
  const spin = '<div class="loading"><span class="spinner"></span></div>';

  const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } };
  function tagsHtml(l) {
    const x = [];
    if (l.urgent) x.push('<span class="pl urg"><i class="fa-solid fa-fire"></i> ' + esc(t('urgent')) + '</span>');
    if (l.cond) x.push('<span class="pl">' + esc(t('cond_' + l.cond)) + '</span>');
    if (l.nego) x.push('<span class="pl">' + esc(t('negotiable')) + '</span>');
    if (l.delivery) x.push('<span class="pl"><i class="fa-solid fa-truck-fast"></i> ' + esc(t('delivery')) + '</span>');
    return x.length ? '<div class="pls">' + x.join('') + '</div>' : '';
  }
  function paintTheme() { const f = document.documentElement.getAttribute('data-theme') === 'flag'; const b = $('#themeBtn'); if (b) { b.setAttribute('aria-label', t('theme') + ': ' + (f ? t('theme_flag') : t('theme_purple'))); b.title = b.getAttribute('aria-label'); } const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = f ? '#050b0a' : '#070a1d'; }
  const lite = () => localStorage.getItem('ms_lite') === '1';
  function paintLite() { document.documentElement.classList.toggle('lite', lite()); const b = $('#liteBtn'); if (b) { b.setAttribute('aria-pressed', lite()); b.innerHTML = '<i class="fa-solid fa-leaf"></i> ' + esc(t('lite')) + ': ' + esc(t(lite() ? 'on' : 'off')); } }

  /* ---------- location picker (region > division > town), like iConz ---------- */
  const locLabel = (r, d, tn) => tn || d || (r ? t('region_n', { n: MS.regionName(r) }) : t('all_locs'));
  const locField = (f) => '<div class="locbox"><button type="button" class="locbtn" data-loc><i class="fa-solid fa-location-dot"></i><span>' + esc(locLabel(f.region, f.division, f.town)) + '</span><i class="fa-solid fa-chevron-down"></i></button><input type="hidden" name="region" value="' + esc(f.region || '') + '"><input type="hidden" name="division" value="' + esc(f.division || '') + '"><input type="hidden" name="town" value="' + esc(f.town || '') + '"></div>';
  async function locPicker(cur, onPick) {
    const lc = await API.locCounts(); let rid = cur.region || '', div = cur.division || '';
    if (div && !MS.towns(rid, div).length) div = '';
    const d = MS.dialog('<h3>' + esc(t('location')) + '</h3><div id="locHead"></div><input id="locQ" class="loc-q" type="search" placeholder="' + esc(t('search_place')) + '" autocomplete="off"><div id="locList" class="loc-list"></div>', 'loc');
    const isSel = (k) => { const x = k.split('|'); if (x[0] === 'ALL') return !cur.region; if (x[0] === 'R') return cur.region === x[1] && !cur.division && !cur.town; if (x[0] === 'D') return cur.region === x[1] && cur.division === x[2] && !cur.town; if (x[0] === 'T') return cur.region === x[1] && cur.town === x[3] && cur.division === x[2]; return false; };
    const row = (k, label, sub, n, more) => '<button type="button" class="loc-row' + (isSel(k) ? ' sel' : '') + '" data-k="' + esc(k) + '"><span><b>' + esc(label) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span><em>' + esc(t('n_ads_pill', { n })) + '</em>' + (isSel(k) ? '<i class="fa-solid fa-check"></i>' : more ? '<i class="fa-solid fa-chevron-right"></i>' : '') + '</button>';
    const head = () => { $('#locHead').innerHTML = rid ? '<button type="button" class="btn-ghost btn-sm" data-k="back"><i class="fa-solid fa-arrow-left"></i> ' + esc(t('all_locs')) + '</button>' : ''; };
    const list = () => {
      const q = $('#locQ').value.trim().toLowerCase(); let h = '';
      if (q.length >= 2) {
        MS.regions().forEach((r) => {
          if (r[MS.lang()].toLowerCase().includes(q)) h += row('R|' + r.id, r[MS.lang()], '', lc.r[r.id] || 0, false);
          r.divs.forEach((dv) => {
            if (dv.name.toLowerCase().includes(q)) h += row('D|' + r.id + '|' + dv.name, dv.name, r[MS.lang()], lc.d[r.id + '|' + dv.name] || 0, false);
            dv.towns.forEach((tn) => { if (tn.toLowerCase().includes(q)) h += row('T|' + r.id + '|' + dv.name + '|' + tn, tn, dv.name + ', ' + r[MS.lang()], lc.t[r.id + '|' + dv.name + '|' + tn] || 0, false); });
          });
        });
        $('#locList').innerHTML = h || '<p class="muted loc-none">' + esc(t('none_found')) + '</p>'; return;
      }
      if (!rid) {
        h = row('ALL', t('all_locs'), '', lc.total, false) + MS.regions().slice().sort((x, y) => (lc.r[y.id] || 0) - (lc.r[x.id] || 0)).map((r) => row('r|' + r.id, t('region_n', { n: r[MS.lang()] }), '', lc.r[r.id] || 0, true)).join('');
      } else {
        const items = []; MS.divisions(rid).forEach((dv) => { if (dv.towns.length) dv.towns.forEach((tn) => items.push({ k: 'T|' + rid + '|' + dv.name + '|' + tn, l: tn, sub: dv.name, n: lc.t[rid + '|' + dv.name + '|' + tn] || 0 })); else items.push({ k: 'D|' + rid + '|' + dv.name, l: dv.name, sub: '', n: lc.d[rid + '|' + dv.name] || 0 }); });
        items.sort((x, y) => y.n - x.n);
        h = row('R|' + rid, t('all_in', { n: '· ' + t('region_n', { n: MS.regionName(rid) }) }), '', lc.r[rid] || 0, false) + items.map((x) => row(x.k, x.l, x.sub, x.n, false)).join('');
      }
      $('#locList').innerHTML = h;
    };
    const done = (o) => { MS.closeDialog(); onPick(o); };
    d.onclick = (e) => {
      const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k.split('|');
      if (k[0] === 'back') { if (div) div = ''; else rid = ''; head(); list(); return; }
      if (k[0] === 'ALL') return done({ region: '', division: '', town: '' });
      if (k[0] === 'r') { rid = k[1]; div = ''; $('#locQ').value = ''; head(); list(); return; }
      if (k[0] === 'd') { const dv = MS.divisions(rid).find((x) => x.name === k[1]); if (dv && dv.towns.length) { div = k[1]; head(); list(); } else done({ region: rid, division: k[1], town: '' }); return; }
      if (k[0] === 'R') return done({ region: k[1], division: '', town: '' });
      if (k[0] === 'D') return done({ region: k[1], division: k[2], town: '' });
      if (k[0] === 'T') return done({ region: k[1], division: k[2], town: k[3] });
    };
    $('#locQ').addEventListener('input', list); head(); list();
  }

  function card(l) {
    const img = MS.safeImg(l.photos && l.photos[0]); const fav = S.favs.l.includes(l.id); const c = MS.cat(l.cat);
    return '<article class="lcard"><a class="lc-img" href="#/p/' + esc(l.id) + '" aria-label="' + esc(l.title) + '">' +
      (img ? '<img src="' + img + '" alt="" loading="lazy" width="400" height="400">' : '<span class="ph"><i class="fa-solid ' + esc(c ? c.icon : 'fa-box') + '"></i></span>') +
      (l.sponsored ? '<span class="tag spons"><i class="fa-solid fa-bolt"></i> ' + esc(t('sponsored')) + '</span>' : '') + '</a>' +
      '<button class="heart' + (fav ? ' on' : '') + '" data-fav-l="' + esc(l.id) + '" aria-pressed="' + fav + '" aria-label="' + esc(t('save_fav')) + '"><i class="fa-' + (fav ? 'solid' : 'regular') + ' fa-heart"></i></button>' +
      '<div class="lc-b"><div class="lc-price">' + MS.price(l.price) + '</div>' + tagsHtml(l) + '<a class="lc-t" href="#/p/' + esc(l.id) + '">' + esc(l.title) + '</a>' +
      '<div class="lc-m"><i class="fa-solid fa-location-dot"></i> ' + place(l) + '</div>' +
      '<div class="lc-f"><span class="lc-s">' + esc(l.sellerInfo ? l.sellerInfo.name : '') + ' ' + badges(l.sellerInfo) + '</span><span>' + esc(MS.ago(l.created)) + '</span></div></div></article>';
  }
  const grid = (items) => items.length ? '<div class="lgrid">' + items.map(card).join('') + '</div>' : '<div class="empty"><i class="fa-regular fa-face-meh"></i><p>' + esc(t('none_found')) + '</p></div>';
  const head = (title, sub, extra) => '<div class="sec-head"><div><h2>' + title + '</h2>' + (sub ? '<p class="muted">' + sub + '</p>' : '') + '</div>' + (extra || '') + '</div>';
  const setTitle = (s) => { document.title = (s ? s + ' | ' : '') + 'Market Square'; };
  const show = (html, title) => { view().innerHTML = html; setTitle(title); window.scrollTo(0, 0); view().focus({ preventScroll: true }); };
  const needLogin = () => { if (S.me) return false; go('#/login?next=' + encodeURIComponent(location.hash)); return true; };

  /* ---------- header / footer ---------- */
  function paintHeader() {
    $('#langBtn').textContent = MS.lang() === 'en' ? 'FR' : 'EN';
    $('#favCount').textContent = S.favs.l.length ? S.favs.l.length : '';
    $('#acct').innerHTML = S.me
      ? '<a href="#/account" class="acct-btn" aria-label="' + esc(t('my_account')) + '">' + avatar(S.me, 'sm') + '<span class="acct-n">' + esc(S.me.first) + '</span></a>'
      : '<a href="#/login" class="btn-ghost btn-sm">' + esc(t('login')) + '</a>';
    paintTheme(); paintLite();
    $$('[data-i]').forEach((el) => { el.textContent = t(el.dataset.i); });
    $$('[data-iph]').forEach((el) => { el.placeholder = t(el.dataset.iph); });
    $$('[data-iar]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.iar)); });
  }
  async function refreshMe() {
    S.me = await API.me();
    const f = await API.favIds(); S.favs = { l: f.l, s: f.s };
    paintHeader();
  }

  /* ================= HOME ================= */
  async function home() {
    const recent = await API.byIds(lsGet('ms_recent', [])).catch(() => []);
    show(spin, '');
    const d = await API.home();
    show(
      '<section class="hero"><div class="hero-bg" role="img" aria-label="' + esc(t('hero_alt')) + '"><img src="images/people/seller-boxes.jpg" alt="" width="735" height="490" fetchpriority="high"></div><div class="wrap hero-in"><div class="hero-txt">' +
        '<span class="pill"><i class="fa-solid fa-location-dot"></i> ' + esc(t('hero_pill')) + '</span>' +
        '<h1>' + t('hero_h1') + '</h1><p class="lead">' + esc(t('hero_p')) + '</p>' +
        '<div class="hero-stats"><div><b>' + MS.num(d.stats.listings) + '</b><span>' + esc(t('st_ads')) + '</span></div><div><b>' + MS.num(d.stats.sellers) + '</b><span>' + esc(t('st_sellers')) + '</span></div><div><b>' + MS.num(d.stats.towns) + '</b><span>' + esc(t('st_towns')) + '</span></div></div>' +
      '</div></div></section>' +
      (d.sponsored.length ? '<section class="sec"><div class="wrap">' + head('<i class="fa-solid fa-bolt gold"></i> ' + esc(t('sponsored_ads')), esc(t('sponsored_sub'))) + grid(d.sponsored) + '</div></section>' : '') +
      '<section class="sec"><div class="wrap">' + head(esc(t('latest')) + ' <span>' + esc(t('listings')) + '</span>', '', '<a class="btn-outline btn-sm" href="#/browse">' + esc(t('see_all')) + ' <i class="fa-solid fa-arrow-right"></i></a>') + grid(d.latest) + '</div></section>' +
      (recent.length ? '<section class="sec"><div class="wrap">' + head('<i class="fa-regular fa-clock gold"></i> ' + esc(t('recent')), '') + grid(recent) + '</div></section>' : '') +
      '<section class="sec alt"><div class="wrap">' + head(esc(t('how_h')) + ' <span>' + esc(t('works')) + '</span>', esc(t('how_sub'))) +
        '<div class="steps"><div class="step"><i class="fa-solid fa-magnifying-glass"></i><b>1. ' + esc(t('s1_t')) + '</b><p>' + esc(t('s1_p')) + '</p></div><div class="step"><i class="fa-brands fa-whatsapp"></i><b>2. ' + esc(t('s2_t')) + '</b><p>' + esc(t('s2_p')) + '</p></div><div class="step"><i class="fa-solid fa-handshake"></i><b>3. ' + esc(t('s3_t')) + '</b><p>' + esc(t('s3_p')) + '</p></div></div></div></section>' +
      '<section class="sec"><div class="wrap sell-cta"><img src="images/people/seller-sneakers.jpg" alt="" loading="lazy" width="736" height="491"><div><span class="pill"><i class="fa-solid fa-store"></i> ' + esc(t('sell_pill')) + '</span><h2>' + esc(t('sell_h')) + '</h2><p class="muted">' + esc(t('sell_p')) + '</p><div class="cta-row"><a class="btn-cta" href="#/account/post">' + esc(t('post_ad')) + ' <i class="fa-solid fa-arrow-right"></i></a><a class="btn-outline" href="#/plans">' + esc(t('see_plans')) + '</a></div></div></div></section>' +
      '<section class="sec"><div class="wrap"><div class="safety-strip"><i class="fa-solid fa-shield-halved"></i><div><b>' + esc(t('safe_h')) + '</b><p>' + esc(t('safe_p')) + '</p></div><a class="btn-ghost btn-sm" href="#/safety">' + esc(t('safe_more')) + '</a></div></div></section>' +
      '<section class="sec"><div class="wrap"><a class="ad-slot" href="#/plans"><span>' + esc(t('ad_slot')) + '</span><small>' + esc(t('ad_slot_s')) + '</small></a></div></section>',
      ''
    );
  }
  const qs = (o) => Object.keys(o).filter((k) => o[k] !== '' && o[k] != null).map((k) => k + '=' + encodeURIComponent(o[k])).join('&');

  /* ================= BROWSE ================= */
  async function browse(q) {
    show(spin, t('browse'));
    const f = { q: q.q || '', cat: q.cat || '', sub: q.sub || '', region: q.region || '', division: q.division || '', town: q.town || '', min: q.min || '', max: q.max || '', cond: q.cond || '', nego: q.nego || '', urgent: q.urgent || '', delivery: q.delivery || '', sort: q.sort || 'new', page: Number(q.page) || 1, size: 12 };
    const [r, hc] = await Promise.all([API.search(f), API.home()]);
    const catHref = (id) => '#/browse?' + qs(Object.assign({}, f, { cat: id, sub: '', page: 1 }));
    const subHref = (id) => '#/browse?' + qs(Object.assign({}, f, { sub: id, page: 1 }));
    const catList = '<nav class="catlist" aria-label="' + esc(t('category')) + '"><h4>' + esc(t('all_cats_h')) + '</h4><a class="cl-row' + (f.cat ? '' : ' on') + '" href="' + catHref('') + '"><span class="cl-ic"><i class="fa-solid fa-border-all"></i></span><span class="cl-n">' + esc(t('all_ads')) + '</span><em>' + hc.stats.listings + '</em></a>' + MS.cats().map((c) => '<a class="cl-row' + (f.cat === c.id ? ' on' : '') + '" href="' + catHref(c.id) + '"><span class="cl-ic"><i class="fa-solid ' + esc(c.icon) + '"></i></span><span class="cl-n">' + esc(c[MS.lang()]) + '</span><em>' + (hc.counts[c.id] || 0) + '</em></a>' + (f.cat === c.id && c.subs && c.subs.length ? '<div class="cl-subs">' + c.subs.map((sb) => '<a class="' + (f.sub === sb.id ? 'on' : '') + '" href="' + subHref(sb.id) + '">' + esc(sb[MS.lang()]) + '</a>').join('') + '</div>' : '')).join('') + '</nav>';
    const pages = Math.max(1, Math.ceil(r.total / f.size));
    const chips = [];
    const chip = (label, key) => { const n = Object.assign({}, f, { page: 1 }); n[key] = ''; if (key === 'cat') n.sub = ''; if (key === 'region') { n.division = ''; n.town = ''; } if (key === 'division') n.town = ''; chips.push('<a class="chip" href="#/browse?' + qs(n) + '">' + esc(label) + ' <i class="fa-solid fa-xmark"></i></a>'); };
    if (f.q) chip('“' + f.q + '”', 'q'); if (f.cat) chip(MS.catName(f.cat), 'cat'); if (f.sub) chip(MS.subName(f.cat, f.sub), 'sub');
    if (f.region) chip(MS.regionName(f.region), 'region'); if (f.division) chip(f.division, 'division'); if (f.town) chip(f.town, 'town');
    if (f.cond) chip(t('cond_' + f.cond), 'cond'); if (f.nego) chip(t('negotiable'), 'nego'); if (f.urgent) chip(t('urgent'), 'urgent'); if (f.delivery) chip(t('delivery'), 'delivery');
    if (f.min) chip('≥ ' + MS.price(f.min), 'min'); if (f.max) chip('≤ ' + MS.price(f.max), 'max');
    const pg = []; for (let i = 1; i <= pages; i++) { const n = Object.assign({}, f, { page: i }); pg.push('<a class="pg' + (i === f.page ? ' on' : '') + '" href="#/browse?' + qs(n) + '" ' + (i === f.page ? 'aria-current="page"' : '') + '>' + i + '</a>'); }
    show(
      '<section class="sec"><div class="wrap">' + head(esc(t('browse')) + ' <span>' + esc(t('listings')) + '</span>', esc(t('n_results', { n: r.total }))) +
      '<div class="browse"><button class="btn-ghost filter-toggle" id="ftoggle"><i class="fa-solid fa-sliders"></i> ' + esc(t('filters')) + ' / ' + esc(t('category')) + '</button><aside class="side" id="side">' + catList +
      '<form class="filters" id="filters"><div class="field"><label>' + esc(t('search')) + '</label><input name="q" value="' + esc(f.q) + '" maxlength="80" placeholder="' + esc(t('search_ph')) + '"></div>' +
      '<input type="hidden" name="cat" value="' + esc(f.cat) + '"><input type="hidden" name="sub" value="' + esc(f.sub) + '">' +
      '<div class="field"><label>' + esc(t('location')) + '</label>' + locField(f) + '</div>' +
      '<div class="row2"><div class="field"><label>' + esc(t('min_price')) + '</label><input name="min" type="number" min="0" inputmode="numeric" value="' + esc(f.min) + '" placeholder="0"></div><div class="field"><label>' + esc(t('max_price')) + '</label><input name="max" type="number" min="0" inputmode="numeric" value="' + esc(f.max) + '"></div></div>' +
      '<div class="field"><label>' + esc(t('condition')) + '</label><select name="cond">' + MS.opts([{ v: '', l: t('any') }, { v: 'new', l: t('cond_new') }, { v: 'used', l: t('cond_used') }], f.cond) + '</select></div>' +
      '<label class="check"><input type="checkbox" name="nego" value="1"' + (f.nego ? ' checked' : '') + '> ' + esc(t('negotiable')) + '</label><label class="check"><input type="checkbox" name="delivery" value="1"' + (f.delivery ? ' checked' : '') + '> ' + esc(t('delivery')) + '</label><label class="check"><input type="checkbox" name="urgent" value="1"' + (f.urgent ? ' checked' : '') + '> ' + esc(t('urgent')) + '</label>' +
      '<div class="field"><label>' + esc(t('sort')) + '</label><select name="sort">' + MS.opts([{ v: 'new', l: t('sort_new') }, { v: 'low', l: t('sort_low') }, { v: 'high', l: t('sort_high') }], f.sort) + '</select></div>' +
      '<button class="btn btn-block" type="submit"><i class="fa-solid fa-magnifying-glass"></i> ' + esc(t('apply')) + '</button><button type="button" class="btn-ghost btn-sm btn-block mt" data-save-search><i class="fa-regular fa-bell"></i> ' + esc(t('save_search')) + '</button><a class="clear" href="#/browse">' + esc(t('clear')) + '</a></form></aside>' +
      '<div class="results">' + (chips.length ? '<div class="chips">' + chips.join('') + '</div>' : '') + grid(r.items) + (pages > 1 ? '<nav class="pager" aria-label="Pages">' + pg.join('') + '</nav>' : '') + '</div></div></div></section>',
      t('browse')
    );
    const fm = $('#filters');
    $('#ftoggle').addEventListener('click', () => $('#side').classList.toggle('open'));
    fm.addEventListener('submit', (e) => { e.preventDefault(); const d = new FormData(fm); const o = {}; d.forEach((v, k) => { o[k] = String(v).trim(); }); o.page = 1; go('#/browse?' + qs(o)); });
  }

  /* ================= PRODUCT ================= */
  async function product(id) {
    show(spin, '');
    const l = await API.listing(id);
    if (!l) return show('<div class="wrap sec"><div class="empty"><i class="fa-regular fa-circle-xmark"></i><p>' + esc(t('ad_gone')) + '</p><a class="btn" href="#/browse">' + esc(t('browse')) + '</a></div></div>', '');
    API.track(id, 'view'); if (l.status === 'live') lsSet('ms_recent', [id].concat(lsGet('ms_recent', []).filter((x) => x !== id)).slice(0, 8)); const u = l.sellerInfo; const fav = S.favs.l.includes(id), favS = S.favs.s.includes(u.id);
    const photos = (l.photos || []).map(MS.safeImg).filter(Boolean); const c = MS.cat(l.cat);
    const statusBanner = l.status !== 'live' ? '<div class="banner warn"><i class="fa-solid fa-eye"></i> ' + esc(t('preview_' + l.status)) + '</div>' : '';
    show(
      '<section class="sec"><div class="wrap">' + statusBanner +
      '<nav class="crumbs"><a href="#/">' + esc(t('home')) + '</a> / <a href="#/browse?cat=' + esc(l.cat) + '">' + esc(MS.catName(l.cat)) + '</a>' + (l.sub ? ' / <a href="#/browse?cat=' + esc(l.cat) + '&sub=' + esc(l.sub) + '">' + esc(MS.subName(l.cat, l.sub)) + '</a>' : '') + '</nav>' +
      '<div class="pdp"><div class="gallery"><div class="g-main">' + (photos.length ? '<img id="gMain" src="' + photos[0] + '" alt="' + esc(l.title) + '" width="900" height="900">' : '<span class="ph big"><i class="fa-solid ' + esc(c ? c.icon : 'fa-box') + '"></i></span>') +
      (l.sponsored ? '<span class="tag spons"><i class="fa-solid fa-bolt"></i> ' + esc(t('sponsored')) + '</span>' : '') + '</div>' +
      (photos.length > 1 ? '<div class="g-thumbs">' + photos.map((p, i) => '<button class="g-th' + (i ? '' : ' on') + '" data-photo="' + p + '" aria-label="' + (i + 1) + '"><img src="' + p + '" alt="" loading="lazy"></button>').join('') + '</div>' : '') + '</div>' +
      '<div class="pinfo"><h1>' + esc(l.title) + '</h1><div class="p-price">' + MS.price(l.price) + '</div>' + tagsHtml(l) +
      '<ul class="p-meta"><li><i class="fa-solid fa-location-dot"></i> ' + place(l) + ' <span class="muted">· ' + esc(l.division) + '</span></li><li><i class="fa-solid fa-boxes-stacked"></i> ' + esc(t('qty')) + ': <b>' + MS.num(l.qty) + '</b></li><li><i class="fa-regular fa-clock"></i> ' + esc(t('posted')) + ' ' + esc(MS.ago(l.created)) + '</li><li><i class="fa-regular fa-eye"></i> ' + MS.num(l.views) + ' ' + esc(t('views')) + '</li>' + (l.brand ? '<li><i class="fa-solid fa-tag"></i> ' + esc(t('brand')) + ': <b>' + esc(l.brand) + '</b></li>' : '') + '</ul>' +
      '<div class="seller-box"><a href="#/s/' + esc(u.id) + '" class="sb-l">' + avatar(u) + '<span><b>' + esc(u.name) + '</b> ' + badges(u) + '<small>' + esc(t('member_since', { d: MS.date(u.created) })) + '</small></span></a><button class="btn-ghost btn-sm" data-fav-s="' + esc(u.id) + '" aria-pressed="' + favS + '"><i class="fa-' + (favS ? 'solid' : 'regular') + ' fa-heart"></i> ' + esc(t(favS ? 'following' : 'follow')) + '</button></div>' +
      '<div class="contact"><button class="btn-wa" data-wa="' + esc(id) + '"><i class="fa-brands fa-whatsapp"></i> ' + esc(t('wa_btn')) + '</button><a class="btn-call" href="tel:+237' + esc(l.call || u.phone) + '" data-call="' + esc(id) + '"><i class="fa-solid fa-phone"></i> ' + esc(t('call_btn')) + '</a></div>' +
      '<div class="stickbar"><button class="btn-wa" data-wa="' + esc(id) + '"><i class="fa-brands fa-whatsapp"></i> ' + esc(t('wa_btn')) + '</button><a class="btn-call" href="tel:+237' + esc(l.call || u.phone) + '" data-call="' + esc(id) + '"><i class="fa-solid fa-phone"></i> ' + esc(t('call_btn')) + '</a></div>' +
      '<div class="safety"><b><i class="fa-solid fa-shield-halved"></i> ' + esc(t('safe_h')) + '</b><p>' + esc(t('safe_p')) + '</p></div>' +
      '<div class="p-actions"><button class="btn-ghost btn-sm" data-fav-l="' + esc(id) + '" aria-pressed="' + fav + '"><i class="fa-' + (fav ? 'solid' : 'regular') + ' fa-heart"></i> ' + esc(t(fav ? 'saved' : 'save_fav')) + '</button><button class="btn-ghost btn-sm" data-share="' + esc(l.title + ' - ' + MS.num(l.price) + ' FCFA - ' + MS.pageLink('#/p/' + id)) + '"><i class="fa-brands fa-whatsapp"></i> ' + esc(t('share')) + '</button><button class="btn-ghost btn-sm" data-copy="' + esc(MS.pageLink('#/p/' + id)) + '"><i class="fa-solid fa-link"></i> ' + esc(t('copy_link')) + '</button><button class="btn-ghost btn-sm" data-report="' + esc(id) + '"><i class="fa-regular fa-flag"></i> ' + esc(t('report')) + '</button></div></div></div>' +
      '<div class="pdesc"><h3>' + esc(t('description')) + '</h3><p>' + esc(l.desc || '-').replace(/\n/g, '<br>') + '</p></div><div id="similar"></div></div></section>',
      l.title
    );
    const sim = await API.similar(id); if (sim.length && $('#similar')) $('#similar').innerHTML = head(esc(t('similar')), '') + grid(sim);
  }

  function waDialog(l) {
    const u = l.sellerInfo; const msg = t('wa_msg', { seller: u.first, product: l.title, price: MS.num(l.price), link: MS.pageLink('#/p/' + l.id) });
    const d = MS.dialog('<h3><i class="fa-brands fa-whatsapp wa-c"></i> ' + esc(t('wa_h')) + '</h3><p class="modal-sub">' + esc(t('wa_sub')) + '</p><div class="qchips">' + ['q1', 'q2', 'q3', 'q4'].map((k) => '<button type="button" class="chip-btn" data-qm="' + esc(t(k)) + '">' + esc(t(k)) + '</button>').join('') + '</div><div class="field"><textarea id="waText" rows="6" maxlength="600">' + esc(msg) + '</textarea></div><div class="dlg-actions"><button class="btn-ghost" data-copytxt>' + esc(t('copy')) + '</button><button class="btn-wa" id="waGo"><i class="fa-brands fa-whatsapp"></i> ' + esc(t('wa_open')) + '</button></div><p class="tiny muted"><i class="fa-solid fa-shield-halved"></i> ' + esc(t('safe_short')) + '</p>');
    $$('[data-qm]', d).forEach((b) => b.addEventListener('click', () => { const ta = $('#waText'); ta.value = (ta.value.trim() + '\n' + b.dataset.qm).slice(0, 600); }));
    $('[data-copytxt]', d).addEventListener('click', () => { copy($('#waText').value); });
    $('#waGo').addEventListener('click', () => {
      API.track(l.id, 'wa'); const txt = $('#waText').value.slice(0, 600);
      if (u.demo) { demoWarn(); return; }
      window.open(MS.waLink(l.wa || u.whatsapp, txt), '_blank', 'noopener'); MS.closeDialog();
    });
  }
  function copy(text) { (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => MS.toast(t('copied'))).catch(() => { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); MS.toast(t('copied')); } catch (e) { MS.toast(text, 'info'); } ta.remove(); }); }
  function reportDialog(id) {
    const d = MS.dialog('<h3><i class="fa-regular fa-flag"></i> ' + esc(t('report_h')) + '</h3><p class="modal-sub">' + esc(t('report_sub')) + '</p><form id="repForm"><div class="field"><label>' + esc(t('reason')) + '</label><select name="reason" required>' + MS.opts(['scam', 'banned', 'wrong', 'dup', 'other'].map((k) => ({ v: k, l: t('rr_' + k) })), 'scam') + '</select></div><div class="field"><label>' + esc(t('details')) + '</label><textarea name="details" rows="3" maxlength="500"></textarea></div><button class="btn btn-block">' + esc(t('send_report')) + '</button></form>');
    $('#repForm', d).addEventListener('submit', async (e) => { e.preventDefault(); const f = new FormData(e.target); await API.report(id, f.get('reason'), f.get('details')); MS.closeDialog(); MS.toast(t('report_ok')); });
  }

  /* ================= SELLER PROFILE ================= */
  async function sellerPage(id) {
    show(spin, ''); const r = await API.seller(id);
    if (!r) return show('<div class="wrap sec"><div class="empty"><p>' + esc(t('seller_gone')) + '</p></div></div>', '');
    const u = r.user, fav = S.favs.s.includes(id);
    show('<section class="sec"><div class="wrap"><div class="s-head">' + avatar(u, 'lg') + '<div><h1>' + esc(u.name) + ' ' + badges(u) + '</h1><p class="muted">' + (u.town ? '<i class="fa-solid fa-location-dot"></i> ' + esc(u.town) + (u.region ? ', ' + esc(MS.regionName(u.region)) : '') + ' · ' : '') + esc(t('member_since', { d: MS.date(u.created) })) + '</p>' + (u.bio ? '<p>' + esc(u.bio) + '</p>' : '') + '</div><button class="btn-ghost" data-fav-s="' + esc(id) + '" aria-pressed="' + fav + '"><i class="fa-' + (fav ? 'solid' : 'regular') + ' fa-heart"></i> ' + esc(t(fav ? 'following' : 'follow')) + '</button></div>' + head(esc(t('seller_ads', { n: r.listings.length })), '') + grid(r.listings) + '</div></section>', u.name);
  }

  /* ================= AUTH ================= */
  const LIVE = (window.MS_CONFIG && window.MS_CONFIG.mode === 'live');
  const errMsg = (e) => t('e_' + (e && e.code ? e.code : 'generic'));
  function authShell(title, sub, body) { return '<section class="sec"><div class="wrap narrow"><div class="auth-card"><img class="auth-logo" src="images/logo.svg" alt="Market Square" width="210" height="142"><h1>' + title + '</h1><p class="muted">' + sub + '</p>' + body + '</div></div></section>'; }
  function login(q) {
    if (S.me) return go('#/account');
    show(authShell(esc(t('login_h')), esc(t('login_sub')), '<div class="form-err" id="fe"></div><form id="lf"><div class="field"><label>' + esc(t('phone')) + '</label><div class="pfx"><span>+237</span><input name="phone" inputmode="tel" autocomplete="tel" placeholder="6 7X XX XX XX" required></div></div><div class="field"><label>' + esc(t('password')) + '</label><input name="password" type="password" autocomplete="current-password" required></div><button class="btn btn-block">' + esc(t('login')) + '</button></form><p class="auth-links"><a href="#/forgot">' + esc(t('forgot')) + '</a> · <a href="#/register">' + esc(t('create_acc')) + '</a></p>' + (LIVE ? '' : '<div class="demo-note"><i class="fa-solid fa-flask"></i> ' + esc(t('demo_login')) + '</div>')), t('login'));
    $('#lf').addEventListener('submit', async (e) => {
      e.preventDefault(); const f = new FormData(e.target); const fe = $('#fe'); fe.classList.remove('show');
      try { await API.login(f.get('phone'), f.get('password')); await refreshMe(); MS.toast(t('welcome', { n: S.me.first })); const nx = q.next ? decodeURIComponent(q.next) : ''; go(/^#\/[\w\-./?=&%]*$/.test(nx) ? nx : '#/account'); } catch (er) { fe.textContent = errMsg(er); fe.classList.add('show'); }
    });
  }
  function register() {
    if (S.me) return go('#/account');
    show(authShell(esc(t('reg_h')), esc(t('reg_sub')), '<div class="form-err" id="fe"></div><form id="rf"><div class="row2"><div class="field"><label>' + esc(t('first')) + '</label><input name="first" required maxlength="40" autocomplete="given-name"></div><div class="field"><label>' + esc(t('second')) + '</label><input name="second" required maxlength="40" autocomplete="family-name"></div></div>' +
      '<div class="field"><label>' + esc(t('phone')) + '</label><div class="pfx"><span>+237</span><input name="phone" id="rPhone" inputmode="tel" required placeholder="6 7X XX XX XX"></div></div>' +
      '<div class="field"><label>' + esc(t('whatsapp')) + '</label><div class="pfx"><span>+237</span><input name="whatsapp" id="rWa" inputmode="tel" placeholder="6 7X XX XX XX"></div><label class="check"><input type="checkbox" id="rSame" checked> ' + esc(t('same_num')) + '</label></div>' +
      '<div class="field"><label>' + esc(t('password')) + ' <small class="muted">(' + esc(t('min6')) + ')</small></label><input name="password" type="password" minlength="8" autocomplete="new-password" required></div>' +
      '<label class="check"><input type="checkbox" required> ' + t('agree') + '</label><br><button class="btn btn-block">' + esc(t('create_acc')) + '</button></form><p class="auth-links">' + esc(t('have_acc')) + ' <a href="#/login">' + esc(t('login')) + '</a></p><p class="tiny muted"><i class="fa-solid fa-circle-info"></i> ' + esc(t('no_sms')) + '</p>'), t('create_acc'));
    const same = $('#rSame'), wa = $('#rWa'); const sync = () => { wa.disabled = same.checked; wa.closest('.field').classList.toggle('dim', same.checked); if (same.checked) wa.value = ''; };
    same.addEventListener('change', sync); sync();
    $('#rf').addEventListener('submit', async (e) => {
      e.preventDefault(); const f = new FormData(e.target); const fe = $('#fe'); fe.classList.remove('show'); const b = $('button.btn', e.target); b.disabled = true;
      try { await API.register({ first: f.get('first'), second: f.get('second'), phone: f.get('phone'), whatsapp: same.checked ? f.get('phone') : f.get('whatsapp'), password: f.get('password') }); await refreshMe(); MS.toast(t('acc_created')); go('#/account'); }
      catch (er) { fe.textContent = errMsg(er); fe.classList.add('show'); b.disabled = false; }
    });
  }
  function resetPage(q) {
    const token = String(q.token || '').replace(/[^\w-]/g, '');
    show(authShell(esc(t('rs_h')), esc(t('rs_sub')), '<div class="form-err" id="fe"></div><form id="rpf"><div class="field"><label>' + esc(t('new_pw')) + ' <small class="muted">(' + esc(t('min6')) + ')</small></label><input name="pw" type="password" minlength="8" autocomplete="new-password" required></div><button class="btn btn-block">' + esc(t('rs_btn')) + '</button></form><p class="auth-links"><a href="#/login">' + esc(t('back_login')) + '</a></p>'), t('rs_h'));
    $('#rpf').addEventListener('submit', async (e) => { e.preventDefault(); const fe = $('#fe'); fe.classList.remove('show'); try { await API.resetWithToken(token, new FormData(e.target).get('pw')); MS.toast(t('rs_done')); go('#/login'); } catch (er) { fe.textContent = errMsg(er); fe.classList.add('show'); } });
  }
  function forgot() {
    const msg = t('forgot_msg');
    show(authShell(esc(t('forgot_h')), esc(t('forgot_sub')), '<ol class="how-list"><li>' + esc(t('fg1')) + '</li><li>' + esc(t('fg2')) + '</li><li>' + esc(t('fg3')) + '</li></ol><a class="btn-wa btn-block" id="fgWa" href="' + esc(MS.waLink(S.settings.ownerWhatsapp, msg)) + '" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i> ' + esc(t('fg_btn')) + '</a>' +
      (LIVE ? '' : '<div class="demo-note"><b><i class="fa-solid fa-flask"></i> ' + esc(t('demo_only')) + '</b> ' + esc(t('demo_reset')) + '<form id="rsf" class="mini-form"><div class="form-err" id="fe"></div><div class="pfx"><span>+237</span><input name="phone" placeholder="6 7X XX XX XX" required></div><input name="pw" type="password" minlength="6" placeholder="' + esc(t('new_pw')) + '" required><button class="btn btn-sm">' + esc(t('reset')) + '</button></form></div>') + '<p class="auth-links"><a href="#/login">' + esc(t('back_login')) + '</a></p>'), t('forgot'));
    if ($('#rsf')) $('#rsf').addEventListener('submit', async (e) => { e.preventDefault(); const f = new FormData(e.target); try { await API.resetPassword(f.get('phone'), f.get('pw')); MS.toast(t('pw_changed')); go('#/login'); } catch (er) { const fe = $('#fe'); fe.textContent = t('e_reset_demo'); fe.classList.add('show'); } });
  }

  /* ================= ACCOUNT ================= */
  const tabs = (cur) => '<nav class="acc-tabs" aria-label="Account">' + [['listings', 'fa-list', 'my_ads'], ['post', 'fa-circle-plus', 'post_ad'], ['favs', 'fa-heart', 'favourites'], ['searches', 'fa-bell', 'searches'], ['plans', 'fa-bolt', 'plans'], ['profile', 'fa-user', 'profile']].map((x) => '<a href="#/account/' + (x[0] === 'listings' ? '' : x[0]) + '" class="' + (cur === x[0] ? 'on' : '') + '"><i class="fa-solid ' + x[1] + '"></i> ' + esc(t(x[2])) + '</a>').join('') + '<button class="logout" data-logout><i class="fa-solid fa-right-from-bracket"></i> ' + esc(t('logout')) + '</button></nav>';
  const statusPill = (s) => '<span class="st st-' + s + '">' + esc(t('st_' + s)) + '</span>';

  async function account(sub, id) {
    if (needLogin()) return;
    const cur = sub || 'listings';
    const body = { listings: accListings, post: accForm, edit: accForm, favs: accFavs, searches: accSearches, plans: accPlans, profile: accProfile }[cur];
    if (!body) return go('#/account');
    show('<section class="sec"><div class="wrap"><div class="acc-head">' + avatar(S.me, 'lg') + '<div><h1>' + esc(S.me.name) + ' ' + badges(S.me) + '</h1><p class="muted">' + esc(MS.phone(S.me.phone)) + '</p></div></div>' + tabs(cur === 'edit' ? 'post' : cur) + '<div id="accBody">' + spin + '</div></div></section>', t('my_account'));
    const verifyBox = await verifyBanner(); if (verifyBox) $('.acc-head').insertAdjacentHTML('afterend', verifyBox);
    await body($('#accBody'), id);
  }
  async function verifyBanner() {
    if (!S.settings.verificationOn || S.me.waVerified) return '';
    const st = await API.verifyState();
    const msg = t('verify_msg', { name: S.me.name, num: MS.phone(S.me.whatsapp) });
    return '<div class="banner info" id="vbox"><div><b><i class="fa-brands fa-whatsapp"></i> ' + esc(t('verify_h')) + '</b><p>' + esc(t(st.pending ? 'verify_wait' : 'verify_p')) + '</p></div>' + (st.pending ? '' : '<div class="b-act"><a class="btn-wa btn-sm" id="vWa" target="_blank" rel="noopener" href="' + esc(MS.waLink(S.settings.ownerWhatsapp, msg)) + '"><i class="fa-brands fa-whatsapp"></i> ' + esc(t('verify_send')) + '</a><button class="btn-ghost btn-sm" id="vDone">' + esc(t('verify_done')) + '</button></div>') + '</div>';
  }

  async function accListings(box) {
    const ls = await API.myListings(); const s = S.settings; const D = API.util.DAY;
    const ask = ls.filter((l) => l.status === 'live' && Date.now() - l.renewed > s.renewAskDays * D);
    box.innerHTML = (ask.length ? '<div class="banner warn"><div><b><i class="fa-regular fa-clock"></i> ' + esc(t('still_h')) + '</b><p>' + esc(t('still_p', { n: ask.length })) + '</p></div></div>' : '') +
      (ls.length ? '<div class="stats mini"><div class="stat"><i class="fa-regular fa-eye"></i><b>' + MS.num(ls.reduce((a, l) => a + l.views, 0)) + '</b><span>' + esc(t('views')) + '</span></div><div class="stat"><i class="fa-brands fa-whatsapp"></i><b>' + MS.num(ls.reduce((a, l) => a + l.waClicks, 0)) + '</b><span>' + esc(t('wa_clicks')) + '</span></div><div class="stat"><i class="fa-solid fa-phone"></i><b>' + MS.num(ls.reduce((a, l) => a + l.calls, 0)) + '</b><span>' + esc(t('call_clicks')) + '</span></div></div>' : '') +
      '<div class="acc-bar"><b>' + esc(t('n_ads_total', { n: ls.length })) + '</b><a class="btn btn-sm" href="#/account/post"><i class="fa-solid fa-plus"></i> ' + esc(t('post_ad')) + '</a></div>' +
      (ls.length ? '<div class="mylist">' + ls.map((l) => {
        const img = MS.safeImg(l.photos[0]); const c = MS.cat(l.cat); let note = '';
        if (l.status === 'live') { const left = MS.daysLeft(l.renewed + s.expiryDays * D); note = '<span class="note ' + (left <= 5 ? 'warn' : '') + '"><i class="fa-regular fa-hourglass-half"></i> ' + esc(t('expires_in', { n: left })) + '</span>'; }
        if (l.status === 'sold' || l.status === 'expired') { const left = MS.daysLeft((l.status === 'sold' ? l.soldAt : l.expiredAt) + s.deleteAfterDays * D); note = '<span class="note ' + (left <= 7 ? 'warn' : '') + '"><i class="fa-regular fa-trash-can"></i> ' + esc(t('deleted_in', { n: Math.max(left, 0) })) + '</span>'; }
        if (l.status === 'rejected') note = '<span class="note warn"><i class="fa-solid fa-circle-info"></i> ' + esc(l.reason || t('no_reason')) + '</span>';
        if (l.status === 'pending') note = '<span class="note"><i class="fa-regular fa-hourglass-half"></i> ' + esc(t('in_review')) + '</span>';
        const stillAsk = l.status === 'live' && Date.now() - l.renewed > s.renewAskDays * D;
        return '<article class="my" data-id="' + esc(l.id) + '"><a class="my-img" href="#/p/' + esc(l.id) + '">' + (img ? '<img src="' + img + '" alt="" loading="lazy">' : '<span class="ph"><i class="fa-solid ' + esc(c ? c.icon : 'fa-box') + '"></i></span>') + '</a><div class="my-b"><div class="my-t"><a href="#/p/' + esc(l.id) + '">' + esc(l.title) + '</a> ' + statusPill(l.status) + (l.sponsored ? ' <span class="tag spons sm"><i class="fa-solid fa-bolt"></i></span>' : '') + '</div><div class="my-p">' + MS.price(l.price) + ' · ' + esc(l.town) + '</div>' +
          '<div class="my-s"><span><i class="fa-regular fa-eye"></i> ' + MS.num(l.views) + '</span><span><i class="fa-brands fa-whatsapp"></i> ' + MS.num(l.waClicks) + '</span><span><i class="fa-solid fa-phone"></i> ' + MS.num(l.calls) + '</span>' + note + '</div>' +
          '<div class="my-a">' + (l.status === 'live' ? '<span class="qty"><button data-q="-1" aria-label="-">−</button><b>' + MS.num(l.qty) + '</b><button data-q="1" aria-label="+">+</button></span>' : '') +
          (stillAsk ? '<button class="btn btn-sm" data-act="renew"><i class="fa-solid fa-check"></i> ' + esc(t('still_yes')) + '</button>' : '') +
          (l.status === 'expired' ? '<button class="btn btn-sm" data-act="renew"><i class="fa-solid fa-rotate"></i> ' + esc(t('bring_back')) + '</button>' : '') +
          (['live', 'pending', 'rejected'].includes(l.status) ? '<a class="btn-ghost btn-sm" href="#/account/edit/' + esc(l.id) + '"><i class="fa-solid fa-pen"></i> ' + esc(t('edit')) + '</a>' : '') +
          (l.status === 'live' ? '<button class="btn-ghost btn-sm" data-act="sold"><i class="fa-solid fa-tag"></i> ' + esc(t('mark_sold')) + '</button><a class="btn-ghost btn-sm" href="#/account/plans?l=' + esc(l.id) + '"><i class="fa-solid fa-bolt"></i> ' + esc(t('boost')) + '</a>' : '') +
          '<button class="btn-danger btn-sm" data-act="del"><i class="fa-regular fa-trash-can"></i> ' + esc(t('delete')) + '</button></div></div></article>';
      }).join('') + '</div>' : '<div class="empty"><i class="fa-regular fa-folder-open"></i><p>' + esc(t('no_ads_yet')) + '</p><a class="btn" href="#/account/post">' + esc(t('post_first')) + '</a></div>');
  }

  /* automatic upgrade prompt when a free seller reaches a limit */
  function upgradeDialog(kind, lim) {
    const d = MS.dialog('<h3><i class="fa-solid fa-crown"></i> ' + esc(t('up_title')) + '</h3><p class="modal-sub">' + esc(t(kind === 'photos' ? 'up_photos' : 'up_ads', { a: kind === 'photos' ? lim.freePhotos : lim.freeAds, b: kind === 'photos' ? lim.premiumPhotos : lim.premiumAds })) + '</p><p class="modal-sub"><b>' + esc(MS.price(lim.subPrice)) + '</b> ' + esc(t('permonth')) + '</p><div class="dlg-actions"><button class="btn-ghost" data-no>' + esc(t('up_later')) + '</button><button class="btn" data-yes>' + esc(t('up_go')) + '</button></div>');
    d.addEventListener('click', (e) => { if (e.target.closest('[data-no]')) MS.closeDialog(); else if (e.target.closest('[data-yes]')) { MS.closeDialog(); go('#/account/plans'); } });
  }
  let formPhotos = [];
  async function accForm(box, id) {
    let l = null; formPhotos = [];
    if (id) { const all = await API.myListings(); l = all.find((x) => x.id === id); if (!l) return go('#/account'); formPhotos = (l.photos || []).slice(); }
    const s = S.settings; const me = S.me; const lim = await API.myLimits();
    const v = l || { title: '', desc: '', price: '', qty: 1, cat: '', sub: '', region: me.region || '', division: '', town: me.town || '', wa: me.whatsapp, call: me.phone, cond: '', brand: '', nego: false, urgent: false, delivery: false };
    box.innerHTML = '<form class="post-form" id="pf" novalidate><h3>' + esc(t(l ? 'edit_ad' : 'post_ad')) + '</h3>' + (s.requireReview ? '<div class="banner info slim"><i class="fa-solid fa-circle-info"></i> ' + esc(t('review_note')) + '</div>' : '') +
      '<div class="form-err" id="fe"></div>' +
      '<div class="field"><label>' + esc(t('photos', { n: lim.photos })) + '</label><div class="photos" id="photos"></div><input type="file" id="photoIn" accept="image/jpeg,image/png,image/webp" multiple class="hide"><small class="muted">' + esc(t('photo_help')) + '</small></div>' +
      '<div class="field"><label>' + esc(t('title')) + '</label><input name="title" maxlength="90" value="' + esc(v.title) + '" placeholder="' + esc(t('title_ph')) + '" required></div>' +
      '<div class="row2"><div class="field"><label>' + esc(t('category')) + '</label><select name="cat" id="pCat" required>' + MS.catOpts(v.cat, t('choose')) + '</select></div><div class="field"><label>' + esc(t('subcategory')) + '</label><select name="sub" id="pSub">' + MS.subOpts(v.cat, v.sub, t('choose')) + '</select></div></div>' +
      '<div class="row2"><div class="field"><label>' + esc(t('condition')) + '</label><select name="cond">' + MS.opts([{ v: '', l: t('choose') }, { v: 'new', l: t('cond_new') }, { v: 'used', l: t('cond_used') }], v.cond || '') + '</select></div><div class="field"><label>' + esc(t('brand')) + ' <small class="muted">(' + esc(t('optional')) + ')</small></label><input name="brand" maxlength="40" value="' + esc(v.brand || '') + '"></div></div>' +
      '<div class="field"><label>' + esc(t('description')) + '</label><textarea name="desc" rows="5" maxlength="1500" placeholder="' + esc(t('desc_ph')) + '">' + esc(v.desc) + '</textarea></div>' +
      '<div class="row2"><div class="field"><label>' + esc(t('price')) + ' (FCFA)</label><input name="price" type="number" min="0" inputmode="numeric" value="' + esc(v.price) + '" required></div><div class="field"><label>' + esc(t('qty')) + '</label><input name="qty" type="number" min="1" inputmode="numeric" value="' + esc(v.qty) + '" required></div></div>' +
      '<div class="optlist"><label class="check"><input type="checkbox" name="nego" value="1"' + (v.nego ? ' checked' : '') + '> ' + esc(t('negotiable')) + '</label><label class="check"><input type="checkbox" name="delivery" value="1"' + (v.delivery ? ' checked' : '') + '> ' + esc(t('delivery_d')) + '</label><label class="check"><input type="checkbox" name="urgent" value="1"' + (v.urgent ? ' checked' : '') + '> ' + esc(t('urgent_d')) + '</label></div>' +
      '<div class="row3"><div class="field"><label>' + esc(t('region')) + '</label><select name="region" id="pReg" required>' + MS.regionOpts(v.region, t('choose')) + '</select></div><div class="field"><label>' + esc(t('division')) + '</label><select name="division" id="pDiv" required>' + MS.divOpts(v.region, v.division, t('choose')) + '</select></div><div class="field"><label>' + esc(t('town')) + '</label><select name="town" id="pTown" required>' + MS.townOpts(v.region, v.division, v.town, t('choose')) + '<option value="__other">' + esc(t('other_town')) + '</option></select><input id="pTownOther" class="hide mt" maxlength="60" placeholder="' + esc(t('type_town')) + '"></div></div>' +
      '<div class="row2"><div class="field"><label><i class="fa-brands fa-whatsapp"></i> ' + esc(t('whatsapp')) + '</label><div class="pfx"><span>+237</span><input name="wa" inputmode="tel" value="' + esc(v.wa) + '" required></div></div><div class="field"><label><i class="fa-solid fa-phone"></i> ' + esc(t('call_number')) + '</label><div class="pfx"><span>+237</span><input name="call" inputmode="tel" value="' + esc(v.call) + '" required></div></div></div>' +
      '<div class="banned"><b><i class="fa-solid fa-ban"></i> ' + esc(t('banned_h')) + '</b><ul>' + s.banned.map((b) => '<li>' + esc(b) + '</li>').join('') + '</ul></div>' +
      '<label class="check"><input type="checkbox" id="okBan" required> ' + esc(t('ban_ok')) + '</label><br><div class="acts"><button class="btn" type="submit"><i class="fa-solid fa-paper-plane"></i> ' + esc(t(l ? 'save' : 'submit_ad')) + '</button><a class="btn-ghost" href="#/account">' + esc(t('cancel')) + '</a></div></form>';
    const paint = () => {
      $('#photos').innerHTML = formPhotos.map((p, i) => '<div class="ph-box"><img src="' + MS.safeImg(p) + '" alt=""><button type="button" data-rm="' + i + '" aria-label="' + esc(t('remove')) + '"><i class="fa-solid fa-xmark"></i></button>' + (i === 0 ? '<em>' + esc(t('main_photo')) + '</em>' : '') + '</div>').join('') + (formPhotos.length < s.maxPhotos ? '<button type="button" class="ph-add" id="phAdd"><i class="fa-solid fa-camera"></i><span>' + esc(t('add_photo')) + '</span></button>' : '');
      const a = $('#phAdd'); if (a) a.addEventListener('click', () => $('#photoIn').click());
    }; paint();
    $('#photos').addEventListener('click', (e) => { const r = e.target.closest('[data-rm]'); if (r) { formPhotos.splice(Number(r.dataset.rm), 1); paint(); } });
    $('#photoIn').addEventListener('change', async (e) => {
      for (const f of Array.from(e.target.files)) { if (formPhotos.length >= lim.photos) { if (lim.tier === 'free') upgradeDialog('photos', lim); else MS.toast(t('e_photos_max', { n: lim.photos }), 'err'); break; } try { formPhotos.push(await MS.resizeImage(f, 1000, 0.72)); } catch (er) { MS.toast(t('e_photo'), 'err'); } }
      e.target.value = ''; paint();
    });
    $('#pCat').addEventListener('change', (e) => { $('#pSub').innerHTML = MS.subOpts(e.target.value, '', t('choose')); });
    $('#pReg').addEventListener('change', (e) => { $('#pDiv').innerHTML = MS.divOpts(e.target.value, '', t('choose')); $('#pTown').innerHTML = MS.townOpts('', '', '', t('choose')) + '<option value="__other">' + esc(t('other_town')) + '</option>'; });
    $('#pDiv').addEventListener('change', (e) => { $('#pTown').innerHTML = MS.townOpts($('#pReg').value, e.target.value, '', t('choose')) + '<option value="__other">' + esc(t('other_town')) + '</option>'; });
    $('#pTown').addEventListener('change', (e) => { $('#pTownOther').classList.toggle('hide', e.target.value !== '__other'); });
    if (v.town && ![...$('#pTown').options].some((o) => o.value === v.town)) { $('#pTown').value = '__other'; $('#pTownOther').classList.remove('hide'); $('#pTownOther').value = v.town; }
    $('#pf').addEventListener('submit', async (e) => {
      e.preventDefault(); const fd = new FormData(e.target); const fe = $('#fe'); fe.classList.remove('show');
      let town = fd.get('town'); if (town === '__other') town = $('#pTownOther').value.trim();
      if (!$('#okBan').checked) { fe.textContent = t('e_ban'); fe.classList.add('show'); return; }
      const b = $('button[type=submit]', e.target); b.disabled = true;
      try {
        const r = await API.saveListing({ id: id || '', title: fd.get('title'), desc: fd.get('desc'), price: fd.get('price'), qty: fd.get('qty'), cat: fd.get('cat'), sub: fd.get('sub'), region: fd.get('region'), division: fd.get('division'), town, wa: fd.get('wa'), call: fd.get('call'), photos: formPhotos, cond: fd.get('cond'), brand: fd.get('brand'), nego: !!fd.get('nego'), urgent: !!fd.get('urgent'), delivery: !!fd.get('delivery') });
        MS.toast(t(r.status === 'pending' ? 'ad_review' : 'ad_live')); go('#/account');
      } catch (er) { fe.textContent = errMsg(er); fe.classList.add('show'); b.disabled = false; fe.scrollIntoView({ block: 'center' }); if (er && (er.code === 'limit' || er.code === 'photos_limit')) upgradeDialog(er.code === 'limit' ? 'ads' : 'photos', await API.myLimits()); }
    });
  }

  async function accSearches(box) {
    const ls = await API.mySearches();
    const label = (f) => [f.q && '“' + f.q + '”', f.cat && MS.catName(f.cat), f.sub && MS.subName(f.cat, f.sub), f.town || f.division || (f.region && MS.regionName(f.region)), f.cond && t('cond_' + f.cond), f.nego && t('negotiable'), f.delivery && t('delivery'), f.urgent && t('urgent'), f.min && ('≥ ' + MS.price(f.min)), f.max && ('≤ ' + MS.price(f.max))].filter(Boolean).join(' · ');
    box.innerHTML = head(esc(t('searches')), esc(t('searches_sub'))) + (ls.length ? '<div class="mylist">' + ls.map((x) => '<article class="my" style="grid-template-columns:1fr"><div class="my-b"><div class="my-t"><i class="fa-regular fa-bell"></i> ' + esc(label(x.f)) + (x.fresh ? ' <span class="st st-live">' + esc(t('n_new', { n: x.fresh })) + '</span>' : '') + '</div><div class="my-s"><span>' + esc(t('n_results', { n: x.total })) + '</span><span>' + esc(MS.ago(x.created)) + '</span></div><div class="my-a"><a class="btn btn-sm" data-seen="' + esc(x.id) + '" href="#/browse?' + qs(x.f) + '">' + esc(t('open')) + '</a><button class="btn-danger btn-sm" data-del-search="' + esc(x.id) + '"><i class="fa-regular fa-trash-can"></i> ' + esc(t('delete')) + '</button></div></div></article>').join('') + '</div>' : '<div class="empty"><i class="fa-regular fa-bell"></i><p>' + esc(t('no_searches')) + '</p><a class="btn" href="#/browse">' + esc(t('browse')) + '</a></div>');
  }

  async function accFavs(box) {
    const f = await API.favs();
    box.innerHTML = head(esc(t('fav_ads')), '') + grid(f.listings) + head(esc(t('fav_sellers')), '') + (f.sellers.length ? '<div class="sgrid">' + f.sellers.map((u) => '<a class="scard" href="#/s/' + esc(u.id) + '">' + avatar(u) + '<span><b>' + esc(u.name) + '</b> ' + badges(u) + '<small>' + esc(u.town || '') + '</small></span></a>').join('') + '</div>' : '<p class="muted">' + esc(t('no_fav_sellers')) + '</p>');
  }

  async function accProfile(box) {
    const u = S.me;
    box.innerHTML = '<form class="post-form" id="prf"><h3>' + esc(t('profile')) + '</h3><div class="form-err" id="fe"></div><div class="field"><label>' + esc(t('profile_photo')) + ' <small class="muted">(' + esc(t('optional')) + ')</small></label><div class="pp">' + avatar(u, 'lg') + '<button type="button" class="btn-ghost btn-sm" id="ppBtn"><i class="fa-solid fa-camera"></i> ' + esc(t('change_photo')) + '</button><input type="file" id="ppIn" accept="image/jpeg,image/png,image/webp" class="hide"></div></div><div class="row2"><div class="field"><label>' + esc(t('first')) + '</label><input name="first" value="' + esc(u.first) + '" maxlength="40" required></div><div class="field"><label>' + esc(t('second')) + '</label><input name="second" value="' + esc(u.second) + '" maxlength="40" required></div></div><div class="field"><label>' + esc(t('phone')) + '</label><input value="' + esc(MS.phone(u.phone)) + '" disabled></div><div class="field"><label>' + esc(t('whatsapp')) + '</label><div class="pfx"><span>+237</span><input name="whatsapp" value="' + esc(u.whatsapp) + '"></div><small class="muted">' + esc(t('wa_change_note')) + '</small></div><div class="row2"><div class="field"><label>' + esc(t('region')) + '</label><select name="region" id="prReg">' + MS.regionOpts(u.region, t('choose')) + '</select></div><div class="field"><label>' + esc(t('town')) + '</label><input name="town" value="' + esc(u.town) + '" maxlength="60"></div></div><div class="field"><label>' + esc(t('about_you')) + ' <small class="muted">(' + esc(t('optional')) + ')</small></label><textarea name="bio" rows="3" maxlength="300">' + esc(u.bio) + '</textarea></div><button class="btn">' + esc(t('save')) + '</button></form>';
    let photo = null;
    $('#ppBtn').addEventListener('click', () => $('#ppIn').click());
    $('#ppIn').addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; try { photo = await MS.resizeImage(f, 300, 0.75); $('.pp .avatar').innerHTML = '<img src="' + photo + '" alt="">'; } catch (er) { MS.toast(t('e_photo'), 'err'); } });
    $('#prf').addEventListener('submit', async (e) => { e.preventDefault(); const f = new FormData(e.target); const fe = $('#fe'); fe.classList.remove('show'); try { const d = { first: f.get('first'), second: f.get('second'), whatsapp: f.get('whatsapp'), region: f.get('region'), town: f.get('town'), bio: f.get('bio') }; if (photo) d.photo = photo; await API.updateProfile(d); await refreshMe(); MS.toast(t('saved_ok')); go('#/account'); } catch (er) { fe.textContent = errMsg(er); fe.classList.add('show'); } });
  }

  /* ================= PLANS (shop page, public + account) ================= */
  function plansHtml(paid, selected) {
    const p = S.settings.prices; const free = !S.settings.paidFeatures;
    const card = (k, icon, price, per) => '<div class="plan"><i class="fa-solid ' + icon + '"></i><h3>' + esc(t('pl_' + k)) + '</h3><p class="muted">' + esc(t('pl_' + k + '_d')) + '</p><div class="pl-price">' + (free ? '<s>' + MS.price(price) + '</s> <em>' + esc(t('free_now')) + '</em>' : MS.price(price)) + '<small> ' + esc(t(per)) + '</small></div>' + (paid ? '<button class="btn btn-sm" data-plan="' + k + '">' + esc(t('request')) + '</button>' : '') + '</div>';
    return '<div class="plans">' + card('boost', 'fa-bolt', p.boost7, 'per7') + card('sub', 'fa-store', p.sub, 'permonth') + card('verified', 'fa-award', p.verified, 'peryear') + card('banner', 'fa-rectangle-ad', p.banner, 'permonth') + '</div>' +
      '<div class="pay-how"><b><i class="fa-solid fa-mobile-screen-button"></i> ' + esc(t('pay_h')) + '</b><ol><li>' + esc(t('pay1')) + '</li><li>' + esc(t('pay2', { mtn: MS.phone(S.settings.mtn), orange: MS.phone(S.settings.orange) })) + '</li><li>' + esc(t('pay3')) + '</li></ol><a class="btn-wa btn-sm" target="_blank" rel="noopener" href="' + esc(MS.waLink(S.settings.ownerWhatsapp, t('pay_msg'))) + '"><i class="fa-brands fa-whatsapp"></i> ' + esc(t('pay_wa')) + '</a></div>';
  }
  async function accPlans(box) { box.innerHTML = head(esc(t('plans')), esc(t('plans_sub'))) + plansHtml(true); }
  function plansPage() { show('<section class="sec"><div class="wrap">' + head(esc(t('plans_h')) + ' <span>' + esc(t('plans')) + '</span>', esc(t('plans_sub'))) + plansHtml(false) + '<p class="muted"><a class="btn" href="#/account/plans">' + esc(t('plans_login')) + '</a></p></div></section>', t('plans')); }

  /* ================= STATIC PAGES ================= */
  function legal(key, title) {
    const doc = window.MS_LEGAL[key][MS.lang()];
    show('<section class="sec"><div class="wrap narrow prose"><h1>' + esc(title) + '</h1>' + (key === 'terms' || key === 'privacy' ? '<div class="banner warn slim"><i class="fa-solid fa-scale-balanced"></i> ' + esc(t('draft_note')) + '</div>' : '') + doc.map((s) => '<h3>' + esc(s[0]) + '</h3>' + (Array.isArray(s[1]) ? '<ul>' + s[1].map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '<p>' + esc(s[1]) + '</p>')).join('') + '</div></section>', title);
  }

  /* ================= ROUTER ================= */
  async function route() {
    const h = location.hash.replace(/^#\/?/, ''); const parts0 = h.split('?'); const parts = parts0[0].split('/').filter(Boolean); const q = Object.fromEntries(new URLSearchParams(parts0[1] || ''));
    $('#nav').classList.remove('open'); document.body.classList.remove('nav-open'); paintNav(false);
    const cur0 = parts[0] || 'home'; const curKey = cur0 === 'account' ? (parts[1] === 'favs' ? 'favs' : parts[1] === 'post' ? 'post' : 'account') : cur0;
    $$('#nav a[data-r]').forEach((a) => a.classList.toggle('on', a.dataset.r === cur0));
    $$('#tabbar a[data-r]').forEach((a) => a.classList.toggle('on', a.dataset.r === curKey));
    document.body.classList.toggle('pdp-page', cur0 === 'p');
    try {
      switch (parts[0] || 'home') {
        case 'home': return await home();
        case 'browse': return await browse(q);
        case 'p': return await product(parts[1]);
        case 's': return await sellerPage(parts[1]);
        case 'login': return login(q);
        case 'register': return register();
        case 'forgot': return forgot();
        case 'reset': return resetPage(q);
        case 'account': return await account(parts[1] || '', parts[2]);
        case 'plans': return plansPage();
        case 'how': return legal('how', t('how_h') + ' ' + t('works'));
        case 'safety': return legal('safety', t('safe_h'));
        case 'terms': return legal('terms', t('terms'));
        case 'privacy': return legal('privacy', t('privacy'));
        default: return go('#/');
      }
    } catch (e) { console.error(e); show('<div class="wrap sec"><div class="empty"><i class="fa-solid fa-triangle-exclamation"></i><p>' + esc(t('e_generic')) + '</p><a class="btn" href="#/">' + esc(t('home')) + '</a></div></div>', ''); }
  }

  /* ================= GLOBAL EVENTS ================= */
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'navSearch') return; e.preventDefault(); const f = new FormData(e.target);
    lsSet('ms_loc', { region: f.get('region') || '', division: f.get('division') || '', town: f.get('town') || '' });
    go('#/browse?' + qs({ q: f.get('q'), cat: f.get('cat'), region: f.get('region'), division: f.get('division'), town: f.get('town') }));
  });
  document.addEventListener('click', async (e) => {
    const g = (sel) => e.target.closest(sel);
    let el;
    if ((el = g('[data-loc]'))) {
      const box = el.closest('.locbox'); const cur = { region: box.querySelector('[name=region]').value, division: box.querySelector('[name=division]').value, town: box.querySelector('[name=town]').value };
      locPicker(cur, (o) => { box.querySelector('[name=region]').value = o.region; box.querySelector('[name=division]').value = o.division; box.querySelector('[name=town]').value = o.town; el.querySelector('span').textContent = locLabel(o.region, o.division, o.town); lsSet('ms_loc', o); const f = el.closest('#filters'); if (f) f.requestSubmit(); });
      return;
    }
    if ((el = g('[data-theme-btn]'))) { const f = document.documentElement.getAttribute('data-theme') === 'flag'; if (f) document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', 'flag'); try { localStorage.setItem('ms_theme', f ? 'purple' : 'flag'); } catch (er) { /* ignore */ } paintTheme(); return; }
    if ((el = g('[data-lite]'))) { try { localStorage.setItem('ms_lite', lite() ? '0' : '1'); } catch (er) { /* ignore */ } paintLite(); return; }
    if ((el = g('[data-share]'))) { window.open('https://wa.me/?text=' + encodeURIComponent(el.dataset.share), '_blank', 'noopener'); return; }
    if ((el = g('[data-save-search]'))) { if (!S.me) { MS.toast(t('fav_login'), 'info'); return go('#/login?next=' + encodeURIComponent(location.hash)); } const fd = new FormData($('#filters')); const o = {}; fd.forEach((v, k) => { if (String(v).trim()) o[k] = String(v).trim(); }); delete o.sort; try { await API.saveSearch(o); MS.toast(t('search_saved')); } catch (er) { MS.toast(t('e_nofilter'), 'info'); } return; }
    if ((el = g('[data-seen]'))) { API.seenSearch(el.dataset.seen); return; }
    if ((el = g('[data-del-search]'))) { await API.delSearch(el.dataset.delSearch); route(); return; }
    if ((el = g('[data-lang]'))) { MS.setLang(MS.lang() === 'en' ? 'fr' : 'en'); paintHeader(); paintFooter(); paintNav(true); if (window.MS_REPAINT) window.MS_REPAINT(); route(); return; }
    if ((el = g('[data-menu]'))) { const n = $('#nav'); const open = n.classList.toggle('open'); document.body.classList.toggle('nav-open', open); el.setAttribute('aria-expanded', open); return; }
    if ((el = g('[data-logout]'))) { await API.logout(); await refreshMe(); MS.toast(t('logged_out')); go('#/'); return; }
    if ((el = g('[data-fav-l]'))) { e.preventDefault(); if (!S.me) { MS.toast(t('fav_login'), 'info'); return go('#/login?next=' + encodeURIComponent(location.hash)); } const id = el.dataset.favL; await API.toggleFav('l', id); await refreshMe(); if (location.hash.startsWith('#/account/favs') || location.hash.startsWith('#/p/') || true) { const on = S.favs.l.includes(id); $$('[data-fav-l="' + id + '"]').forEach((b) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); const i = b.querySelector('i'); if (i) i.className = 'fa-' + (on ? 'solid' : 'regular') + ' fa-heart'; if (b.classList.contains('btn-ghost')) b.lastChild.textContent = ' ' + t(on ? 'saved' : 'save_fav'); }); } return; }
    if ((el = g('[data-fav-s]'))) { if (!S.me) { MS.toast(t('fav_login'), 'info'); return go('#/login?next=' + encodeURIComponent(location.hash)); } const id = el.dataset.favS; await API.toggleFav('s', id); await refreshMe(); route(); return; }
    if ((el = g('[data-photo]'))) { $('#gMain').src = el.dataset.photo; $$('.g-th').forEach((b) => b.classList.toggle('on', b === el)); return; }
    if ((el = g('[data-copy]'))) return copy(el.dataset.copy);
    if ((el = g('[data-report]'))) return reportDialog(el.dataset.report);
    if ((el = g('[data-wa]'))) { const l = await API.listing(el.dataset.wa); if (l) waDialog(l); return; }
    if ((el = g('[data-call]'))) { const id = el.dataset.call; API.track(id, 'call'); const l = await API.listing(id); if (l && l.sellerInfo.demo) { e.preventDefault(); demoWarn(); } return; }
    if ((el = g('[data-plan]'))) { try { await API.requestPlan(el.dataset.plan, ''); MS.toast(t('plan_requested')); } catch (er) { MS.toast(errMsg(er), 'err'); } return; }
    if ((el = g('#vDone'))) { await API.requestVerification(); MS.toast(t('verify_sent')); route(); return; }
    // my listings actions
    if ((el = g('.my [data-act], .my [data-q]'))) {
      const id = el.closest('.my').dataset.id;
      try {
        if (el.dataset.act === 'del') { if (await MS.confirm(t('del_h'), t('del_p'), t('delete'), true)) { await API.deleteListing(id); MS.toast(t('deleted')); route(); } }
        else if (el.dataset.act === 'sold') { if (await MS.confirm(t('sold_h'), t('sold_p'), t('mark_sold'))) { await API.markSold(id); MS.toast(t('marked_sold')); route(); } }
        else if (el.dataset.act === 'renew') { await API.renew(id); MS.toast(t('renewed')); route(); }
        else if (el.dataset.q) { const all = await API.myListings(); const l = all.find((x) => x.id === id); const r = await API.setQty(id, l.qty + Number(el.dataset.q)); if (r.status === 'sold') MS.toast(t('qty_zero'), 'info'); route(); }
      } catch (er) { MS.toast(errMsg(er), 'err'); }
    }
  });
  window.addEventListener('hashchange', route);

  /* ---- search bar + category strip in the header (on every page) ---- */
  let navAt = 0;
  async function paintNav(force) {
    const form = $('#navSearch'); if (!form) return;
    const q = form.querySelector('[name=q]'); q.placeholder = t('search_ph'); q.setAttribute('aria-label', t('search'));
    const sel = $('#navCat'), cv = sel.value; sel.innerHTML = MS.catOpts(cv, t('all_cats')); sel.setAttribute('aria-label', t('category'));
    $('#navGo').textContent = t('search');
    const box = $('#navLoc'); if (!box.firstChild) box.innerHTML = locField(lsGet('ms_loc', {})); else { const sp = box.querySelector('.locbtn span'); sp.textContent = locLabel(box.querySelector('[name=region]').value, box.querySelector('[name=division]').value, box.querySelector('[name=town]').value); }
    const cur = (location.hash.match(/[?&]cat=([\w-]+)/) || [])[1] || '';
    $$('#catStrip .cat-pill').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#/browse?cat=' + cur));
    if (!force && Date.now() - navAt < 15000 && $('#catStrip').firstChild) return;
    navAt = Date.now(); let counts = {};
    try { counts = (await API.home()).counts || {}; } catch (er) { /* ignore */ }
    $('#catStrip').innerHTML = MS.cats().map((c) => '<a class="cat-pill' + (c.id === cur ? ' on' : '') + '" href="#/browse?cat=' + c.id + '"><span class="ic"><i class="fa-solid ' + esc(c.icon) + '"></i></span><b>' + esc(c[MS.lang()]) + '</b><em>' + MS.num(counts[c.id] || 0) + '</em></a>').join('') + '<a class="view-all" href="#/browse">' + esc(t('view_all')) + ' <i class="fa-solid fa-arrow-right"></i></a>';
  }
  function paintFooter() { paintLite(); const fm = $('#footMail'); if (fm && S.settings && /^[^\s@<>"]+@[^\s@<>"]+$/.test(S.settings.email || '')) { fm.href = 'mailto:' + S.settings.email; fm.lastChild.textContent = ' ' + S.settings.email; } $$('[data-i]').forEach((el) => { el.textContent = t(el.dataset.i); }); }

  /* ================= START ================= */
  (async function start() {
    await API.init(); S.settings = await API.settings(); await refreshMe(); paintFooter(); paintNav(true);
    const demo = $('#demoBar'); if (demo && LIVE) { demo.remove(); } else if (demo) demo.querySelector('span').textContent = t('demo_bar');
    window.MS_REPAINT = () => { paintHeader(); paintFooter(); paintNav(true); if (demo && demo.isConnected) demo.querySelector('span').textContent = t('demo_bar'); };
    route();
  })();
})();
