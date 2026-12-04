---
name: animated-infographic
description: Build and verify beautiful 15-second HTML/CSS marketing infographics for Meridian — MP4 for LinkedIn, GIF for animated-image platforms, and a poster PNG. Use whenever the user asks for an infographic, promo loop, social video, template, or wants to turn an idea, feature, or screenshot into a branded animation.
---

# Animated Infographic — HTML/CSS → GIF/MP4/poster

Turn a topic into a cinematic, human, brand-consistent animated infographic:
one HTML template (pure HTML/CSS, no JS, no network) → deterministic frame
capture via paused Web Animations API → GIF + MP4 + poster via ffmpeg.

Worked examples in this repo: `infographics/todays-brief/` (the real,
complete piece — "From Noise to a 10-Minute Brief") and `infographics/digest/`
(its generic template sibling with sample content). Every other layout ships
as a template too: sample content, `"template": true` in `content.json`.

## This repo has a studio for non-technical people

The `marketing/` folder is a small zero-dependency Node tool:

- `node server.mjs` (or `pnpm start`) → the **Marketing Studio** web app:
  - `/` — home page (three doors for first-time users)
  - `/templates.html` — the **template marketplace**: every layout as a card
    (hover to play), **Start building** forks a template under a new name
    (strips the `template` flag), **✱ Build with AI** prepares an
    external-AI prompt pinned to that template
  - `/studio.html` — edit every text with live preview, one-click
    "Generate GIF & Video", download links; the list shows only real work
    (templates are filtered out)
  - `/tasks.html` — saved AI prompts: what each asks for, which
    infographic/template it targets, done-marks (`data/studio.json`),
    copy/copy-path/delete
    This is the path for non-technical users — prefer it over the raw
    scripts unless the user is technical or the studio can't run.
- `node cli.mjs list|open|render <id>|new <id>|backup` → the command-line
  face (`backup` tars infographics/ + tasks/ + data/ next to the folder).
- `node lib/pipeline.mjs <id>` → headless render (Chrome → frames → ffmpeg).
- `node lib/capture.mjs` → low-level deterministic frame capture (also usable
  standalone for deterministic frame inspection).
- Content lives in `infographics/<id>/content.json` (text) + `template.html`
  (the animation with `{{TOKENS}}`); `lib/generate.mjs` fills the template.

When creating a NEW infographic: `node cli.mjs new <id> --name "Title"`, drop
a screenshot + logo into `infographics/<id>/assets/`, then iterate in the
studio or by editing `content.json` and running `lib/pipeline.mjs`.

## Purpose

Reliably produce social-ready animated infographics that stop the thumb:
a warm, human story told with motion, on the project's real brand tokens,
with only real product content. One prompt → GIF + MP4 + poster in minutes.

## Choose A Direction

The sketchbook system is the reliable default, not a creative ceiling. Read
`references/creative-directions.md` when the user asks for a fresh, more
editorial, technical, sci-fi, spatial, playful, or static direction. Choose one
layout family that suits the story, make it original, and retain the same
truthfulness and release checks.

## When to use

- "Make an infographic about X", "turn this into an animated GIF/video".
- Any request for a promo loop, product animation, marketing asset, explainer.
- Repeated asks for "more like the last one" — this skill encodes the recipe.

## Preconditions

- Google Chrome (headless), `ffmpeg`, Node ≥ 22 (built-in WebSocket). No npm deps.
- Use this project's built-in tools: `node cli.mjs render <id>` and
  `node lib/capture.mjs`. Do not depend on copied helper scripts.
- For product visuals: **real screenshots** and the brand logo in the local
  infographic `assets/` folder. Never invent sample UI.
- Read the project's theme tokens first (`theme.css` or equivalent) — the
  animation must use the real palette.

## Workflow

1. **Understand the ask.** Topic, audience, platform, duration (default 15s).
   Pacing rule: **each act holds 3–5s depending on how much there is to read** —
   text-heavy acts hold longest, pure-visual acts can be shorter; transitions
   must never feel rushed. Default to a human-first story:
   _information overload → clarity_ (the Amigoscode lesson: "what it is / why
   it matters" framing). Do NOT default to engineer/LLM jargon — that was
   rejected (the dark dev-tool version was also rejected; see Rules).
2. **Gather real assets.** Real screenshot of the relevant product screen,
   real logo, real capability list. Everything shown must be real (Rules).
3. **Edit the existing template** (pure HTML/CSS):
   - One global keyframe timeline: `animation-duration: 15s; animation-fill-mode: both;`
     on every animated element, `1% = 0.15s`, all timing baked into percentages
     (no per-element `animation-delay` offsets).
   - Every animated element gets `data-anim` + its own `@keyframes`.
   - Stage/body background fades in fast at 0s and fades out near 15s so the
     GIF loops cleanly (fade to the page background, not black, on light designs).
   - Use the signature light sketchbook design system (references/design-system.md):
     paper + dotted grid + soft glows, serif headlines with self-drawing wavy
     underlines, rounded white cards, pastel sticky notes, sketchy SVG doodles
     (person + thought bubble, arrow, stamp, coffee), consistent footer caption.
4. **Probe before full render** (cheap sanity gate):
   `node capture.mjs probe "2.0,6.5,12.0,14.2" --selectors ".k1,.h1a,.k2,.k3" --out /tmp/probe`
   Check per-act visibility: opacity 1 for the active act, 0 for others; children
   of animated parents report their own opacity (read the parent instead).
   Also verify stroke-draw elements reach `strokeDashoffset: 0` at their end time.
5. **Pixel-check key zones** on one probe PNG per act with ffmpeg `signalstats`
   (YMIN for ink strokes on light designs, YAVG for content zones; when checking
   the scaled GIF, use scaled crop coordinates — the GIF is downscaled).
6. **Render:** `node cli.mjs render <id> --probe` → `dist/<id>-loop.gif`,
   `<id>-loop.mp4`, `poster.png`. Check the GIF stays ≤ 15MB.
7. **Deliver** with a one-line summary per act and the caveat that LinkedIn
   does not animate uploaded GIFs — the MP4 is the LinkedIn asset.

## Rules

- **Real content only (critical).** Product-visual scenes use the REAL screenshot;
  never fabricate story titles, citations, metrics, or dates in a mock UI.
  Abstract decoration (source-type labels, doodles, taglines) is fine.
- **Human-first story (critical).** Everyday language, universal problem → benefit.
  No RSS/arXiv/GitHub/RFC/AI-jargon in labels unless the audience is explicitly
  technical. The user rejected both the engineer-speak and the dark neon look.
- **Determinism via WAAPI pause+seek.** In `capture.mjs`, animations are parsed
  from the stylesheet and replayed as paused Web Animations API animations seeked
  to `currentTime = t·1000`. NEVER use negative `animation-delay` for capture —
  Chrome preserves an animation's current time when the delay changes, so the
  output silently plays in real time (sped-up, jittery).
- **WAAPI keyframe property names are camelCase.** `stroke-dashoffset` in a
  keyframe is silently ignored → SVG stroke-draw animations (underlines, timeline,
  stamp, arrow) never draw. `capture.mjs` converts CSS names to camelCase
  automatically — don't regress this.
- **Opacity needs hold stops.** Between keyframes, opacity interpolates linearly.
  An element that should stay visible must repeat `opacity: 1` at a stop right
  before its fade-out, or it fades out gradually the whole time.
- **Stroke draws need hold stops too.** Once a `@keyframes` block reaches
  `stroke-dashoffset: 0`, every later stop must repeat it — otherwise WAAPI's
  implicit end keyframe (the base CSS value) un-draws the stroke backward
  during the hold/fade (the "خط فلش برمی‌گرده عقب" bug; see
  references/design-system.md → "Stroke-draw hold stops").
- **All timing in one global timeline.** Never stagger via per-element
  `animation-delay`; bake stagger into the keyframe percentages.
- **Fresh Chrome profile per render** (the pipeline creates it); a stale profile
  restores the previous session and causes phantom probe readings.
- **zsh does not word-split variables** — do not run `$FF -i ...` where
  `FF="env DYLD_LIBRARY_PATH=... ffmpeg"`; inline the env prefix in each call.
- **Brand tokens, never random colors.** Pull the palette from the project theme.

## Common mistakes

- Negative `animation-delay` capture → GIF plays at 5× speed with jitter.
- `stroke-dashoffset` (dash-case) in WAAPI keyframes → stroke draws never show;
  the "timeline line is missing" bug was exactly this.
- Missing opacity hold stop → person/notes visibly fade during their act.
- Probing a child of an animated parent → reads the child's own opacity (1.00)
  and looks "always visible".
- Pixel-checking the scaled GIF with full-resolution crop coordinates.
- Overlapping text: photo/frame rect colliding with a headline or sub-line —
  check bounding boxes via the probe before rendering (the photo was once
  covering the sub-line).
- Oversized GIF → X rejects > 15MB; encode at 1056×594 or smaller by default.

## Validation

- `capture.mjs probe` at 2.0s / 6.5s / 12.0s / 14.2s (or per the design's act
  windows): each act's elements visible exactly during its window; stroke draws
  at offset 0 by their end percentage.
- Pixel zones via `ffmpeg -i frame.png -vf "crop=W:H:X:Y,signalstats,metadata=print" -f null -`:
  ink strokes present (low YMIN on light bg), content zones differ between acts,
  the real screenshot zone shows dark content (low YAVG) only in its act.
- `ffprobe` the MP4: duration == requested, 1920×1080, h264, yuv420p.
- GIF byte size ≤ 15MB; poster shows the clearest settled content moment. Set
  optional `poster_at` in `content.json` (0–1); the pipeline defaults to 0.55.
- Final human check: open generated `preview.html` in a browser to view the live loop —
  the model cannot see images, so the user eyeballs the final look.
