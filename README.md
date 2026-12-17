<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="media/release-150/social.png">
  <img src="media/release-150/hero.gif" width="100%" alt="anyheroespro for Adobe Premiere Pro — the blue anyheroes character above a moving edit timeline">
</picture>

# anyheroespro

**Edit interviews and caption Arabic and English speech inside Adobe Premiere Pro.** Review a transcript, choose the takes to keep, then build captions from the words that remain in your cut.

[**Download the latest release**](https://github.com/margergesplus/anyheroespro/releases/latest) · [Install](#install) · [User guide](docs/USER_GUIDE.md) · [دليل الاستخدام](docs/USER_GUIDE.ar.md) · [Website](https://margergesplus.com) · [Report a bug](https://github.com/margergesplus/anyheroespro/issues)

## Try it on an interview

1. **Check the sequence.** Open **Chat Pro** and type `Summarize sequence` or `لخّص السيكونس`. Check the active sequence before asking for a change. `Find gaps` checks the timeline for empty ranges, not pauses in speech.
2. **Make a working copy.** Type `Create working copy`. Review the target on the confirmation card before approving it. Keep the original for comparison.
3. **Review the dialogue.** Use **Super Intelligence** to transcribe the recording. Check names, numbers and speaker changes. In **Super** or **Master**, review retakes and pauses against the audio before committing to a cut.
4. **Caption the cut.** In **Add Captions Pro**, check the retained words, change the template, style and motion, then review the export. Pay particular attention to mixed Arabic and English lines.

[Editing rules](docs/EDITING_DOCTRINE.md) · [Caption rules](docs/MASTER_CAPTION_RULESET.md) · [أوامر الشات وحدودها](docs/CHAT_PRO.ar.md)

## What's new in 1.5.0

| Workspace | What changed |
| --- | --- |
| **Super** | Ten illustrated edit modes, from First Cut to Signature Cut. Hover to explore, select to see what each mode does. |
| **Chat Pro** | The panel can read the active sequence directly from Premiere. Review a proposed change on its confirmation card, not by typing “yes”. |
| **Add Captions Pro** | Five inspector tabs separate text review, templates, styling, motion and export. |
| **[Motion](docs/MOTION_IDENTITY.ar.md)** | Ten local, silent 3D character clips illustrate loading, thinking, audio, linking, editing, captions, focus, arranging, export and completion. They don't appear in your edit. Pause them in the panel or use your system's reduced-motion setting. |

### What can Chat Pro change?

Seven actions have a review step: **create a working copy, create a checkpoint, move the playhead, add a marker, set clip scale, set clip volume and split a clip**. Experimental split uses absolute sequence time on a zero-start copy with one eligible static, unlinked clip. Marker and clip edits need a verified working copy. Scale and volume require one eligible selected clip and set an absolute value. If the target changes, request a new preview.

**Bridge** indexes **464 tools across eight editing stages**. Search with `/tools zoom` or open an entry in Chat Pro to see its requirements. Preparing a request doesn't run it. The [audit](docs/TOOL_AUDIT.ar.md) records 27 verified reads and seven local checks in that review, not 464 successful edits. Check each tool's status and [historical evidence](docs/MONTAGE_TOOL_MAP.ar.md) before relying on it.

[Bridge setup](docs/USER_GUIDE.md#anyheroes-bridge) · [تشغيل الجسر](docs/USER_GUIDE.ar.md#anyheroes-bridge) · [خريطة أدوات المونتاج](docs/MONTAGE_TOOL_MAP.ar.md)

## Install

1. Close Premiere Pro. Download the **panel ZIP** from [Releases](https://github.com/margergesplus/anyheroespro/releases/latest), not GitHub's source archive. Extract the ZIP.
2. Review the installer first. It enables unsigned CEP extensions and replaces the installed panel, so back up any local changes. On **Windows**, run `install.ps1` with PowerShell. On **macOS**, run `bash install.sh` from the extracted folder.
3. Restart Premiere Pro and choose **Window → Extensions → anyheroespro**. Follow the [setup guide](docs/USER_GUIDE.md) for dependencies and provider settings.

**Local and cloud features.** Local Chat Pro commands don't require a text AI provider. Bridge and media workflows require the relevant local engines and configured paths; see [Chat Pro setup](docs/CHAT_PRO.ar.md). For cloud transcription or optional AI planning, supply your own credentials in **Keys**. Text AI offers GPT-6.3 Astra and four other fal choices or your panel provider. It can send your text, up to three short prior exchanges and numeric timeline statistics. Each of up to three proposed changes needs a separate confirmation. Browse all 24 pages in Tools; a workflow shortcut opens settings rather than editing by itself. Provider charges may apply. Never commit keys or paste them into chat, issues or screenshots.

<details>
<summary>Install from source and explore the repository</summary>

```sh
git clone https://github.com/margergesplus/anyheroespro
cd anyheroespro
```

Run `./scripts/install.ps1` in PowerShell or `bash scripts/install.sh` on macOS, then restart Premiere.

- [Panel](plugin/) · [Source](plugin-src/) · [Installers and build scripts](scripts/)
- [Website](website/) · [Squarespace integration](docs/SQUARESPACE.md) · [Design system](design-system/MASTER.md)
- [Static release artwork](media/release-150/social.png) · [Animated release artwork](media/release-150/hero.gif)

</details>

## Support and licensing

[Report a bug](https://github.com/margergesplus/anyheroespro/issues) · [Contributing](CONTRIBUTING.md) · [MIT license](LICENSE) · [Upstream Bridge MIT license](plugin/bridge/LICENSE)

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
