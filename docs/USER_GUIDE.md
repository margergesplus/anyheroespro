# anyheroespro — User Guide

> **AI montage, transcription and Arabic / English captions for Adobe Premiere Pro.**
> A production of **MarGerges Plus** · [margergesplus.com](https://margergesplus.com) · [anyheroespro@margergesplus.com](mailto:anyheroespro@margergesplus.com)

<p align="center"><img src="../media/engines.gif" width="100%" alt="The five anyheroespro engines"></p>

## Contents

1. [Before you start](#1-before-you-start)
2. [Install](#2-install)
3. [Sign in and activate](#3-sign-in-and-activate)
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
| **An active plan and License Key** | from [margergesplus.com](https://margergesplus.com/#pricing) |

> [!TIP]
> You do not need your own AI keys. The AI services are included in your plan credits.

## 2. Install

- **Windows:** download and open [anyheroespro-v2.6.0-setup.exe](https://github.com/margergesplus/anyheroespro/releases/download/v2.6.0/anyheroespro-v2.6.0-setup.exe). It installs for your account without administrator rights. If Windows shows a warning, choose **More info**, then **Run anyway**.
- **Mac:** download [anyheroespro-v2.6.0.zip](https://github.com/margergesplus/anyheroespro/releases/download/v2.6.0/anyheroespro-v2.6.0.zip), extract it, open Terminal in that folder and run `bash install.sh`.
- **Manual setup on Windows:** extract the same ZIP, right-click `install.ps1` and choose *Run with PowerShell*.

Close Premiere Pro first, then open it again and go to **Window → Extensions → anyheroespro**. The installer downloads FFmpeg when it is missing and keeps your saved settings. To remove the panel on Windows, use **Settings > Apps**.

## 3. Sign in and activate

1. Create your account and choose a plan at [margergesplus.com](https://margergesplus.com/#pricing).
2. Your `AHP-XXXX-XXXX-XXXX-XXXX` License Key arrives by email from `anyheroespro@margergesplus.com` once the payment is verified. It is also saved in your customer account on the website.
3. In Premiere Pro open the panel, sign in with the same email or Google account and paste the key.

Your credits appear in the panel and on the website.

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

Bridge is a searchable list of 464 editing tools, grouped into eight montage stages. Each entry shows its target track, what it needs and whether it was checked in Premiere. An entry in the list is not proof that the action was tested, so read its status first.

### anyheroes Chat Pro

Ask in English or Arabic, for example `What's on my timeline?`, `Summarize sequence` or `Make Montage 11 in the neon style`. Chat Pro reads the sequence and the speech, edits a working copy and reports what Premiere confirmed for each step.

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

## 11. Your data, privacy and safety

- Your video files and Premiere projects stay on your computer.
- Cloud transcription and voice cleanup send extracted audio only. Chat Pro sends your message, sequence statistics and transcript text. Cloud visual tools send the still frame you choose.
- Edits run on a **duplicate sequence**; your original sequence is snapshotted and restorable.
- Full details: [Privacy Policy](https://margergesplus.com/privacy.html).

## 12. Troubleshooting

| Symptom | Fix |
|---|---|
| Panel not in *Window → Extensions* | re-run the installer, then fully restart Premiere |
| License is not accepted | sign in with the email that received the key, then paste it again (section 3) |
| "FFmpeg not found" | re-run the installer |
| Clean & Enhance Voice fails | install Node.js 20+ and re-run the installer |
| Captions show boxes instead of Arabic | install the Arabic font you chose (e.g. Cairo) in the OS |
| Panel looks stale after an update | header **↻ reload** button |

## 13. FAQ

**How is it licensed?** Commercial Cloud Subscription starting at EGP 200 (~$4 USD/mo) for 1,000 monthly credits up to EGP 1,000 (~$20 USD/mo) for 7,000 credits at [margergesplus.com/#pricing](https://margergesplus.com/#pricing), rechargeable anytime.
**Which languages?** Any language your provider supports; Egyptian Arabic + English is first-class.
**Can it break my project?** It works on duplicates and keeps a restorable snapshot.
**Where do I report a bug?** [GitHub Issues](https://github.com/margergesplus/anyheroespro/issues) or anyheroespro@margergesplus.com.

---

<p align="center"><sub>© 2026–2027 MarGerges Plus · Commercial Cloud EULA · Adobe and Premiere Pro are trademarks of Adobe Inc.</sub></p>

## Montage 11

1. Open **Super** and choose **Montage 11**.
2. Pick one of the ten styles. Hover to see it move.
3. Turn off any part you do not want: pauses, framing, colour, voice, captions, transitions or sound.
4. Press **1. Analyze** to read the plan, or **Start one-click edit** to build it on a copy.

The result lists every step. A line marked △ needs your check. Your original sequence is not changed.

## Montages 12 and 13

1. Open **Super** and choose **Montage 12** or **Montage 13**.
2. Pick one of the twelve styles. Montage 12 separates the speaker in chosen moments. Montage 13 separates them for the whole video.
3. Open the title editor to change the colours, font, size and design.
4. Press **Start one-click edit**. The first run downloads the separation tools once, so keep the internet connected.
5. To correct a title later, open the edited sequence, press **Load titles of the open sequence**, change the line and press **Update titles on the timeline**.

Separation works frame by frame, so a long video takes time. Check hair and fast hands before you export. Speaker separation needs 64-bit Windows and has not been tested on a Mac.
