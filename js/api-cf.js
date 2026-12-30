/* Market Square - LIVE data layer. Talks to the Cloudflare Worker (/api/*).
   Replaces the demo layer when MS_CONFIG.mode === "live". No keys or secrets live here:
   the browser only holds a private cookie that JavaScript cannot read. */
(function () {
  'use strict';
  if (!(window.MS_CONFIG && window.MS_CONFIG.mode === 'live')) return;
  const DAY = 86400000;
  const normPhone = (p) => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('00237')) d = d.slice(5); else if (d.startsWith('237') && d.length > 9) d = d.slice(3); return d; };
  const okPhone = (p) => /^6\d{8}$/.test(p);
  const err = (code, msg) => { const e = new Error(msg || code); e.code = code; return e; };
  let adminState = { setup: false, in: false, name: '', role: '', perms: [] };

  async function call(method, args) {
    let r, j;
    try {
      r = await fetch('/api/' + method, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-ms': '1' }, body: JSON.stringify({ args: args || [] }) });
      j = await r.json();
    } catch (e) { throw err('network'); }
    if (!j || !j.ok) { if (r.status === 401 && /^admin|^stats$/.test(method) === true) adminState.in = false; throw err((j && j.error) || 'server'); }
    return j.data;
  }
  async function dataUrlToUpload(u) {
    const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(u); if (!m) throw err('photo');
    const bin = atob(m[2]), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: m[1] });
    let r, j;
    try { r = await fetch('/api/photo', { method: 'POST', credentials: 'same-origin', headers: { 'x-ms': '1', 'content-type': blob.type || 'image/jpeg' }, body: blob }); j = await r.json(); } catch (e) { throw err('network'); }
    if (!j || !j.ok) throw err((j && j.error) || 'photo');
    return j.data.url;
  }
  async function uploadAll(list) {
    const out = [];
    for (const p of list || []) out.push(typeof p === 'string' && p.startsWith('data:') ? await dataUrlToUpload(p) : p);
    return out;
  }
  const rpc = (name) => (...a) => call(name, a);
  const names = ['settings', 'search', 'home', 'listing', 'locCounts', 'byIds', 'similar', 'seller', 'track', 'report', 'me', 'register', 'login', 'logout', 'resetWithToken', 'favIds', 'favs',
    'myLimits', 'requestVerification', 'verifyState', 'saveSearch', 'mySearches', 'seenSearch', 'delSearch', 'myListings', 'setQty', 'markSold', 'renew', 'deleteListing', 'toggleFav', 'requestPlan',
    'stats', 'adminSellers', 'adminSetSeller', 'adminListings', 'adminModerate', 'adminReports', 'adminCloseReport', 'adminVerifyQueue', 'adminVerifyDecide', 'adminRequests', 'adminPayments', 'adminAddPayment', 'adminSaveSettings', 'adminStaff', 'adminAddStaff', 'adminRemoveStaff', 'adminResetLink', 'adminAudit'];
  const A = {};
  names.forEach((n) => { A[n] = rpc(n); });
  Object.assign(A, {
    mode: 'live',
    async init() { try { adminState = await call('adminState', []); } catch (e) { /* ignore */ } return true; },
    async saveListing(d) { d = Object.assign({}, d); d.photos = await uploadAll(d.photos); return call('saveListing', [d]); },
    async updateProfile(d) { d = Object.assign({}, d); if (d.photo && String(d.photo).startsWith('data:')) d.photo = await dataUrlToUpload(d.photo); return call('updateProfile', [d]); },
    async resetPassword() { throw err('forbidden'); },
    async adminSetup(token, name, phone, pw) { const r = await call('adminSetup', [token, name, phone, pw]); return r; },
    async adminLogin(phone, pw, code) { await call('adminLogin', [phone, pw, code]); adminState = await call('adminState', []); return true; },
    adminIn() { return !!adminState.in; },
    adminInfo() { return adminState; },
    async adminOut() { try { await call('adminOut', []); } catch (e) { /* ignore */ } adminState.in = false; return true; },
    util: { normPhone, okPhone, DAY }
  });
  window.MS_API = A;
})();
