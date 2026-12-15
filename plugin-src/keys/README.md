# anyheroespro — keys folder

anyheroespro ships with **no** keys. Put yours here; they are picked up instantly (no restart).

| File | What it holds |
|---|---|
| `keys.txt` (or any `.txt` / `.env`) | `KEY=value` lines — see `keys.example.txt` |
| `*.json` | a Google Cloud **service-account** key for Vertex AI |

Recognised names: `GEMINI_API_KEY`, `FAL_KEY` (`key_id:key_secret`), `DEEPGRAM_API_KEY`, `ANTHROPIC_API_KEY`, `VERTEX_REGION`.

A second folder is also read: `~/.anyheroespro/keys/` (survives panel updates).
You can instead paste keys in the panel: header key button → **Keys centre** → paste → **Save**.

Everything in this folder except this README and the example is git-ignored.
