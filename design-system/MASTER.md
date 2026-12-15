# anyheroespro — Design System (MASTER)

Source of truth for the **plugin panel** and the **website**. Derived from the two logos in `D:\margergesplus`
(`anyheroes.jpg` → royal blue family, `margergesplus.jpg` → charcoal / crimson / bronze), then filtered through
ui-ux-pro-max (`--design-system`, pattern "Real-Time / Operations Landing", style "Soft UI Evolution", Inter typography).

> The ui-ux-pro-max palette suggestion (indigo on light lavender) was **overridden** by the brand palette below:
> the brand marks are the stronger constraint, and the plugin lives inside Premiere's dark UI.

## Color tokens (dark-first)

| Token | Hex | Source / role |
|---|---|---|
| `--ahp-bg` | `#0A0B0E` | MarGerges Plus deep charcoal — app background |
| `--ahp-surface` | `#111216` | panel surface |
| `--ahp-surface-2` | `#1A1D24` | cards, inputs |
| `--ahp-surface-3` | `#2C2E37` | raised / hover |
| `--ahp-border` | `#2A2F3A` | hairlines |
| `--ahp-text` | `#EEF1F8` | primary text (15.9:1 on bg) |
| `--ahp-text-muted` | `#9AA3B8` | secondary text (7.4:1 on bg) |
| `--ahp-primary` | `#4472D9` | anyheroes royal blue — primary action |
| `--ahp-primary-strong` | `#1D49C6` | pressed / gradient start |
| `--ahp-primary-deep` | `#112B98` | gradient end / glow |
| `--ahp-primary-soft` | `#BACBEF` | text-on-dark highlight |
| `--ahp-bronze` | `#B08D6A` | MarGerges bronze (lifted from `#826750` for contrast) — premium accents, Master tabs |
| `--ahp-crimson` | `#B3202B` | MarGerges crimson (lifted from `#671319`) — destructive, record, "live" |
| `--ahp-success` | `#22C58B` | success |
| `--ahp-warning` | `#F2B544` | warning |

Signature gradient: `linear-gradient(135deg,#1D49C6 0%,#4472D9 45%,#524FA6 100%)` (blue → anyheroes violet-blue).
Premium gradient: `linear-gradient(135deg,#826750,#B08D6A 50%,#E3C9A6)`.

## Typography
- UI / body: **Inter** 400/500/600/700 (Arabic fallback: **Cairo**). Panel base 13px (CEP density), web base 16px.
- Display: **Inter Tight** 700/800, tight tracking −0.02em.
- Mono: **JetBrains Mono** (timecodes, logs).

## Tab identity (plugin)
| Tab | Accent | Icon (Lucide) |
|---|---|---|
| Super anyheroespro | primary blue | `sparkles` |
| anyheroespro Master 1 | bronze | `crown` |
| anyheroespro Master 2 | violet-blue `#7C83F2` | `layers` |
| Super Intelligence | soft blue | `brain` |
| Add Captions | crimson | `captions` |

## Effects & motion
- Radius 10 / 14 / 20. Soft shadows `0 8px 24px rgba(0,0,0,.45)`; focus ring `0 0 0 3px rgba(68,114,217,.45)`.
- Transitions 150–250ms `cubic-bezier(.2,.8,.2,1)`; website stagger 300–450ms; always honor `prefers-reduced-motion`.

## Rules
- SVG icons only (no emoji in new chrome), visible focus, 4.5:1 contrast min, 44px touch targets on web.
- Web responsive at 375 / 768 / 1024 / 1440. RTL supported (`dir="rtl"` for Arabic content).
