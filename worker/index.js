/* Market Square backend: one Cloudflare Worker.
   D1 (SQLite) = data, R2 = photos (private bucket, served only through this Worker).
   No third-party packages. Passwords: PBKDF2-SHA256. Sessions: random tokens, only their SHA-256 is stored.
   Every call is POST /api/<method> with JSON {args:[...]}, which mirrors the front end's MS_API. */

const DAY = 86400000;
const now = () => Date.now();

/* ------------------------------------------------------------------ helpers */
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (s) => Uint8Array.from(s.match(/../g) || [], (h) => parseInt(h, 16));
const sha256 = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const B62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const rand = (n) => { const a = crypto.getRandomValues(new Uint8Array(n)); let s = ''; for (const x of a) s += B62[x % 62]; return s; };
const newId = (p) => p + rand(10);
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
const normPhone = (p) => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('00237')) d = d.slice(5); else if (d.startsWith('237') && d.length > 9) d = d.slice(3); return d; };
const okPhone = (p) => /^6\d{8}$/.test(p);
const ce = (code, status) => { const e = new Error(code); e.code = code; e.status = status || 400; return e; };
const safeEq = (a, b) => { a = String(a); b = String(b); let r = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) r |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return r === 0; };
const todayKey = (t) => new Date(t || now()).toISOString().slice(0, 10);
const num = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d; };

/* password hashing (Workers allow up to 100,000 PBKDF2 iterations) */
const ITER = 100000;
async function pbkdf2(pw, salt) { const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, k, 256)); }
async function hashPw(pw) { const salt = crypto.getRandomValues(new Uint8Array(16)); return 'p1$' + hex(salt) + '$' + await pbkdf2(pw, salt); }
async function checkPw(pw, stored) { const p = String(stored).split('$'); if (p[0] !== 'p1' || p.length !== 3) return false; return safeEq(await pbkdf2(pw, unhex(p[1])), p[2]); }
const DUMMY = 'p1$' + '00'.repeat(16) + '$' + '00'.repeat(32); /* so a wrong phone costs the same time as a wrong password */

/* TOTP (authenticator app code) */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32enc = (u8) => { let bits = '', out = ''; for (const b of u8) bits += b.toString(2).padStart(8, '0'); for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)]; return out; };
const b32dec = (s) => { let bits = ''; for (const c of s) bits += B32.indexOf(c).toString(2).padStart(5, '0'); const o = []; for (let i = 0; i + 8 <= bits.length; i += 8) o.push(parseInt(bits.slice(i, i + 8), 2)); return Uint8Array.from(o); };
async function totpAt(secret, counter) {
  const key = await crypto.subtle.importKey('raw', b32dec(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const buf = new ArrayBuffer(8); new DataView(buf).setUint32(4, counter >>> 0); new DataView(buf).setUint32(0, Math.floor(counter / 4294967296));
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf)); const o = h[19] & 15;
  const v = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(v % 1000000).padStart(6, '0');
}
async function totpCheck(secret, code) { const c = Math.floor(now() / 30000); for (const d of [0, -1, 1]) if (safeEq(await totpAt(secret, c + d), code)) return c + d; return 0; }

/* ---------------------------------------------------------------- settings */
const DEFAULTS = {
  siteName: 'Market Square', ownerPhone: '673140285', ownerWhatsapp: '673140285', mtn: '673140285', orange: '673140285', email: 'awinohfidel@gmail.com',
  paidFeatures: false, verificationOn: true, requireReview: true, reviewNewOnly: true,
  freeLimit: 5, premiumLimit: 30, freePhotos: 3, premiumPhotos: 10, expiryDays: 30, renewAskDays: 14, deleteAfterDays: 60, maxPhotos: 5,
  prices: { boost7: 800, boost14: 1500, sub: 3000, verified: 2500, banner: 10000 },
  banned: ['Drugs and narcotics', 'Medicines and prescription drugs', 'Weapons and ammunition', 'Stolen goods', 'Protected animals and animal parts (ivory, pangolin, great apes...)']
};
let sCache = { t: 0, v: null };
async function settings(env, fresh) {
  if (!fresh && sCache.v && now() - sCache.t < 15000) return sCache.v;
  const r = await env.DB.prepare("SELECT v FROM settings WHERE k='main'").first(); let s = {};
  try { s = r ? JSON.parse(r.v) : {}; } catch (e) { s = {}; }
  const v = Object.assign({}, DEFAULTS, s, { prices: Object.assign({}, DEFAULTS.prices, s.prices || {}) });
  sCache = { t: now(), v }; return v;
}
function cleanSettings(p, cur) {
  const o = {}; const str = (k, n) => { if (p[k] != null) o[k] = clean(p[k], n); }; const bool = (k) => { if (p[k] != null) o[k] = !!p[k]; };
  ['siteName'].forEach((k) => str(k, 60)); ['ownerPhone', 'ownerWhatsapp', 'mtn', 'orange'].forEach((k) => { if (p[k] != null) { const v = normPhone(p[k]); if (v && !okPhone(v)) throw ce('phone'); o[k] = v; } });
  if (p.email != null) { const e = clean(p.email, 120); if (e && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e)) throw ce('email'); o.email = e; }
  ['paidFeatures', 'verificationOn', 'requireReview', 'reviewNewOnly'].forEach(bool);
  const n = (k, lo, hi) => { if (p[k] != null) o[k] = num(p[k], lo, hi, cur[k]); };
  n('freeLimit', 1, 1000); n('premiumLimit', 1, 5000); n('freePhotos', 1, 12); n('premiumPhotos', 1, 12); n('expiryDays', 7, 365); n('renewAskDays', 3, 90); n('deleteAfterDays', 7, 365); n('maxPhotos', 1, 12);
  if (p.prices) { o.prices = {}; ['boost7', 'boost14', 'sub', 'verified', 'banner'].forEach((k) => { if (p.prices[k] != null) o.prices[k] = num(p.prices[k], 0, 100000000, cur.prices[k]); }); }
  if (Array.isArray(p.banned)) o.banned = p.banned.slice(0, 40).map((x) => clean(x, 120)).filter(Boolean);
  return o;
}

/* ---------------------------------------------------------- rate limiting */
async function rlHit(env, key, max, secs) { /* true = allowed */
  const t = now(); const r = await env.DB.prepare('SELECT n, reset FROM rl WHERE k = ?').bind(key).first();
  if (!r || r.reset < t) { await env.DB.prepare('INSERT OR REPLACE INTO rl (k, n, reset) VALUES (?, 1, ?)').bind(key, t + secs * 1000).run(); return true; }
  if (r.n >= max) return false;
  await env.DB.prepare('UPDATE rl SET n = n + 1 WHERE k = ?').bind(key).run(); return true;
}
async function rlBlocked(env, key, max) { const r = await env.DB.prepare('SELECT n, reset FROM rl WHERE k = ?').bind(key).first(); return !!(r && r.reset > now() && r.n >= max); }
async function rlFail(env, key, secs) { return rlHit(env, key, 1e9, secs); }
const rlClear = (env, key) => env.DB.prepare('DELETE FROM rl WHERE k = ?').bind(key).run();

/* ---------------------------------------------------------------- sessions */
const cookieOf = (req, name) => { const c = req.headers.get('cookie') || ''; const m = c.split(/;\s*/).find((x) => x.startsWith(name + '=')); return m ? m.slice(name.length + 1) : ''; };
async function makeSession(env, kind, who, maxAge) {
  const token = rand(40); await env.DB.prepare('INSERT INTO sessions (id, kind, who, created, expires) VALUES (?, ?, ?, ?, ?)').bind(await sha256(token), kind, who, now(), now() + maxAge * 1000).run();
  return token;
}
const setCookie = (name, token, maxAge) => name + '=' + token + '; Path=/; Max-Age=' + maxAge + '; HttpOnly; Secure; SameSite=Strict';
async function sessionWho(env, req, kind, cname) {
  const tok = cookieOf(req, cname); if (!/^[0-9A-Za-z]{40}$/.test(tok)) return null;
  const r = await env.DB.prepare('SELECT who FROM sessions WHERE id = ? AND kind = ? AND expires > ?').bind(await sha256(tok), kind, now()).first();
  return r ? r.who : null;
}
const UC = 'ms_s', AC = 'ms_a';

/* -------------------------------------------------------------- mapping */
const pubUser = (r, full) => r && ({ id: r.uid || r.id, first: r.ufirst ?? r.first, second: r.usecond ?? r.second, name: (r.ufirst ?? r.first) + ' ' + (r.usecond ?? r.second), photo: r.uphoto ?? r.photo, bio: r.ubio ?? r.bio, region: r.uregion ?? r.region, town: r.utown ?? r.town, created: r.ucreated ?? r.created, waVerified: !!(r.uwa_verified ?? r.wa_verified), verifiedBadge: !!(r.uverified_badge ?? r.verified_badge), phone: full ? (r.uphone ?? r.phone) : '', whatsapp: r.uwhatsapp ?? r.whatsapp, demo: false, subActive: (r.usub_until ?? r.sub_until) > now() });
const LSEL = 'l.*, u.id AS uid, u.first AS ufirst, u.second AS usecond, u.photo AS uphoto, u.bio AS ubio, u.region AS uregion, u.town AS utown, u.created AS ucreated, u.wa_verified AS uwa_verified, u.verified_badge AS uverified_badge, u.whatsapp AS uwhatsapp, u.sub_until AS usub_until, u.status AS ustatus';
function deco(r) {
  let photos = []; try { photos = JSON.parse(r.photos); } catch (e) { photos = []; }
  return { id: r.id, seller: r.seller, title: r.title, desc: r.desc, price: r.price, qty: r.qty, cat: r.cat, sub: r.sub, region: r.region, division: r.division, town: r.town, wa: r.wa, call: r.call, photos, cond: r.cond, brand: r.brand, nego: !!r.nego, urgent: !!r.urgent, delivery: !!r.delivery, status: r.status, created: r.created, renewed: r.renewed, boostUntil: r.boost_until, views: r.views, waClicks: r.wa_clicks, calls: r.calls, reason: r.reason, sponsored: r.boost_until > now(), sellerInfo: pubUser(r, false) };
}
const limitsFor = (s, u) => { const premium = !!(u && u.sub_until > now()); const free = s.paidFeatures && !premium; return { tier: free ? 'free' : 'premium', paid: !!s.paidFeatures, photos: free ? s.freePhotos : s.premiumPhotos, ads: free ? s.freeLimit : s.premiumLimit, freePhotos: s.freePhotos, premiumPhotos: s.premiumPhotos, freeAds: s.freeLimit, premiumAds: s.premiumLimit, subPrice: s.prices.sub }; };
const likeEsc = (w) => '%' + w.replace(/[\\%_]/g, (c) => '\\' + c) + '%';
const PUBLIC = (s) => ["l.status = 'live'", "u.status != 'suspended'", 'l.renewed > ' + (now() - s.expiryDays * DAY)].join(' AND ');
const PHOTO_RE = /^\/photo\/p\/([A-Za-z0-9]{8,20})\/([A-Za-z0-9]{10,40})\.(jpg|png|webp)$/;
const audit = (env, actor, action, target, detail) => env.DB.prepare('INSERT INTO audit (t, actor, action, target, detail) VALUES (?, ?, ?, ?, ?)').bind(now(), actor, action, target || '', clean(detail || '', 300)).run();

/* ================================================================ METHODS */
const M = {};
const pub = (name, fn) => { M[name] = { auth: 'public', fn }; };
const usr = (name, fn) => { M[name] = { auth: 'user', fn }; };
const adm = (name, perm, fn) => { M[name] = { auth: 'admin', perm, fn }; };

pub('init', async () => true);
pub('settings', async (c) => settings(c.env));

pub('search', async (c, f) => {
  f = f || {}; const s = await settings(c.env); const w = [PUBLIC(s)], p = [];
  const eq = (k, col) => { if (f[k]) { w.push(col + ' = ?'); p.push(String(f[k]).slice(0, 60)); } };
  eq('cat', 'l.cat'); eq('sub', 'l.sub'); eq('region', 'l.region'); eq('division', 'l.division'); eq('town', 'l.town'); eq('cond', 'l.cond');
  ['nego', 'urgent', 'delivery'].forEach((k) => { if (f[k]) w.push('l.' + k + ' = 1'); });
  if (f.min && Number(f.min) >= 0) { w.push('l.price >= ?'); p.push(Number(f.min)); }
  if (f.max && Number(f.max) >= 0) { w.push('l.price <= ?'); p.push(Number(f.max)); }
  const q = clean(f.q, 80).toLowerCase(); if (q) q.split(/\s+/).slice(0, 6).forEach((wd) => { w.push("(lower(l.title) LIKE ? ESCAPE '\\' OR lower(l.desc) LIKE ? ESCAPE '\\' OR lower(l.brand) LIKE ? ESCAPE '\\' OR lower(l.town) LIKE ? ESCAPE '\\')"); const x = likeEsc(wd.slice(0, 30)); p.push(x, x, x, x); });
  const sort = f.sort || 'new'; const nowT = now();
  const order = sort === 'low' ? 'l.price ASC' : sort === 'high' ? 'l.price DESC' : sort === 'old' ? 'l.created ASC' : '(l.boost_until > ' + nowT + ') DESC, l.created DESC';
  const size = num(f.size, 1, 48, 12), page = num(f.page, 1, 10000, 1);
  const where = ' WHERE ' + w.join(' AND ');
  const total = (await c.env.DB.prepare('SELECT COUNT(*) AS n FROM listings l JOIN users u ON u.id = l.seller' + where).bind(...p).first()).n;
  const rows = (await c.env.DB.prepare('SELECT ' + LSEL + ' FROM listings l JOIN users u ON u.id = l.seller' + where + ' ORDER BY ' + order + ' LIMIT ? OFFSET ?').bind(...p, size, (page - 1) * size).all()).results;
  return { total, items: rows.map(deco) };
});
pub('home', async (c) => {
  const s = await settings(c.env); const db = c.env.DB, base = ' FROM listings l JOIN users u ON u.id = l.seller WHERE ' + PUBLIC(s); const t = now();
  const [sp, la, cn, st, sl, tw] = await db.batch([
    db.prepare('SELECT ' + LSEL + base + ' AND l.boost_until > ' + t + ' ORDER BY l.boost_until DESC LIMIT 12'),
    db.prepare('SELECT ' + LSEL + base + ' AND l.boost_until <= ' + t + ' ORDER BY l.created DESC LIMIT 8'),
    db.prepare('SELECT l.cat AS cat, COUNT(*) AS n' + base + ' GROUP BY l.cat'),
    db.prepare('SELECT COUNT(*) AS n' + base),
    db.prepare("SELECT COUNT(*) AS n FROM users WHERE status != 'suspended'"),
    db.prepare('SELECT COUNT(DISTINCT l.town) AS n' + base)
  ]);
  const counts = {}; cn.results.forEach((r) => { counts[r.cat] = r.n; });
  return { sponsored: sp.results.map(deco), latest: la.results.map(deco), counts, stats: { listings: st.results[0].n, sellers: sl.results[0].n, towns: tw.results[0].n } };
});
pub('listing', async (c, id) => {
  const r = await c.env.DB.prepare('SELECT ' + LSEL + ' FROM listings l JOIN users u ON u.id = l.seller WHERE l.id = ?').bind(String(id).slice(0, 30)).first(); if (!r) return null;
  const s = await settings(c.env); const me = await c.user(), st = await c.staff();
  const isPub = r.status === 'live' && r.ustatus !== 'suspended' && r.renewed > now() - s.expiryDays * DAY;
  if (!isPub && !(me && me.id === r.seller) && !st) return null;
  return deco(r);
});
pub('locCounts', async (c) => {
  const s = await settings(c.env);
  const rows = (await c.env.DB.prepare('SELECT l.region AS r, l.division AS d, l.town AS t, COUNT(*) AS n FROM listings l JOIN users u ON u.id = l.seller WHERE ' + PUBLIC(s) + ' GROUP BY l.region, l.division, l.town').all()).results;
  const r = {}, d = {}, t = {}; let total = 0;
  rows.forEach((x) => { total += x.n; r[x.r] = (r[x.r] || 0) + x.n; d[x.r + '|' + x.d] = (d[x.r + '|' + x.d] || 0) + x.n; t[x.r + '|' + x.d + '|' + x.t] = x.n; });
  return { total, r, d, t };
});
pub('byIds', async (c, ids) => {
  ids = (Array.isArray(ids) ? ids : []).slice(0, 40).map((x) => String(x).slice(0, 30)); if (!ids.length) return [];
  const s = await settings(c.env);
  const rows = (await c.env.DB.prepare('SELECT ' + LSEL + ' FROM listings l JOIN users u ON u.id = l.seller WHERE ' + PUBLIC(s) + ' AND l.id IN (' + ids.map(() => '?').join(',') + ')').bind(...ids).all()).results;
  return ids.map((id) => rows.find((r) => r.id === id)).filter(Boolean).map(deco);
});
pub('similar', async (c, id) => {
  const s = await settings(c.env); const l = await c.env.DB.prepare('SELECT cat, sub FROM listings WHERE id = ?').bind(String(id).slice(0, 30)).first(); if (!l) return [];
  const rows = (await c.env.DB.prepare('SELECT ' + LSEL + ' FROM listings l JOIN users u ON u.id = l.seller WHERE ' + PUBLIC(s) + ' AND l.id != ? AND (l.sub = ? OR l.cat = ?) ORDER BY (l.sub = ?) DESC, l.created DESC LIMIT 4').bind(String(id).slice(0, 30), l.sub, l.cat, l.sub).all()).results;
  return rows.map(deco);
});
pub('seller', async (c, id) => {
  const s = await settings(c.env); const u = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(String(id).slice(0, 30)).first(); if (!u || u.status === 'suspended') return null;
  const rows = (await c.env.DB.prepare('SELECT ' + LSEL + ' FROM listings l JOIN users u ON u.id = l.seller WHERE ' + PUBLIC(s) + ' AND l.seller = ? ORDER BY l.created DESC LIMIT 100').bind(u.id).all()).results;
  return { user: pubUser(u, false), listings: rows.map(deco) };
});
pub('track', async (c, id, type) => {
  id = String(id).slice(0, 30); if (!['view', 'wa', 'call'].includes(type)) return;
  const ok = await rlHit(c.env, 't:' + c.ip + ':' + id + ':' + type, type === 'view' ? 1 : 3, 3600); if (!ok) return;
  const col = type === 'view' ? 'views' : type === 'wa' ? 'wa_clicks' : 'calls', dc = type === 'view' ? 'v' : type === 'wa' ? 'w' : 'c';
  const r = await c.env.DB.prepare("UPDATE listings SET " + col + " = " + col + " + 1 WHERE id = ? AND status = 'live'").bind(id).run(); if (!r.meta.changes) return;
  await c.env.DB.prepare('INSERT INTO days (d, ' + dc + ') VALUES (?, 1) ON CONFLICT(d) DO UPDATE SET ' + dc + ' = ' + dc + ' + 1').bind(todayKey()).run();
});
pub('report', async (c, id, reason, details) => {
  if (!(await rlHit(c.env, 'rep:' + c.ip, 20, 3600))) throw ce('too_many', 429);
  if (!(await c.env.DB.prepare('SELECT 1 AS x FROM listings WHERE id = ?').bind(String(id).slice(0, 30)).first())) throw ce('nf', 404);
  const me = await c.user();
  await c.env.DB.prepare('INSERT INTO reports (id, listing, reason, details, created, by_user) VALUES (?, ?, ?, ?, ?, ?)').bind(newId('r'), String(id).slice(0, 30), clean(reason, 20), clean(details, 500), now(), me ? me.id : '').run(); return true;
});

/* ----- accounts ----- */
pub('me', async (c) => { const u = await c.user(); return u ? pubUser(u, true) : null; });
pub('register', async (c, d) => {
  d = d || {}; if (!(await rlHit(c.env, 'reg:' + c.ip, 10, 3600))) throw ce('too_many', 429);
  const phone = normPhone(d.phone), wa = normPhone(d.whatsapp || d.phone), first = clean(d.first, 40), second = clean(d.second, 40);
  if (!first || !second) throw ce('name'); if (!okPhone(phone) || !okPhone(wa)) throw ce('phone');
  const pw = String(d.password || ''); if (pw.length < 8 || pw.length > 100) throw ce('password');
  const dup = await c.env.DB.prepare('SELECT 1 AS x FROM users WHERE phone IN (?, ?) OR whatsapp IN (?, ?)').bind(phone, wa, phone, wa).first(); if (dup) throw ce('phone_taken', 409);
  const id = newId('u');
  await c.env.DB.prepare('INSERT INTO users (id, first, second, phone, whatsapp, pass, created) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, first, second, phone, wa, await hashPw(pw), now()).run();
  c.setUserSession(await makeSession(c.env, 'user', id, 30 * 86400)); return pubUser(await c.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first(), true);
});
pub('login', async (c, phone, password) => {
  const p = normPhone(phone), kip = 'lf:' + c.ip, kph = 'lf:' + p;
  if (await rlBlocked(c.env, kip, 30) || await rlBlocked(c.env, kph, 6)) throw ce('too_many', 429);
  const u = okPhone(p) ? await c.env.DB.prepare('SELECT * FROM users WHERE phone = ? OR whatsapp = ?').bind(p, p).first() : null;
  const good = await checkPw(String(password || '').slice(0, 100), u ? u.pass : DUMMY);
  if (!u || !good) { await rlFail(c.env, kip, 900); await rlFail(c.env, kph, 900); throw ce('bad_login', 401); }
  if (u.status === 'suspended') throw ce('suspended', 403);
  await rlClear(c.env, kph); c.setUserSession(await makeSession(c.env, 'user', u.id, 30 * 86400)); return pubUser(u, true);
});
pub('logout', async (c) => {
  const tok = cookieOf(c.req, UC); if (tok) await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(await sha256(tok)).run(); c.clearUserSession(); return true;
});
pub('resetWithToken', async (c, token, pw) => {
  if (!(await rlHit(c.env, 'rs:' + c.ip, 10, 3600))) throw ce('too_many', 429);
  pw = String(pw || ''); if (pw.length < 8 || pw.length > 100) throw ce('password');
  const h = await sha256(String(token || '').slice(0, 80)); const r = await c.env.DB.prepare('SELECT user_id FROM reset_tokens WHERE hash = ? AND expires > ?').bind(h, now()).first(); if (!r) throw ce('bad_token', 400);
  await c.env.DB.batch([c.env.DB.prepare('UPDATE users SET pass = ? WHERE id = ?').bind(await hashPw(pw), r.user_id), c.env.DB.prepare('DELETE FROM reset_tokens WHERE hash = ?').bind(h), c.env.DB.prepare("DELETE FROM sessions WHERE kind = 'user' AND who = ?").bind(r.user_id)]);
  return true;
});
pub('resetPassword', async () => { throw ce('forbidden', 403); });
pub('favIds', async (c) => {
  const u = await c.user(); if (!u) return { l: [], s: [] };
  const [a, b] = await c.env.DB.batch([c.env.DB.prepare('SELECT listing_id AS i FROM fav_l WHERE user_id = ?').bind(u.id), c.env.DB.prepare('SELECT seller_id AS i FROM fav_s WHERE user_id = ?').bind(u.id)]);
  return { l: a.results.map((x) => x.i), s: b.results.map((x) => x.i) };
});
pub('favs', async (c) => {
  const u = await c.user(); if (!u) return { listings: [], sellers: [] }; const s = await settings(c.env);
  const ls = (await c.env.DB.prepare('SELECT ' + LSEL + ' FROM fav_l f JOIN listings l ON l.id = f.listing_id JOIN users u ON u.id = l.seller WHERE f.user_id = ? AND ' + PUBLIC(s) + ' ORDER BY f.created DESC LIMIT 100').bind(u.id).all()).results;
  const ss = (await c.env.DB.prepare("SELECT u.* FROM fav_s f JOIN users u ON u.id = f.seller_id WHERE f.user_id = ? AND u.status != 'suspended' LIMIT 100").bind(u.id).all()).results;
  return { listings: ls.map(deco), sellers: ss.map((x) => pubUser(x, false)) };
});

usr('myLimits', async (c) => limitsFor(await settings(c.env), c.me));
usr('updateProfile', async (c, d) => {
  d = d || {}; const u = c.me; const o = {};
  if (d.first != null) o.first = clean(d.first, 40) || u.first; if (d.second != null) o.second = clean(d.second, 40) || u.second;
  if (d.bio != null) o.bio = clean(d.bio, 300); if (d.region != null) o.region = clean(d.region, 30); if (d.town != null) o.town = clean(d.town, 60);
  if (d.photo != null) { const m = String(d.photo).match(PHOTO_RE); if (d.photo !== '' && !(m && m[1] === u.id)) throw ce('photo'); o.photo = d.photo; }
  if (d.whatsapp != null) { const w = normPhone(d.whatsapp); if (!okPhone(w)) throw ce('phone'); if (w !== u.whatsapp) { const dup = await c.env.DB.prepare('SELECT 1 AS x FROM users WHERE id != ? AND (phone = ? OR whatsapp = ?)').bind(u.id, w, w).first(); if (dup) throw ce('phone_taken', 409); o.whatsapp = w; o.wa_verified = 0; } }
  const keys = Object.keys(o); if (keys.length) await c.env.DB.prepare('UPDATE users SET ' + keys.map((k) => k + ' = ?').join(', ') + ' WHERE id = ?').bind(...keys.map((k) => o[k]), u.id).run();
  return pubUser(await c.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(u.id).first(), true);
});
usr('requestVerification', async (c) => {
  const x = await c.env.DB.prepare("SELECT 1 AS x FROM verify WHERE user_id = ? AND status = 'pending'").bind(c.me.id).first();
  if (!x) await c.env.DB.prepare('INSERT INTO verify (id, user_id, created) VALUES (?, ?, ?)').bind(newId('v'), c.me.id, now()).run(); return true;
});
usr('verifyState', async (c) => ({ pending: !!(await c.env.DB.prepare("SELECT 1 AS x FROM verify WHERE user_id = ? AND status = 'pending'").bind(c.me.id).first()) }));

/* saved searches */
const SF = ['q', 'cat', 'sub', 'region', 'division', 'town', 'min', 'max', 'cond', 'nego', 'urgent', 'delivery'];
usr('saveSearch', async (c, f) => {
  const o = {}; SF.forEach((k) => { if (f && f[k]) o[k] = String(f[k]).slice(0, 80); }); if (!Object.keys(o).length) throw ce('nf');
  const n = (await c.env.DB.prepare('SELECT COUNT(*) AS n FROM searches WHERE user_id = ?').bind(c.me.id).first()).n;
  if (n >= 10) await c.env.DB.prepare('DELETE FROM searches WHERE id = (SELECT id FROM searches WHERE user_id = ? ORDER BY created ASC LIMIT 1)').bind(c.me.id).run();
  await c.env.DB.prepare('INSERT INTO searches (id, user_id, f, created, seen) VALUES (?, ?, ?, ?, ?)').bind(newId('z'), c.me.id, JSON.stringify(o), now(), now()).run(); return true;
});
usr('mySearches', async (c) => {
  const rows = (await c.env.DB.prepare('SELECT * FROM searches WHERE user_id = ? ORDER BY created').bind(c.me.id).all()).results; const out = [];
  for (const r of rows) { let f = {}; try { f = JSON.parse(r.f); } catch (e) { f = {}; } const res = await M.search.fn(c, Object.assign({}, f, { size: 48 })); out.push({ id: r.id, f, created: r.created, seen: r.seen, total: res.total, fresh: res.items.filter((l) => l.created > r.seen).length }); }
  return out;
});
usr('seenSearch', async (c, id) => { await c.env.DB.prepare('UPDATE searches SET seen = ? WHERE id = ? AND user_id = ?').bind(now(), String(id).slice(0, 30), c.me.id).run(); return true; });
usr('delSearch', async (c, id) => { await c.env.DB.prepare('DELETE FROM searches WHERE id = ? AND user_id = ?').bind(String(id).slice(0, 30), c.me.id).run(); return true; });

/* ----- seller: listings ----- */
usr('myListings', async (c) => (await c.env.DB.prepare('SELECT ' + LSEL + ' FROM listings l JOIN users u ON u.id = l.seller WHERE l.seller = ? ORDER BY l.created DESC LIMIT 300').bind(c.me.id).all()).results.map(deco));
usr('saveListing', async (c, d) => {
  d = d || {}; const me = c.me, s = await settings(c.env); let edit = null;
  if (d.id) { edit = await c.env.DB.prepare('SELECT * FROM listings WHERE id = ?').bind(String(d.id).slice(0, 30)).first(); if (!edit || edit.seller !== me.id) throw ce('auth', 403); }
  const title = clean(d.title, 90), desc = clean(d.desc, 1500), price = Math.round(Number(d.price)), qty = num(d.qty, 1, 100000, 1);
  if (title.length < 4) throw ce('title'); if (!(price >= 0) || isNaN(price) || price > 10000000000) throw ce('price'); if (!d.cat || String(d.cat).length > 30) throw ce('cat');
  if (!d.region || !d.division || !d.town) throw ce('place');
  const wa = normPhone(d.wa), call = normPhone(d.call); if (!okPhone(wa) || !okPhone(call)) throw ce('phone');
  const lim = limitsFor(s, me); const photos = Array.isArray(d.photos) ? d.photos : [];
  if (photos.length > lim.photos) throw ce('photos_limit');
  for (const ph of photos) { const m = String(ph).match(PHOTO_RE); if (!m || m[1] !== me.id) throw ce('photo'); }
  if (!edit) {
    const active = (await c.env.DB.prepare("SELECT COUNT(*) AS n FROM listings WHERE seller = ? AND status IN ('live','pending')").bind(me.id).first()).n;
    if (active >= lim.ads) throw ce('limit', 403);
  }
  const needsReview = s.requireReview && (!s.reviewNewOnly || !me.approved_before);
  const f = { title, desc, price, qty, cat: String(d.cat), sub: clean(d.sub, 30), region: clean(d.region, 30), division: clean(d.division, 60), town: clean(d.town, 60), wa, call, photos: JSON.stringify(photos), cond: ['new', 'used'].includes(d.cond) ? d.cond : '', brand: clean(d.brand, 40), nego: d.nego ? 1 : 0, urgent: d.urgent ? 1 : 0, delivery: d.delivery ? 1 : 0 };
  let id;
  if (edit) {
    id = edit.id; let status = edit.status; if (needsReview && status === 'live') status = 'pending'; if (status === 'rejected') status = 'pending';
    const ks = Object.keys(f); await c.env.DB.prepare('UPDATE listings SET ' + ks.map((k) => k + ' = ?').join(', ') + ', status = ? WHERE id = ?').bind(...ks.map((k) => f[k]), status, id).run();
  } else {
    id = newId('l'); const ks = Object.keys(f);
    await c.env.DB.prepare('INSERT INTO listings (id, seller, status, created, renewed, ' + ks.join(', ') + ') VALUES (?, ?, ?, ?, ?, ' + ks.map(() => '?').join(', ') + ')').bind(id, me.id, needsReview ? 'pending' : 'live', now(), now(), ...ks.map((k) => f[k])).run();
  }
  for (const ph of photos) await c.env.DB.prepare('UPDATE photos SET listing = ? WHERE key = ? AND owner = ?').bind(id, ph.slice(7), me.id).run();
  return deco(await c.env.DB.prepare('SELECT ' + LSEL + ' FROM listings l JOIN users u ON u.id = l.seller WHERE l.id = ?').bind(id).first());
});
const mine = async (c, id) => { const l = await c.env.DB.prepare('SELECT * FROM listings WHERE id = ?').bind(String(id).slice(0, 30)).first(); if (!l || l.seller !== c.me.id) throw ce('auth', 403); return l; };
const one = async (c, id) => deco(await c.env.DB.prepare('SELECT ' + LSEL + ' FROM listings l JOIN users u ON u.id = l.seller WHERE l.id = ?').bind(id).first());
usr('setQty', async (c, id, qty) => { const l = await mine(c, id); const q = num(qty, 0, 100000, l.qty); await c.env.DB.prepare("UPDATE listings SET qty = ?, status = CASE WHEN ? = 0 AND status = 'live' THEN 'sold' ELSE status END, sold_at = CASE WHEN ? = 0 AND status = 'live' THEN ? ELSE sold_at END WHERE id = ?").bind(q, q, q, now(), l.id).run(); return one(c, l.id); });
usr('markSold', async (c, id) => { const l = await mine(c, id); await c.env.DB.prepare("UPDATE listings SET status = 'sold', sold_at = ? WHERE id = ?").bind(now(), l.id).run(); return true; });
usr('renew', async (c, id) => { const l = await mine(c, id); if (['expired', 'live'].includes(l.status)) await c.env.DB.prepare("UPDATE listings SET status = 'live', renewed = ?, expired_at = 0 WHERE id = ?").bind(now(), l.id).run(); return one(c, l.id); });
async function removeListing(env, id) {
  const ph = (await env.DB.prepare('SELECT key FROM photos WHERE listing = ?').bind(id).all()).results;
  for (const p of ph) await env.PHOTOS.delete(p.key);
  await env.DB.batch([env.DB.prepare('DELETE FROM photos WHERE listing = ?').bind(id), env.DB.prepare('DELETE FROM fav_l WHERE listing_id = ?').bind(id), env.DB.prepare("UPDATE reports SET status = 'closed' WHERE listing = ?").bind(id), env.DB.prepare('DELETE FROM listings WHERE id = ?').bind(id)]);
}
usr('deleteListing', async (c, id) => { const l = await mine(c, id); await removeListing(c.env, l.id); return true; });
usr('toggleFav', async (c, kind, id) => {
  id = String(id).slice(0, 30); const t = kind === 'l' ? 'fav_l' : 'fav_s', col = kind === 'l' ? 'listing_id' : 'seller_id';
  const x = await c.env.DB.prepare('SELECT 1 AS x FROM ' + t + ' WHERE user_id = ? AND ' + col + ' = ?').bind(c.me.id, id).first();
  if (x) { await c.env.DB.prepare('DELETE FROM ' + t + ' WHERE user_id = ? AND ' + col + ' = ?').bind(c.me.id, id).run(); return false; }
  const n = (await c.env.DB.prepare('SELECT COUNT(*) AS n FROM ' + t + ' WHERE user_id = ?').bind(c.me.id).first()).n; if (n >= 300) throw ce('limit', 403);
  await c.env.DB.prepare('INSERT INTO ' + t + ' (user_id, ' + col + ', created) VALUES (?, ?, ?)').bind(c.me.id, id, now()).run(); return true;
});
usr('requestPlan', async (c, kind, listing) => {
  if (!['boost', 'sub', 'verified', 'banner'].includes(kind)) throw ce('nf');
  if (!(await rlHit(c.env, 'rq:' + c.me.id, 10, 3600))) throw ce('too_many', 429);
  await c.env.DB.prepare('INSERT INTO requests (id, user_id, kind, listing, created) VALUES (?, ?, ?, ?, ?)').bind(newId('q'), c.me.id, kind, String(listing || '').slice(0, 30), now()).run(); return true;
});

/* ============================================================== ADMIN */
pub('adminState', async (c) => {
  const st = await c.staff(); const owner = await c.env.DB.prepare("SELECT 1 AS x FROM staff WHERE role = 'owner'").first();
  return { setup: !owner && !!c.env.ADMIN_SETUP_TOKEN, in: !!st, name: st ? st.name : '', role: st ? st.role : '', perms: st ? JSON.parse(st.perms) : [] };
});
pub('adminSetup', async (c, token, name, phone, password) => {
  if (!(await rlHit(c.env, 'as:' + c.ip, 5, 3600))) throw ce('too_many', 429);
  if (!c.env.ADMIN_SETUP_TOKEN || !safeEq(String(token || ''), c.env.ADMIN_SETUP_TOKEN)) throw ce('bad_login', 401);
  if (await c.env.DB.prepare("SELECT 1 AS x FROM staff WHERE role = 'owner'").first()) throw ce('forbidden', 403);
  const p = normPhone(phone); if (!okPhone(p)) throw ce('phone'); const pw = String(password || ''); if (pw.length < 12 || pw.length > 100) throw ce('password');
  const secret = b32enc(crypto.getRandomValues(new Uint8Array(20))); const id = newId('s');
  await c.env.DB.prepare("INSERT INTO staff (id, name, phone, role, perms, pass, totp, created) VALUES (?, ?, ?, 'owner', '[\"all\"]', ?, ?, ?)").bind(id, clean(name, 60) || 'Owner', p, await hashPw(pw), secret, now()).run();
  await audit(c.env, id, 'owner_created', id, '');
  return { secret, uri: 'otpauth://totp/Market%20Square:' + p + '?secret=' + secret + '&issuer=Market%20Square' };
});
pub('adminLogin', async (c, phone, password, code) => {
  const p = normPhone(phone), kip = 'af:' + c.ip, kph = 'af:' + p;
  if (await rlBlocked(c.env, kip, 10) || await rlBlocked(c.env, kph, 5)) throw ce('too_many', 429);
  const st = okPhone(p) ? await c.env.DB.prepare('SELECT * FROM staff WHERE phone = ?').bind(p).first() : null;
  const good = await checkPw(String(password || '').slice(0, 100), st ? st.pass : DUMMY);
  const step = st && good && /^\d{6}$/.test(String(code)) ? await totpCheck(st.totp, String(code)) : 0;
  if (!st || !good || !step || step <= st.totp_last) { await rlFail(c.env, kip, 900); await rlFail(c.env, kph, 900); await audit(c.env, p || '?', 'admin_login_failed', '', c.ip); throw ce('bad_login', 401); }
  await c.env.DB.prepare('UPDATE staff SET totp_last = ? WHERE id = ?').bind(step, st.id).run(); await rlClear(c.env, kph);
  c.setAdminSession(await makeSession(c.env, 'admin', st.id, 8 * 3600)); await audit(c.env, st.id, 'admin_login', '', c.ip); return true;
});
pub('adminOut', async (c) => { const tok = cookieOf(c.req, AC); if (tok) await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(await sha256(tok)).run(); c.clearAdminSession(); return true; });

adm('stats', 'overview', async (c) => {
  const db = c.env.DB, s = await settings(c.env), t = now(), month = t - 30 * DAY, pubw = PUBLIC(s);
  const keys = []; for (let i = 13; i >= 0; i--) keys.push(todayKey(t - i * DAY));
  const [u, nu, lv, pe, tot, inc, incm, ro, vp, rq, dys, bc, top] = await db.batch([
    db.prepare('SELECT COUNT(*) AS n FROM users'), db.prepare('SELECT COUNT(*) AS n FROM users WHERE created > ?').bind(t - 7 * DAY),
    db.prepare('SELECT COUNT(*) AS n FROM listings l JOIN users u ON u.id = l.seller WHERE ' + pubw), db.prepare("SELECT COUNT(*) AS n FROM listings WHERE status = 'pending'"),
    db.prepare('SELECT COALESCE(SUM(views),0) AS v, COALESCE(SUM(wa_clicks),0) AS w, COALESCE(SUM(calls),0) AS c FROM listings'),
    db.prepare('SELECT COALESCE(SUM(amount),0) AS n FROM payments'), db.prepare('SELECT COALESCE(SUM(amount),0) AS n FROM payments WHERE paid > ?').bind(month),
    db.prepare("SELECT COUNT(*) AS n FROM reports WHERE status = 'open'"), db.prepare("SELECT COUNT(*) AS n FROM verify WHERE status = 'pending'"), db.prepare("SELECT COUNT(*) AS n FROM requests WHERE status = 'new'"),
    db.prepare('SELECT * FROM days WHERE d >= ?').bind(keys[0]),
    db.prepare('SELECT l.cat AS c, COUNT(*) AS n FROM listings l JOIN users u ON u.id = l.seller WHERE ' + pubw + ' GROUP BY l.cat ORDER BY n DESC'),
    db.prepare('SELECT id, title, views, wa_clicks AS wa, calls FROM listings WHERE views > 0 ORDER BY views DESC LIMIT 5')
  ]);
  const dm = {}; dys.results.forEach((r) => { dm[r.d] = r; }); const day = (k) => dm[k] || { v: 0, w: 0, c: 0 };
  const sum = (k, n) => keys.slice(-n).reduce((a, d) => a + day(d)[k], 0); const T = tot.results[0];
  return { users: u.results[0].n, newUsers7: nu.results[0].n, live: lv.results[0].n, pending: pe.results[0].n, views: T.v, wa: T.w, calls: T.c, conv: T.v ? Math.round((T.w + T.c) / T.v * 1000) / 10 : 0, income: inc.results[0].n, incomeMonth: incm.results[0].n, reportsOpen: ro.results[0].n, verifyPending: vp.results[0].n, requests: rq.results[0].n, series: keys.map((d) => ({ d, v: day(d).v, w: day(d).w, c: day(d).c })), sum7: { v: sum('v', 7), w: sum('w', 7), c: sum('c', 7) }, byCat: bc.results, top: top.results, updated: t };
});
adm('adminSellers', 'sellers', async (c) => (await c.env.DB.prepare("SELECT u.*, COUNT(l.id) AS nl, COALESCE(SUM(l.status = 'live'),0) AS nlive, COALESCE(SUM(l.views),0) AS v, COALESCE(SUM(l.wa_clicks),0) AS w, COALESCE(SUM(l.calls),0) AS cl FROM users u LEFT JOIN listings l ON l.seller = u.id GROUP BY u.id ORDER BY u.created DESC LIMIT 500").all()).results.map((r) => Object.assign(pubUser(r, true), { status: r.status, listings: r.nl, live: r.nlive, views: r.v, wa: r.w, calls: r.cl, subUntil: r.sub_until })));
adm('adminSetSeller', 'sellers', async (c, id, patch) => {
  patch = patch || {}; const o = {}; if (['active', 'suspended'].includes(patch.status)) o.status = patch.status; if (patch.waVerified !== undefined) o.wa_verified = patch.waVerified ? 1 : 0; if (patch.verifiedBadge !== undefined) o.verified_badge = patch.verifiedBadge ? 1 : 0;
  const ks = Object.keys(o); if (!ks.length) return true;
  const r = await c.env.DB.prepare('UPDATE users SET ' + ks.map((k) => k + ' = ?').join(', ') + ' WHERE id = ?').bind(...ks.map((k) => o[k]), String(id).slice(0, 30)).run(); if (!r.meta.changes) throw ce('nf', 404);
  if (o.status === 'suspended') await c.env.DB.prepare("DELETE FROM sessions WHERE kind = 'user' AND who = ?").bind(String(id).slice(0, 30)).run();
  await audit(c.env, c.st.id, 'seller_set', String(id), JSON.stringify(o)); return true;
});
adm('adminListings', 'listings', async (c, status) => (await c.env.DB.prepare('SELECT ' + LSEL + ' FROM listings l JOIN users u ON u.id = l.seller ' + (status ? 'WHERE l.status = ? ' : '') + 'ORDER BY l.created DESC LIMIT 300').bind(...(status ? [String(status).slice(0, 12)] : [])).all()).results.map(deco));
adm('adminModerate', 'listings', async (c, id, action, reason) => {
  id = String(id).slice(0, 30); const l = await c.env.DB.prepare('SELECT * FROM listings WHERE id = ?').bind(id).first(); if (!l) throw ce('nf', 404);
  if (action === 'approve') await c.env.DB.batch([c.env.DB.prepare("UPDATE listings SET status = 'live', renewed = ? WHERE id = ?").bind(now(), id), c.env.DB.prepare('UPDATE users SET approved_before = 1 WHERE id = ?').bind(l.seller)]);
  else if (action === 'reject') await c.env.DB.prepare("UPDATE listings SET status = 'rejected', reason = ? WHERE id = ?").bind(clean(reason, 200), id).run();
  else if (action === 'remove') await removeListing(c.env, id); else throw ce('nf');
  await audit(c.env, c.st.id, 'listing_' + action, id, clean(reason, 100)); return true;
});
M.adminReports = { auth: 'admin', perm: 'reports', fn: async (c) => {
  const rows = (await c.env.DB.prepare('SELECT * FROM reports ORDER BY created DESC LIMIT 300').all()).results; const out = [];
  for (const r of rows) { const l = await c.env.DB.prepare('SELECT ' + LSEL + ' FROM listings l JOIN users u ON u.id = l.seller WHERE l.id = ?').bind(r.listing).first(); out.push({ id: r.id, listing: r.listing, reason: r.reason, details: r.details, created: r.created, status: r.status, by: r.by_user, listingInfo: l ? deco(l) : null }); }
  return out;
} };
adm('adminCloseReport', 'reports', async (c, id) => { await c.env.DB.prepare("UPDATE reports SET status = 'closed' WHERE id = ?").bind(String(id).slice(0, 30)).run(); await audit(c.env, c.st.id, 'report_closed', String(id), ''); return true; });
adm('adminVerifyQueue', 'sellers', async (c) => (await c.env.DB.prepare("SELECT v.id AS vid, v.user_id, v.created AS vcreated, v.status AS vstatus, u.* FROM verify v JOIN users u ON u.id = v.user_id WHERE v.status = 'pending' ORDER BY v.created").all()).results.map((r) => ({ id: r.vid, user: r.user_id, created: r.vcreated, status: r.vstatus, userInfo: pubUser(r, true) })));
adm('adminVerifyDecide', 'sellers', async (c, id, ok) => {
  const v = await c.env.DB.prepare('SELECT * FROM verify WHERE id = ?').bind(String(id).slice(0, 30)).first(); if (!v) throw ce('nf', 404);
  await c.env.DB.batch([c.env.DB.prepare('UPDATE verify SET status = ? WHERE id = ?').bind(ok ? 'approved' : 'declined', v.id), ...(ok ? [c.env.DB.prepare('UPDATE users SET wa_verified = 1 WHERE id = ?').bind(v.user_id)] : [])]);
  await audit(c.env, c.st.id, ok ? 'wa_verified' : 'wa_declined', v.user_id, ''); return true;
});
adm('adminRequests', 'payments', async (c) => (await c.env.DB.prepare("SELECT q.id AS qid, q.user_id, q.kind, q.listing AS qlisting, q.created AS qcreated, q.status AS qstatus, u.* FROM requests q JOIN users u ON u.id = q.user_id WHERE q.status = 'new' ORDER BY q.created").all()).results.map((r) => ({ id: r.qid, user: r.user_id, kind: r.kind, listing: r.qlisting, created: r.qcreated, status: r.qstatus, userInfo: pubUser(r, true), listingInfo: null })));
adm('adminPayments', 'payments', async (c) => (await c.env.DB.prepare('SELECT p.*, u.id AS uid, u.first AS ufirst, u.second AS usecond, u.photo AS uphoto, u.bio AS ubio, u.region AS uregion, u.town AS utown, u.created AS ucreated, u.wa_verified AS uwa_verified, u.verified_badge AS uverified_badge, u.whatsapp AS uwhatsapp, u.phone AS uphone, u.sub_until AS usub_until FROM payments p LEFT JOIN users u ON u.id = p.user_id ORDER BY p.paid DESC LIMIT 300').all()).results.map((r) => ({ id: r.id, user: r.user_id, kind: r.kind, listing: r.listing, amount: r.amount, method: r.method, ref: r.ref, paid: r.paid, expires: r.expires, userInfo: r.uid ? pubUser(r, true) : null, listingInfo: null })));
adm('adminAddPayment', 'payments', async (c, d) => {
  d = d || {}; const u = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(String(d.user || '').slice(0, 30)).first(); if (!u) throw ce('nf', 404);
  if (!['boost', 'sub', 'verified', 'banner'].includes(d.kind)) throw ce('nf'); const amount = Math.round(Number(d.amount)); if (!(amount > 0) || amount > 100000000) throw ce('price');
  const days = d.kind === 'boost' ? num(d.days, 1, 90, 7) : d.kind === 'verified' ? 365 : 30; const paid = now(), expires = paid + days * DAY; const st = [];
  if (d.kind === 'boost') { const l = await c.env.DB.prepare('SELECT * FROM listings WHERE id = ? AND seller = ?').bind(String(d.listing || '').slice(0, 30), u.id).first(); if (!l) throw ce('nf', 404); st.push(c.env.DB.prepare('UPDATE listings SET boost_until = ? WHERE id = ?').bind(Math.max(l.boost_until || 0, paid) + days * DAY, l.id)); }
  if (d.kind === 'sub') st.push(c.env.DB.prepare('UPDATE users SET sub_until = ? WHERE id = ?').bind(Math.max(u.sub_until || 0, paid) + days * DAY, u.id));
  if (d.kind === 'verified') st.push(c.env.DB.prepare('UPDATE users SET verified_badge = 1 WHERE id = ?').bind(u.id));
  st.push(c.env.DB.prepare('INSERT INTO payments (id, user_id, kind, listing, amount, method, ref, paid, expires, by_staff) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(newId('p'), u.id, d.kind, String(d.listing || '').slice(0, 30), amount, d.method === 'Orange' ? 'Orange' : 'MTN', clean(d.ref, 30), paid, expires, c.st.id));
  st.push(c.env.DB.prepare("UPDATE requests SET status = 'done' WHERE user_id = ? AND kind = ? AND status = 'new'").bind(u.id, d.kind));
  await c.env.DB.batch(st); await audit(c.env, c.st.id, 'payment_added', u.id, d.kind + ' ' + amount); return true;
});
adm('adminSaveSettings', 'owner', async (c, patch) => {
  const cur = await settings(c.env, true), o = cleanSettings(patch || {}, cur); const v = Object.assign({}, cur, o, { prices: Object.assign({}, cur.prices, o.prices || {}) });
  await c.env.DB.prepare("INSERT INTO settings (k, v) VALUES ('main', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(JSON.stringify(v)).run(); sCache = { t: 0, v: null };
  await audit(c.env, c.st.id, 'settings_saved', '', Object.keys(o).join(',')); return v;
});
adm('adminStaff', 'owner', async (c) => (await c.env.DB.prepare('SELECT id, name, phone, role, perms FROM staff ORDER BY created').all()).results.map((r) => ({ id: r.id, name: r.name, phone: r.phone, role: r.role, perms: JSON.parse(r.perms) })));
adm('adminAddStaff', 'owner', async (c, d) => {
  d = d || {}; const p = normPhone(d.phone); if (!okPhone(p)) throw ce('phone'); const pw = String(d.password || ''); if (pw.length < 12) throw ce('password');
  const perms = (Array.isArray(d.perms) ? d.perms : []).filter((x) => ['overview', 'listings', 'sellers', 'reports', 'payments'].includes(x));
  if (await c.env.DB.prepare('SELECT 1 AS x FROM staff WHERE phone = ?').bind(p).first()) throw ce('phone_taken', 409);
  const secret = b32enc(crypto.getRandomValues(new Uint8Array(20)));
  await c.env.DB.prepare("INSERT INTO staff (id, name, phone, role, perms, pass, totp, created) VALUES (?, ?, ?, 'helper', ?, ?, ?, ?)").bind(newId('s'), clean(d.name, 60), p, JSON.stringify(perms), await hashPw(pw), secret, now()).run();
  await audit(c.env, c.st.id, 'staff_added', p, perms.join(',')); return { secret, uri: 'otpauth://totp/Market%20Square:' + p + '?secret=' + secret + '&issuer=Market%20Square' };
});
adm('adminRemoveStaff', 'owner', async (c, id) => { await c.env.DB.batch([c.env.DB.prepare("DELETE FROM sessions WHERE kind = 'admin' AND who = ?").bind(String(id).slice(0, 30)), c.env.DB.prepare("DELETE FROM staff WHERE id = ? AND role != 'owner'").bind(String(id).slice(0, 30))]); await audit(c.env, c.st.id, 'staff_removed', String(id), ''); return true; });
adm('adminResetLink', 'sellers', async (c, id) => {
  const u = await c.env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(String(id).slice(0, 30)).first(); if (!u) throw ce('nf', 404);
  const token = rand(32); await c.env.DB.prepare('INSERT INTO reset_tokens (hash, user_id, expires) VALUES (?, ?, ?)').bind(await sha256(token), u.id, now() + 3600000).run();
  await audit(c.env, c.st.id, 'reset_link', u.id, ''); return { url: c.origin + '/#/reset?token=' + token, minutes: 60 };
});
adm('adminAudit', 'owner', async (c) => (await c.env.DB.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 200').all()).results);
for (const n of ['adminLoadSample', 'adminReset']) pub(n, async () => { throw ce('forbidden', 403); });

/* ================================================================ ROUTER */
const SEC = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' };
const reply = (obj, status, extra) => { const h = new Headers(SEC); (extra || []).forEach((x) => h.append('set-cookie', x)); return new Response(JSON.stringify(obj), { status: status || 200, headers: h }); };

function context(env, req, url) {
  const cookies = []; const ip = req.headers.get('cf-connecting-ip') || 'x'; let _u, _s;
  const ctx = {
    env, req, ip, origin: url.origin, me: null, st: null,
    async user() { if (_u === undefined) { const id = await sessionWho(env, req, 'user', UC); _u = id ? await env.DB.prepare("SELECT * FROM users WHERE id = ? AND status = 'active'").bind(id).first() : null; } return _u; },
    async staff() { if (_s === undefined) { const id = await sessionWho(env, req, 'admin', AC); _s = id ? await env.DB.prepare('SELECT * FROM staff WHERE id = ?').bind(id).first() : null; } return _s; },
    setUserSession(tok) { cookies.push(setCookie(UC, tok, 30 * 86400)); }, clearUserSession() { cookies.push(setCookie(UC, '', 0)); },
    setAdminSession(tok) { cookies.push(setCookie(AC, tok, 8 * 3600)); }, clearAdminSession() { cookies.push(setCookie(AC, '', 0)); }, cookies
  };
  return ctx;
}
const sameOrigin = (req, url) => { const o = req.headers.get('origin'); if (o && o !== url.origin) return false; return req.headers.get('x-ms') === '1' && req.headers.get('sec-fetch-site') !== 'cross-site'; };

async function api(req, env, url) {
  if (req.method !== 'POST') return reply({ ok: false, error: 'method' }, 405);
  if (!sameOrigin(req, url)) return reply({ ok: false, error: 'forbidden' }, 403);
  const name = url.pathname.slice(5); const def = Object.prototype.hasOwnProperty.call(M, name) ? M[name] : null; if (!def) return reply({ ok: false, error: 'nf' }, 404);
  if (!(req.headers.get('content-type') || '').startsWith('application/json')) return reply({ ok: false, error: 'type' }, 415);
  const raw = await req.text(); if (raw.length > 30000) return reply({ ok: false, error: 'big' }, 413);
  let args = []; try { const b = JSON.parse(raw || '{}'); args = Array.isArray(b.args) ? b.args.slice(0, 6) : []; } catch (e) { return reply({ ok: false, error: 'json' }, 400); }
  const c = context(env, req, url);
  try {
    if (def.auth === 'user') { c.me = await c.user(); if (!c.me) throw ce('auth', 401); }
    if (def.auth === 'admin') { c.st = await c.staff(); if (!c.st) throw ce('auth', 401); const perms = JSON.parse(c.st.perms); if (c.st.role !== 'owner' && (def.perm === 'owner' || !(perms.includes('all') || perms.includes(def.perm) || def.perm === 'overview'))) throw ce('forbidden', 403); }
    const data = await def.fn(c, ...args); return reply({ ok: true, data }, 200, c.cookies);
  } catch (e) {
    if (e && e.code) return reply({ ok: false, error: e.code }, e.status || 400, c.cookies);
    console.error('api error', name, e && e.message); return reply({ ok: false, error: 'server' }, 500);
  }
}

/* ---------------------------------------------------------------- photos */
async function uploadPhoto(req, env, url) {
  if (req.method !== 'POST' || !sameOrigin(req, url)) return reply({ ok: false, error: 'forbidden' }, 403);
  const c = context(env, req, url); const me = await c.user(); if (!me) return reply({ ok: false, error: 'auth' }, 401);
  if (!(await rlHit(env, 'ph:' + me.id, 60, 3600))) return reply({ ok: false, error: 'too_many' }, 429);
  const pending = (await env.DB.prepare("SELECT COUNT(*) AS n FROM photos WHERE owner = ? AND listing = ''").bind(me.id).first()).n; if (pending >= 40) return reply({ ok: false, error: 'too_many' }, 429);
  const len = Number(req.headers.get('content-length') || 0); if (len > 600000) return reply({ ok: false, error: 'big' }, 413);
  const buf = new Uint8Array(await req.arrayBuffer()); if (buf.length < 100 || buf.length > 600000) return reply({ ok: false, error: 'big' }, 413);
  let ext = '', type = '';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) { ext = 'jpg'; type = 'image/jpeg'; }
  else if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) { ext = 'png'; type = 'image/png'; }
  else if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 && buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50) { ext = 'webp'; type = 'image/webp'; }
  else return reply({ ok: false, error: 'photo' }, 415);
  const key = 'p/' + me.id + '/' + rand(20) + '.' + ext;
  await env.PHOTOS.put(key, buf, { httpMetadata: { contentType: type } });
  await env.DB.prepare('INSERT INTO photos (key, owner, created, bytes) VALUES (?, ?, ?, ?)').bind(key, me.id, now(), buf.length).run();
  return reply({ ok: true, data: { url: '/photo/' + key } });
}
async function servePhoto(req, env, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
  const key = url.pathname.slice(7); if (!PHOTO_RE.test('/photo/' + key)) return new Response('Not found', { status: 404 });
  const o = await env.PHOTOS.get(key); if (!o) return new Response('Not found', { status: 404 });
  const h = new Headers({ 'content-type': o.httpMetadata && o.httpMetadata.contentType || 'application/octet-stream', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'", 'cross-origin-resource-policy': 'same-origin', etag: o.httpEtag });
  return new Response(req.method === 'HEAD' ? null : o.body, { headers: h });
}

/* ------------------------------------------------------------------ cron */
async function daily(env) {
  const s = await settings(env, true), t = now();
  await env.DB.prepare("UPDATE listings SET status = 'expired', expired_at = renewed + ? WHERE status = 'live' AND renewed < ?").bind(s.expiryDays * DAY, t - s.expiryDays * DAY).run();
  await env.DB.prepare('UPDATE listings SET boost_until = 0 WHERE boost_until > 0 AND boost_until < ?').bind(t).run();
  const gone = (await env.DB.prepare("SELECT id FROM listings WHERE (status = 'sold' AND sold_at < ?) OR (status = 'expired' AND expired_at < ?) LIMIT 200").bind(t - s.deleteAfterDays * DAY, t - s.deleteAfterDays * DAY).all()).results;
  for (const g of gone) await removeListing(env, g.id);
  const orphans = (await env.DB.prepare("SELECT key FROM photos WHERE listing = '' AND created < ? LIMIT 200").bind(t - 2 * DAY).all()).results;
  for (const o of orphans) { await env.PHOTOS.delete(o.key); await env.DB.prepare('DELETE FROM photos WHERE key = ?').bind(o.key).run(); }
  await env.DB.batch([env.DB.prepare('DELETE FROM sessions WHERE expires < ?').bind(t), env.DB.prepare('DELETE FROM rl WHERE reset < ?').bind(t), env.DB.prepare('DELETE FROM reset_tokens WHERE expires < ?').bind(t), env.DB.prepare('DELETE FROM audit WHERE t < ?').bind(t - 365 * DAY)]);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      if (url.pathname === '/api/photo') return await uploadPhoto(req, env, url);
      if (url.pathname.startsWith('/api/')) return await api(req, env, url);
      if (url.pathname.startsWith('/photo/')) return await servePhoto(req, env, url);
    } catch (e) { console.error('fatal', e && e.message); return reply({ ok: false, error: 'server' }, 500); }
    return env.ASSETS.fetch(req);
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(daily(env)); }
};
