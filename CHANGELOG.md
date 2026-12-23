# Changelog

[Download the latest panel](https://github.com/margergesplus/anyheroespro/releases/latest) · [Installation](README.md#install) · [Documentation](docs/README.md)

## 1.7.1

### Full Premiere Pro 26.3 Bridge Parity, Post-Trim Caption Realignment, Smart Speed-Ramp & Native 3D Caption Pipeline

- **Unified Premiere Pro `26.3.0` Sequence Focus & Music-Safe Speed-Ramping (`plugin/jsx/hostscript.jsx`, `plugin-src/js/bridge-center.js`, `plugin-src/bridge/chat-studio.cjs`):** Added `app.project.openSequence(seq.sequenceID)` across all 7 working-copy, snapshot-restore, and undo sequence-switching routines so Premiere Pro `26.3.0+` visually focuses the edited sequence tab; unified 5-argument `qeClip.setSpeed(ratio, targetTicks, false, true, true)` across montage and chat edit operators while skipping `A2+` music tracks; added **`anyheroesproSmartSpeedRampTimeline`** (`smart_speed_music_safe` in Studio `Add Effects`) for accelerating loading/silent spans while preserving `1.0x` continuous background music on `A2` with `-18 dB` speech auto-ducking and smooth fade-out; and enabled `BridgeCenter.open()` to verify live Premiere connections even when headless engines hold the bridge directory lock.
- **Native 3D Moving-Pill Captions Only — Legacy `.mogrt` Templates Removed (`caption-studio.js`, `chat-studio.cjs`, `anyheroes-chat-service.js`):** Removed the legacy bundled `.mogrt` template directory (`plugin/mogrts`) and MOGRT Studio card completely so `Add Captions Pro` and Studio `Captions Engine` run 100% on the deterministic 60fps 3D moving-pill RGBA renderer, live `SRT`/`VTT` subtitle tracks, and timed multilingual translation.
- **First-Party Post-Trim Caption Realignment, Editorial Recipes & Interactive Repair Brain (`anyheroespro-caption-realign.js`, `anyheroespro-recipes.js`, `anyheroespro-repair-brain.js`, `anyheroespro-montage-review-panel.js`, `main.js`):** Added deterministic token-LCS post-cut caption realignment (`AnyheroesproCaptionRealign`) that maps kept timeline intervals and collapses split fragments after dialogue trims without re-running cloud ASR; added named Arabic/English editorial presets (`AnyheroesproRecipes`) and natural-language cut feedback classification (`AnyheroesproRepairBrain`) inside Interactive Montage Review; rewired Mode #10 silent/photo visual montage directly to `AnyheroesproVisualEventDirector`; and completed local MP4 `HyperFrames` rendering, `FFmpeg` waveform multi-cam offset measurement, ElevenLabs `Dubbing Studio` audio synthesis, and `OpenMontage` timed Avatar production plans.

## 1.7.0

### Symmetric Moving-Pill `Add Captions Pro` Presets & Unified 6-Stage Master Production HUD Across All 5 Tabs

- **Moving Active-Word Pill Only + Symmetric True-Color 3D Shader (`plugin/js/addCaptions.js`, `plugin-src/js/caption-studio.js`):** Fixed `anyheroespro Smart Box`, `anyheroespro Royal Sapphire`, `Bronze Prestige`, `Ruby Cinema`, `Midnight Ice`, and branded palette switches so they render **pure crisp `#FFFFFF` white text with ONLY the single moving 3D pill on the spoken word and the accent pill on important keywords — zero full-phrase background bar behind the line** (`#checkbox-captions-graphics-box: false`, `display_mode: 'karaoke-box'`), including automatic self-healing of previously saved settings. Re-calibrated `draw3DGlassyBox` top gloss and gradient stops so `Royal Sapphire (#1D49C6)` + `Bronze-Amber (#D97706)` and `Classic Emerald (#0E6640)` + `Vibrant Orange (#FD7D00)` render with 100% symmetric true-color fidelity and zero color wash-out or cross-color bleed.
- **Unified 6-Stage Master Production Cockpit Across All 5 Tabs (`plugin-src/js/master-progress.js`, `plugin-src/css/master-progress.css`, `addCaptions.js`, `caption-studio.js`):** Extended the 6-stage Master 1 / Master 2 live progress cockpit (docked animated loading character, live `%` counter, `Elapsed` clock, dynamic remaining-time `ETA` countdown, active background step explanation, and `✓` stage checkmarks) across **Add Captions Pro** (parallel alpha rendering, SRT track creation, MOGRT application, and AI timed translation), **Super Intelligence** (timeline audio extraction, `-16 LUFS` voice cleaning, word-level ASR, and AI refinement), and **Super anyheroespro** (timeline pipeline + standalone voice/marketing tasks).

## 1.6.9

### Brand-Unified 22-Tool `anyheroes Studio` Cards, Responsive Header Layout & 3D Studio Marketing Showcase

- **22 Brand-Unified 3D Optical Instrument Icons & Adaptive Studio Grid (`plugin-src/assets/anyheroespro-studio-cards-*.png`, `anyheroes-chat-pro.js`, `anyheroes-chat-pro.css`, `chat.html`):** Replaced cropped square photo tiles with 22 transparent RGBA 3D optical instrument icons rendered exclusively in official `anyheroespro` & website design tokens (**Obsidian `#0A0B0E`**, **Royal Sapphire `#2656D7`**, **Ice Blue `#A9C7FF`**, and **Championship Bronze `#DFBD96`**) inside crisp `52×52` instrument lenses while preserving the 3 animated 3D hero department videos unchanged. Fixed narrow docked Premiere panel header overlap (`ahc-top` / `ahc-top-actions` / `ahc-modes`), department filter grid wrapping, and `1 → 2 → 3` column adaptive card widths with zero button overlap or clipped Arabic/English titles.
- **3D Studio Video Showcase on GitHub & Official Website (`README.md`, `website/`, `squarespace/`):** Added a dedicated additive **anyheroes 3D Studio · 22 Tools** motion showcase (**Production**, **Post-Production**, and **Audio Suite**) across GitHub, the bilingual English/Arabic RTL website, and the Squarespace package while preserving every existing hero reaction, walkthrough chapter, classic demo, single-X channel mark, and YC Paxel report untouched.

## 1.6.8

### `Add Captions Pro` 100% Isolated Atomic Preset & Style Engine

- **Zero Cross-Preset Bleed (`plugin/js/addCaptions.js`, `plugin-src/js/caption-studio.js`, `plugin-src/css/caption-studio.css`):** Rebuilt `applyCaptionPreset` onto an atomic `PRESET_BASELINE_DEFAULTS` reset so switching across any preset (`Smart Box`, `Royal Sapphire`, `Bronze Prestige`, `Ruby Cinema`, `Midnight Ice`, `Hormozi`, `Reveal on black`, `Outline`, `Box follow`, `Small text`, `One word`, or user-saved custom presets) applies a 100% self-contained look with zero leftover karaoke boxes, purple active-word pills, yellow text highlights, 30% reveal opacity dimming, or color overrides from previous presets.
- **Cohesive Palette, Motion, Word-Grouping & Custom Preset Sync:** Synchronized active preset card state (`aria-pressed="true"`), branded color palette buttons, X/Y screen position anchors, outline/shadow color chips, 60fps text/keyword motion selectors, automatic word-per-line chunk re-partitioning (`1 → 3 → 6` words), and full-state custom preset saving & editing.

## 1.6.7

### Full-Stack 22-Tool `anyheroes Studio`, 3D Nano Banana 3 + Seedance 2.5 Artwork & 36 Bundled MOGRTs

- **Full Frontend + Backend 22-Tool `anyheroes Studio` (`chat-studio.cjs`, `anyheroes-chat-pro.js`, `anyheroes-chat-service.js`):** Generated bespoke **Nano Banana 3** 3D card illustrations for all 22 Studio tools and **Seedance 2.5** 3D hero-character department animations; added instant tool search, multi-step workflow indicators, per-tool parameter selectors, live Premiere playhead frame capture (`anyheroesproExportFrameAtTime`), automatic cloud output download + Premiere Project bin import (`anyheroesproImportStudioAsset`), and direct working-copy timeline execution for local tools.
- **Add Captions Pro — 36 Bundled `.mogrt` Templates, 10 Presets & 10 Motion Physics Modes:** Bundled 36 Premiere Pro `.mogrt` templates (12 designs × `9:16`, `16:9`, `1:1`) with a dedicated **Premiere MOGRT Studio** card inside `Add Captions Pro`, 10 harmonized style presets, and 10 60fps text/keyword motion effects.
- **100% `anyheroespro` Identity Audit:** Removed every remaining foreign internal comment/log identifier across JS, JSX, and worker modules, enforced by `scripts/test-studio-and-captions-v167.cjs`.

## 1.6.6

### Master 1 & Master 2 Live 6-Stage Progress Cockpit + Super Intelligence Fal Voice Timeline Replacement

- **Master 1 & Master 2 6-Stage Production HUD (`plugin-src/js/master-progress.js`, `plugin-src/css/master-progress.css`, `main.js`, `hostscript.jsx`):** Added a real-time 6-stage progress cockpit in official `anyheroespro` Obsidian (`#0A0B0E` / `#11141C`), Royal Sapphire (`#2656D7`), Ice Blue (`#A9C7FF`), and Championship Bronze (`#DFBD96`) tokens. Docks the animated hero character beside the live `%` counter, elapsed clock (`MM:SS`), dynamic `ETA` countdown, active stage highlight, and per-stage completion checkmarks (`✓`), backed by real ExtendScript `stageTelemetry` (`clipsFramed`, `zoomTransitions`, `sfxPlaced`, `bgmApplied`).
- **Fal Clean & Enhance Voice Replacement in `Super Intelligence` (`#tabAI`):** Fixed `replaceTimelineAudio` in `_generateFromTimeline` and `_generateDeepgramOnly` so choosing **Clean & Enhance Voice (`veed/clean-audio` + `-16 LUFS`)** replaces the original unprocessed timeline audio on `A1` with the Fal-enhanced `48kHz 24-bit WAV` (preserving cut spans and skipping still images), updates `siRun.snapshot` seamlessly, and displays a confirmation badge in the audio telemetry table.

## 1.6.5

### Rebuilt `Add Captions Pro` Review Inspector & Unified `anyheroespro` Live Caption Review Theme

- **Add Captions Pro Review Rebuild (`#tabAddCaptions → المراجعة`):** Added a unified **Caption Review & Audit Studio** header card (`#ah-cs-review-head`) launching the full **Live Audio & Motion Review Studio** directly from Review alongside instant transcript sync and live cue counters; eliminated redundant legacy accordion headers; fixed `isImportantKeyword` / `isTrueAtomicCompoundText` scope bug and wired `Emphasize words`, `✨ Detect words`, `Clear all`, contextual emoji detection, and inline docked **Find & Replace**; eliminated the legacy cloud profanity download error banner with a built-in offline Arabic/English blocklist/allowlist masking engine (`****`, `S***`, symbols) and bleep sound audition.
- **100% Unified `anyheroespro` Theme for Caption Review (`Super anyheroespro` · `Super Intelligence` · `Add Captions`):** Replaced all legacy pink/violet review buttons, waveform markers, and studio chrome with official `anyheroespro` Obsidian (`#0A0B0E` / `#11141C` / `#171F30`), Royal Sapphire (`#2656D7` / `#1D49C6`), Ice Blue (`#A9C7FF`), and Championship Bronze (`#DFBD96`) tokens.

## 1.6.4

### Native 22-Tool `anyheroes Studio` & Add Captions Pro Motion/Palette Upgrade

- **Native 22-Tool `anyheroes Studio` inside Chat Pro:** Added a 3-department creative & editorial workspace (**Production** · 8 tools, **Post-Production** · 8 tools, **Audio** · 6 tools) styled in `anyheroespro` design tokens with custom 3D hero department animations (`Nano Banana 3` + `Seedance 2.5`), 17 identity-verified 2026 AI models, strict BYOK credit/privacy gates, and offline local execution via `HyperFrames`, `FFmpeg`, `OpenMontage`, `Earshot`, and the 464-tool Premiere Bridge.
- **Add Captions Pro (`#tabAddCaptions`):** Fixed empty preview broken-image icon and horizontal column wrapping in Transcript Review; added full on-video **X/Y screen position controls** (`5–95%` sliders, numeric inputs, 9-zone anchors & live canvas drag sync); added 5 harmonized brand palettes keeping **Classic Emerald (`#0E6640`) + White (`#FFFFFF`) + Orange (`#FD7D00`)** locked as default alongside **Website Royal Sapphire (`#1D49C6`) + Bronze-Gold (`#D97706`)**; added selectable **60fps text & keyword motion effects**, inline AI caption translation, interactive emphasis paint mode, contextual emoji detection, punctuation reset, and bleep audio audition.

## 1.6.3 — website and source (panel package pending)

- Restored the original website hero layout, Setup and FAQ styling. The ten reactions and six walkthroughs retain their original controls and order.
- Added the earlier trailers, engine tour and caption demo in a separate collection on the website and GitHub, alongside both Paxel reports. Paxel reports describe the development process, not certification of the panel or caption accuracy.
- Each X account now uses one large logo with an accessible name. Both profile destinations are unchanged.

## 1.6.2

### Y Combinator Paxel Builder Verification & Motion Showcase

- **Public YC Paxel Verification Reports:** Linked and documented both public **Y Combinator Paxel** builder reports for `anyheroespro` — [**Report #1 (`bxgplxpl`)**](https://paxel.ycombinator.com/results/bxgplxpl) and [**Report #2 (`dyvbgk1l`)**](https://paxel.ycombinator.com/results/dyvbgk1l) (`41` sessions, `100%` Architect & Product Thinker, `162,314` lines across `38` commits, `11` parallel agents, `16h` uninterrupted stretch, and `689` files audited across all `14` on-device L1 code-quality dimensions with zero credential leaks).
- **Interactive Motion Showcase:** Added a deterministic 60-frame/sec HyperFrames motion showcase (`paxel-certificate.webp` / `.gif` + reduced-motion poster fallback) highlighting word-locked bilingual captions, `50ms` waveform silence gates, and verified reports across GitHub, the website (English & RTL Arabic), Squarespace embed, and the Premiere Pro panel **About** view.

## 1.6.1

### 18-Month Production R&D Heritage & Self-Learning Editorial Rules

- **Engineering Evolution ([`docs/EVOLUTION.md`](docs/EVOLUTION.md)):** Added complete technical documentation of the six-phase, 18-month production journey across hundreds of commercial videos — from early **Google AI Studio** `.srt` pipelines (Gemini Flash → Pro → 2.5 Pro) and un-timed raw-waveform silence cutting, to spoken-script storyline editing, semantic word highlighting & blocklists, the **720 Visual Engine** across **10 Super montage styles** (photos, silent B-roll, and spoken dialogue), and the clean-slate `anyheroespro` re-architecture.
- **Continuous Self-Learning (`Montage Memory`):** Highlighted and linked the persistent sequence-diff learning loop (`learnFromSequenceDiff` in `anyheroespro-montage-memory.js`) and daily-refined golden rules (`EDITING_DOCTRINE.md`, `MASTER_CAPTION_RULESET.md`) across GitHub, the website, and the panel About view.

## 1.6.0

### Personal Direct-Text Encrypted Key Vault & Multi-Provider BYOK

- **Direct-text key entry only:** Replaced folder-based key setup with a personal encrypted vault (`~/.anyheroespro/keys.enc`, AES-256-GCM bound to your device and OS user). Paste any key directly as text — it is masked immediately and never stored inside the plugin folder or repository.
- **Distinct Google Gemini (AI Studio) vs Google Vertex AI Platform:** Added separate provider cards, routing, and live connection verifiers for personal **Google Gemini AI Studio** keys (`AIza...` using account tier limits on `generativelanguage.googleapis.com`) and **Google Cloud Vertex AI Platform** direct keys (`AQ....` on `aiplatform.googleapis.com`).
- **Independent per-provider Test & Save:** Dedicated cards with white brand logos, **Test connection**, and **Save** buttons for **Google Gemini**, **Google Vertex AI**, **fal.ai**, **Anthropic Claude** (`sk-ant-...`), and **Deepgram Nova-3**.
- **Chat Pro v2 agent & saved sessions:** Multi-round tool agent with persistent conversation history, rolling summaries, working-copy protection, and explicit Google Gemini / Vertex AI / fal.ai model choices.

## 1.5.0

### Editing and captions

- **Super** brings ten editing modes into a compact 2D layout. Story analysis and cutting remain separate steps.
- **Add Captions Pro** groups text review, templates, styling, motion and export into five inspector tabs.
- Switch between Arabic and English from the panel header. The language choice is saved locally and applies to Chat Pro and Bridge without translating your transcript.
- Open the panel logo to see 25 official links for ANYHEROES and MarGerges Plus. Local character animations can be paused independently of processing.

### Chat Pro and Bridge

- Chat Pro adds a native read of the active Premiere sequence alongside Bridge. Local commands include sequence summaries, gap checks and tool search.
- Seven actions have review cards: create a working copy, create a checkpoint, move the playhead, add a marker, set scale, set volume and **experimentally split a selected clip**. The split requires an eligible clip on a verified working copy; it does not remove footage.
- Optional text AI adds fal.ai model choices, including GPT-6.3 Astra. Availability and charges depend on your account. See the [data and review rules](docs/CHAT_PRO.ar.md).
- The Chat Pro catalog lists 464 tools on 24 pages. Bridge separates prior-list membership (426 included, 38 outside) from current evidence (27 verified reads and seven local checks). These are not counts of completed edits. See the [audit](docs/TOOL_AUDIT.ar.md).

### Upgrading

Back up any local panel changes before installing. The panel ZIP does not include credentials or companion engines. Check your local paths and reopen Premiere after the update.
