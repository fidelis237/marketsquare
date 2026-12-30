/* Market Square - data layer in DEMO MODE (everything is stored in this browser only).
   Every function returns a Promise so the real database (Supabase) can replace this file later
   without changing the screens. */
(function () {
  const KEY = 'ms_demo_v1', DAY = 86400000;
  const now = () => Date.now();
  const ago = (d) => now() - d * DAY;
  const todayKey = (t) => new Date(t || now()).toISOString().slice(0, 10);

  /* ---------- helpers ---------- */
  const normPhone = (p) => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('00237')) d = d.slice(5); else if (d.startsWith('237') && d.length > 9) d = d.slice(3); return d; };
  const okPhone = (p) => /^6\d{8}$/.test(p);
  async function hash(pw, salt) {
    try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pw)); return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join(''); }
    catch (e) { return 'plain:' + pw; }
  }
  const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
  const err = (code, msg) => { const e = new Error(msg || code); e.code = code; return e; };

  /* ---------- default settings ---------- */
  const DEFAULT_SETTINGS = {
    siteName: 'Market Square', ownerPhone: '673140285', ownerWhatsapp: '673140285', mtn: '673140285', orange: '673140285', email: 'awinohfidel@gmail.com',
    paidFeatures: false, verificationOn: true, requireReview: true, reviewNewOnly: true,
    freeLimit: 5, premiumLimit: 30, freePhotos: 3, premiumPhotos: 10, expiryDays: 30, renewAskDays: 14, deleteAfterDays: 60, maxPhotos: 5,
    prices: { boost7: 800, boost14: 1500, sub: 3000, verified: 2500, banner: 10000 },
    banned: ['Drugs and narcotics', 'Medicines and prescription drugs', 'Weapons and ammunition', 'Stolen goods', 'Protected animals and animal parts (ivory, pangolin, great apes...)']
  };

  /* A fresh site starts EMPTY: no users, no ads, no numbers. Everything on screen is real activity. */
  function empty() {
    return { v: 2, searches: {}, settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), users: [], listings: [], days: {}, favL: {}, favS: {}, reports: [], verify: [], requests: [], payments: [],
      staff: [{ id: 's1', name: 'Awinoh Fidelis', phone: '673140285', role: 'owner', perms: ['all'] }] };
  }

  /* ---------- optional sample data (only when the owner presses the button in Admin) ---------- */
  function sampleData() {
    const U = (id, first, second, phone, extra) => Object.assign({ id, first, second, phone, whatsapp: phone, pass: 'x', photo: '', bio: '', region: '', town: '', created: ago(60), status: 'active', waVerified: false, verifiedBadge: false, subUntil: 0, demo: true, approvedBefore: true, role: 'user' }, extra || {});
    const users = [
      U('u1', 'Emmanuel', 'Ngwa', '670000001', { region: 'south-west', town: 'Buea', waVerified: true, created: ago(120), bio: 'Furniture and home items in Buea and Limbe.' }),
      U('u2', 'Christelle', 'Mbarga', '670000002', { region: 'centre', town: 'Yaoundé', waVerified: true, verifiedBadge: true, created: ago(200), bio: 'Gaming and electronics, Yaoundé. Delivery possible.' }),
      U('u3', 'Patrick', 'Tchinda', '670000003', { region: 'littoral', town: 'Douala', waVerified: true, created: ago(90) }),
      U('u4', 'Gladys', 'Fonyuy', '670000004', { region: 'north-west', town: 'Bamenda', created: ago(45) }),
      U('u5', 'Abdou', 'Hamadou', '670000005', { region: 'north', town: 'Garoua', waVerified: true, created: ago(70) }),
      U('u6', 'Sandrine', 'Kamga', '670000006', { region: 'west', town: 'Bafoussam', created: ago(5), approvedBefore: false })
    ];
    const L = (id, seller, title, desc, price, qty, cat, sub, region, division, town, photos, days, extra) => Object.assign({
      id, seller, title, desc, price, qty, cat, sub, region, division, town, photos, status: 'live', created: ago(days), renewed: ago(days),
      boostUntil: 0, views: Math.round(20 + (id.charCodeAt(1) * 7 + days * 11) % 180), waClicks: 0, calls: 0, reason: ''
    }, extra || {});
    const P = (n) => ['images/products/' + n + '.jpg'];
    const listings = [
      L('l1', 'u3', 'Samsung 4-door smart refrigerator with water dispenser', 'Black stainless steel, family-size, touch screen on the door, ice and water dispenser. Used for 8 months, works perfectly. Delivery in Douala possible.', 850000, 1, 'appliances', 'fridges', 'littoral', 'Wouri', 'Douala', P('fridge'), 3),
      L('l2', 'u1', 'Cuisinart 64 oz professional blender', 'Strong motor, smoothie, soup and ice crush programs. Very clean, with box.', 45000, 1, 'appliances', 'small-app', 'south-west', 'Fako', 'Buea', P('blender'), 6),
      L('l3', 'u2', 'PS5 DualSense wireless controller (white)', 'Original, 3 months old, no drift. Comes with charging cable.', 38000, 3, 'electronics', 'gaming', 'centre', 'Mfoundi', 'Yaoundé', P('ps5-controller'), 2, { boostUntil: now() + 5 * DAY }),
      L('l4', 'u4', 'Wireless noise-cancelling headphones (red)', 'Bluetooth, deep bass, up to 30 hours battery. Soft ear cushions.', 22000, 4, 'electronics', 'audio', 'north-west', 'Mezam', 'Bamenda', P('headphones'), 8),
      L('l5', 'u3', '11-port powered USB 3.0 hub with switches', 'Ideal for computer shops, mining or offices. Each port has its own switch. Power adapter included.', 18000, 5, 'computers', 'pc-acc', 'littoral', 'Wouri', 'Douala', P('usb-hub'), 12),
      L('l6', 'u1', 'Hanging egg chair with metal stand and cushion', 'Rattan style, strong steel stand, grey cushion. Perfect for the veranda or garden.', 95000, 1, 'furniture', 'seating', 'south-west', 'Fako', 'Limbe', P('hanging-chair'), 5),
      L('l7', 'u2', 'Executive leather office chair, adjustable', 'High back, padded arms, height adjustment and wheels. Black.', 65000, 2, 'furniture', 'seating', 'centre', 'Mfoundi', 'Yaoundé', P('office-chair'), 9),
      L('l8', 'u6', 'Yellow velvet armchair, wooden legs', 'Modern button-tufted armchair, very comfortable. New.', 75000, 2, 'furniture', 'seating', 'west', 'Mifi', 'Bafoussam', P('yellow-armchair'), 1, { boostUntil: now() + 3 * DAY }),
      L('l9', 'u5', 'Complete tool kit, 200 pieces, with case', 'Screwdrivers, spanners, hammer, pliers, spirit level, sockets and more. Strong carrying case.', 28000, 6, 'construction', 'tools', 'north', 'Bénoué', 'Garoua', P('tool-kit'), 14),
      L('l10', 'u1', 'Indoor exercise spin bike with screen holder', 'Quiet, adjustable seat and handlebar, comes with floor mat. Used a few times.', 120000, 1, 'sports', 'gym', 'south-west', 'Fako', 'Buea', P('exercise-bike'), 4),
      L('l11', 'u2', 'Toyota Corolla 2008, manual, clean papers', 'Good engine, air conditioning works, recent service. Papers up to date. Price slightly negotiable.', 3200000, 1, 'vehicles', 'cars', 'centre', 'Mfoundi', 'Yaoundé', [], 7),
      L('l12', 'u1', 'Plot of land 500 m² with land title, Buea', 'Flat land close to the main road, water and electricity nearby. Land title available.', 4500000, 1, 'property', 'land', 'south-west', 'Fako', 'Buea', [], 10),
      L('l13', 'u4', 'Garri, 50 kg bag (yellow, well processed)', 'Direct from the farm, clean and dry. Many bags available, delivery to town possible.', 18000, 20, 'food', 'grains', 'north-west', 'Mezam', 'Bamenda', [], 11),
      L('l14', 'u3', 'Hair braiding and styling at home or in the salon', 'Braids, twists, weaves and wigs fixing. Book one day before.', 5000, 1, 'services', 'hair-beauty', 'littoral', 'Wouri', 'Douala', [], 13),
      L('l15', 'u6', 'iPhone 12, 128 GB, blue, battery 87%', 'Clean phone, no cracks, original charger. FaceID works.', 220000, 1, 'phones', 'smartphones', 'west', 'Mifi', 'Bafoussam', [], 0, { status: 'pending' }),
      L('l16', 'u4', 'Samsung Galaxy A14, 64 GB', 'Almost new, with box and receipt.', 85000, 1, 'phones', 'smartphones', 'north-west', 'Mezam', 'Bamenda', [], 0, { status: 'pending' }),
      L('l17', 'u3', 'Dell Latitude laptop, i5, 8 GB RAM', 'Fast laptop for office and school.', 175000, 0, 'computers', 'laptops', 'littoral', 'Wouri', 'Douala', [], 20, { status: 'sold', soldAt: ago(2) }),
      L('l18', 'u1', 'Sofa set, 5 seats, brown', 'Used sofa set in good condition.', 110000, 1, 'furniture', 'seating', 'south-west', 'Fako', 'Buea', [], 40, { status: 'expired', expiredAt: ago(10) })
    ];
    listings.forEach((l) => { l.waClicks = Math.round(l.views * 0.12); l.calls = Math.round(l.views * 0.06); });
    const days = {};
    for (let i = 13; i >= 0; i--) { const k = todayKey(ago(i)); const v = 60 + ((i * 37) % 55) + (13 - i) * 6; days[k] = { v, w: Math.round(v * .13), c: Math.round(v * .06) }; }
    return {
      v: 2, searches: {}, settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), users, listings, days,
      favL: {}, favS: {}, reports: [
        { id: 'r1', listing: 'l11', reason: 'scam', details: 'Seller asked me to send money first.', created: ago(1), status: 'open' },
        { id: 'r2', listing: 'l13', reason: 'wrong', details: 'Price is not the same on the phone.', created: ago(3), status: 'open' },
        { id: 'r3', listing: 'l4', reason: 'other', details: '', created: ago(6), status: 'closed' }
      ],
      verify: [{ id: 'v1', user: 'u4', created: ago(1), status: 'pending' }],
      requests: [{ id: 'q1', user: 'u1', kind: 'boost', listing: 'l6', created: ago(1), status: 'new' }],
      payments: [
        { id: 'p1', user: 'u2', kind: 'verified', listing: '', amount: 2500, method: 'MTN', ref: 'MP2412A19', paid: ago(20), expires: now() + 345 * DAY },
        { id: 'p2', user: 'u2', kind: 'boost', listing: 'l3', amount: 800, method: 'Orange', ref: 'OM8814C2', paid: ago(2), expires: now() + 5 * DAY },
        { id: 'p3', user: 'u6', kind: 'boost', listing: 'l8', amount: 800, method: 'MTN', ref: 'MP2412B77', paid: ago(4), expires: now() + 3 * DAY }
      ],
      staff: [{ id: 's1', name: 'Awinoh Fidelis', phone: '673140285', role: 'owner', perms: ['all'] }]
    };
  }

  let DB = null, lastRaw = null;
  function load() {
    let raw = null; try { raw = localStorage.getItem(KEY); } catch (e) { /* ignore */ }
    if (DB && raw === lastRaw) return DB; /* another tab may have changed the data: re-read when it differs */
    try { DB = JSON.parse(raw || 'null'); } catch (e) { DB = null; }
    if (!DB || DB.v !== 2) DB = empty();
    DB.searches = DB.searches || {};
    ['days','favs','reports','payments','staff','requests'].forEach((k) => { if (!DB[k] || typeof DB[k] !== 'object') DB[k] = k === 'days' || k === 'favs' ? {} : []; });
    ['users','listings'].forEach((k) => { if (!Array.isArray(DB[k])) DB[k] = []; });
    Object.keys(DEFAULT_SETTINGS).forEach((k) => { if (DB.settings[k] === undefined) DB.settings[k] = JSON.parse(JSON.stringify(DEFAULT_SETTINGS[k])); });
    if (!DB.settings.email) DB.settings.email = DEFAULT_SETTINGS.email;
    lastRaw = raw; sweep(); return DB;
  }
  function save() { try { lastRaw = JSON.stringify(DB); localStorage.setItem(KEY, lastRaw); } catch (e) { throw err('storage_full', 'Browser storage is full. Remove a photo and try again.'); } }

  /* expire / delete old listings */
  function sweep() {
    const s = DB.settings; let ch = false;
    DB.listings.forEach((l) => {
      if (l.status === 'live' && now() > l.renewed + s.expiryDays * DAY) { l.status = 'expired'; l.expiredAt = l.renewed + s.expiryDays * DAY; ch = true; }
      if (l.boostUntil && l.boostUntil < now()) { l.boostUntil = 0; ch = true; }
    });
    const before = DB.listings.length;
    DB.listings = DB.listings.filter((l) => !((l.status === 'sold' && now() > (l.soldAt || 0) + s.deleteAfterDays * DAY) || (l.status === 'expired' && now() > (l.expiredAt || 0) + s.deleteAfterDays * DAY)));
    if (DB.listings.length !== before || ch) save();
  }

  const byId = (a, id) => a.find((x) => x.id === id);
  const uid = (p) => p + Math.random().toString(36).slice(2, 8);
  /* Automatic plan rules: while paid features are OFF (free launch period) everybody gets the premium limits.
     When ON: free sellers get the free limits, sellers with an active subscription get the premium limits. */
  const limitsFor = (me) => { const s = DB.settings; const premium = !!(me && me.subUntil > now()); const free = s.paidFeatures && !premium; return { tier: free ? 'free' : 'premium', paid: !!s.paidFeatures, photos: free ? s.freePhotos : s.premiumPhotos, ads: free ? s.freeLimit : s.premiumLimit, freePhotos: s.freePhotos, premiumPhotos: s.premiumPhotos, freeAds: s.freeLimit, premiumAds: s.premiumLimit, subPrice: s.prices.sub }; };
  const sess = {
    get() { try { return sessionStorage.getItem('ms_user') || ''; } catch (e) { return ''; } },
    set(v) { try { v ? sessionStorage.setItem('ms_user', v) : sessionStorage.removeItem('ms_user'); } catch (e) { /* ignore */ } },
    getA() { try { return sessionStorage.getItem('ms_admin') || ''; } catch (e) { return ''; } },
    setA(v) { try { v ? sessionStorage.setItem('ms_admin', v) : sessionStorage.removeItem('ms_admin'); } catch (e) { /* ignore */ } }
  };
  const pubUser = (u) => u && ({ id: u.id, first: u.first, second: u.second, name: u.first + ' ' + u.second, photo: u.photo, bio: u.bio, region: u.region, town: u.town, created: u.created, waVerified: u.waVerified, verifiedBadge: u.verifiedBadge, phone: u.phone, whatsapp: u.whatsapp, demo: !!u.demo, subActive: u.subUntil > now() });
  const isBoosted = (l) => l.boostUntil > now();
  const decorate = (l) => { const u = byId(DB.users, l.seller); return Object.assign({}, l, { sponsored: isBoosted(l), sellerInfo: pubUser(u) }); };
  const isPublic = (l) => l.status === 'live' && (byId(DB.users, l.seller) || {}).status !== 'suspended';

  /* ---------- the API ---------- */
  const A = {
    mode: 'demo',
    async init() { load(); return true; },
    async settings() { load(); return DB.settings; },
    async myLimits() { load(); const me = byId(DB.users, sess.get()); if (!me) throw err('auth'); return limitsFor(me); },

    /* ----- public browsing ----- */
    async search(f) {
      load(); f = f || {}; const q = clean(f.q, 80).toLowerCase();
      let r = DB.listings.filter(isPublic);
      if (f.cat) r = r.filter((l) => l.cat === f.cat);
      if (f.sub) r = r.filter((l) => l.sub === f.sub);
      if (f.region) r = r.filter((l) => l.region === f.region);
      if (f.division) r = r.filter((l) => l.division === f.division);
      if (f.town) r = r.filter((l) => l.town === f.town);
      if (f.cond) r = r.filter((l) => l.cond === f.cond);
      if (f.nego) r = r.filter((l) => l.nego);
      if (f.urgent) r = r.filter((l) => l.urgent);
      if (f.delivery) r = r.filter((l) => l.delivery);
      if (f.min) r = r.filter((l) => l.price >= Number(f.min));
      if (f.max) r = r.filter((l) => l.price <= Number(f.max));
      if (q) { const words = q.split(/\s+/); r = r.filter((l) => { const h = (l.title + ' ' + l.desc + ' ' + (l.brand || '') + ' ' + l.town + ' ' + l.cat + ' ' + l.sub).toLowerCase(); return words.every((w) => h.includes(w)); }); }
      const sort = f.sort || 'new';
      r.sort((a, b) => {
        if (sort === 'new' || sort === 'rel') { const d = Number(isBoosted(b)) - Number(isBoosted(a)); if (d) return d; }
        if (sort === 'low') return a.price - b.price;
        if (sort === 'high') return b.price - a.price;
        return b.created - a.created;
      });
      const size = f.size || 12, page = Math.max(1, Number(f.page) || 1);
      return { total: r.length, items: r.slice((page - 1) * size, page * size).map(decorate) };
    },
    async home() {
      load(); const live = DB.listings.filter(isPublic);
      return {
        sponsored: live.filter(isBoosted).sort((a, b) => b.boostUntil - a.boostUntil).map(decorate),
        latest: live.filter((l) => !isBoosted(l)).sort((a, b) => b.created - a.created).slice(0, 8).map(decorate),
        counts: live.reduce((m, l) => { m[l.cat] = (m[l.cat] || 0) + 1; return m; }, {}),
        stats: { listings: live.length, sellers: DB.users.filter((u) => u.status !== 'suspended').length, towns: new Set(live.map((l) => l.town)).size }
      };
    },
    async listing(id, asOwner) {
      load(); const l = byId(DB.listings, id); if (!l) return null;
      const me = sess.get(); if (!isPublic(l) && l.seller !== me && !sess.getA()) return null;
      return decorate(l);
    },
    async locCounts() {
      load(); const r = {}, d = {}, tn = {}; let total = 0;
      DB.listings.filter(isPublic).forEach((l) => { total++; r[l.region] = (r[l.region] || 0) + 1; const kd = l.region + '|' + l.division; d[kd] = (d[kd] || 0) + 1; const kt = kd + '|' + l.town; tn[kt] = (tn[kt] || 0) + 1; });
      return { total, r, d, t: tn };
    },
    async byIds(ids) { load(); return (ids || []).map((id) => byId(DB.listings, id)).filter((l) => l && isPublic(l)).map(decorate); },
    async saveSearch(f) {
      load(); const me = sess.get(); if (!me) throw err('auth');
      const clean2 = {}; ['q', 'cat', 'sub', 'region', 'division', 'town', 'min', 'max', 'cond', 'nego', 'urgent', 'delivery'].forEach((k) => { if (f[k]) clean2[k] = String(f[k]).slice(0, 80); });
      if (!Object.keys(clean2).length) throw err('nf');
      const list = DB.searches[me] = DB.searches[me] || [];
      if (list.length >= 10) list.shift();
      list.push({ id: uid('z'), f: clean2, created: now(), seen: now() }); save(); return true;
    },
    async mySearches() {
      load(); const me = sess.get(); if (!me) return [];
      return (DB.searches[me] || []).map((x) => { const r = A._match(x.f); return Object.assign({}, x, { total: r.length, fresh: r.filter((l) => l.created > x.seen).length }); });
    },
    _match(f) { const q = (f.q || '').toLowerCase(); return DB.listings.filter(isPublic).filter((l) => (!f.cat || l.cat === f.cat) && (!f.sub || l.sub === f.sub) && (!f.region || l.region === f.region) && (!f.division || l.division === f.division) && (!f.town || l.town === f.town) && (!f.cond || l.cond === f.cond) && (!f.nego || l.nego) && (!f.urgent || l.urgent) && (!f.delivery || l.delivery) && (!f.min || l.price >= Number(f.min)) && (!f.max || l.price <= Number(f.max)) && (!q || q.split(/\s+/).every((w) => (l.title + ' ' + l.desc + ' ' + (l.brand || '') + ' ' + l.town).toLowerCase().includes(w)))); },
    async seenSearch(id) { load(); const me = sess.get(); const x = ((DB.searches[me]) || []).find((y) => y.id === id); if (x) { x.seen = now(); save(); } return true; },
    async delSearch(id) { load(); const me = sess.get(); DB.searches[me] = (DB.searches[me] || []).filter((x) => x.id !== id); save(); return true; },
    async adminLoadSample() { DB = sampleData(); DB.searches = {}; save(); return true; },
    async similar(id) { load(); const l = byId(DB.listings, id); if (!l) return []; return DB.listings.filter((x) => x.id !== id && isPublic(x) && (x.sub === l.sub || x.cat === l.cat)).slice(0, 4).map(decorate); },
    async track(id, type) {
      load(); const l = byId(DB.listings, id); if (!l) return;
      const k = todayKey(); const d = DB.days[k] || (DB.days[k] = { v: 0, w: 0, c: 0 });
      if (type === 'view') { l.views++; d.v++; } else if (type === 'wa') { l.waClicks++; d.w++; } else if (type === 'call') { l.calls++; d.c++; }
      save();
    },
    async seller(id) {
      load(); const u = byId(DB.users, id); if (!u || u.status === 'suspended') return null;
      return { user: pubUser(u), listings: DB.listings.filter((l) => l.seller === id && isPublic(l)).sort((a, b) => b.created - a.created).map(decorate) };
    },
    async report(id, reason, details) {
      load(); if (!byId(DB.listings, id)) throw err('nf');
      DB.reports.push({ id: uid('r'), listing: id, reason: clean(reason, 20), details: clean(details, 500), created: now(), status: 'open', by: sess.get() });
      save(); return true;
    },

    /* ----- accounts ----- */
    async me() { load(); const u = byId(DB.users, sess.get()); return u && u.status !== 'suspended' ? pubUser(u) : null; },
    async register(d) {
      load(); const phone = normPhone(d.phone), wa = normPhone(d.whatsapp || d.phone);
      const first = clean(d.first, 40), second = clean(d.second, 40);
      if (!first || !second) throw err('name');
      if (!okPhone(phone) || !okPhone(wa)) throw err('phone');
      if (String(d.password || '').length < 6) throw err('password');
      if (DB.users.some((u) => u.phone === phone || u.whatsapp === phone || u.phone === wa || u.whatsapp === wa)) throw err('phone_taken');
      const u = { id: uid('u'), first, second, phone, whatsapp: wa, pass: await hash(d.password, phone), photo: '', bio: '', region: '', town: '', created: now(), status: 'active', waVerified: false, verifiedBadge: false, subUntil: 0, approvedBefore: false, role: 'user' };
      DB.users.push(u); save(); sess.set(u.id); return pubUser(u);
    },
    async login(phone, password) {
      /* simple brake against password guessing (the real server will also rate-limit) */
      let fails = {}; try { fails = JSON.parse(sessionStorage.getItem('ms_fail') || '{}'); } catch (e) { fails = {}; }
      if (fails.until && fails.until > now()) throw err('too_many');
      try { const r = await A._login(phone, password); try { sessionStorage.removeItem('ms_fail'); } catch (x) { /* ignore */ } return r; } catch (e) {
        if (e.code === 'bad_login') { fails.n = (fails.n || 0) + 1; if (fails.n >= 5) { fails.until = now() + 30000; fails.n = 0; } try { sessionStorage.setItem('ms_fail', JSON.stringify(fails)); } catch (x) { /* ignore */ } }
        throw e;
      }
    },
    async _login(phone, password) {
      load(); const p = normPhone(phone); const u = DB.users.find((x) => x.phone === p || x.whatsapp === p);
      if (!u) throw err('bad_login');
      if (u.demo) { /* demo sellers accept the password "demo123" */ if (password !== 'demo123') throw err('bad_login'); }
      else if (u.pass !== await hash(password, u.phone)) throw err('bad_login');
      if (u.status === 'suspended') throw err('suspended');
      sess.set(u.id); return pubUser(u);
    },
    async logout() { sess.set(''); return true; },
    async updateProfile(d) {
      load(); const u = byId(DB.users, sess.get()); if (!u) throw err('auth');
      if (d.first != null) u.first = clean(d.first, 40) || u.first;
      if (d.second != null) u.second = clean(d.second, 40) || u.second;
      if (d.bio != null) u.bio = clean(d.bio, 300);
      if (d.region != null) u.region = clean(d.region, 30);
      if (d.town != null) u.town = clean(d.town, 60);
      if (d.photo != null) u.photo = d.photo;
      if (d.whatsapp != null) { const w = normPhone(d.whatsapp); if (!okPhone(w)) throw err('phone'); if (w !== u.whatsapp) { if (DB.users.some((x) => x.id !== u.id && (x.phone === w || x.whatsapp === w))) throw err('phone_taken'); u.whatsapp = w; u.waVerified = false; } }
      save(); return pubUser(u);
    },
    async resetPassword(phone, pw) { // DEMO ONLY: in the real site the admin sends a reset link by WhatsApp
      load(); const p = normPhone(phone); const u = DB.users.find((x) => x.phone === p); if (!u || u.demo) throw err('bad_login');
      if (String(pw).length < 6) throw err('password'); u.pass = await hash(pw, u.phone); save(); return true;
    },
    async requestVerification() {
      load(); const u = byId(DB.users, sess.get()); if (!u) throw err('auth');
      if (!DB.verify.some((v) => v.user === u.id && v.status === 'pending')) DB.verify.push({ id: uid('v'), user: u.id, created: now(), status: 'pending' });
      save(); return true;
    },
    async verifyState() { load(); const me = sess.get(); return { pending: DB.verify.some((v) => v.user === me && v.status === 'pending') }; },

    /* ----- seller: listings ----- */
    async myListings() { load(); const me = sess.get(); if (!me) throw err('auth'); return DB.listings.filter((l) => l.seller === me).sort((a, b) => b.created - a.created).map(decorate); },
    async saveListing(d) {
      load(); const me = byId(DB.users, sess.get()); if (!me) throw err('auth');
      const s = DB.settings; const edit = d.id ? byId(DB.listings, d.id) : null;
      if (edit && edit.seller !== me.id) throw err('auth');
      const title = clean(d.title, 90), desc = clean(d.desc, 1500), price = Math.round(Number(d.price));
      const qty = Math.min(100000, Math.max(1, Math.round(Number(d.qty) || 1)));
      if (title.length < 4) throw err('title'); if (!(price >= 0) || isNaN(price) || price > 10000000000) throw err('price'); if (!d.cat) throw err('cat'); if (!d.region || !d.division || !d.town) throw err('place');
      const wa = normPhone(d.wa), call = normPhone(d.call);
      if (!okPhone(wa) || !okPhone(call)) throw err('phone');
      const lim = limitsFor(me); const photos = d.photos || [];
      if (photos.length > lim.photos) throw err('photos_limit');
      if (!edit) {
        const active = DB.listings.filter((l) => l.seller === me.id && ['live', 'pending'].includes(l.status)).length;
        if (active >= lim.ads) throw err('limit');
      }
      const needsReview = s.requireReview && (!s.reviewNewOnly || !me.approvedBefore);
      const base = { title, desc, price, qty, cat: d.cat, sub: d.sub || '', region: d.region, division: d.division, town: clean(d.town, 60), wa, call, photos, cond: ['new', 'used'].includes(d.cond) ? d.cond : '', brand: clean(d.brand, 40), nego: !!d.nego, urgent: !!d.urgent, delivery: !!d.delivery };
      let l;
      if (edit) { Object.assign(edit, base); if (needsReview && edit.status === 'live') edit.status = 'pending'; l = edit; if (l.status === 'rejected') l.status = 'pending'; }
      else { l = Object.assign({ id: uid('l'), seller: me.id, status: needsReview ? 'pending' : 'live', created: now(), renewed: now(), boostUntil: 0, views: 0, waClicks: 0, calls: 0, reason: '' }, base); DB.listings.push(l); }
      save(); return decorate(l);
    },
    async setQty(id, qty) {
      load(); const l = byId(DB.listings, id); if (!l || l.seller !== sess.get()) throw err('auth');
      l.qty = Math.max(0, qty); if (l.qty === 0 && l.status === 'live') { l.status = 'sold'; l.soldAt = now(); } save(); return decorate(l);
    },
    async markSold(id) { load(); const l = byId(DB.listings, id); if (!l || l.seller !== sess.get()) throw err('auth'); l.status = 'sold'; l.soldAt = now(); save(); return true; },
    async renew(id) {
      load(); const l = byId(DB.listings, id); if (!l || l.seller !== sess.get()) throw err('auth');
      if (['expired', 'live'].includes(l.status)) { l.status = 'live'; l.renewed = now(); delete l.expiredAt; } save(); return decorate(l);
    },
    async deleteListing(id) { load(); const l = byId(DB.listings, id); if (!l || (l.seller !== sess.get() && !sess.getA())) throw err('auth'); DB.listings = DB.listings.filter((x) => x.id !== id); save(); return true; },

    /* ----- favourites ----- */
    async favs() {
      load(); const me = sess.get(); if (!me) return { listings: [], sellers: [] };
      return { listings: (DB.favL[me] || []).map((id) => byId(DB.listings, id)).filter((l) => l && isPublic(l)).map(decorate), sellers: (DB.favS[me] || []).map((id) => pubUser(byId(DB.users, id))).filter(Boolean) };
    },
    async favIds() { load(); const me = sess.get(); return { l: DB.favL[me] || [], s: DB.favS[me] || [] }; },
    async toggleFav(kind, id) {
      load(); const me = sess.get(); if (!me) throw err('auth');
      const m = kind === 'l' ? DB.favL : DB.favS; const a = m[me] || (m[me] = []); const i = a.indexOf(id);
      if (i >= 0) a.splice(i, 1); else a.push(id); save(); return i < 0;
    },

    /* ----- plans: the seller asks, the admin records the Mobile Money payment ----- */
    async requestPlan(kind, listing) {
      load(); const me = sess.get(); if (!me) throw err('auth');
      DB.requests.push({ id: uid('q'), user: me, kind, listing: listing || '', created: now(), status: 'new' }); save(); return true;
    },

    /* ============ ADMIN ============ */
    async adminLogin(code) { if (!/^\d{6}$/.test(String(code))) throw err('code'); sess.setA('owner'); return true; },
    adminIn() { return !!sess.getA(); },
    async adminOut() { sess.setA(''); return true; },
    async adminReset() { localStorage.removeItem(KEY); DB = null; lastRaw = null; load(); return true; },
    async stats() {
      load(); const live = DB.listings.filter(isPublic);
      const keys = []; for (let i = 13; i >= 0; i--) keys.push(todayKey(now() - i * DAY));
      const day = (k) => DB.days[k] || { v: 0, w: 0, c: 0 };
      const sum = (k, n) => keys.slice(-n).reduce((a, d) => a + day(d)[k], 0);
      const month = now() - 30 * DAY;
      const views = DB.listings.reduce((a, l) => a + l.views, 0), wa = DB.listings.reduce((a, l) => a + l.waClicks, 0), calls = DB.listings.reduce((a, l) => a + l.calls, 0);
      const byCat = {}; live.forEach((l) => { byCat[l.cat] = (byCat[l.cat] || 0) + 1; });
      return {
        users: DB.users.length, newUsers7: DB.users.filter((u) => u.created > now() - 7 * DAY).length, live: live.length, pending: DB.listings.filter((l) => l.status === 'pending').length,
        views, wa, calls, conv: views ? Math.round((wa + calls) / views * 1000) / 10 : 0,
        income: DB.payments.reduce((a, p) => a + p.amount, 0), incomeMonth: DB.payments.filter((p) => p.paid > month).reduce((a, p) => a + p.amount, 0),
        reportsOpen: DB.reports.filter((r) => r.status === 'open').length, verifyPending: DB.verify.filter((v) => v.status === 'pending').length, requests: DB.requests.filter((r) => r.status === 'new').length,
        series: keys.map((d) => ({ d, v: day(d).v, w: day(d).w, c: day(d).c })), sum7: { v: sum('v', 7), w: sum('w', 7), c: sum('c', 7) },
        byCat: Object.keys(byCat).map((c) => ({ c, n: byCat[c] })).sort((a, b) => b.n - a.n),
        top: DB.listings.slice().sort((a, b) => b.views - a.views).slice(0, 5).filter((l) => l.views > 0).map((l) => ({ id: l.id, title: l.title, views: l.views, wa: l.waClicks, calls: l.calls })),
        updated: now()
      };
    },
    async adminSellers() {
      load(); return DB.users.map((u) => { const ls = DB.listings.filter((l) => l.seller === u.id); return Object.assign(pubUser(u), { status: u.status, listings: ls.length, live: ls.filter((l) => l.status === 'live').length, views: ls.reduce((a, l) => a + l.views, 0), wa: ls.reduce((a, l) => a + l.waClicks, 0), calls: ls.reduce((a, l) => a + l.calls, 0), subUntil: u.subUntil }); });
    },
    async adminSetSeller(id, patch) { load(); const u = byId(DB.users, id); if (!u) throw err('nf'); ['status', 'waVerified', 'verifiedBadge'].forEach((k) => { if (patch[k] !== undefined) u[k] = patch[k]; }); save(); return true; },
    async adminListings(status) { load(); return DB.listings.filter((l) => !status || l.status === status).sort((a, b) => b.created - a.created).map(decorate); },
    async adminModerate(id, action, reason) {
      load(); const l = byId(DB.listings, id); if (!l) throw err('nf');
      if (action === 'approve') { l.status = 'live'; l.renewed = now(); const u = byId(DB.users, l.seller); if (u) u.approvedBefore = true; }
      else if (action === 'reject') { l.status = 'rejected'; l.reason = clean(reason, 200); }
      else if (action === 'remove') { DB.listings = DB.listings.filter((x) => x.id !== id); DB.reports.forEach((r) => { if (r.listing === id) r.status = 'closed'; }); }
      save(); return true;
    },
    async adminReports() { load(); return DB.reports.slice().sort((a, b) => b.created - a.created).map((r) => Object.assign({}, r, { listingInfo: byId(DB.listings, r.listing) ? decorate(byId(DB.listings, r.listing)) : null })); },
    async adminCloseReport(id) { load(); const r = byId(DB.reports, id); if (r) r.status = 'closed'; save(); return true; },
    async adminVerifyQueue() { load(); return DB.verify.filter((v) => v.status === 'pending').map((v) => Object.assign({}, v, { userInfo: pubUser(byId(DB.users, v.user)) })); },
    async adminVerifyDecide(id, ok) { load(); const v = byId(DB.verify, id); if (!v) throw err('nf'); v.status = ok ? 'approved' : 'declined'; if (ok) { const u = byId(DB.users, v.user); if (u) u.waVerified = true; } save(); return true; },
    async adminRequests() { load(); return DB.requests.filter((r) => r.status === 'new').map((r) => Object.assign({}, r, { userInfo: pubUser(byId(DB.users, r.user)), listingInfo: byId(DB.listings, r.listing) || null })); },
    async adminPayments() { load(); return DB.payments.slice().sort((a, b) => b.paid - a.paid).map((p) => Object.assign({}, p, { userInfo: pubUser(byId(DB.users, p.user)), listingInfo: byId(DB.listings, p.listing) || null })); },
    async adminAddPayment(d) {
      load(); const u = byId(DB.users, d.user); if (!u) throw err('nf'); const amount = Math.round(Number(d.amount)); if (!(amount > 0)) throw err('price');
      const days = d.kind === 'boost' ? Number(d.days || 7) : d.kind === 'verified' ? 365 : 30;
      const paid = now(), expires = paid + days * DAY;
      if (d.kind === 'boost') { const l = byId(DB.listings, d.listing); if (!l) throw err('nf'); l.boostUntil = Math.max(l.boostUntil || 0, paid) + days * DAY; }
      if (d.kind === 'sub') u.subUntil = Math.max(u.subUntil || 0, paid) + days * DAY;
      if (d.kind === 'verified') u.verifiedBadge = true;
      DB.payments.push({ id: uid('p'), user: u.id, kind: d.kind, listing: d.listing || '', amount, method: d.method === 'Orange' ? 'Orange' : 'MTN', ref: clean(d.ref, 30), paid, expires });
      DB.requests.forEach((r) => { if (r.user === u.id && r.kind === d.kind && r.status === 'new') r.status = 'done'; });
      save(); return true;
    },
    async adminSaveSettings(patch) { load(); Object.assign(DB.settings, patch); DB.settings.prices = Object.assign({}, DB.settings.prices, patch.prices || {}); save(); return DB.settings; },
    async adminStaff() { load(); return DB.staff; },
    async adminAddStaff(d) { load(); DB.staff.push({ id: uid('s'), name: clean(d.name, 60), phone: normPhone(d.phone), role: 'helper', perms: d.perms || [] }); save(); return true; },
    async adminRemoveStaff(id) { load(); DB.staff = DB.staff.filter((s) => s.id !== id || s.role === 'owner'); save(); return true; },
    util: { normPhone, okPhone, DAY }
  };
  window.MS_API = A;
})();
