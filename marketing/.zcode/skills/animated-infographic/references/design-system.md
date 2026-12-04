# Signature design system — warm light sketchbook

The style that was approved ("pretty", "for everyday people"): a warm, light,
hand-drawn feel on the project's real light tokens. Use it by default. The
dark neon/dev-tool look was explicitly rejected — only use it if the user asks.

Read the project's real theme tokens and map them to these roles:

| Role                       | Meridian light example                                             |
| -------------------------- | ------------------------------------------------------------------ |
| paper (bg)                 | `--color-surface` `#F8FAFA`                                        |
| card                       | `#FFFFFF`                                                          |
| ink (text/strokes)         | `--color-on-surface` `#191C1D`                                     |
| ink-soft (sub-labels)      | `--color-on-surface-variant` `#424846`                             |
| ink-faint                  | outline-ish `#6B7370`                                              |
| forest (headlines/primary) | `--color-primary` `#051916`                                        |
| gold (accent)              | `--color-gold` `#C5A267`                                           |
| sage / mint (secondary)    | `#4E635E` / `#A9C0BA`                                              |
| line                       | `--color-outline-variant` `#C2C8C5`                                |
| pastels (sticky notes)     | cream `#FDF6E3`, sage-bg `#E9F2EF`, blush `#FBEFF0`, sky `#EDF4FA` |

## Backdrop

- Body + stage background = paper. Dotted grid:
  `background-image: radial-gradient(rgba(5,25,22,0.11) 1.6px, transparent 1.6px); background-size: 48px 48px;`
  with a radial mask fading the edges.
- 2–3 large blurred glows (gold top-right, sage bottom-left, faint violet
  top-left to echo the logo) at low alpha — soft warmth, not neon.
- Stage fades in over 0–0.3s and out near 15s (to paper, no black flash).

## Typography

- Headlines: Georgia serif, 66px, forest, with a **hand-drawn wavy gold
  underline** drawn via `stroke-dashoffset` animation
  (`<svg class="sketch-u"><path class="u-path" data-anim …/></svg>`).
- Labels: system sans; sticky-note words: Chalkboard (macOS) with
  `"Comic Sans MS", "Marker Felt", cursive` fallbacks.
- Mono kickers: `01 · The Feeling` style with a gold square bullet.

## Cards & doodles

- Cards: white, radius 24–28, 1.5px `--line` border, soft shadow
  (`0 14px 34px rgba(5,25,22,0.08)`), consistent across the piece.
- Sticky notes: 116×68 rounded pastels with a 1px hairline border, Chalkboard
  label, gentle swirl/rotate animation inside the thought bubble.
- SVG doodles, all stroked in ink with round caps: a simple person
  (circle head + arc eyes + smile + rounded shoulders), a wobbly cloud bubble,
  a hand-drawn arrow, a rough stamp ring + check, a coffee cup with rising
  steam. Stroke-draw them with `stroke-dasharray`/`stroke-dashoffset` keyframes.
- Footer caption: centered, mono, uppercase, ink-faint, 12.5px, letter-spacing
  0.16em — same slot on every output (the article's "footer placement").

## Story structure (three acts + sting)

1. **The Feeling** (0–4.2s) — the human problem: a person with a thought bubble
   full of swirling content notes. _"Information is easy to find. Understanding
   is not."_
2. **How It Works** (4.2–9.6s) — everyday-language steps as cards
   (_It collects · It cleans · It adds context · It ranks_) on a self-drawing
   timeline with a traveling dot, ending in a gold outcome card
   (_10 minutes to read your brief_).
3. **The Result** (9.6–13.5s) — the REAL screenshot in a photo frame with a
   hand-drawn arrow, a "✓ 10 min" stamp, a coffee doodle.
4. **Brand sting** (13.9–14.8s) — real logo + wordmark + tagline, then rest.

## Timeline conventions

- All `@keyframes` in ONE global timeline (`1% = duration/100`; 15s default
  → 0.15s per 1%); every animated element carries `data-anim` and
  `animation: <name> <duration> linear both;` (the `[data-anim]` base rule
  sets duration/fill; each element sets its name).
- **Pacing: each act holds 3–5s** depending on readability — text-heavy acts
  (the "how it works" cards) hold the longest, visual acts slightly shorter,
  the brand sting ~1.5s. Total loop is typically 15s. Entrances happen early
  in each act so the full scene is readable for the rest of the act.
- Per-keyframe easing where needed: `animation-timing-function` inside the
  starting keyframe (`cubic-bezier(0.16,1,0.3,1)` for pop-ins).
- Every opacity fade-out needs an explicit `opacity: 1` hold stop right before
  it, or the element fades gradually the whole time.

## Layout families (the template gallery)

Ten layout templates ship in `marketing/infographics/` — all on the sketchbook
system above, all 15s loops with the same pacing contract (scene holds
3–5s, sting ~1.5s). Pick a family before designing a new infographic; prefer
duplicating an existing template over inventing a new layout.

| Family        | Motion grammar                                                                                                                            | Template        |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Circuit hub   | center badge; elbow traces stroke-draw outward once, then a dash pulse keeps travelling along each trace while boxes stay static          | `circuit-hub`   |
| Orbit         | static dashed ellipses; dots orbit continuously (parametric translate keyframes, ~8 stops per revolution)                                 | `orbit`         |
| Ticker        | a marquee ribbon slides (translateX by exactly one duplicated set width for a seamless loop), stops and dims while the calm card pops     | `ticker`        |
| Slider        | slides cross a clipped stage panel (enter from right / exit left, 0.75s), synced progress bar + dots + a stepping swipe arrow             | `slider`        |
| Living poster | one fixed composition; only ambient loops (steam ×2, note bob, sparkle twinkle) — motion as punctuation                                   | `living-poster` |
| Stack flow    | lanes top→bottom: dark label chip → connector line draws → cards pop; traveling gold dot per lane                                         | `stack-flow`    |
| Before/after  | two half-scenes; before fades as a gold arrow draws across, after pops                                                                    | `before-after`  |
| Numbers       | stat cards scale in; tally ticks light up sequentially (decoration, not data)                                                             | `numbers`       |
| Roadmap       | straight segments with rounded joins; a dot travels each segment while it draws; pins + labels light at arrivals, alternating above/below | `roadmap`       |
| Checklist     | rows slide in; box fills gold and the check stroke-draws; a "done" stamp lands last                                                       | `checklist`     |

Template contract (all eleven follow it):

- `{{TOKENS}}` are generic dotted paths resolved against `content.json`
  (uppercase token → lowercase path; numeric segments index arrays), so each
  layout carries its own schema and the studio form is generated from it.
- Render outputs are named per infographic: `<id>-loop.gif`, `<id>-loop.mp4`,
  `poster.png`.
- Fixed-count repeated items (cards, lanes, rows) are per-index tokens baked
  into the template — no generator-side HTML assembly needed for new layouts
  (`{{NOTES_HTML}}` / `{{STEPS_HTML}}` are used by `todays-brief` and its
  generic sibling `digest`).

### Templates carry sample content, real work carries real content

Templates (`"template": true` in `content.json` — everything except
`todays-brief`) ship with a **fictional sample brand** (MERIDIAN, neutral
`assets/logo.png` mark, placeholder stories) so nothing accidentally claims
something false. `digest`'s result scene shows a dashed
"your screenshot here" placeholder SVG. When building for real: replace every
field, drop the real logo/screenshot into `assets/`, and update
`brand.logo` / `act3.screenshot` paths. Copies made via the studio's
**Start building** already drop the template flag.

### Stroke-draw hold stops (the "line comes back" bug)

Every animated stroke property needs hold stops exactly like opacity — and
`stroke-dashoffset` is the sneaky one. If a `@keyframes` block declares
`stroke-dashoffset` for the draw (e.g. `600 → 0`) but the later hold/fade stops
omit it, the paused-WAAPI replay adds an **implicit end keyframe with the
element's base CSS value** (the full offset) — so after completing, the stroke
silently **un-draws backward** during the hold/fade ("خط فلش برمی‌گرده عقب").
Rule: once a keyframes block reaches `stroke-dashoffset: 0`, **every later
stop in that block must repeat `stroke-dashoffset: 0`** (or its final value,
for marching-dash pulses).

Related: an arrow must be **two separate paths** — the line and the head, each
with `stroke-dasharray` ≈ its own length, drawn in sequence. A combined
`d="M… M…"` path with one dasharray makes the head visible while the line is
still drawing (reads as the line coming back backward).
