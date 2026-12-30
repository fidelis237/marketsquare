# Market Square - go live on Cloudflare (website + backend)

You do these steps yourself on your own computer. **Never paste a password, token or secret into a chat, GitHub or any file.** Secrets are typed only into the terminal prompt shown below.

## One-time setup (about 15 minutes)

1. Install Node.js (nodejs.org, the LTS version). Open a terminal in this project folder and run `npm install`.
2. `npx wrangler login`  (a browser window opens; approve it).
3. Create the database: `npx wrangler d1 create marketsquare-db`
   It prints a `database_id`. Open `wrangler.jsonc` and replace `PASTE-YOUR-DATABASE-ID-HERE` with it. (The id is not a secret.)
4. Create the tables: `npx wrangler d1 migrations apply marketsquare-db --remote`
5. Create the private photo bucket: `npx wrangler r2 bucket create marketsquare-photos`  (leave it private - photos are served only through the site).
6. Set the one-time admin setup token. Run `npx wrangler secret put ADMIN_SETUP_TOKEN`, then TYPE a long random phrase at the prompt (20+ characters). Remember it for step 8.
   (If the first deploy is not done yet, run `npx wrangler deploy` once first, then this command.)
7. Commit `wrangler.jsonc` (with the real database_id) to GitHub `main`. Cloudflare rebuilds by itself. Confirm the file is named exactly `.assetsignore` (no dot at the end).
8. Open `https://YOUR-SITE/admin.html`. You will see **First-time setup**: enter the setup token, your name, your phone and a password of 12+ characters. The next screen shows your **security key**: add it to an authenticator app (Google/Microsoft Authenticator or Aegis) and keep a backup. Then log in with phone + password + 6-digit code.
9. After the owner exists, remove the token: `npx wrangler secret delete ADMIN_SETUP_TOKEN`. (Setup stays closed anyway once an owner exists.)

## Everyday
- Change prices, free/Premium limits, banned items, staff: Admin > Prices & rules / Staff. Free-plan limits and the "go Premium" message are enforced automatically by the server.
- Seller forgot password: Admin > Sellers > Reset link, send it on WhatsApp (works once, 60 minutes).
- Every commit to `main` redeploys automatically. Nothing to click.
- Daily clean-up (expire/delete old ads and orphan photos) runs by itself at 03:00 UTC.

## Local testing
`npm run db:local` then `npm run dev` (needs a `.dev.vars` file with `ADMIN_SETUP_TOKEN=anything-for-testing`; this file is git-ignored). To use the old browser-only demo, set `mode: "demo"` in `js/config.js`.

## Limits to know (free Cloudflare plan)
D1 free plan allows about 100,000 database writes per day. Each ad view costs a few writes, so a very busy day can hit it; the Workers Paid plan (about $5/month) removes this worry and is recommended once real traffic arrives.

## Before you announce the site
- Have a lawyer review the Terms/Privacy drafts; have a French speaker review the French text.
- Run a fresh security test against the live address.
- Payments are still confirmed by you manually (Mobile Money). Automatic confirmation needs a payment provider contract.
