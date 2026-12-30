/* Market Square admin (demo). English only - owner use. */
(function () {
  'use strict';
  const MS = window.MS, API = window.MS_API, $ = MS.$, $$ = MS.$$, esc = MS.esc;
  const app = () => $('#app');
  let page = 'overview', badge = {};
  const PAGES = [['overview', 'gauge-high', 'Overview'], ['review', 'clipboard-check', 'Review ads'], ['sellers', 'users', 'Sellers'], ['reports', 'flag', 'Reports'], ['payments', 'money-bill-wave', 'Payments'], ['rules', 'sliders', 'Prices & rules'], ['staff', 'user-shield', 'Staff']];
  const ago = (ts) => MS.ago(ts);
  const kindName = { boost: 'Boosted ad', sub: 'Subscription', verified: 'Verified badge', banner: 'Business advert' };
  const msg = (e) => MS.toast((e && e.message) || 'Error', 'err');
  const thumb = (l) => (l && l.photos && l.photos[0] && MS.safeImg(l.photos[0])) ? '<img class="thumb" src="' + esc(MS.safeImg(l.photos[0])) + '" alt="">' : '<span class="thumb ph0"><i class="fa-regular fa-image"></i></span>';
  const stPill = (s) => '<span class="st st-' + esc(s) + '">' + esc(s) + '</span>';

  const LIVE = !!(window.MS_CONFIG && window.MS_CONFIG.mode === 'live');
  function liveLogin() {
    const st = API.adminInfo ? API.adminInfo() : {};
    const f = (id, label, inner) => '<div class="field"><label>' + label + '</label>' + inner + '</div>';
    if (st.setup) {
      app().innerHTML = '<div class="a-login"><div class="auth-card" style="width:min(460px,100%)"><img class="auth-logo" src="images/logo.svg" width="190" height="134" alt="Market Square"><h1>First-time setup</h1><p class="muted">Create the owner account. You need the setup token you stored on Cloudflare.</p><div class="form-err" id="fe"></div><form id="sup" autocomplete="off">' +
        f('', 'Setup token', '<input name="token" type="password" required autocomplete="off">') + f('', 'Your name', '<input name="name" required maxlength="60">') + f('', 'Phone (login)', '<input name="phone" inputmode="tel" required>') + f('', 'Password (12+ characters)', '<input name="pw" type="password" minlength="12" required autocomplete="new-password">') + '<button class="btn btn-block">Create owner</button></form></div></div>';
      $('#sup').addEventListener('submit', async (e) => { e.preventDefault(); const d = new FormData(e.target); try { const r = await API.adminSetup(d.get('token'), d.get('name'), d.get('phone'), d.get('pw'));
        app().innerHTML = '<div class="a-login"><div class="auth-card" style="width:min(460px,100%)"><h1>Save your security code</h1><p>Open an authenticator app (Google Authenticator, Microsoft Authenticator, Aegis) and add an account by typing this key. <b>You will not see it again.</b></p><p><code style="word-break:break-all;font-size:1.1rem">' + esc(r.secret) + '</code></p><p class="muted tiny">Time-based, 6 digits, 30 seconds.</p><button class="btn btn-block" id="goLogin">I saved it - continue</button></div></div>';
        $('#goLogin').addEventListener('click', async () => { await API.init(); liveLogin(); }); } catch (er) { const x = $('#fe'); x.textContent = er.code === 'password' ? 'Password must be at least 12 characters.' : er.code === 'phone' ? 'Enter a valid phone number.' : 'Setup refused. Check the token.'; x.classList.add('show'); } });
      return;
    }
    app().innerHTML = '<div class="a-login"><div class="auth-card" style="width:min(420px,100%)"><img class="auth-logo" src="images/logo.svg" width="190" height="134" alt="Market Square"><h1>Admin login</h1><p class="muted">Owner and helpers only.</p><div class="form-err" id="fe"></div><form id="af">' +
      f('', 'Phone', '<input name="phone" inputmode="tel" autocomplete="username" required>') + f('', 'Password', '<input name="pw" type="password" autocomplete="current-password" required>') + f('', 'Code from authenticator app', '<input name="code" inputmode="numeric" maxlength="6" placeholder="6 digits" autocomplete="one-time-code" required>') + '<button class="btn btn-block">Enter dashboard</button></form></div></div>';
    $('#af').addEventListener('submit', async (e) => { e.preventDefault(); const d = new FormData(e.target); try { await API.adminLogin(d.get('phone'), d.get('pw'), d.get('code')); start(); } catch (er) { const x = $('#fe'); x.textContent = er.code === 'too_many' ? 'Too many tries. Wait 15 minutes.' : 'Wrong phone, password or code.'; x.classList.add('show'); } });
  }
  function login() {
    if (LIVE) return liveLogin();
    const okHost = /^(localhost|127\.0\.0\.1|\[::1\]|)$/.test(location.hostname) || (window.MS_CONFIG && window.MS_CONFIG.allowDemoAdmin === true);
    if (!okHost) { app().innerHTML = '<div class="a-login"><div class="auth-card" style="width:min(460px,100%)"><h1>Admin is switched off</h1><p class="muted">This is the demo build. The demo admin accepts any code, so it is disabled on public websites. It will be turned on with real login and a second step when the backend is connected.</p></div></div>'; return; }
    app().innerHTML = '<div class="a-login"><div class="auth-card" style="width:min(420px,100%)"><img class="auth-logo" src="images/logo.svg" width="190" height="134" alt="Market Square"><h1>Admin login</h1><p class="muted">Owner and helpers only.</p><div class="form-err" id="fe"></div><form id="af"><div class="field"><label>Security code (second step)</label><input name="code" inputmode="numeric" maxlength="6" placeholder="6 digits" autocomplete="one-time-code" required></div><button class="btn btn-block">Enter dashboard</button></form><div class="demo-note">Demo: type any 6 digits. The real site asks for your password and a code from an authenticator app.</div></div></div>';
    $('#af').addEventListener('submit', async (e) => { e.preventDefault(); try { await API.adminLogin(new FormData(e.target).get('code')); start(); } catch (er) { const f = $('#fe'); f.textContent = 'Enter exactly 6 digits.'; f.classList.add('show'); } });
  }

  async function start() {
    if (!API.adminIn()) return login();
    const s = await API.stats(); badge = { review: s.pending, reports: s.reportsOpen, payments: s.requests + s.verifyPending };
    app().innerHTML = '<div class="a-top"><button class="btn-icon" data-side aria-label="Menu"><i class="fa-solid fa-bars"></i></button><b>Market Square admin</b></div><div class="a-shell"><aside class="a-side" id="side"><div class="a-brand"><img src="images/logo-mark.svg" alt="" width="64" height="37"> Admin</div>' +
      PAGES.map((p) => '<a href="#' + p[0] + '" data-p="' + p[0] + '"><i class="fa-solid fa-' + p[1] + '"></i> ' + p[2] + (badge[p[0]] ? '<em>' + badge[p[0]] + '</em>' : '') + '</a>').join('') +
      '<div class="sp"></div><a href="index.html" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i> View site</a>' + (LIVE ? '' : '<button data-sample><i class="fa-solid fa-flask"></i> Load sample data</button><button data-reset><i class="fa-solid fa-rotate-left"></i> Erase everything</button>') + '<button data-out><i class="fa-solid fa-right-from-bracket"></i> Log out</button></aside><main class="a-main" id="pg"></main></div>';
    route();
  }

  async function route() {
    page = (location.hash || '#overview').slice(1); if (!PAGES.some((p) => p[0] === page)) page = 'overview';
    $$('.a-side [data-p]').forEach((a) => a.classList.toggle('on', a.dataset.p === page));
    $('#side').classList.remove('open');
    const box = $('#pg'); box.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    try { await VIEW[page](box); } catch (e) { if (e && e.code === 'auth') return login(); box.innerHTML = '<p class="form-err show">Could not load this page.</p>'; }
  }

  const VIEW = {
    async overview(box) {
      const s = await API.stats(); const max = Math.max.apply(null, s.series.map((x) => Math.max(x.v, x.w, x.c)).concat([1]));
      const empty = !s.users && !s.live && !s.views;
      const catMax = Math.max.apply(null, s.byCat.map((x) => x.n).concat([1]));
      box.innerHTML = '<h1>Overview <span class="livedot" title="Updates by itself"><i></i> Live</span></h1><p class="muted">Real numbers from real activity. Updated ' + new Date(s.updated).toLocaleTimeString() + '.</p>' +
        (empty && !LIVE ? '<div class="banner info"><div><b>Nothing here yet.</b><p>The site starts empty. Numbers appear as people register, post ads and tap WhatsApp/Call. To just test the dashboard, load sample data.</p></div><div class="b-act"><button class="btn btn-sm" data-sample>Load sample data</button></div></div>' : '') +
        '<div class="stats">' +
        [['users', 'Users', s.users], ['user-plus', 'New users (7 days)', s.newUsers7], ['store', 'Live ads', s.live], ['eye', 'Views (all time)', MS.num(s.views)], ['brands fa-whatsapp', 'WhatsApp clicks', MS.num(s.wa)], ['phone', 'Call clicks', MS.num(s.calls)], ['percent', 'Contact rate', s.conv + '%'], ['coins', 'Income (all time)', MS.price(s.income)], ['calendar', 'Income (30 days)', MS.price(s.incomeMonth)]]
          .map((x) => '<div class="stat"><i class="fa-' + (x[0].indexOf('brands') === 0 ? x[0] : 'solid fa-' + x[0]) + '"></i><b>' + x[2] + '</b><span>' + x[1] + '</span></div>').join('') + '</div>' +
        '<div class="grid2"><div class="panel"><h3>Needs your attention</h3><p><a href="#review"><b>' + s.pending + '</b> ads waiting for review</a></p><p><a href="#reports"><b>' + s.reportsOpen + '</b> open reports</a></p><p><a href="#payments"><b>' + s.verifyPending + '</b> verification requests, <b>' + s.requests + '</b> plan requests</a></p></div>' +
        '<div class="panel"><h3>Last 7 days</h3><p>Views: <b>' + s.sum7.v + '</b></p><p>WhatsApp clicks: <b>' + s.sum7.w + '</b></p><p>Call clicks: <b>' + s.sum7.c + '</b></p></div></div>' +
        '<div class="panel"><h3>Activity per day (last 14 days)</h3><div class="chart">' + s.series.map((x) => '<div title="' + x.d + ': ' + x.v + ' views, ' + x.w + ' WhatsApp, ' + x.c + ' calls"><span class="bars"><i style="height:' + Math.round(x.v / max * 100) + '%"></i><i class="b2" style="height:' + Math.round(x.w / max * 100) + '%"></i><i class="b3" style="height:' + Math.round(x.c / max * 100) + '%"></i></span>' + esc(x.d.slice(8)) + '</div>').join('') + '</div><div class="legend"><span><i class="lg"></i> Views</span><span><i class="lg b2"></i> WhatsApp</span><span><i class="lg b3"></i> Calls</span></div></div>' +
        '<div class="grid2"><div class="panel"><h3>Most viewed ads</h3>' + (s.top.length ? s.top.map((x) => '<div class="sw"><span><a href="index.html#/p/' + esc(x.id) + '" target="_blank" rel="noopener">' + esc(x.title) + '</a><small>' + x.views + ' views · ' + x.wa + ' WhatsApp · ' + x.calls + ' calls</small></span></div>').join('') : '<p class="muted">No views yet.</p>') + '</div>' +
        '<div class="panel"><h3>Live ads by category</h3>' + (s.byCat.length ? s.byCat.map((x) => '<div class="hbar"><span>' + esc(MS.catName(x.c)) + '</span><i style="width:' + Math.round(x.n / catMax * 100) + '%"></i><b>' + x.n + '</b></div>').join('') : '<p class="muted">No live ads yet.</p>') + '</div></div>';
    },
    async review(box) {
      const ls = await API.adminListings('pending');
      box.innerHTML = '<h1>Review ads</h1><p class="muted">New ads wait here before going public.</p>' + (ls.length ? '<div class="tbl-wrap"><table class="tbl"><tr><th>Ad</th><th>Seller</th><th>Place</th><th>Price</th><th>Sent</th><th></th></tr>' + ls.map((l) => '<tr><td><div class="cellflex">' + thumb(l) + '<div><a href="index.html#/p/' + esc(l.id) + '" target="_blank" rel="noopener">' + esc(l.title) + '</a><small>' + esc(MS.catName(l.cat)) + '</small></div></div></td><td>' + esc(l.sellerInfo ? l.sellerInfo.name : '') + '</td><td>' + esc(l.town || '') + '</td><td>' + MS.price(l.price) + '</td><td>' + ago(l.created) + '</td><td><div class="acts"><button class="btn btn-sm" data-mod="approve" data-id="' + esc(l.id) + '">Approve</button><button class="btn-ghost btn-sm" data-mod="reject" data-id="' + esc(l.id) + '">Reject</button></div></td></tr>').join('') + '</table></div>' : '<div class="empty"><i class="fa-regular fa-circle-check"></i><p>Nothing waiting. All reviewed.</p></div>') +
        '<h3 style="margin:26px 0 10px">All ads</h3><div id="all"></div>';
      const all = await API.adminListings(); $('#all').innerHTML = '<div class="tbl-wrap"><table class="tbl"><tr><th>Ad</th><th>Seller</th><th>Status</th><th>Views</th><th>WA</th><th>Calls</th><th></th></tr>' + all.map((l) => '<tr><td><div class="cellflex">' + thumb(l) + '<span>' + esc(l.title) + '</span></div></td><td>' + esc(l.sellerInfo ? l.sellerInfo.name : '') + '</td><td>' + stPill(l.status) + (l.boosted ? ' <span class="tag spons sm">Sponsored</span>' : '') + '</td><td>' + l.views + '</td><td>' + l.waClicks + '</td><td>' + l.calls + '</td><td><button class="btn-danger btn-sm" data-mod="remove" data-id="' + esc(l.id) + '">Remove</button></td></tr>').join('') + '</table></div>';
    },
    async sellers(box) {
      const [us, vq] = [await API.adminSellers(), await API.adminVerifyQueue()];
      box.innerHTML = '<h1>Sellers</h1><p class="muted">Verify WhatsApp numbers, suspend or restore accounts.</p>' +
        (vq.length ? '<div class="panel"><h3><i class="fa-brands fa-whatsapp wa-c"></i> WhatsApp verification requests</h3>' + vq.map((v) => '<div class="sw"><div><b>' + esc(v.userInfo.name) + '</b><small>WhatsApp ' + MS.phone(v.userInfo.whatsapp) + ' - ' + ago(v.created) + '. Check that this number messaged you.</small></div><div class="acts"><button class="btn btn-sm" data-vd="1" data-id="' + esc(v.id) + '">Approve</button><button class="btn-ghost btn-sm" data-vd="0" data-id="' + esc(v.id) + '">Decline</button></div></div>').join('') + '</div>' : '') +
        '<div class="tbl-wrap"><table class="tbl"><tr><th>Seller</th><th>Phone</th><th>Ads</th><th>Views</th><th>WA</th><th>Calls</th><th>Status</th><th></th></tr>' + us.map((u) => '<tr><td><b>' + esc(u.name) + '</b>' + (u.waVerified ? ' <i class="fa-solid fa-circle-check b-wa"></i>' : '') + (u.verifiedBadge ? ' <i class="fa-solid fa-award b-gold"></i>' : '') + (u.demo ? ' <small class="muted">demo</small>' : '') + '</td><td>' + MS.phone(u.phone) + '</td><td>' + u.live + '/' + u.listings + '</td><td>' + u.views + '</td><td>' + u.wa + '</td><td>' + u.calls + '</td><td>' + stPill(u.status === 'suspended' ? 'removed' : 'live').replace('removed', 'suspended').replace('live', 'active') + '</td><td><div class="acts">' +
          (LIVE ? '<button class="btn-ghost btn-sm" data-rl="' + esc(u.id) + '">Reset link</button>' : '') + '<button class="btn-ghost btn-sm" data-sv="wa" data-id="' + esc(u.id) + '">' + (u.waVerified ? 'Unverify' : 'Verify WA') + '</button>' +
          '<button class="' + (u.status === 'suspended' ? 'btn' : 'btn-danger') + ' btn-sm" data-sv="sus" data-id="' + esc(u.id) + '">' + (u.status === 'suspended' ? 'Restore' : 'Suspend') + '</button></div></td></tr>').join('') + '</table></div>';
      box.dataset.sellers = JSON.stringify(us.map((u) => ({ id: u.id, s: u.status, w: u.waVerified })));
    },
    async reports(box) {
      const rs = await API.adminReports();
      const rr = { scam: 'Looks like a scam', banned: 'Banned item', wrong: 'Wrong price or details', dup: 'Duplicate', other: 'Other' };
      box.innerHTML = '<h1>Reports</h1><p class="muted">Ads that buyers flagged.</p>' + (rs.length ? '<div class="tbl-wrap"><table class="tbl"><tr><th>Ad</th><th>Reason</th><th>Details</th><th>When</th><th>Status</th><th></th></tr>' + rs.map((r) => '<tr><td>' + (r.listingInfo ? '<a href="index.html#/p/' + esc(r.listingInfo.id) + '" target="_blank" rel="noopener">' + esc(r.listingInfo.title) + '</a>' : '<i>removed</i>') + '</td><td>' + esc(rr[r.reason] || r.reason) + '</td><td>' + esc(r.details || '-') + '</td><td>' + ago(r.created) + '</td><td>' + stPill(r.status === 'open' ? 'pending' : 'sold').replace('>pending<', '>open<').replace('>sold<', '>closed<') + '</td><td><div class="acts">' + (r.status === 'open' ? '<button class="btn-ghost btn-sm" data-rc="' + esc(r.id) + '">Dismiss</button>' + (r.listingInfo ? '<button class="btn-danger btn-sm" data-mod="remove" data-id="' + esc(r.listingInfo.id) + '">Remove ad</button>' : '') : '') + '</div></td></tr>').join('') + '</table></div>' : '<div class="empty"><i class="fa-regular fa-flag"></i><p>No reports.</p></div>');
    },
    async payments(box) {
      const [ps, rq, us, ls] = [await API.adminPayments(), await API.adminRequests(), await API.adminSellers(), await API.adminListings('live')];
      box.dataset.us = '1';
      box.innerHTML = '<h1>Payments</h1><p class="muted">Sellers pay by MTN or Orange Mobile Money. Check your phone, then record it here.</p>' +
        (rq.length ? '<div class="panel"><h3>Plan requests</h3>' + rq.map((r) => '<div class="sw"><div><b>' + esc(r.userInfo.name) + '</b> asked for <b>' + esc(kindName[r.kind] || r.kind) + '</b>' + (r.listingInfo ? ' on "' + esc(r.listingInfo.title) + '"' : '') + '<small>' + ago(r.created) + ' - ' + MS.phone(r.userInfo.whatsapp) + '</small></div><button class="btn btn-sm" data-prefill="' + esc(r.user) + '|' + esc(r.kind) + '|' + esc(r.listing || '') + '">Record payment</button></div>').join('') + '</div>' : '') +
        '<div class="panel"><h3>Record a payment</h3><form id="payf" class="grid3"><div class="field"><label>Seller</label><select name="user" required>' + us.map((u) => '<option value="' + esc(u.id) + '">' + esc(u.name) + ' (' + MS.phone(u.phone) + ')</option>').join('') + '</select></div><div class="field"><label>What for</label><select name="kind">' + Object.keys(kindName).map((k) => '<option value="' + k + '">' + kindName[k] + '</option>').join('') + '</select></div><div class="field"><label>Ad (for boosts)</label><select name="listing"><option value="">-</option>' + ls.map((l) => '<option value="' + esc(l.id) + '">' + esc(l.title.slice(0, 40)) + '</option>').join('') + '</select></div><div class="field"><label>Amount (FCFA)</label><input name="amount" type="number" min="1" required></div><div class="field"><label>Method</label><select name="method"><option>MTN</option><option>Orange</option></select></div><div class="field"><label>Receipt / reference</label><input name="ref" maxlength="30"></div><div><button class="btn">Save payment</button></div></form></div>' +
        '<div class="tbl-wrap"><table class="tbl"><tr><th>Seller</th><th>For</th><th>Amount</th><th>Method</th><th>Ref</th><th>Paid</th><th>Expires</th></tr>' + ps.map((p) => '<tr><td>' + esc(p.userInfo ? p.userInfo.name : '') + '</td><td>' + esc(kindName[p.kind] || p.kind) + (p.listingInfo ? '<small class="muted"> ' + esc(p.listingInfo.title.slice(0, 24)) + '</small>' : '') + '</td><td>' + MS.price(p.amount) + '</td><td>' + esc(p.method) + '</td><td>' + esc(p.ref || '-') + '</td><td>' + MS.date(p.paid) + '</td><td>' + MS.date(p.expires) + ' <small class="muted">(' + MS.daysLeft(p.expires) + ' days)</small></td></tr>').join('') + '</table></div>';
    },
    async rules(box) {
      const s = await API.settings(); const p = s.prices;
      const sw = (k, t, d) => '<label class="sw"><span>' + t + '<small>' + d + '</small></span><input type="checkbox" name="' + k + '"' + (s[k] ? ' checked' : '') + '></label>';
      const num = (k, l, v) => '<div class="field"><label>' + l + '</label><input type="number" min="0" name="' + k + '" value="' + v + '"></div>';
      box.innerHTML = '<h1>Prices & rules</h1><p class="muted">Change these any time. No code needed.</p><form id="rf"><div class="panel"><h3>Switches</h3>' +
        sw('paidFeatures', 'Paid features', 'Off = everything is free (first 3-6 months). On = prices below are charged.') + sw('verificationOn', 'WhatsApp verification', 'Sellers can ask for the green tick.') + sw('requireReview', 'Review ads before they go public', 'New ads wait for your approval.') + sw('reviewNewOnly', 'Review new sellers only', 'Sellers with an approved ad before are published instantly.') + '</div>' +
        '<div class="panel"><h3>Prices (FCFA)</h3><div class="grid3">' + num('p_boost7', 'Boosted ad, 7 days', p.boost7) + num('p_boost14', 'Boosted ad, 14 days', p.boost14) + num('p_sub', 'Seller subscription / month', p.sub) + num('p_verified', 'Verified badge / year', p.verified) + num('p_banner', 'Business advert / month', p.banner) + '</div></div>' +
        '<div class="panel"><h3>Limits and timing</h3><div class="grid3">' + num('freeLimit', 'Free plan: ads per seller', s.freeLimit) + num('freePhotos', 'Free plan: photos per ad', s.freePhotos) + num('premiumLimit', 'Premium: ads per seller', s.premiumLimit) + num('premiumPhotos', 'Premium: photos per ad', s.premiumPhotos) + num('renewAskDays', 'Ask "still available?" after (days)', s.renewAskDays) + num('expiryDays', 'Hide as expired after (days)', s.expiryDays) + num('deleteAfterDays', 'Delete sold/expired after (days)', s.deleteAfterDays) + '</div></div>' +
        '<div class="panel"><h3>Banned items</h3><div class="field"><label>One per line. Sellers see this list when they post.</label><textarea name="banned" rows="6">' + esc(s.banned.join('\n')) + '</textarea></div></div>' +
        '<div class="panel"><h3>Your contact details</h3><div class="grid3"><div class="field"><label>Phone</label><input name="ownerPhone" value="' + esc(s.ownerPhone) + '"></div><div class="field"><label>WhatsApp</label><input name="ownerWhatsapp" value="' + esc(s.ownerWhatsapp) + '"></div><div class="field"><label>Email</label><input name="email" type="email" value="' + esc(s.email) + '"></div><div class="field"><label>MTN MoMo number</label><input name="mtn" value="' + esc(s.mtn) + '"></div><div class="field"><label>Orange Money number</label><input name="orange" value="' + esc(s.orange) + '"></div></div></div><button class="btn">Save changes</button></form>';
    },
    async staff(box) {
      const st = await API.adminStaff();
      box.innerHTML = '<h1>Staff</h1><p class="muted">The owner has full control. Helpers get only what you tick.</p><div class="tbl-wrap"><table class="tbl"><tr><th>Name</th><th>Phone</th><th>Role</th><th>Can do</th><th></th></tr>' + st.map((x) => '<tr><td>' + esc(x.name) + '</td><td>' + MS.phone(x.phone) + '</td><td>' + esc(x.role) + '</td><td>' + esc((x.perms || []).join(', ')) + '</td><td>' + (x.role === 'owner' ? '' : '<button class="btn-danger btn-sm" data-rs="' + esc(x.id) + '">Remove</button>') + '</td></tr>').join('') + '</table></div>' +
        '<div class="panel" style="margin-top:18px"><h3>Add a helper</h3><form id="sf" class="grid3"><div class="field"><label>Name</label><input name="name" required maxlength="60"></div><div class="field"><label>Phone</label><input name="phone" inputmode="tel" required></div>' + (LIVE ? '<div class="field"><label>Password (12+ characters)</label><input name="pw" type="password" minlength="12" required autocomplete="new-password"></div>' : '') + '<div class="field"><label>Can do</label><label class="check"><input type="checkbox" name="perm" value="listings"> Review ads</label><label class="check"><input type="checkbox" name="perm" value="reports"> Reports</label><label class="check"><input type="checkbox" name="perm" value="sellers"> Sellers</label><label class="check"><input type="checkbox" name="perm" value="payments"> Payments</label></div><div><button class="btn">Add helper</button></div></form><p class="muted tiny mt">Real site: each helper logs in with their own password and security code.</p></div>';
    }
  };

  document.addEventListener('click', async (ev) => {
    const el = ev.target.closest('[data-side],[data-out],[data-sample],[data-reset],[data-mod],[data-vd],[data-sv],[data-rc],[data-prefill],[data-rs],[data-rl]'); if (!el) return;
    const d = el.dataset;
    try {
      if ('side' in d) $('#side').classList.toggle('open');
      else if ('out' in d) { await API.adminOut(); login(); }
      else if ('sample' in d) { if (await MS.confirm('Load sample data?', 'This replaces everything with fake sample users and ads, only for testing.', 'Load')) { await API.adminLoadSample(); start(); } }
      else if ('reset' in d) { if (await MS.confirm('Erase everything?', 'This deletes all users, ads and numbers saved in this browser and starts empty.', 'Erase')) { await API.adminReset(); start(); } }
      else if ('mod' in d) {
        let reason = ''; const a = d.mod;
        if (a === 'remove' && !(await MS.confirm('Remove this ad?', 'It will be deleted for good.', 'Remove'))) return;
        if (a === 'reject') { reason = window.prompt('Reason for the seller (optional):', 'Photos or details unclear.') || ''; }
        await API.adminModerate(d.id, a, reason); MS.toast('Done'); start();
      }
      else if ('vd' in d) { await API.adminVerifyDecide(d.id, d.vd === '1'); MS.toast('Done'); start(); }
      else if ('sv' in d) {
        const list = JSON.parse($('#pg').dataset.sellers || '[]'); const u = list.find((x) => x.id === d.id) || {};
        await API.adminSetSeller(d.id, d.sv === 'wa' ? { waVerified: !u.w } : { status: u.s === 'suspended' ? 'active' : 'suspended' }); MS.toast('Done'); route();
      }
      else if ('rc' in d) { await API.adminCloseReport(d.rc); start(); }
      else if ('prefill' in d) { const [u, k, l] = d.prefill.split('|'); const f = $('#payf'); f.user.value = u; f.kind.value = k; if (l) f.listing.value = l; const pr = (await API.settings()).prices; f.amount.value = k === 'boost' ? pr.boost7 : pr[k] || ''; f.scrollIntoView({ behavior: 'smooth' }); }
      else if ('rl' in d) { const r = await API.adminResetLink(d.rl); MS.dialog('<h3>Password reset link</h3><p class="modal-sub">Send this link to the seller on WhatsApp. It works once and expires in ' + r.minutes + ' minutes.</p><p><input readonly value="' + esc(r.url) + '" style="width:100%"></p><div class="dlg-actions"><button class="btn" data-yes>Done</button></div>'); }
      else if ('rs' in d) { await API.adminRemoveStaff(d.rs); route(); }
    } catch (e) { msg(e); }
  });

  document.addEventListener('submit', async (ev) => {
    const f = ev.target; const fd = new FormData(f);
    try {
      if (f.id === 'payf') { ev.preventDefault(); await API.adminAddPayment(Object.fromEntries(fd)); MS.toast('Payment saved'); start(); }
      else if (f.id === 'rf') {
        ev.preventDefault(); const n = (k) => Math.max(0, Math.round(Number(fd.get(k)) || 0));
        await API.adminSaveSettings({ paidFeatures: !!fd.get('paidFeatures'), verificationOn: !!fd.get('verificationOn'), requireReview: !!fd.get('requireReview'), reviewNewOnly: !!fd.get('reviewNewOnly'),
          prices: { boost7: n('p_boost7'), boost14: n('p_boost14'), sub: n('p_sub'), verified: n('p_verified'), banner: n('p_banner') },
          freeLimit: n('freeLimit'), freePhotos: Math.min(12, Math.max(1, n('freePhotos'))), premiumLimit: Math.max(1, n('premiumLimit')), premiumPhotos: Math.min(12, Math.max(1, n('premiumPhotos'))), renewAskDays: n('renewAskDays'), expiryDays: n('expiryDays'), deleteAfterDays: n('deleteAfterDays'),
          banned: String(fd.get('banned')).split('\n').map((x) => x.trim()).filter(Boolean),
          ownerPhone: String(fd.get('ownerPhone')).trim(), email: String(fd.get('email') || '').trim().slice(0, 120), ownerWhatsapp: String(fd.get('ownerWhatsapp')).trim(), mtn: String(fd.get('mtn')).trim(), orange: String(fd.get('orange')).trim() });
        MS.toast('Saved');
      }
      else if (f.id === 'sf') { ev.preventDefault(); const r = await API.adminAddStaff({ name: fd.get('name'), phone: fd.get('phone'), password: fd.get('pw'), perms: fd.getAll('perm') }); MS.toast('Helper added'); if (r && r.secret) { MS.dialog('<h3>Security code for ' + esc(fd.get('name')) + '</h3><p class="modal-sub">Give this key to the helper privately. They type it into an authenticator app. It is shown only once.</p><p><code style="word-break:break-all">' + esc(r.secret) + '</code></p><div class="dlg-actions"><button class="btn" data-yes>Done</button></div>'); } route(); }
    } catch (e) { msg(e); }
  });
  const live = () => { if (API.adminIn() && page === 'overview' && $('#pg') && !document.hidden) VIEW.overview($('#pg')).catch(() => {}); };
  setInterval(live, 5000); window.addEventListener('storage', live); document.addEventListener('visibilitychange', live);
  window.addEventListener('hashchange', () => { if (API.adminIn() && $('#pg')) route(); });
  API.init().then(start);
})();
