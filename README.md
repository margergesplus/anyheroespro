<p align="center">
  <img src="website/assets/img/anyheroes-192.png" width="96" alt="anyheroespro logo">
</p>

<h1 align="center">anyheroespro</h1>
<p align="center"><b>AI montage, transcription & Arabic/English captions for Adobe Premiere Pro.</b><br>
A production of <b>MarGerges Plus</b> · <a href="https://margergesplus.com">margergesplus.com</a> · <a href="mailto:anyheroespro@margergesplus.com">anyheroespro@margergesplus.com</a></p>

<p align="center">
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-4472d9"></a>
  <img alt="Premiere Pro" src="https://img.shields.io/badge/Premiere%20Pro-2019%E2%80%932026-1d49c6">
  <img alt="CEP" src="https://img.shields.io/badge/CEP-9%2B-524fa6">
  <img alt="BYOK" src="https://img.shields.io/badge/keys-bring%20your%20own-b08d6a">
</p>

---

## Five engines, one panel

| Tab | What it does |
|---|---|
| **Super anyheroespro** | Autonomous montage director — classifies the video, removes interviewer / crew talk / rehearsals / retakes, cuts on silence valleys, alternating zoom, captions. |
| **anyheroespro Master 1** | Precision dialogue editor — raw-audio silence map, zero-crossing cuts, 80–120 ms handles. |
| **anyheroespro Master 2** | Story editor — topic-axis coverage, take stitching, strict full-video sanity gate. |
| **Super Intelligence (SI)** | Transcription with diarization, word timing and audio events (ElevenLabs Scribe v2, Deepgram Nova-3 fallback, Gemini/Vertex reasoning). |
| **Add Captions** | Word-by-word animated captions rebuilt from the words that survive the cut, with BiDi isolation for mixed Arabic/English. |

The behaviour is governed by two written documents shipped in [`docs/`](docs/): the **Editing Doctrine** (8 golden rules + post-build gates) and the **Master Caption Ruleset**.

## Keys — you add them, nothing is bundled

anyheroespro ships with **zero** credentials. Add yours either way; both activate instantly, no restart:

1. **Folder** — drop files into `plugin/keys/`:
   - `keys.txt` with `KEY=value` lines (see `keys.example.txt`)
   - a Vertex AI service-account `.json`
2. **Text** — panel ⚙ **Settings → Keys**, paste, **Save**.

`plugin/keys/` is git-ignored and CI fails if a key file is ever committed.

## Install

```powershell
# Windows
git clone https://github.com/margergesplus/anyheroespro
cd anyheroespro
powershell -ExecutionPolicy Bypass -File scripts\install.ps1
```

```bash
# macOS
git clone https://github.com/margergesplus/anyheroespro && cd anyheroespro && bash scripts/install.sh
```

Then open Premiere Pro → **Window → Extensions → anyheroespro**.

## Repository layout

```
plugin/        CEP panel (index.html, js/, jsx/, css/, CSXS/manifest.xml, keys/)
website/       product website (static, bilingual EN/AR)
squarespace/   generated package that embeds the website into margergesplus.com (Squarespace)
server/        optional Node back end: contact relay to Workspace mail, GitHub stats proxy
design-system/ brand tokens derived from the anyheroes and MarGerges Plus logos
docs/          editing doctrine, caption ruleset, Squarespace & domain guide
scripts/       install, build-squarespace, branding check
```

## Website

The site lives on **margergesplus.com** (Squarespace). `node scripts/build-squarespace.mjs` produces a single Code Block plus scoped CSS; assets load from this repo via jsDelivr, so a push updates the live site. See [`docs/SQUARESPACE.md`](docs/SQUARESPACE.md).

## Contributing

Issues and pull requests are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

## Contact & social

| | anyheroespro | MarGerges Plus |
|---|---|---|
| Email | [anyheroespro@margergesplus.com](mailto:anyheroespro@margergesplus.com) | [margergesplus@gmail.com](mailto:margergesplus@gmail.com) |
| Web | [margergesplus.com](https://margergesplus.com) | [margergesplus.com](https://margergesplus.com) |
| Facebook | [ANYHEROES](https://www.facebook.com/ANYHEROES) | [margergesplus](https://www.facebook.com/margergesplus) |
| Instagram | [ANYHEROES](https://www.instagram.com/ANYHEROES) | [margergesplus](https://www.instagram.com/margergesplus) |
| X | [ANYHEROES](https://x.com/ANYHEROES) | [margergesplus](https://x.com/margergesplus) |
| LinkedIn | [ANYHEROES](https://www.linkedin.com/in/ANYHEROES) | [personal](https://www.linkedin.com/in/margergesplus) · [company](https://www.linkedin.com/company/margergesplus) |
| Pinterest | [ANYHEROES](https://www.pinterest.com/ANYHEROES) | [margergesplus](https://www.pinterest.com/margergesplus) |
| YouTube | — | [@MarGergesPlus](https://www.youtube.com/@MarGergesPlus) |
| TikTok / Threads | — | [TikTok](https://www.tiktok.com/@margergesplus) · [Threads](https://www.threads.net/@margergesplus) |
| Behance / Dribbble | [Behance](https://www.behance.net/ANYHEROES) · [Dribbble](https://dribbble.com/ANYHEROES) | — |
| Vimeo / SoundCloud / Tumblr | [Vimeo](https://vimeo.com/ANYHEROES) · [SoundCloud](https://soundcloud.com/ANYHEROES) · [Tumblr](https://anyheroes.tumblr.com) | — |

## License

MIT © 2026 MarGerges Plus. Adobe and Premiere Pro are trademarks of Adobe Inc.
