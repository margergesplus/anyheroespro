<div align="center">

<img src="media/hero.gif" width="100%" alt="anyheroespro — Edit like a director. Caption like a hero.">

<br>

<img src="website/assets/img/anyheroes-192.png" width="76" alt="anyheroespro logo">

# anyheroespro

**AI montage · transcription · Arabic / English captions — inside Adobe Premiere Pro**

<sub>A production of <b>MarGerges Plus</b></sub>

<br>

[![Release](https://img.shields.io/github/v/release/margergesplus/anyheroespro?style=for-the-badge&color=4472d9&labelColor=0a0b0e&label=release)](https://github.com/margergesplus/anyheroespro/releases/latest)
[![License](https://img.shields.io/badge/license-MIT-b08d6a?style=for-the-badge&labelColor=0a0b0e)](LICENSE)
[![Premiere Pro](https://img.shields.io/badge/Premiere%20Pro-2019%E2%86%922026-1d49c6?style=for-the-badge&labelColor=0a0b0e)](#-install)
[![CI](https://img.shields.io/github/actions/workflow/status/margergesplus/anyheroespro/ci.yml?style=for-the-badge&labelColor=0a0b0e&label=ci)](https://github.com/margergesplus/anyheroespro/actions)
[![Keys](https://img.shields.io/badge/keys-bring%20your%20own-22c58b?style=for-the-badge&labelColor=0a0b0e)](#-keys--you-own-them)

[**Download**](https://github.com/margergesplus/anyheroespro/releases/latest) &nbsp;·&nbsp;
[**Website**](https://margergesplus.com) &nbsp;·&nbsp;
[**User guide**](docs/USER_GUIDE.md) &nbsp;·&nbsp;
[**دليل بالعربي**](docs/USER_GUIDE.ar.md) &nbsp;·&nbsp;
[**Golden rules**](docs/EDITING_DOCTRINE.md) &nbsp;·&nbsp;
[**خريطة المونتاج**](docs/MONTAGE_TOOL_MAP.ar.md) &nbsp;·&nbsp;
[**Report a bug**](https://github.com/margergesplus/anyheroespro/issues)

</div>

---

## Premiere Bridge · العربية / English

Open **Bridge** beside Keys in the current `main` build. Search **464** enabled anyheroes tools (anyheroes Core + anyheroes Studio), filter by **8 operational montage stages** or by **Live verified** (**426** live-tested tools) and **Enabled**, inspect the **Montage Map** tab (timeline track + governing rules + pre/post safety gates for every tool), or prepare a Master 1/2 request for Antigravity. The five editing tabs stay in place. The anyheroes engines run in the background with no separate panel. Edits always run with preview and confirmation. Available in v1.4.0 and later.

[Setup & safeguards](docs/USER_GUIDE.md#premiere-bridge) · [التشغيل بالعربي](docs/USER_GUIDE.ar.md#premiere-bridge) · [Upstream MIT license](plugin/bridge/LICENSE)

## ✦ Why anyheroespro

> Raw talking-head footage in. A finished, captioned, social-ready edit out — **without** hours of scrubbing for ums, retakes and crew chatter.

- 🎬 **Edits like a director** — removes interviewer questions, rehearsals, retakes and crew talk, keeps every topic, and stitches the best takes.
- 🔇 **Silence-perfect cuts** — silence maps from a *raw* audio copy, 80–120 ms handles, zero-crossing snaps, no clicks.
- 🗣️ **Captions that respect language** — Egyptian Arabic + English on one line, BiDi isolation, entity welding, keyword highlights.
- 🛡️ **Never destructive** — every edit runs on a duplicate sequence with a one-click restore.
- 🔑 **Your keys, your bill** — ships with zero credentials; works with Gemini, Vertex AI, fal.ai, Deepgram, Claude.

<div align="center">
<img src="media/engines.gif" width="100%" alt="The five engines">
</div>

## ◈ Five engines, one panel

| | Engine | What it does |
|:-:|---|---|
| ✦ | **Super anyheroespro** | Autonomous montage director — classify → cut → zoom → SFX → captions, then a post-build silence gate. |
| ♛ | **Master 1** | Precision dialogue editor — raw-audio silence map, zero-crossing cuts, BGM/SFX suite, subtitle style. |
| ◈ | **Master 2** | Story editor — topic-axis coverage, take stitching, strict full-video sanity gate. |
| 🧠 | **Super Intelligence** | Diarized, word-timed transcription (ElevenLabs Scribe v2 / Deepgram Nova-3) + Gemini reasoning, translate, Dialogue Cut, SRT/VTT. |
| ▭ | **Add Captions** | Word-by-word animated captions rebuilt from the words that survive the cut, with safe zones and templates. |

## ⚙ How it works

```mermaid
flowchart LR
    A["Raw footage"] --> B["Two audio copies<br/>clean + raw PCM"]
    B --> C["Transcribe everything<br/>word timing + speaker"]
    C --> D["Classify each segment<br/>4 kinds of evidence"]
    D --> E["Cut and direct<br/>on a duplicate sequence"]
    E --> F["Post-build gate<br/>no pause over 0.50 s"]
    F --> G["Captions from<br/>surviving words"]
    G --> H["Finished edit"]
```

<div align="center">
<img src="media/captions.gif" width="100%" alt="Arabic / English captions">
</div>

## ✧ The golden rules

Speech may be removed for **only eight reasons** — `interviewer` · `crew_talk` · `rehearsal` · `false_start` · `retake` · `filler` · `stutter` · `silence`.

| Gate | Value |
|---|---|
| Internal silence split | **0.35 s** |
| Minimum slice | **≥ 0.40 s** |
| Cut handles | **80–120 ms**, zero-crossing |
| Cuts per sentence | **≤ 2**, 2–3 frame constant-power |
| Pauses > 0.50 s in output | **0** |
| Topic axes kept (full video) | **100 %** |

Numbers, steps, cause → effect, definitions, specialist terms, advice and the speaker's introduction are **protected** and never cut.
→ [Editing Doctrine](docs/EDITING_DOCTRINE.md) · [Master Caption Ruleset](docs/MASTER_CAPTION_RULESET.md)

## ⬇ Install

**Release zip** — download [`anyheroespro-v1.4.0.zip`](https://github.com/margergesplus/anyheroespro/releases/latest), unzip, then run `install.ps1` (Windows) or `bash install.sh` (macOS).

**From source**

```powershell
git clone https://github.com/margergesplus/anyheroespro
cd anyheroespro
powershell -ExecutionPolicy Bypass -File scripts\install.ps1
```

Restart Premiere Pro → **Window → Extensions → anyheroespro**. Full walkthrough: [User guide](docs/USER_GUIDE.md).

## 🔑 Keys — you own them

| Way | How | Activates |
|---|---|---|
| **Folder** | drop `keys.txt` (`KEY=value`) or a service-account `.json` into `keys/` | instantly (folder is watched) |
| **Text** | 🔑 → Keys centre → paste → *Save & activate* | instantly, stored AES-256-GCM |

`GEMINI_API_KEY` · `FAL_KEY` · `DEEPGRAM_API_KEY` · `ANTHROPIC_API_KEY` · `VERTEX_REGION`. The `keys/` folder is git-ignored and CI runs a secret scan on every push.

## 🖥 Website

<div align="center"><a href="https://margergesplus.com"><img src="media/site-en.jpg" width="100%" alt="anyheroespro website"></a></div>

Bilingual (EN / AR) site on **margergesplus.com** (Squarespace) with a live mirror on [GitHub Pages](https://margergesplus.com). Source in [`website/`](website), embed package in [`squarespace/`](squarespace) — see [docs/SQUARESPACE.md](docs/SQUARESPACE.md).

## 🧱 Repository

```
plugin/          CEP panel — index.html, js/, jsx/, css/, CSXS/manifest.xml, keys/
plugin-src/      hand-written shell: keystore, keys centre, theme, manifest, template
scripts/         install.ps1 · install.sh · port-from-source.mjs · build-squarespace.mjs
website/         product site (static, bilingual)
squarespace/     generated embed for margergesplus.com
server/          optional Node back end — contact relay, GitHub stats
media/           animated showcase (HyperFrames compositions → GIF)
design-system/   brand tokens from the anyheroes + MarGerges Plus logos
docs/            user guides (EN / AR), doctrine, caption ruleset
```

**Built with** FFmpeg · HyperFrames · OpenMontage · rea-video · GitNexus · UI/UX Pro Max.

## 🤝 Contributing

Issues and PRs welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

## ✉ Contact & social

| | anyheroespro | MarGerges Plus |
|---|---|---|
| Email | [anyheroespro@margergesplus.com](mailto:anyheroespro@margergesplus.com) | [margergesplus@gmail.com](mailto:margergesplus@gmail.com) |
| Web | [margergesplus.com](https://margergesplus.com) | [margergesplus.com](https://margergesplus.com) |
| Facebook | [ANYHEROES](https://www.facebook.com/ANYHEROES) | [margergesplus](https://www.facebook.com/margergesplus) |
| Instagram | [ANYHEROES](https://www.instagram.com/ANYHEROES) | [margergesplus](https://www.instagram.com/margergesplus) |
| X | [ANYHEROES](https://x.com/ANYHEROES) | [margergesplus](https://x.com/margergesplus) |
| LinkedIn | [ANYHEROES](https://www.linkedin.com/in/ANYHEROES) | [personal](https://www.linkedin.com/in/margergesplus) · [company](https://www.linkedin.com/company/margergesplus) |
| Pinterest | [ANYHEROES](https://www.pinterest.com/ANYHEROES) | [margergesplus](https://www.pinterest.com/margergesplus) |
| YouTube · TikTok · Threads | — | [YouTube](https://www.youtube.com/@MarGergesPlus) · [TikTok](https://www.tiktok.com/@margergesplus) · [Threads](https://www.threads.net/@margergesplus) |
| Behance · Dribbble | [Behance](https://www.behance.net/ANYHEROES) · [Dribbble](https://dribbble.com/ANYHEROES) | — |
| Vimeo · SoundCloud · Tumblr | [Vimeo](https://vimeo.com/ANYHEROES) · [SoundCloud](https://soundcloud.com/ANYHEROES) · [Tumblr](https://anyheroes.tumblr.com) | — |

<div align="center">
<br>
<img src="website/assets/img/margergesplus-64.png" width="44" alt="MarGerges Plus">
<br>
<sub>MIT © 2026 <b>MarGerges Plus</b> · Adobe and Premiere Pro are trademarks of Adobe Inc.</sub>
</div>
