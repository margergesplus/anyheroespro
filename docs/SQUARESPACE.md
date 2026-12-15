# Publishing the website on margergesplus.com (Squarespace)

The domain and DNS stay at Squarespace. Google Workspace mail (MX) is untouched.

## One-time setup (Squarespace editor)

> Requires the **Core** plan or higher — JavaScript in Code Blocks and Code Injection are disabled on **Basic**.

1. **Pages → +** → *Blank page*, title `anyheroespro`, URL slug `/anyheroespro` (or set it as the **Homepage**).
2. Page ⚙ **Settings → Advanced → Page Header Code Injection** → paste `squarespace/header-injection.html`.
3. Edit the page → add a section → **+ Block → Code**. Set mode to **HTML**, untick *Display source*, paste `squarespace/code-block.html`. Stretch the block to full width.
4. **Settings → Business information**: email `anyheroespro@margergesplus.com`.
5. **Settings → Domains → margergesplus.com**: make it the primary domain, SSL = *Secure (HTTPS)*.
6. Optional: **Settings → Advanced → Code Injection (Footer)** — nothing required.

## Updating

Edit `website/` → `node scripts/build-squarespace.mjs` → commit & push. The Code Block loads CSS/JS/images
from `cdn.jsdelivr.net/gh/margergesplus/anyheroespro@main`, so pushes go live automatically (jsDelivr caches `@main` ≈12 h;
for an instant update tag a release and run `node scripts/build-squarespace.mjs --ref v1.0.1`, then re-paste the block once).
Re-paste `code-block.html` only when the page **HTML** structure changes.

## Contact form

On Squarespace the form opens the visitor's mail app addressed to `anyheroespro@margergesplus.com`.
To receive messages server-side instead, deploy `server/` (Cloud Run / any Node host) with `SMTP_USER`/`SMTP_PASS`
(a Workspace App Password) and set `<meta name="api-base" content="https://your-api">` in the block.

## Google Workspace checklist for anyheroespro@margergesplus.com

- Verify the domain WHOIS email Squarespace sent (14-day deadline shown in Admin).
- Admin → Users → your user → **Alternate emails** → add `anyheroespro` (free alias), or create a dedicated user.
- Squarespace DNS already holds Google MX when Workspace was bought through Squarespace; confirm in **Domains → DNS → Google Workspace preset**.
- Add SPF/DKIM/DMARC: Admin → Apps → Gmail → **Authenticate email** → generate DKIM, add the TXT record in Squarespace DNS.
