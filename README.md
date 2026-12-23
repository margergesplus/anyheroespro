<div align="center">
  <img src="website/assets/img/anyheroes-192.png" width="96" height="96" alt="ANYHEROES">
  <h1>anyheroespro</h1>
  <p><strong>Cut an interview from its transcript. Caption the words you keep.</strong><br>Arabic and English editing tools in one Adobe Premiere Pro panel.</p>

  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="media/release-151/social.png">
    <img src="media/release-151/hero.gif" width="100%" alt="anyheroespro — dialogue editing and bilingual captions in Adobe Premiere Pro">
  </picture>

  <a href="https://github.com/margergesplus/anyheroespro/releases/latest"><img alt="Latest panel release" src="https://img.shields.io/github/v/release/margergesplus/anyheroespro?style=flat-square&amp;color=4472d9"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-b08d6a?style=flat-square"></a>
  <a href="#install"><img alt="Premiere Pro 2019+ · CEP 9+" src="https://img.shields.io/badge/Premiere_Pro-2019%2B_%C2%B7_CEP_9%2B-514e94?style=flat-square"></a>
  <a href="https://github.com/margergesplus/anyheroespro/actions/workflows/ci.yml"><img alt="Continuous integration status" src="https://img.shields.io/github/actions/workflow/status/margergesplus/anyheroespro/ci.yml?branch=main&amp;label=CI&amp;style=flat-square"></a>
  <a href="https://paxel.ycombinator.com/results/sdfk1jtj"><img alt="Paxel builder reports · 101 sessions" src="https://img.shields.io/badge/YC_Paxel-Reports_%C2%B7_101_sessions-f26522?style=flat-square"></a>
  <a href="https://www.facebook.com/margergesplus"><img src="website/assets/img/margergesplus-64.png" height="20" align="top" alt="MarGerges Plus on Facebook" title="MarGerges Plus on Facebook"></a>

  <p>Made by <a href="https://margergesplus.com">MarGerges Plus</a></p>

  <p><a href="docs/USER_GUIDE.md"><strong>EN</strong></a> | <a href="docs/USER_GUIDE.ar.md"><strong>العربية</strong></a></p>
  <p><a href="https://github.com/margergesplus/anyheroespro/releases/latest"><strong>Download latest release</strong></a> · <a href="#install">Install</a> · <a href="#anyheroes-3d-studio--22-tools">3D Studio (22 tools)</a> · <a href="#original-motion-series">Original motion series</a> · <a href="#paxel-builder-reports">YC Paxel Reports</a> · <a href="docs/README.md">Documentation</a> · <a href="docs/EVOLUTION.md">18-Month R&amp;D</a> · <a href="CHANGELOG.md">What's new</a> · <a href="#about">About</a> · <a href="https://github.com/margergesplus/anyheroespro/issues/new/choose">Get help</a></p>
</div>

## Feature tour

Start with a sequence in Premiere. Review the transcript, compare takes and check the captions against your final cut. [Skip the animations](#install).

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="media/release-151/explain-super.gif" width="100%" alt="Super editing mode selection and story analysis">
      <br><strong>Super · Plan the cut</strong><br>Choose from ten editing modes in a compact 2D panel. Review the story analysis before cutting.
    </td>
    <td width="50%" valign="top">
      <img src="media/release-151/explain-chat.gif" width="100%" alt="Chat Pro reading the active sequence and presenting a review card">
      <br><strong>Chat Pro · Check the sequence</strong><br>Ask about the active Premiere sequence in English or Arabic. Review the target before confirming a change.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="media/release-151/explain-bridge.gif" width="100%" alt="Bridge catalog with tool history, requirements and verification status">
      <br><strong>Bridge · Find the right tool</strong><br>Browse by editing stage. Check inputs, earlier attempts and current evidence before preparing a request.
    </td>
    <td valign="top">
      <img src="media/release-151/explain-captions.gif" width="100%" alt="Add Captions Pro inspector for reviewing and styling subtitles">
      <br><strong>Add Captions Pro · Style the dialogue</strong><br>Move between five tabs for text review, templates, styling, motion and export.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="media/release-151/explain-masters.gif" width="100%" alt="Master 1 dialogue timing and Master 2 story review">
      <br><strong>Masters · Compare takes</strong><br>Use Master 1 for pauses and dialogue timing. Use Master 2 to compare takes and check which topics survive the cut.
    </td>
    <td valign="top">
      <img src="media/release-151/explain-language.gif" width="100%" alt="Switching the panel between English and right-to-left Arabic">
      <br><strong>English / العربية · Switch languages</strong><br>Use <strong>EN / ع</strong> to change the panel, Chat Pro and Bridge without translating your transcript.
    </td>
  </tr>
</table>

## Install

Use **Premiere Pro 2019 (v13) or later** with **CEP 9+** on Windows or macOS. Back up local panel changes first: the installers replace the installed panel and enable unsigned CEP extensions.

1. **Download** [the latest release (v1.7.1)](https://github.com/margergesplus/anyheroespro/releases/latest) or the pinned [v1.6.2 panel ZIP](https://github.com/margergesplus/anyheroespro/releases/download/v1.6.2/anyheroespro-v1.6.2.zip). Choose the panel ZIP, not the website or source archive.
2. **Close Premiere and extract the ZIP.** Review the installer, then run `install.ps1` with PowerShell on Windows or `bash install.sh` from the extracted folder on macOS.
3. **Restart Premiere** and open **Window → Extensions → anyheroespro**. Follow the [English guide](docs/USER_GUIDE.md) or [دليل التثبيت](docs/USER_GUIDE.ar.md) to configure FFmpeg, companion engines and any providers you use.

The ZIP does not include provider credentials or companion engines. For a first check, open a test sequence and ask **Chat Pro** to `Summarize sequence` or `لخّص السيكونس`.

## What can Chat Pro do?

**Read the timeline.** Chat Pro can read the active sequence directly from Premiere. `Find gaps` checks empty timeline ranges, not pauses in the dialogue. Use **Super Intelligence** to transcribe speech and review the words before editing.

**Preview seven actions.** Create a working copy, create a checkpoint, move the playhead, add a marker, set clip scale, set clip volume or **split a selected clip**. Approve changes on the review card, not by typing “yes”. Marker and clip edits require a verified working copy.

> [!IMPORTANT]
> Split is experimental. It needs a zero-start working sequence and one eligible, unlinked clip on an unlocked track. The time is relative to the sequence, not the clip. A split removes no footage. [Review the conditions](docs/CHAT_PRO.ar.md) before trying it on a copy.

**Explore 464 tools across 24 pages.** Try `/tools zoom` or browse by editing stage in Bridge. The previous list contained 426 entries; 38 were outside it. The [audit](docs/TOOL_AUDIT.ar.md) records **27 verified reads and 7 local checks** within the same catalog. These counts are not successful edits. Preparing a request doesn't run it.

[Editing rules](docs/EDITING_DOCTRINE.md) · [Caption rules](docs/MASTER_CAPTION_RULESET.md) · [خريطة أدوات المونتاج](docs/MONTAGE_TOOL_MAP.ar.md) · [أوامر الشات](docs/CHAT_PRO.ar.md)

## Original motion series

[Play the original demos on the website](https://margergesplus.com/#classics) · [Skip the animations](#paxel-builder-reports)

<table>
  <tr>
    <td width="50%" valign="top"><picture><source media="(prefers-reduced-motion: reduce)" srcset="website/assets/img/classic-hero.png"><img src="media/hero.gif" width="100%" alt="The original trailer"></picture><br><strong>The original trailer</strong></td>
    <td width="50%" valign="top"><picture><source media="(prefers-reduced-motion: reduce)" srcset="website/assets/img/classic-engines.png"><img src="media/engines.gif" width="100%" alt="Five editing tools"></picture><br><strong>Five editing tools</strong></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><picture><source media="(prefers-reduced-motion: reduce)" srcset="website/assets/img/classic-captions.png"><img src="media/captions.gif" width="100%" alt="Arabic and English captions"></picture><br><strong>Arabic and English captions</strong></td>
    <td width="50%" valign="top"><picture><source media="(prefers-reduced-motion: reduce)" srcset="website/assets/img/classic-release-150.png"><img src="media/release-150/hero.gif" width="100%" alt="The v1.5.0 premiere"></picture><br><strong>The v1.5.0 premiere</strong></td>
  </tr>
</table>

## Paxel builder reports

Three public Y Combinator Paxel reports spanning **101 verified coding sessions** (`99 hours`, `54 commits`, `181,183 lines`, and `758` local files audited across `14` quality dimensions) from the **Bebo Cut Pro Lab** engineering heritage through **anyheroespro v1.7.1**, alongside the earlier **41-session** snapshots from December 20, 2026. Builder labels include *The Architect*, *Product Thinker*, *Dances with Robots (34 evidence points)*, and *Cognitive Breadth*.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="website/assets/img/paxel-certificate.png">
  <img src="media/release-151/paxel-certificate.gif" width="100%" alt="Illustrative animation of the timeline and bilingual captions">
</picture>

The animation illustrates the workflow. The reports describe development, not a product certification or a caption accuracy benchmark.

| <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/ycombinator-mono.svg"><img src="media/brand/ycombinator.svg" width="16" height="16" alt=""></picture> YC Paxel Public Report | Report excerpt | Direct link |
| --- | --- | --- |
| **Report #1** · Product direction (41 sessions) | *“You steer AI agents with sharp product direction, catch interface drift, and need firmer release checks before shipping.”* | [Read #1](https://paxel.ycombinator.com/results/bxgplxpl) |
| **Report #2** · Real-machine testing (41 sessions) | *“You test your Premiere Pro plugin on real machines, spot broken customer flows, and steer your AI agent toward fixes.”* | [Read #2](https://paxel.ycombinator.com/results/dyvbgk1l) |
| **Report #3** · Full merged lineage (101 sessions) | *“You direct agents across bilingual apps and Adobe plugins, then challenge their claims when the product tells a different story.”* | [Read #3](https://paxel.ycombinator.com/results/sdfk1jtj) |

## anyheroes 3D Studio · 22 tools

[Explore the 3D Studio reels on the website](https://margergesplus.com/#studio3d) · Three dedicated 3D production departments docked inside **Chat Pro** (`الاستوديو · 22`), pairing brand-unified 3D optical instrument icons (`Royal Sapphire`, `Ice Blue`, and `Championship Bronze`) with local Premiere Pro timeline engines and personal BYOK cloud models.

<table>
  <tr>
    <td width="33.3%" valign="top">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="media/studio-3d/studio-production.png">
        <img src="media/studio-3d/studio-production.gif" width="100%" alt="Cinema Direction and Production 3D Studio">
      </picture>
      <br><strong>01 · Cinema Direction &amp; Production (8 tools)</strong><br>Cinematic Lab (camera &amp; lens rigs), Multi-Cam waveform sync, Motion Director 3D camera trajectories, AI Transitions, Avatar Studio, Captions Engine (3D Moving-Pill Shader &amp; Post-Trim Realign), Reference Hub (<code>rea-video</code>) and HyperFrames Motion Graphics.
    </td>
    <td width="33.3%" valign="top">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="media/studio-3d/studio-post.png">
        <img src="media/studio-3d/studio-post.gif" width="100%" alt="VFX, Color and Post-Production 3D Lab">
      </picture>
      <br><strong>02 · VFX, Color &amp; Post-Production Lab (8 tools)</strong><br>Alpha Rotoscope cutout, Clean-Plate Erase Objects, Master 1 Add Effects, Reshoot complementary camera angles, 4K Crystal Upscale, Speaker Center-Lock Motion Capture, Lumetri Relight Scene and Zero-Black-Bar Smart Reframe.
    </td>
    <td width="33.3%" valign="top">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="media/studio-3d/studio-audio.png">
        <img src="media/studio-3d/studio-audio.gif" width="100%" alt="Acoustic Mastering, Story and Dubbing 3D Suite">
      </picture>
      <br><strong>03 · Acoustic Mastering, Story &amp; Dubbing (6 tools)</strong><br>Millisecond Golden-Rules Story Scribe, Broadcast Voiceover Lab, 116-cue Earshot SFX Studio on <code>A2</code>, Music Composer with auto-ducking, <code>-16 LUFS</code> Stem Separation with <code>A1</code> replacement and Timed Multilingual Dubbing Studio.
    </td>
  </tr>
</table>

## What's new in 1.7.1

- **Full Premiere Pro `26.3.0` Bridge Parity & Music-Safe Smart Speed-Ramping:** Added `app.project.openSequence(seq.sequenceID)` across all 7 sequence-switching/restore routines, unified 5-argument `qeClip.setSpeed` ripple retiming that preserves `1.0x` continuous music on `A2+`, added **`anyheroesproSmartSpeedRampTimeline`** (`smart_speed_music_safe` with `-18 dB` dialogue auto-ducking and smooth fade-out), and enabled live Bridge connection checks alongside active headless engines.
- **100% Native 3D Moving-Pill Captions + Deterministic Post-Trim Realignment:** Removed legacy `.mogrt` templates completely in favor of the deterministic 60fps 3D moving-pill RGBA shader and added **`AnyheroesproCaptionRealign`** (token-LCS post-cut caption retiming without re-running cloud ASR), alongside **`AnyheroesproRecipes`**, **`AnyheroesproRepairBrain`** in Interactive Montage Review, direct `AnyheroesproVisualEventDirector` wiring for Mode #10 visual-only sequences, and completed local MP4/audio outputs across `HyperFrames`, `Multi-Cam Sync`, `Dubbing Studio`, and `Avatar Studio`.

## What's new in 1.7.0

- **Symmetric Moving-Pill `Add Captions Pro` Presets (Zero Full-Line Background Box + Exact Brand Colors):** Fixed `Smart Box`, `Royal Sapphire`, `Bronze Prestige`, `Ruby Cinema`, `Midnight Ice`, and all branded palettes so captions render **crisp `#FFFFFF` white words with ONLY the single moving 3D pill on the spoken word and the accent pill on highlighted keywords** (zero full-phrase background bar behind the line), while re-calibrating `draw3DGlassyBox` for 100% symmetric true-color fidelity (`#1D49C6` Royal Sapphire + `#D97706` Bronze-Amber, `#0E6640` Classic Emerald + `#FD7D00` Vibrant Orange) with zero glare wash-out or green bleed.
- **Unified 6-Stage Master Production HUD Across All 5 Processing Tabs:** Extended the Master 1 & Master 2 live 6-stage progress cockpit — featuring the docked animated hero character, live `%` counter, `Elapsed` clock, dynamic `ETA` countdown, background task breakdown, and `✓` completed-stage checkmarks — across **Add Captions Pro**, **Super Intelligence**, and **Super anyheroespro**.

## What's new in 1.6.9

- **Redesigned 22-Tool `anyheroes Studio` Cards & Responsive Docked Header (`chat-studio.cjs`, `anyheroes-chat-pro.js`, `anyheroes-chat-pro.css`, `chat.html`):** Replaced busy square scene crops with 22 sculpted 3D optical instrument icons rendered on transparent RGBA atlases in official `anyheroespro` **Obsidian (`#0A0B0E`)**, **Royal Sapphire (`#2656D7`)**, **Ice Blue (`#A9C7FF`)**, and **Championship Bronze (`#DFBD96`)** tokens (matching `Super anyheroespro`), while keeping the 3 animated 3D hero department videos intact. Rebuilt the Chat Pro top bar, department tabs, and `1 → 2 → 3` column adaptive card grid so narrow docked Premiere Pro panels have zero button overlap or clipped Arabic/English titles.
- **3D Studio Marketing Showcase on GitHub & Website:** Added the 3D Studio motion showcase (**Production**, **Post-Production**, and **Audio Suite**) to both `README.md`, `website/index.html` (with bilingual English/Arabic RTL support and reduced-motion poster fallbacks), and `squarespace/` alongside all existing approved demos, walkthroughs, and YC Paxel reports.

## What's new in 1.6.8

- **100% Isolated `Add Captions Pro` Presets & Cohesive Style Sync:** Rebuilt `applyCaptionPreset` with an atomic baseline reset so activating any caption preset or branded palette (`Smart Box`, `Royal Sapphire`, `Bronze Prestige`, `Ruby Cinema`, `Midnight Ice`, `Hormozi`, `Reveal on black`, `Outline`, `Box follow`, `Small text`, `One word`, or custom saved presets) applies a self-contained style with zero leftover boxes, karaoke pills, highlights, opacity dimming, or color overrides from any previous preset, while keeping active preset cards, palettes, motion physics, X/Y anchors, and word-per-line grouping in lockstep.
- **Complete Full-Stack `anyheroes Studio` (22 Tools + 3D Artwork & Motion):** Upgraded all 22 Studio tools across **Cinema Direction & Production (8)**, **VFX, Color & Post-Production (8)**, and **Acoustic Mastering, Story & Dubbing (6)** with custom **Nano Banana 3** 3D diorama card artwork, **Seedance 2.5** animated 3D hero department banners featuring the `anyheroespro` character, live tool search, step-by-step stage pills, per-tool configuration selectors (camera/lens rigs, 3D trajectories, transition styles, VFX packs, Lumetri lighting moods, voice personas, musical genres, ASR engines), live playhead frame capture, automatic cloud asset download & Premiere Pro bin import (`anyheroespro Studio Assets`), and direct local timeline execution.
- **Add Captions Pro — 36 Bundled MOGRT Templates, 11 Branded Presets & 10 Motion Modes:** Bundled **36 animated Premiere Pro `.mogrt` subtitle templates** (12 motion families across `9:16`, `16:9`, and `1:1`) wired directly into the **Premiere MOGRT Studio** card inside `Add Captions Pro`, alongside 10 60fps text & keyword physics animations (`3D Elastic Pop`, `Sapphire Glide`, `Kinetic Whip`, `Magnetic Slam`, `Bouncy Spring`, `3D Flip Reveal`, `Velvet Focus Blur`, `Heartbeat Punch`, `3D Tilt Pop`).

## What's new in 1.6.6

- **Master 1 & Master 2 Live 6-Stage Production HUD with Docked Hero Character & ETA:** Added a full-stack stage-by-stage progress cockpit (`master-progress.js` / `master-progress.css` + ExtendScript `stageTelemetry`) across **Master 1** and **Master 2** styled in official `anyheroespro` Obsidian, Royal Sapphire, Ice Blue, and Championship Bronze tokens. Docks the animated loading character beside the live `%` counter, elapsed timer, dynamic remaining-time `ETA`, and a 6-stage checklist that marks each completed stage with `✓`.
- **Fal Clean & Enhance Voice Timeline Audio Replacement in `Super Intelligence`:** Selecting **Clean & Enhance Voice (`veed/clean-audio` · `-16 LUFS`)** inside **Super Intelligence** now automatically replaces the original raw audio on Premiere Pro track `A1` with the verified Fal-enhanced master voice (`enhanced_48k_24bit.wav` sliced cleanly across video/dialogue spans), refreshes the live sequence snapshot without false mismatch errors, and generates word-locked captions directly from the enhanced voice.

## What's new in 1.6.5

- **Rebuilt `Add Captions Pro` Review Tab (`المراجعة`):** Added a unified **Caption Review & Audit Command Card** with one-click access to the **Live Audio & Motion Review Studio** and direct transcript sync; removed redundant legacy accordion headers; fixed keyword detection (`✨ Detect words` / `Clear all`) and `Emphasize words` toggle synchronization; upgraded all review toolbar buttons (`34px+` targets) and docked **Find & Replace** inline; replaced the legacy cloud profanity fetch error banner with a 100% offline Arabic/English profanity & custom blocklist/allowlist masking engine + working bleep audio preview.
- **Unified `anyheroespro` Theme Across All Caption Review Triggers & Live Studio:** Unified the caption review buttons in **Super anyheroespro**, **Super Intelligence**, **Add Captions Pro**, and the full **Live Audio & Motion Caption Studio** (`AnyheroesproLiveCaptionStudio`) onto official `anyheroespro` Obsidian (`#0A0B0E` / `#11141C` / `#171F30`), Royal Sapphire (`#2656D7` / `#1D49C6`), Ice Blue (`#A9C7FF`), and Championship Bronze (`#DFBD96`) design tokens.

## What's new in 1.6.4

- **Native 22-Tool `anyheroes Studio` inside Chat Pro:** Full 3-department creative & editorial studio (**Production** · 8 tools, **Post-Production** · 8 tools, **Audio** · 6 tools) styled in official `anyheroespro` tokens with custom 3D hero department scenes (`Nano Banana 3` + `Seedance 2.5`), 17 provider-verified 2026 AI models, BYOK credit/privacy guards, and local `HyperFrames` / `FFmpeg` / `OpenMontage` / `Earshot` execution.
- **Add Captions Pro (`#tabAddCaptions`) Upgrade:** Website-inspired **Royal Sapphire & Bronze-Gold** brand palette alongside the locked **Classic Emerald & Vibrant Orange** signature default, full on-video **X/Y screen position controls** (`5–95%` sliders, numeric inputs & 9-zone screen anchors), selectable **60fps text & keyword motion effects**, inline AI caption translation, interactive emphasis paint mode, contextual emoji detection, and clean vertical transcript review layout.

## What's new in 1.6.3 (website and source)

- Revisit the original motion series alongside the existing panel tour and both public reports. Each X account now has a single mark.

## What's new in 1.6.2

- Added the Paxel builder reports to GitHub, the website and the panel’s About view.
- **18-Month Production R&D & Self-Learning Editorial Memory ([`docs/EVOLUTION.md`](docs/EVOLUTION.md)):** Documents the full six-generation engineering journey — from early **Google AI Studio** `.srt` experiments (Gemini Flash → Pro → 2.5 Pro) and un-timed raw-waveform silence cutting, to spoken-script storyline direction, semantic word highlighting/blocklists, the **720 Visual Engine** across **10 Super montage styles** (photos, silent B-roll, and spoken dialogue), and persistent **Montage Memory** (`learnFromSequenceDiff`) that learns daily from every human timeline adjustment.
- **Personal Direct-Text Encrypted Key Vault (`🔑`):** Paste your personal provider key directly as text — no folders or file paths needed. Keys are encrypted locally with AES-256-GCM per device and OS user (`~/.anyheroespro/keys.enc`), masked immediately, and never shared between users or stored in the plugin directory.
- **Separate Google Gemini (AI Studio) & Google Vertex AI Platform:** Dedicated cards, independent live connection testers, and distinct routing for personal **Google Gemini AI Studio** keys (`AIza...`, using your account's Free / Plus / Pro / Ultra tier limits) vs **Google Cloud Vertex AI Platform** direct keys (`AQ....`), alongside **fal.ai**, **Anthropic Claude** (`sk-ant-...`), and **Deepgram Nova-3**.
- **Bebo-parity Chat Pro v2 Agent & Persistent Sessions:** Multi-round function-calling agent reaching the 464-tool catalog with working-copy protection, one-use destructive tickets, and saved encrypted-safe chat sessions.

## 18 months of real production R&D & self-learning rules

`anyheroespro` is a ground-up, clean-slate open-source re-architecture built on **18 months of daily production engineering and hundreds of commercial client edits** at **MarGerges Plus**:

1. **Started in Google AI Studio (SRT & Dialect Fidelity):** Began with early Gemini Flash → Pro → Gemini 2.5 Pro to generate bilingual Arabic/English `.srt` captions while preserving authentic Egyptian colloquial speech and Latin technical terms.
2. **Un-timed Acoustic Silence & Waveform Engineering:** Dual-stream FFmpeg extraction — normalized audio for STT, and raw un-normalized `16kHz` PCM for `50ms` RMS silence detection, zero-crossing snaps, `80–120ms` vocal handles, and a strict post-build silence gate (`> 0.50s = 0`).
3. **Spoken-Script Direction, 720 Visual Engine & 10 Styles:** Evolved from cutting pauses to listening to the full spoken storyline, pairing semantic keyword highlighting, filler blocklists, SFX/zoom choreography, and the **720 Visual Event Director** across **10 Super montage styles** (handling silent photos, silent B-roll, and multi-speaker dialogue).
4. **Daily Self-Learning Editorial Memory (`Montage Memory`):** [`anyheroespro-montage-memory.js`](plugin-src/js/anyheroespro-montage-memory.js) compares the initial AI cut against the editor's final Premiere sequence (`learnFromSequenceDiff`), turning human adjustments into weighted editorial lessons that refine [`EDITING_DOCTRINE.md`](docs/EDITING_DOCTRINE.md) and [`MASTER_CAPTION_RULESET.md`](docs/MASTER_CAPTION_RULESET.md) over time.
5. **Clean-Slate Foundation:** Rebuilt module-by-module using modern frontier reasoning models (**Claude Opus**, **Gemini Carbon / 2.5 Pro**, **OpenAI GPT-6.3 Astra**) to eliminate legacy monolithic debt and back every release with **370+ automated tests**. Read the full [Engineering Evolution](docs/EVOLUTION.md).

## Providers and models

Choose a provider for the task, not for the entire panel. Each user pastes their own personal key as text in **Keys (`🔑`)** with a dedicated **Test connection** and **Save** button per service.

| Workflow | Options |
| --- | --- |
| **Chat Pro** · agent & planning | Choose <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/gemini-mono.svg"><img src="media/brand/gemini.svg" width="16" height="16" alt=""></picture> **Google Gemini (AI Studio)** (`AIza...`), <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/googlecloud-mono.svg"><img src="media/brand/googlecloud.svg" width="16" height="16" alt=""></picture> **Google Vertex AI** (`AQ....`), or <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/fal-mono.svg"><img src="media/brand/fal.svg" width="16" height="16" alt=""></picture> **fal.ai** (<picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/openai-mono.svg"><img src="media/brand/openai.svg" width="16" height="16" alt=""></picture> GPT-6.3 Astra / Gemini 2.5). |
| **Super** · editing analysis | Select <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/gemini-mono.svg"><img src="media/brand/gemini.svg" width="16" height="16" alt=""></picture> Google Gemini, <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/googlecloud-mono.svg"><img src="media/brand/googlecloud.svg" width="16" height="16" alt=""></picture> Google Vertex AI, <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/fal-mono.svg"><img src="media/brand/fal.svg" width="16" height="16" alt=""></picture> fal.ai or <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/claude-mono.svg"><img src="media/brand/claude.svg" width="16" height="16" alt=""></picture> Claude API (`sk-ant-...`). |
| **Transcription** · speech to text | Options include <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/deepgram-mono.svg"><img src="media/brand/deepgram.svg" width="16" height="16" alt=""></picture> Deepgram and <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/elevenlabs-mono.svg"><img src="media/brand/elevenlabs.svg" width="16" height="16" alt=""></picture> ElevenLabs via <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/fal-mono.svg"><img src="media/brand/fal.svg" width="16" height="16" alt=""></picture> fal.ai. |

## Privacy and safety

- **Local by default in Chat Pro.** Recognized local commands don't need a cloud model. Keep the original sequence and check the result before retrying any uncertain change.
- **Text AI is opt-in.** Open questions can send your message, editing instructions, up to three recent exchanges and numeric sequence statistics. This text route does not attach media or project filenames.
- **Transcription is separate.** A cloud transcription service can receive audio. Confirm permissions before sending client material. Keep credentials in **Keys**, never in chat, screenshots or issue reports.
- **Motion is optional.** Pause character animation in the panel or use your system's reduced-motion setting. Pausing the character does not stop processing.

## About

**ANYHEROES** is the product brand behind anyheroespro. **[MarGerges Plus](https://margergesplus.com)** is the company that produces the panel. For product questions, use the ANYHEROES email below. For company enquiries, contact MarGerges Plus.

The panel logo opens the same **25 official links** listed here.

| Channel | ANYHEROES | MarGerges Plus |
| --- | --- | --- |
| <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/website-mono.svg"><img src="media/brand/website.svg" width="16" height="16" alt=""></picture> Web | [margergesplus.com](https://margergesplus.com) | [margergesplus.com](https://margergesplus.com) |
| <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/email-mono.svg"><img src="media/brand/email.svg" width="16" height="16" alt=""></picture> Email | [anyheroespro@margergesplus.com](mailto:anyheroespro@margergesplus.com) | [margergesplus@gmail.com](mailto:margergesplus@gmail.com) |
| <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/github-mono.svg"><img src="media/brand/github.svg" width="16" height="16" alt=""></picture> GitHub | [anyheroespro](https://github.com/margergesplus/anyheroespro) | [margergesplus](https://github.com/margergesplus) |
| <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/facebook-mono.svg"><img src="media/brand/facebook.svg" width="16" height="16" alt=""></picture> Facebook | [ANYHEROES](https://www.facebook.com/ANYHEROES) | [margergesplus](https://www.facebook.com/margergesplus) |
| <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/instagram-mono.svg"><img src="media/brand/instagram.svg" width="16" height="16" alt=""></picture> Instagram | [ANYHEROES](https://www.instagram.com/ANYHEROES) | [margergesplus](https://www.instagram.com/margergesplus) |
| <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/x-mono.svg"><img src="media/brand/x.svg" width="22" height="22" alt="X"></picture> | [ANYHEROES](https://x.com/ANYHEROES) | [margergesplus](https://x.com/margergesplus) |
| <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/linkedin-mono.svg"><img src="media/brand/linkedin.svg" width="16" height="16" alt=""></picture> LinkedIn | [ANYHEROES](https://www.linkedin.com/in/ANYHEROES) | [Profile](https://www.linkedin.com/in/margergesplus) · [Company](https://www.linkedin.com/company/margergesplus) |
| <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/pinterest-mono.svg"><img src="media/brand/pinterest.svg" width="16" height="16" alt=""></picture> Pinterest | [ANYHEROES](https://www.pinterest.com/ANYHEROES) | [margergesplus](https://www.pinterest.com/margergesplus) |
| <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/youtube-mono.svg"><img src="media/brand/youtube.svg" width="16" height="16" alt=""></picture> YouTube<br><picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/tiktok-mono.svg"><img src="media/brand/tiktok.svg" width="16" height="16" alt=""></picture> TikTok<br><picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/threads-mono.svg"><img src="media/brand/threads.svg" width="16" height="16" alt=""></picture> Threads | — | [@MarGergesPlus](https://www.youtube.com/@MarGergesPlus)<br>[@margergesplus](https://www.tiktok.com/@margergesplus)<br>[@margergesplus](https://www.threads.net/@margergesplus) |
| <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/behance-mono.svg"><img src="media/brand/behance.svg" width="16" height="16" alt=""></picture> Behance<br><picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/dribbble-mono.svg"><img src="media/brand/dribbble.svg" width="16" height="16" alt=""></picture> Dribbble | [ANYHEROES](https://www.behance.net/ANYHEROES)<br>[ANYHEROES](https://dribbble.com/ANYHEROES) | — |
| <picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/vimeo-mono.svg"><img src="media/brand/vimeo.svg" width="16" height="16" alt=""></picture> Vimeo<br><picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/soundcloud-mono.svg"><img src="media/brand/soundcloud.svg" width="16" height="16" alt=""></picture> SoundCloud<br><picture><source media="(prefers-color-scheme: dark)" srcset="media/brand/tumblr-mono.svg"><img src="media/brand/tumblr.svg" width="16" height="16" alt=""></picture> Tumblr | [ANYHEROES](https://vimeo.com/ANYHEROES)<br>[ANYHEROES](https://soundcloud.com/ANYHEROES)<br>[ANYHEROES](https://anyheroes.tumblr.com) | — |

## Support and licensing

[Report a bug or request a feature](https://github.com/margergesplus/anyheroespro/issues/new/choose) · [Contribute](CONTRIBUTING.md) · [Report a security concern privately](SECURITY.md)

[MIT license](LICENSE) © 2026 MarGerges Plus · [Upstream Bridge MIT license](plugin/bridge/LICENSE)

Adobe and Premiere Pro are trademarks of Adobe Inc.
