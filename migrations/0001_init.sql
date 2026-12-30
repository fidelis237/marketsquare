-- Market Square database (Cloudflare D1 / SQLite)
CREATE TABLE users (
  id TEXT PRIMARY KEY, first TEXT NOT NULL, second TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE, whatsapp TEXT NOT NULL, pass TEXT NOT NULL,
  photo TEXT NOT NULL DEFAULT '', bio TEXT NOT NULL DEFAULT '', region TEXT NOT NULL DEFAULT '', town TEXT NOT NULL DEFAULT '',
  created INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'active',
  wa_verified INTEGER NOT NULL DEFAULT 0, verified_badge INTEGER NOT NULL DEFAULT 0,
  sub_until INTEGER NOT NULL DEFAULT 0, approved_before INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX users_wa ON users(whatsapp);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,            -- SHA-256 of the cookie token (the token itself is never stored)
  kind TEXT NOT NULL,             -- 'user' or 'admin'
  who TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX sessions_exp ON sessions(expires);

CREATE TABLE listings (
  id TEXT PRIMARY KEY, seller TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL, desc TEXT NOT NULL, price INTEGER NOT NULL, qty INTEGER NOT NULL DEFAULT 1,
  cat TEXT NOT NULL, sub TEXT NOT NULL DEFAULT '', region TEXT NOT NULL, division TEXT NOT NULL, town TEXT NOT NULL,
  wa TEXT NOT NULL, call TEXT NOT NULL, photos TEXT NOT NULL DEFAULT '[]',
  cond TEXT NOT NULL DEFAULT '', brand TEXT NOT NULL DEFAULT '', nego INTEGER NOT NULL DEFAULT 0, urgent INTEGER NOT NULL DEFAULT 0, delivery INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL, created INTEGER NOT NULL, renewed INTEGER NOT NULL, boost_until INTEGER NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0, wa_clicks INTEGER NOT NULL DEFAULT 0, calls INTEGER NOT NULL DEFAULT 0,
  reason TEXT NOT NULL DEFAULT '', sold_at INTEGER NOT NULL DEFAULT 0, expired_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX listings_status_created ON listings(status, created DESC);
CREATE INDEX listings_cat ON listings(cat, status);
CREATE INDEX listings_loc ON listings(region, division, town);
CREATE INDEX listings_seller ON listings(seller);

CREATE TABLE fav_l (user_id TEXT NOT NULL, listing_id TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (user_id, listing_id));
CREATE TABLE fav_s (user_id TEXT NOT NULL, seller_id TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (user_id, seller_id));
CREATE TABLE searches (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, f TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL);
CREATE INDEX searches_user ON searches(user_id);
CREATE TABLE reports (id TEXT PRIMARY KEY, listing TEXT NOT NULL, reason TEXT NOT NULL, details TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open', by_user TEXT NOT NULL DEFAULT '');
CREATE TABLE verify (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, created INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending');
CREATE TABLE requests (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, listing TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'new');
CREATE TABLE payments (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, listing TEXT NOT NULL DEFAULT '', amount INTEGER NOT NULL, method TEXT NOT NULL, ref TEXT NOT NULL DEFAULT '', paid INTEGER NOT NULL, expires INTEGER NOT NULL, by_staff TEXT NOT NULL DEFAULT '');
CREATE TABLE settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE staff (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE, role TEXT NOT NULL, perms TEXT NOT NULL DEFAULT '[]',
  pass TEXT NOT NULL, totp TEXT NOT NULL, totp_last INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL
);
CREATE TABLE days (d TEXT PRIMARY KEY, v INTEGER NOT NULL DEFAULT 0, w INTEGER NOT NULL DEFAULT 0, c INTEGER NOT NULL DEFAULT 0);
CREATE TABLE photos (key TEXT PRIMARY KEY, owner TEXT NOT NULL, created INTEGER NOT NULL, listing TEXT NOT NULL DEFAULT '', bytes INTEGER NOT NULL);
CREATE INDEX photos_owner ON photos(owner, created);
CREATE TABLE rl (k TEXT PRIMARY KEY, n INTEGER NOT NULL, reset INTEGER NOT NULL);
CREATE TABLE reset_tokens (hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE audit (id INTEGER PRIMARY KEY AUTOINCREMENT, t INTEGER NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL DEFAULT '', detail TEXT NOT NULL DEFAULT '');
