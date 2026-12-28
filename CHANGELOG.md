# Changelog — anyheroespro Commercial Cloud Edition

[Subscribe & Activate](https://margergesplus.com/#pricing) · [Download Commercial Installer](https://github.com/margergesplus/anyheroespro/releases/latest) · [Terms & Refunds](https://margergesplus.com/terms.html) · [Privacy Policy](https://margergesplus.com/privacy.html) · [Installation](README.md#install--activate)

## 2.5.0 — Montage 11, rebuilt Chat Pro, caption files and a Windows installer

### Added
- **Montage 11** in the Super tab: ten complete styles (Liquid Glass, Bento Grid, Neo Brutal, Kinetic Type, 3D Clay, Paper Collage, Isometric, Neon HUD, Editorial, Retro Pop). Scenes are chosen from the transcript: hook, point, warning, question, counter, list, comparison, quote and call to action, with 50 animated icons.
- Style previews, an options list and a plan you can read before editing. Chat Pro can run it by name.
- Caption import for SRT, VTT, ASS, SSA, SBV and JSON, translation that updates the timeline, and writing-rule checks.
- Windows installer (.exe). Mac installs from the ZIP with `install.sh`.

### Changed
- Chat Pro plans each request from the sequence and the speech, edits a working copy, and reports each step as confirmed, needing review or failed.
- Caption frames stream from memory to the encoder. The raw files written to disk before could hold up Premiere for minutes on slow drives.
- FFmpeg is found in the Homebrew folders and the installer folder on Mac.

### Fixed
- Captions of one video can no longer be rendered on another.
- Even spacing between words in Arabic, English and mixed lines.
- Voice effects are applied to dialogue on A1 only. Cuts keep every track in sync.
