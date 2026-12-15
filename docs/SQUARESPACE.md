# margergesplus.com — domain, Squarespace website and Workspace email

## Recommendation: keep the domain at Squarespace (no transfer)

| Option | Verdict |
|---|---|
| **Keep at Squarespace** (registrar + DNS + website) | ✅ Recommended. Website, Workspace MX and SSL are already wired; zero downtime. |
| Transfer to another registrar | ❌ ICANN blocks transfers for **60 days** after registration; it also breaks the Squarespace site and Workspace mail setup until redone. |
| Move DNS only (nameservers → Cloudflare) | Optional later, only if you need DNS-as-code. Squarespace's own site records would have to be recreated there. |

> Squarespace has **no public API/CLI for domains or DNS**. Everything below is done once in the Squarespace dashboard; after that the website updates automatically from GitHub on every `git push`.

---

## 1 · Verify the domain (deadline shown in Google Admin)

1. Open the email from Squarespace titled **"Verify your …"** (WHOIS / ICANN contact verification) → click **Verify**.
2. Google Admin → **Domains → Manage domains** → `margergesplus.com` → **Verify** (Squarespace adds the TXT record automatically when Workspace was bought through Squarespace).

## 2 · Mailbox `anyheroespro@margergesplus.com`

Google Admin → **Directory → Users** → your user → **User information → Alternate email addresses (email aliases)** → add `anyheroespro` → Save. (Free; no extra licence.)

Email authentication (Admin → **Apps → Google Workspace → Gmail → Authenticate email** → *Generate new record*), then in Squarespace **Domains → margergesplus.com → DNS → Custom records → Add**:

| Host | Type | Value |
|---|---|---|
| `google._domainkey` | TXT | *(the DKIM value Google shows)* |
| `@` | TXT | `v=spf1 include:_spf.google.com ~all` |
| `_dmarc` | TXT | `v=DMARC1; p=none; rua=mailto:anyheroespro@margergesplus.com` |

Then click **Start authentication** in Google Admin.

## 3 · Website on margergesplus.com

Requires the **Core** plan or higher (Basic disables JavaScript in Code Blocks).

1. Squarespace → **Website → Pages → +** → *Blank page* → title **anyheroespro** → ⚙ → **Set as homepage** (or slug `/anyheroespro`).
2. Same ⚙ → **Advanced → Page Header Code Injection** → paste the whole of [`squarespace/header-injection.html`](../squarespace/header-injection.html).
3. **Edit** page → **Add section → Blank** → **+ → Code** block → mode **HTML**, untick *Display source* → paste the whole of [`squarespace/code-block.html`](../squarespace/code-block.html) → stretch to full width → **Save**.
4. **Domains → margergesplus.com** → *Primary domain* ✓, SSL *Secure* ✓.

Copy the two files straight to the clipboard from a terminal:

```powershell
# Windows PowerShell, inside the repo folder
Get-Content squarespace\header-injection.html -Raw | Set-Clipboard   # paste into Page Header Code Injection
Get-Content squarespace\code-block.html       -Raw | Set-Clipboard   # paste into the Code block
```

## 4 · Updating the live site

```powershell
# edit website/… then:
node scripts/build-squarespace.mjs
git add -A; git commit -m "site: update"; git push
```

The code block loads CSS/JS/images from `cdn.jsdelivr.net/gh/margergesplus/anyheroespro@main`, so pushes go live automatically
(jsDelivr refreshes `@main` within ~12 h; force it instantly with
`Invoke-WebRequest https://purge.jsdelivr.net/gh/margergesplus/anyheroespro@main/squarespace/ahp.css`).
Re-paste `code-block.html` only when the page **structure** changes.

A free mirror is always live at https://margergesplus.github.io/anyheroespro/ (GitHub Pages).

## 5 · Contact form

On Squarespace the form opens the visitor's mail app addressed to `anyheroespro@margergesplus.com`.
To receive messages server-side instead, deploy `server/` (any Node host) with `SMTP_USER` / `SMTP_PASS`
(a Workspace App Password) and set `<meta name="api-base" content="https://your-api">` in the block.

## 6 · Check everything from the terminal

```powershell
Resolve-DnsName margergesplus.com -Type NS        # nsc1–4.squarespacedns.com
Resolve-DnsName margergesplus.com -Type MX        # Google (smtp.google.com or aspmx.l.google.com)
Resolve-DnsName margergesplus.com -Type TXT       # SPF + google-site-verification
Resolve-DnsName google._domainkey.margergesplus.com -Type TXT   # DKIM
(Invoke-WebRequest https://margergesplus.com -UseBasicParsing).Content -match 'anyheroespro'
```
