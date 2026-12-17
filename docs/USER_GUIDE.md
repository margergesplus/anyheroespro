# anyheroespro — User Guide

> **AI montage, transcription and Arabic / English captions for Adobe Premiere Pro.**
> A production of **MarGerges Plus** · [margergesplus.com](https://margergesplus.com) · [anyheroespro@margergesplus.com](mailto:anyheroespro@margergesplus.com)

<p align="center"><img src="../media/engines.gif" width="100%" alt="The five anyheroespro engines"></p>

## Contents

1. [Before you start](#1-before-you-start)
2. [Install](#2-install)
3. [Add your keys](#3-add-your-keys)
4. [Tour of the panel](#4-tour-of-the-panel)
5. [Workflow A — Super Intelligence → captions](#5-workflow-a--super-intelligence--captions)
6. [Workflow B — One-click montage with Super anyheroespro](#6-workflow-b--one-click-montage-with-super-anyheroespro)
7. [Workflow C — Master 1 & Master 2](#7-workflow-c--master-1--master-2)
8. [Add Captions — style and place](#8-add-captions--style-and-place)
9. [Live Caption Studio — review before the timeline](#9-live-caption-studio--review-before-the-timeline)
10. [The golden rules (what the AI is allowed to cut)](#10-the-golden-rules)
11. [Your data, privacy and safety](#11-your-data-privacy-and-safety)
12. [Troubleshooting](#12-troubleshooting)
13. [FAQ](#13-faq)

---

## 1. Before you start

| Requirement | Why |
|---|---|
| **Adobe Premiere Pro 2019 (v13) → 2026** on Windows or macOS | the panel is a CEP 9+ extension |
| **FFmpeg** | audio extraction, silence maps, loudness — the installer downloads it if missing |
| **Node.js 20+** *(optional)* | only for *Clean & Enhance Voice* |
| **Python 3.10+** *(optional)* | only for the local Whisper engine |
| **At least one AI key** | Gemini **or** Vertex AI **or** fal.ai (plus Deepgram / ElevenLabs via fal for transcription) |

> [!TIP]
> No key ships with anyheroespro. You only pay the providers you choose, directly.

## 2. Install

### Option 1 — Release zip (easiest)

1. Download **`anyheroespro-v1.5.0.zip`** from [Releases](https://github.com/margergesplus/anyheroespro/releases/latest).
2. Unzip anywhere.
3. **Windows:** right-click `install.ps1` → *Run with PowerShell*.
   **macOS:** open Terminal in the folder → `bash install.sh`.
4. Restart Premiere Pro → **Window → Extensions → anyheroespro**.

### Option 2 — From source

```powershell
git clone https://github.com/margergesplus/anyheroespro
cd anyheroespro
powershell -ExecutionPolicy Bypass -File scripts\install.ps1
```

```bash
git clone https://github.com/margergesplus/anyheroespro && cd anyheroespro && bash scripts/install.sh
```

What the installer does:

| Step | Detail |
|---|---|
| Enables unsigned CEP panels | `PlayerDebugMode = 1` for CSXS 9–12 |
| Copies the panel | `%APPDATA%\Adobe\CEP\extensions\anyheroespro` (Win) · `~/Library/Application Support/Adobe/CEP/extensions/anyheroespro` (Mac) |
| Keeps your keys | an existing `keys/` folder survives re-installs |
| Installs the voice backend | `npm ci` in `modules/clean-voice-backend` when Node 20+ exists |
| Fetches FFmpeg | into `~/.anyheroespro/ffmpeg` when not found on the system |

## 3. Add your keys

Two ways — both activate **instantly**, no restart. The **key pill** in the header turns green when a working AI provider is present.

### A · Drop files in the keys folder

Click the **🔑 key button** in the header → **Open keys folder**, or go to the panel's `keys/` folder directly.

```ini
# keys/keys.txt — one KEY=value per line
GEMINI_API_KEY=AIza...
FAL_KEY=key_id:key_secret
DEEPGRAM_API_KEY=...
ANTHROPIC_API_KEY=...
VERTEX_REGION=us-central1
```

For **Vertex AI**, drop your Google Cloud **service-account `.json`** in the same folder — it is detected automatically.

A second folder, `~/.anyheroespro/keys/`, is also read and survives panel updates.

### B · Paste as text

🔑 → **Keys centre** → paste one or more `KEY=value` lines (or a whole service-account JSON) → **Save & activate**.
A bare key is recognised by its shape (`AIza…` → Gemini, `id:secret` → fal.ai, `sk-ant-…` → Claude).
Text keys are stored encrypted (AES-256-GCM) in `~/.anyheroespro/keys.enc`.

> [!NOTE]
> **Priority:** a value from the folder wins over a saved text value. Delete the file to fall back to the text value.

## 4. Tour of the panel

<p align="center"><img src="../media/hero.gif" width="100%" alt="anyheroespro panel"></p>

| Tab | Icon | Use it to |
|---|---|---|
| **Super anyheroespro** | ✦ sparkles | turn a raw clip into a finished, captioned edit automatically |
| **Master 1** | ♛ crown | precision dialogue editing on the current sequence |
| **Master 2** | ◈ layers | story-level editing: topic coverage, take stitching |
| **Super Intelligence (SI)** | 🧠 brain | transcribe, translate, Dialogue Cut, export SRT/VTT, and set the AI engine |
| **Add Captions** | ▭ captions | style, preview and place word-by-word captions |

The **status bar** at the bottom shows what is running. The **results card** appears under any tab after transcription with *Download SRT*, *Apply to timeline* and *Review in Live Caption Studio*.

### anyheroes Bridge

1. For this updated catalog use the current source build. Use Premiere Pro 2020 or later with the anyheroes engines installed (Node 20.19+). This panel includes the CEP connector; the assistant runs in Antigravity. Do not run a second connector against the same folder.
2. Open a project and sequence. Select **Bridge → Check** beside Keys. Check reads the names locally, not proof that an assistant is connected. Confirm the private local directory matches the client's `get_capabilities` → `runtime.tempDirectory`. The initial default uses `PREMIERE_TEMP_DIR`, then the local `directory` setting in `~/.anyheroespro/bridge.json`, then the OS temporary directory's `premiere-mcp-bridge` subfolder. A saved selection takes precedence.
3. Only use a private, dedicated folder. Never use shared downloads or a synced folder. **Start** allows local MCP commands, including edits, in Premiere. Stop other listeners first. A rejected folder, saved external Stop or pending command requires review in the original connector; do not remove its safety files. **Stop** disables this panel’s automatic startup, not another connector, and does not cancel an in-progress host operation.
4. Ask your assistant to call `verify_premiere_connection` with `backend: cep`. Check the project and sequence before edits. **Start when the panel opens** is opt-in. Closing the dialog leaves the connector running; unloading the extension ends this instance. The activity log is session-only.
5. **Tools** is a versioned index, not permission to execute. English IDs and descriptions are searchable alongside Arabic categories and keywords. Check status and authority. Protected and raw-script entries are reference only. Choose an entry or **Master 1/2** to review and copy a request to your assistant. No automatic chat sync, new command server or timeline change occurs when preparing a request. Always review a duplicate before committing an edit.

**anyheroes Chat Pro:** Open Chat Pro or select **Open in Chat Pro** from Bridge. Try `/help`, `Summarize sequence`, `Find gaps`, `Create working copy` or `/captions`. Browse 464 entries across 24 pages. Optional Text AI can plan up to three steps via GPT-6.3 Astra or another available model. It shares your message, up to three short prior exchanges and numeric timeline statistics; charges may apply. Seven changes support review, including experimental split on an eligible working copy. The review card is the only place to approve a proposed change. See [commands and limits](CHAT_PRO.ar.md).

**Statuses:** 464 catalog entries, not 464 successful edits. Verified read means a recorded readback on a specific host. Local checks, unverified tools, prerequisites, protected actions and unavailable routes are separate. A copied request is not execution. [Evidence](TOOL_AUDIT.ar.md). To migrate a previously shared folder set `legacyDirectory` alongside `directory` in local preferences. Automatic start is reset on migration.

**Operational Montage Map:** the **Montage Map** tab inside Bridge (and [MONTAGE_TOOL_MAP.ar.md](MONTAGE_TOOL_MAP.ar.md)) organizes all 464 tools across **8 ordered montage stages**, linking each tool to its target timeline track (`V1..V3` / `A1..A3`), governing editing & caption rules, and pre/post safety gates, and feeds directly into `AnyheroesproMontageMemory`.

**anyheroes engines:** a read-only card in Bridge shows anyheroes Core and anyheroes Studio as Live, Stopped or Not responding. Both run in the background with no separate window.


Developers: `node scripts/build-bridge.mjs --sync` copies the reviewed panel assets without re-porting editing engines. To regenerate the pinned upstream connector and metadata, run `node scripts/build-bridge.mjs --vendor <trusted-installed-package-directory>` first. Preserve the [MIT notice](../plugin/bridge/LICENSE). The embedded edition omits the upstream updater, chat and headless engine.

## 5. Workflow A — Super Intelligence → captions

1. Open your sequence in Premiere. Select the clip (or nothing, for the whole timeline).
2. **SI** tab → choose the **source** (timeline / selected clip / file) and **language**.
3. Pick the **AI engine** (Vertex AI, fal.ai or Claude Code) and model.
4. Click **Generate**. The progress HUD shows: *extract audio → transcribe → apply golden rules → build captions*.
5. The **results card** appears:
   - **Download SRT** — saves a `.srt` file;
   - **Apply to timeline** — inserts captions on a caption track;
   - **Review** — opens Live Caption Studio (section 9).
6. Optional: **Translate** to another language, or **Dialogue Cut** to remove silences with safe padding.

## 6. Workflow B — One-click montage with Super anyheroespro

<p align="center"><img src="../media/captions.gif" width="100%" alt="Captions demo"></p>

1. Put the raw footage on a sequence.
2. **Super anyheroespro** tab → choose the **mode** (short 30/60 s, long form, or *Full video*) and target length.
3. Choose the engine and options: *Earshot SFX*, *Clean & Enhance Voice*, zoom cadence, captions on/off.
4. Click **Analyze & build**. anyheroespro:
   1. makes **two audio copies** — cleaned for transcription, raw for silence/pitch/LUFS;
   2. transcribes every word with timing and speaker;
   3. classifies each segment (content, rehearsal, retake, crew talk, filler…);
   4. builds the cut on a **duplicate sequence** (your original is never touched);
   5. adds alternating zoom on highlights, SFX on A2, captions on top;
   6. runs the **post-build gate** — no pause longer than 0.50 s survives.
5. Review the **yellow markers** — every judgement call is marked for you.
6. Not happy? **Restore original** brings back the pristine snapshot in one click.

## 7. Workflow C — Master 1 & Master 2

| | Master 1 | Master 2 |
|---|---|---|
| Focus | dialogue precision | story structure |
| Cuts on | silence valleys, zero-crossings | topic axes, cleaner takes |
| Extras | BGM / SFX suite, subtitle style C1, camera & colour | specialty presets, indications engine |
| Output | edited duplicate sequence + markers | edited duplicate sequence + markers |

Steps: open the sequence → choose the tab → set content type and options → **Apply** → review markers.
Settings are remembered per tab.

## 8. Add Captions — style and place

1. Captions from SI or Super anyheroespro arrive automatically (*sync banner* at the top), or click **Sync from AI tab**.
2. Choose a **template**, fonts (Arabic and English separately), colours, highlight colour, box, size and position.
3. Use the **safe-zone overlay** to keep captions clear of TikTok / Reels / Shorts UI.
4. **Find & replace** to fix a word everywhere.
5. **Add to timeline** — captions are inserted as graphics, word-by-word or phrase-by-phrase.

## 9. Live Caption Studio — review before the timeline

Opened from the results card or the SI tab: listen to each caption against the audio, see the motion preview, edit text and timing, then send the approved captions to the timeline or to Add Captions.

## 10. The golden rules

anyheroespro may delete speech for **only eight reasons**:
`interviewer · crew_talk · rehearsal · false_start · retake · filler · stutter · silence`.

| # | Rule | In one line |
|---|---|---|
| 1 | Transcribe fully first | Zero Word Drop; deletion is a later decision |
| 2 | Silence from raw audio | 50 ms RMS at noise floor + 5–6 dB, never on normalized audio |
| 3 | Four kinds of evidence | speaker, meaning, acoustics, position |
| 4 | Catch the guest's rehearsal | rehearsals and crew talk go; the audience version stays |
| 5 | Cross-silence retakes | a long pause alone never deletes a sentence |
| 6 | Take stitching | clean intro of take 1 + completion of take 2, marked |
| 7 | Two cuts per sentence, max | 2–3 frame constant-power crossfades |
| 8 | Review the assembly | no orphan sentence, repeat, or pause > 0.50 s |

Protected content is never cut: numbers, steps, cause → effect, definitions, specialist terms, advice, and the speaker's introduction.

Full texts: [EDITING_DOCTRINE.md](EDITING_DOCTRINE.md) · [MASTER_CAPTION_RULESET.md](MASTER_CAPTION_RULESET.md)

## 11. Your data, privacy and safety

- Audio goes **only** to the AI provider you selected, with **your** key.
- Nothing is sent to MarGerges Plus. No analytics.
- Edits run on a **duplicate sequence**; your original sequence is snapshotted and restorable.
- Keys never leave your machine; `keys/` is git-ignored and CI blocks committed keys.

## 12. Troubleshooting

| Symptom | Fix |
|---|---|
| Panel not in *Window → Extensions* | re-run the installer, then fully restart Premiere |
| Key pill is red | add a Gemini / Vertex / fal key (section 3) |
| "FFmpeg not found" | install FFmpeg or re-run the installer without `-SkipFfmpeg` |
| Clean & Enhance Voice fails | install Node.js 20+ and re-run the installer |
| Captions show boxes instead of Arabic | install the Arabic font you chose (e.g. Cairo) in the OS |
| Panel looks stale after an update | header **↻ reload** button |

Debug: open `http://localhost:8098` in Chrome while the panel is open.

## 13. FAQ

**Is it free?** Yes — MIT licensed. You pay only your AI providers.
**Which languages?** Any language your provider supports; Egyptian Arabic + English is first-class.
**Can it break my project?** It works on duplicates and keeps a restorable snapshot.
**Where do I report a bug?** [GitHub Issues](https://github.com/margergesplus/anyheroespro/issues) or anyheroespro@margergesplus.com.

---

<p align="center"><sub>© 2026 MarGerges Plus · MIT · Adobe and Premiere Pro are trademarks of Adobe Inc.</sub></p>

### 1.5.0 · Context, not assumptions

Chat Pro reads the active sequence locally when the panel is open. Ask “What’s on my timeline?” for duration, video and audio clip counts, and track counts. It does not identify the content of a shot by counting clips. The guarded engines are still required for actions, and unsaved or unresolved projects remain read-only. A pending recovery must be reviewed; reloading does not authorize edits.

Super shows the ten native editing choices as compact illustrated controls. Hover or use the keyboard, select a mode and expand its explanation if needed. Motion is local; disable it using the character control or the operating system’s reduced motion preference.

In Bridge, filter the earlier test history separately from current support. A previous positive response is not a verified mutation. The earlier 426-name list is preserved as history, with 38 entries outside it. Select a tool to inspect its scope, gate and evidence.
