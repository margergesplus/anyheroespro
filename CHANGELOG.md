# Changelog — anyheroespro Commercial Cloud Edition

[Subscribe & Activate](https://margergesplus.com/#pricing) · [Download Commercial Installer](https://github.com/margergesplus/anyheroespro/releases/latest) · [Terms & Refunds](https://margergesplus.com/terms.html) · [Privacy Policy](https://margergesplus.com/privacy.html) · [Installation](README.md#install--activate)

## 2.6.0 — Montages 12 and 13, title editor and media library

### Added
- **Montage 12:** twelve depth styles. The speaker is separated in the strongest moments, one set stands behind them for the whole video, and the key word sits in between.
- **Montage 13:** the speaker is separated for the full video over one moving background per style.
- **Title editor** for Montages 11, 12 and 13: text, colours, font, size and design. Titles can be loaded and updated after the edit.
- A media library of 258 moving icons, 124 still icons and 90 music tracks, chosen from the speech.
- The separation tools are prepared on the first run on 64-bit Windows. Every file is checked before use.

### Changed
- Sound effects come from one plan, at least 5 seconds apart, and are placed after the captions.
- Transitions use light only, so no dark frame appears between shots.
- Caption shapes are 98% solid.

### Fixed
- Words no longer leave the caption shape in the review window.
- Starting a montage on a second video no longer reuses the cut or the speech of the first one.
- A caption no longer repeats the title that is on screen.
- Shading stays inside the separated scenes and no longer covers the whole video.

### Known limits
- Montage 13 has completed a full run in Premiere Pro 26.3 on Windows with a short vertical video. Longer videos have not been tested, so review the result before delivery.
- Speaker separation has not been tested on a Mac.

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
