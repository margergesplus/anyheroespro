#!/usr/bin/env bash
# anyheroespro installer for macOS — MarGerges Plus
# Usage: bash scripts/install.sh
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$REPO/plugin"
HERE="$(cd "$(dirname "$0")" && pwd)"
[ -f "$HERE/CSXS/manifest.xml" ] && SRC="$HERE"   # release zip layout
DEST="$HOME/Library/Application Support/Adobe/CEP/extensions/anyheroespro"
[ -f "$SRC/CSXS/manifest.xml" ] || { echo "anyheroespro panel files not found"; exit 1; }

printf '\n  anyheroespro  ·  by MarGerges Plus\n\n'
for v in 9 10 11 12; do defaults write "com.adobe.CSXS.$v" PlayerDebugMode 1; done
echo "  ✓ CEP debug mode enabled"

TMPKEYS=""
if [ -d "$DEST/keys" ]; then TMPKEYS="$(mktemp -d)"; cp -R "$DEST/keys/." "$TMPKEYS/"; fi
rm -rf "$DEST"; mkdir -p "$DEST"
cp -R "$SRC/." "$DEST/"
[ -n "$TMPKEYS" ] && cp -R "$TMPKEYS/." "$DEST/keys/" && rm -rf "$TMPKEYS"
echo "  ✓ panel installed to $DEST"

if command -v node >/dev/null && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ]; then
  (cd "$DEST/modules/clean-voice-backend" && (npm ci --omit=dev --no-audit --no-fund >/dev/null 2>&1 || npm install --omit=dev --no-audit --no-fund >/dev/null))
  echo "  ✓ voice backend dependencies installed"
else
  echo "  ! Node.js 20+ not found — Clean & Enhance Voice needs it (https://nodejs.org)"
fi
command -v ffmpeg >/dev/null && echo "  ✓ FFmpeg available" || echo "  ! Install FFmpeg: brew install ffmpeg"

printf '\n  Done. Restart Premiere Pro → Window → Extensions → anyheroespro\n'
printf '  Add your keys: drop keys.txt / service-account .json into %s/keys\n\n' "$DEST"
