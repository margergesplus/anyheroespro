# Changelog

[Download the latest panel](https://github.com/margergesplus/anyheroespro/releases/latest) · [Installation](README.md#install) · [Documentation](docs/README.md)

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
