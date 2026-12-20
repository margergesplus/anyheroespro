# Engineering Evolution — 18 Months of Real Production R&D

**anyheroespro** is not a weekend prototype. Its public `v1.x` codebase is a ground-up, clean-slate open-source re-architecture built on **18 months of daily R&D and hundreds of real commercial video productions** at **[MarGerges Plus](https://margergesplus.com)** (founded 2019; professional editing since 2013).

---

## 1. The Six Engineering Generations (From Google AI Studio SRTs to `anyheroespro`)

| Phase | Era & Core Shift | What Was Built & Learned in Production |
| --- | --- | --- |
| **Phase 1 · Google AI Studio & First SRT Pipelines** | Early R&D (Pre-plugin workflows) | Started inside **Google AI Studio** with early **Gemini Flash** (and later Gemini Pro → **Gemini 2.5 Pro**) to turn raw Arabic/English speech into structured `.srt` files without breaking Egyptian colloquial phrasing (`إزاي`, `دلوقتي`, `عايز`) or transliterating spoken English terms (`Instagram`, `Laser`, `High Heels`). |
| **Phase 2 · Un-timed Silence & Waveform Engineering** | Acoustic cutting without word timestamps | Built dual-stream FFmpeg audio analysis: a normalized stream (`dynaudnorm` + vocal bandpass `80Hz–8kHz`) strictly for STT accuracy, and a separate **un-normalized raw PCM stream** for `50ms` RMS silence mapping, zero-crossing snaps, `80–120ms` vocal handles, and a post-build silence gate (`> 0.50s = 0`) so cuts never clip low-energy Arabic consonants. |
| **Phase 3 · Spoken-Script & Storyline Editing** | Editorial reasoning over raw automation | Moved beyond mechanical silence cutting into **listening to the dialogue as a script**: classifying takes, false starts, off-camera crew directions, and intentional emphasis (`خطوة بخطوة`) vs mistakes (“Tuesday — sorry, Thursday”), then rebuilding captions **strictly from the surviving timeline words** after the cut. |
| **Phase 4 · Effects, Motion, Word Semantics & Guardrails** | Meaning-driven visual & caption rules | Codified the **Master Golden Rules** ([`EDITING_DOCTRINE.md`](EDITING_DOCTRINE.md) & [`MASTER_CAPTION_RULESET.md`](MASTER_CAPTION_RULESET.md)): atomic compound entities (full company names, doctor titles, greetings like `السلام عليكم ورحمة الله وبركاته`, numbers + units, zero orphan prepositions, zero Franco-Arabic), semantic keyword highlighting vs blocklisted filler tokens, and synced SFX/zoom choreography. |
| **Phase 5 · The 720 Visual Engine & 10 Super Montage Styles** | Multi-modal timeline direction | Unified **silent photos, silent B-roll, and spoken A-roll** through the **720p Visual Event Director** and **10 specialized Super styles** — from *First Cut*, *Review Room*, *Story Select*, *Clean Cut*, *Multi-Cut*, *Guest Focus*, *Event Voices*, *Documentary*, and *Conference Voiceprint* up to Mode 10 (*Signature Cut / الإخراج المتكامل*). |
| **Phase 6 · Clean-Slate Re-Architecture (`anyheroespro v1.x`)** | Modern foundation & open-source release | Earlier generations (developed internally as *Bebo Caption / Bebo Cut Pro Lab*) accumulated monolithic technical debt from older AI models. Leveraging modern frontier reasoning models (**Claude Opus**, **Gemini Carbon / 2.5 Pro**, **OpenAI GPT-6.3 Astra**), we rebuilt the architecture cleanly module-by-module as **anyheroespro**: a 464-tool contract-verified Premiere Bridge, a Bebo-parity multi-round **Chat Pro v2** agent, a **Personal Direct-Text Encrypted Key Vault (`v1.6+`)**, and **370+ automated regression tests** in CI. |

---

## 2. Continuous Self-Learning Editorial Memory (`Montage Memory`)

Every manual adjustment an editor makes on a sequence should make the next edit smarter instead of repeating the same mistake:

- **Persistent Local Learning (`~/.anyheroespro/montage_memory/`):** [`anyheroespro-montage-memory.js`](../plugin-src/js/anyheroespro-montage-memory.js) records produced plans (`montage_log.jsonl`), content-family style profiles (`style_profiles.json` across medical tips, promos, conferences, testimonials, and campaigns), and weighted editorial lessons (`lessons.jsonl`).
- **Sequence-Diff Feedback Loop (`learnFromSequenceDiff`):** Comparing the initial AI cut against the editor’s final approved Premiere sequence extracts concrete rules (pacing, kept vs dropped clauses, hook choices, keyword hits) and feeds the top weighted lessons directly back into future **Super** and **Chat Pro** director prompts.
- **Daily Rule Refinement:** Rules in [`EDITING_DOCTRINE.md`](EDITING_DOCTRINE.md) and [`MASTER_CAPTION_RULESET.md`](MASTER_CAPTION_RULESET.md) are continuously refined from daily commercial client deliveries so every rule is battle-tested on real Arabic/English timelines.
