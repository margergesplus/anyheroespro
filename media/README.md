# media

Animated showcase for the README, rendered with **HyperFrames** (HTML + GSAP ? MP4) and converted to GIF with FFmpeg.

| Composition | Output |
|---|---|
| `showcase/hero` | `hero.gif` (1280×640) |
| `showcase/engines` | `engines.gif` |
| `showcase/captions` | `captions.gif` |

Rebuild: `node <hyperframes.mjs> render showcase/<name> -o out/<name>.mp4 --quality looks`, then the palette GIF step in the docs.

`social-preview.png` (1280×640) is the GitHub social card.
