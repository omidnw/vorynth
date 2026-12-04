---
name: infographic-debugging
description: Diagnose and fix animation bugs in the Vorynth marketing infographic templates (marketing/infographics/<id>/). Use whenever a template is reported broken — dots don't move, cards overlap or stack, lines draw over boxes or don't reach the hub, text overlaps a stamp/check, elements stay visible behind the brand sting, or a dot and its card are out of sync. This skill teaches the decision process: how to decide WHAT changed and WHY, so fixes land on the root cause instead of random CSS tweaks. Hand it to any AI model (or copy it into a prompt) before asking it to fix an infographic.
---

# Infographic Debugging — root-cause fixes for animation templates

How to turn "this template looks wrong" into a precise, verified fix. The
whole trick is evidence over guessing: every element position/opacity is
probe-able at any time, so there is never a reason to guess at geometry,
z-index, or timing.

## When to use

- Any bug report about an infographic: "dots don't move", "cards stack on
  each other", "lines draw over the boxes", "the line doesn't touch the
  center circle", "text goes into the check", "the last slide's dot/box
  stays behind the logo", "the card should appear when the dot arrives".
- Before handing an infographic-fix task to another model — attach this
  skill so it follows the same evidence-first workflow.

## Preconditions

- The repo has the studio + capture tooling working:
  `cd marketing && node lib/pipeline.mjs <id> --dur 15 --fps 20`.
- Templates are split: `infographics/<id>/template.html` (markup + `{{TOKEN}}`
  placeholders) and `infographics/<id>/style.css` (all styles + `@keyframes`).
  `lib/generate.mjs` inlines `style.css` at render time — edit the two source
  files, never `preview.html` or `dist/`.
- Frames are captured by `lib/capture.mjs`, which REPLACES every CSS
  animation on a `[data-anim]` element with a paused WAAPI animation and
  seeks it to the capture time.

## The capture contract (the #1 source of "it doesn't move" bugs)

`capture.mjs` finds animations like this:

```js
const name = getComputedStyle(el).animationName;  // read from CSS
if (!kf[name]) continue;                           // no match → SKIPPED
el.animate(kf[name], { duration: dur, fill: "both" });
```

Consequences — every animated element MUST satisfy all three:

1. **`data-anim` attribute** on the element.
2. **`animation-name: <keyframes-name>` in the element's CSS.** If the CSS
   has no `animation-name`, `getComputedStyle().animationName` returns
   `"none"`, the keyframes lookup fails, and the element is silently
   SKIPPED — it stays frozen at its static position/opacity. Removing the
   `animation-name` "to avoid a conflict" is a bug, not a fix.
3. **A matching `@keyframes` block** in `style.css`.

Other capture facts:

- Keyframe properties are read as CSS strings; WAAPI needs **camelCase**
  names — `strokeDashoffset`, not `stroke-dashoffset`. A hyphenated name is
  silently ignored (stroke-draw animations go invisible).
- The animation duration is read from CSS BEFORE the stylesheet animation
  is disabled. Keep `animation-duration: 15s` on the `[data-anim]` rule.
- Elements WITHOUT `data-anim` run pure CSS animation — they are not
  seek-controlled. Use them only for static decorations where the default
  (visible) state is fine.

## Workflow

1. **Reproduce, don't guess.** Pick a template id and probe the exact
   elements at several times. Every fix decision below started from a probe.
2. **Identify the root cause** from the probe output (see Rules + Common
   mistakes for the mapping from symptom → cause).
3. **Fix the smallest thing** that addresses the root cause. If a selector
   doesn't match the DOM, fix the selector or the per-element rules — do not
   restyle unrelated parts.
4. **Re-render** the template.
5. **Re-probe** the same timestamps to confirm the fix (positions, opacity,
   overlap), then move on.

### Probing recipe

```bash
# 1. write the preview that Chrome will load
cd marketing && node -e 'import("./lib/generate.mjs").then(m => m.writePreview("<id>"))'

# 2. launch headless Chrome on a free port
PROFILE=$(mktemp -d)
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new \
  --remote-debugging-port=9241 --user-data-dir="$PROFILE" \
  --window-size=1920,1080 --hide-scrollbars --disable-background-networking \
  --disable-default-apps --disable-extensions --no-first-run \
  "file://$PWD/infographics/<id>/preview.html" &

# 3. probe elements at key timestamps (rect = viewport position + size, op = opacity)
node lib/capture.mjs probe "3.3,4.4,6.0,9.0,12.9,13.5" --out /tmp/probe \
  --port 9241 --selectors ".d1,.card,.stamp-check,.stamp-txt"
```

Read the output carefully:

- **Same rect at every timestamp** → the element is frozen (capture contract
  broken: missing `animation-name` or missing `data-anim`).
- **Two elements at the same rect** → overlap/stacking bug.
- **op=1 at times the keyframes say opacity 0** → animation not applied.
- **Text rect intersects a drawing's rect** → overlap; move the text so its
  top clears the drawing's bottom (+ stroke width).

## Rules (decision rules — the WHY of each fix)

- **Probe before changing CSS.** Position, opacity, and z-order are all
  measurable. A one-line probe output beats an hour of staring at CSS.
- **Never remove `animation-name` from an animated element.** It is how the
  capture system discovers the animation. If you suspect a conflict, prove
  it with a probe first — in practice WAAPI overrides the CSS animation and
  there is no conflict to remove.
- **Layering order for hub/trace layouts:** traces at the bottom
  (z-index 1), cards above them (z-index 2), the center hub badge on top
  (z-index 3). "Lines draw over the boxes" = card z-index missing/lower.
- **A trace must start on the hub badge's edge, not near it.** Compute it:
  start = hubCenter + normalize(cardCenter − hubCenter) × hubRadius.
  Eyeballing "close enough" leaves a visible floating stub. The circuit-hub
  badge is centered at (960, 590) with radius 140.
- **Timing sync (dot → card):** a dot that travels distance D over duration
  P% (from start%) reaches position x at:
  `t = startPct + ((x − lineStartX) / D) × P`. A card pops when the dot is
  at the card's center — never before. After popping, the card must still
  hold ~3–5s (scene hold) so it can be read.
- **Hard on/off for one-shot elements:** to appear exactly at 28.5% and
  never before, do NOT rely on the 0%→28.5% ramp — set opacity 0 at 28.4%
  and opacity 1 at 28.5% (and mirror this on the exit). Otherwise the dot
  fades in a full second early.
- **Everything fades before the sting.** The brand sting appears ~72%. Any
  scene element still fading at 66–69% (or with no opacity keyframes at all)
  will ghost behind the logo. Give every element a fade-out that completes
  before ~69%.
- **SVG text y is the baseline.** Text top ≈ baseline − cap height
  (≈15px for a 21px font). When a check/stamp stroke is 8px wide, the
  drawing's visual bottom is path-bottom + 4px. Text baseline must clear
  that. Probe the two rects to confirm.
- **Stamp text must clear the ring arc, not just the check.** A circular
  ring narrows toward its bottom: text that sits between the check and the
  ring's lowest point can still cross the arc at the text's own left/right
  corners (the ring is far narrower at text height than at its center).
  Probe `.stamp-txt` + `.stamp-ring` at the stamp time; the text rect must
  sit fully inside the ring's arc with visible clearance. If it touches the
  line, the ring is too small — enlarge `r` (the digest/checklist/raw
  stamp: 52 → 60 inside a 132/130 viewBox) and keep `stroke-dasharray` ≥
  the new circumference (2π×60 ≈ 377; dasharray 400 still closes). To grow
  the whole stamp further, scale the `.stamp-svg` CSS width/height (viewBox
  unchanged) — ring, check, and text scale together; shift `left`/`top` so
  the ring center stays where it was.
- **Verify selectors against the real DOM.** A rule like `.l1 .stack-card`
  silently never matches if the cards are not nested in a `.l1` wrapper —
  every card then falls back to the base rule and stacks on top of each
  other. If the HTML has no wrapper, set the property per-card instead.
- **Smallest change.** Fix the failing rule; do not redesign the layout, the
  palette, or unrelated keyframes while fixing a bug.

## Common mistakes (each mapped to its root cause)

| Symptom                                              | Actual root cause                                                                                                                                                                                |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Dots/circles never move; frozen at one spot          | `animation-name` missing on the element's CSS (or `data-anim` missing) → WAAPI skips it. Restore both.                                                                                           |
| All cards stacked on top of each other               | A `.l1 .stack-card`-style selector that never matches the DOM; cards fall back to the base `top`. Fix per-card tops.                                                                             |
| Lines draw over the boxes                            | Card `z-index` below the trace layer. Set cards above traces, hub on top.                                                                                                                        |
| Line ends near the center circle but not touching it | Trace start point computed by eye instead of `center + unit × radius`. Recompute.                                                                                                                |
| Text goes into the check / stamp                     | Text `y` (baseline) too high; text top overlaps the stroke's visual bottom. Move text down (or raise the drawing) so the probe shows clearance.                                                  |
| Text on the ring line / ring too small               | Ring radius too small for the text to fit under the check — the ring's bottom arc crosses the text's corners. Enlarge `r` (52 → 60) and keep `stroke-dasharray` ≥ 2π×r so the draw still closes. |
| Dot/box remains behind the brand sting               | Element's keyframes never fade opacity (or fade 69.5–100% — too late). Fade by ~69%.                                                                                                             |
| Card appears before the dot arrives                  | Card pop time set independently of the dot's travel. Compute the dot's arrival time at the card's center and pop there.                                                                          |
| Dot fades in long before its segment draws           | Opacity interpolates from 0% keyframe. Use the hard-switch (28.4% → 28.5%) pattern.                                                                                                              |
| Card text/box overlapping inside a row               | Lane tops wrong or selector miss (see stacking row above); or card entrance `translateY` too small to read as a pop.                                                                             |
| `stroke-dashoffset` animations invisible in capture  | Property not camelCased (`strokeDashoffset`) in WAAPI keyframes.                                                                                                                                 |

## Validation

1. `node lib/pipeline.mjs <id> --dur 15 --fps 20` — renders cleanly
   (`== done == <id>-loop.gif, <id>-loop.mp4, poster.png`).
2. Probe the previously-broken timestamps; confirm:
   - moving elements change rect between timestamps,
   - overlapped elements no longer intersect,
   - opacity is 0 before the sting (~72%) for every scene element,
   - the loop fades to paper at 95.5–100% (stage keyframes), not black.
3. If the fix touched multiple templates (e.g. a stamp appears in several),
   apply the identical fix to every sibling template and re-render each.
