# Meridian Marketing Rules

Apply these rules to every task in this folder, even if skills are unavailable.
Meridian is the marketing project name; Vorynth is only a product/example name
when it appears in an infographic's real content or assets.

## Where To Edit

- `infographics/<id>/content.json`: text, labels, and asset paths only.
- `infographics/<id>/template.html`: HTML structure and `{{TOKENS}}` only.
- `infographics/<id>/style.css`: layout, animation, timing, and visual style.
- Never hand-edit `preview.html` or `dist/`; regenerate them.

## Content And Design

- Use the real logo and real product screenshot from `assets/` for a real
  infographic. Never fabricate stories, dates, citations, metrics, or product UI.
- Write in plain, human language. Use the light Meridian sketchbook palette:
  paper, forest ink, gold accent, white cards, and restrained pastels.
- Keep headline and body text readable at 1920x1080. Do not overlap text,
  strokes, cards, or screenshots.
- Treat every template as an English LTR social asset unless the request
  explicitly changes its audience or language.

## Design Direction

- Ground every infographic in one concrete subject, audience, and job before
  changing the visual design. Let the real product, brand, and story determine
  the composition; do not default to a fashionable generic layout.
- Choose one memorable visual or motion moment per piece, then keep the rest
  quiet and disciplined. Remove decoration that does not clarify the story.
- Use numbers, steps, dividers, and labels only when they communicate real
  order, grouping, or meaning. They are not filler decoration.
- Before release, check hierarchy at a glance: one clear focal point, readable
  copy, sufficient contrast, and no color-only meaning.
- The sketchbook system is the dependable default, not a restriction. When the
  brief calls for a different voice, choose an original editorial, technical,
  spatial, playful, or sci-fi direction that still respects the real content,
  readability, and release checks.
- Do not recreate a supplied reference image. Extract only its abstract layout
  idea, then produce a new composition, illustration language, and motion.
- Every gallery template must have its own structural and motion signature.
  Never duplicate another template's markup/CSS and merely rename, recolor, or
  relabel it. A new family must still look distinct in a grayscale silhouette.
- The supported direction families are Editorial Field Guide, Technical Systems
  Map, Spatial Orbit Atlas, Object Metaphor, Timeline Terrain, High-Tech Signal
  Dashboard, Sci-Fi Constellation, and Quiet Static Poster. Treat these as
  creative starting points, not fixed layouts to copy.
- Raw templates are complete blank systems, not lower-quality placeholders.
  They must use the same deterministic timing, hierarchy, and finish as the
  authored examples while remaining easy to replace with real content.

## Animation Contract

- Use one 15-second global timeline: `1% = 0.15s`.
- Never use negative `animation-delay`.
- Every animated element needs all three: `data-anim`, `animation-name`, and a
  matching `@keyframes` rule. Keep `[data-anim]` at 15 seconds with `both` fill.
- Give readable scenes an explicit `opacity: 1` hold before fading.
- After an SVG stroke reaches `stroke-dashoffset: 0`, repeat that value in every
  later keyframe so the stroke cannot draw backward during capture.
- Keep the main composition visible through about 89%, fade it out by 92%, and
  start the brand sting at 92.5% or later. Never overlay the brand on the
  product scene.
- Fade the stage to the paper background at loop end. Never flash black.
- For a still preview, set optional `poster_at` in `content.json` to a readable,
  fully composed moment from `0.05` to `0.95`; the default is `0.55`.

## Gallery Contract

- Every template needs a searchable name, category, family, and description.
- Preserve hover-to-play, click-to-replay, and Enter/Space replay. Restart by
  recreating the preview iframe with a fresh query value; never leave a finished
  preview that cannot be watched again.
- Do not publish a template card until its preview, poster, GIF, and MP4 have
  all passed the release check.

## Geometry Contract

- Align connected elements by centerline: `centerY = top + height / 2`.
- For a horizontal lane, chip, line, dot, and cards must share a centerline
  within 2px.
- Use z-index order: trace `1`, card `2`, hub/badge `3`.
- Confirm CSS selectors match the actual HTML. Do not rely on wrapper selectors
  when the markup has no wrapper.

## Required Release Check

1. Read the target `template.html`, `style.css`, and `content.json` first.
2. Render: `node cli.mjs render <id> --probe`.
3. Inspect frames near 2s, 6.5s, 12s, and 14.2s, plus the specific broken time.
4. Verify: no unresolved `{{TOKEN}}`, no negative animation delay, no blank
   poster at 85%, no unintended overlap, and no scene behind the final brand.
5. Verify the MP4 is H.264, 1920x1080, yuv420p, and 15 seconds. Upload MP4 to
   LinkedIn; GIF is for platforms that animate GIF uploads.

## Scope

- Make the smallest change that fixes the proven problem.
- Preserve unrelated user work and never reset or delete project files.
