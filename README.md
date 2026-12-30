# Market Square - frontend demo

Cameroon marketplace. Static HTML/CSS/JS. This is the FRONTEND ONLY: it runs in demo mode with sample data saved in the browser (localStorage). The real database (Supabase), phone-number login, WhatsApp verification and admin 2-step login come in the next step.

## Run
Open `index.html` (or serve the folder, e.g. `python3 -m http.server`). Admin: `admin.html`.

## Demo logins
- Seller: phone `670000001`, password `demo123` (demo sellers 670000001-670000006). Contact buttons on demo sellers are disabled so no real number is called.
- Admin: open `admin.html`, type any 6 digits.
- Admin > "Load sample data" fills the site with fake data for testing; "Erase everything" empties it again. A fresh site starts EMPTY.

## New in this version
- Starts EMPTY. No fake users/ads. Admin numbers come only from real activity and refresh by themselves every 5 seconds.
- Visitors can switch purple / green-yellow-red with the palette button (remembered).
- Condition, negotiable, urgent, delivery, brand; filters for them; quick WhatsApp questions; share on WhatsApp; saved searches; recently viewed; seller stats; data saver; installable app (manifest + service worker); Animals & Pets category.
- IMPORTANT: this demo keeps data in each browser (localStorage), so numbers are per-browser. Shared real analytics across all visitors arrive with the Supabase backend.

## Colours
Edit `js/config.js`: `theme: "purple"` (portfolio look) or `theme: "flag"` (green/yellow/red from the logo). Or try `?theme=flag` on the address.

## Notes
- English/French: all text is in `js/i18n.js`. The French is a draft: have a French speaker check it.
- Terms and Privacy are drafts: have a lawyer check them.
- Photos in `images/products` and `images/people` are stock demo images. Replace them.
- Owner phone/WhatsApp/Mobile Money number `673140285` is set in `js/api.js` defaults and in Admin > Prices & rules.

## SECURITY NOTES (read before going live)
- This is a DEMO frontend. `admin.html` accepts any 6 digits, so it must NOT be published as is. The real admin needs server login + a second step (comes with the Supabase step). Until then, do not upload `admin.html` to a public site.
- All data is kept in the visitor's browser (localStorage): no real accounts, no shared analytics yet.
- Demo passwords are salted-hashed in the browser; the real server will hash them properly.
- Every piece of user text is escaped before display, the site runs under a strict Content-Security-Policy (`_headers`), no inline scripts, photos are checked before use.
- Rate limits, report-spam limits, photo checks and WhatsApp verification need the server (next step).
- The Terms and Privacy pages are drafts: have a lawyer check them. The French text needs a French speaker.

## Phones and tablets
Tested on iPhone SE/13/14 Pro Max, Pixel 7, Galaxy S9+, Galaxy Tab, iPad Mini, portrait and landscape: no sideways scrolling, tap targets 40px or bigger, 16px inputs (iOS does not zoom), notch/home-bar safe areas, bottom tab bar, sticky WhatsApp/Call bar on ad pages, location and dialogs open as bottom sheets, installable (Add to Home Screen).
Logo files: `images/logo.webp` (full), `images/logo-icon.webp` (header badge), `images/icon-*.png` (app icons).

## Penetration-test notes (Dec 2026)
- No keys or secrets in the front end (only public settings in js/config.js).
- Admin link removed from the footer; admin.html is noindex, no-store, and the demo admin is disabled on public hosts.
- Real backend must enforce: ownership checks on every ad/profile id, server-side prices, private photo bucket, admin routes locked server-side with a second step, rate limits.

## Backend (v16)
Cloudflare Worker (`worker/index.js`) + D1 + R2. Passwords PBKDF2, random server sessions in HttpOnly cookies, CSRF header+Origin check, admin = password + authenticator code, rate limits, audit log, private photo storage with type checks. See DEPLOY.md.
