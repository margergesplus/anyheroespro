# Contributing to anyheroespro

1. Fork, branch from `main` (`feat/…`, `fix/…`).
2. Never commit keys. `plugin/keys/` is ignored; CI runs gitleaks.
3. Website changes: edit `website/`, then run `node scripts/build-squarespace.mjs` and commit the regenerated `squarespace/`.
4. Back end: `cd server && npm install && npm test`.
5. Plugin: keep user-facing names as **anyheroespro**; `node scripts/check-branding.mjs` must pass.
6. Open a PR describing what changed and how you tested it in Premiere Pro.

Questions: anyheroespro@margergesplus.com
