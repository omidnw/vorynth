---
name: infographic-debugging
description: Fix and verify Meridian marketing infographic templates in marketing/infographics/<id>/. Use whenever an animation looks broken, elements are misaligned or overlap, lines miss cards, a scene fades too early, a poster is blank, or an output must be made reliable for LinkedIn. Follow the deterministic inspect -> smallest fix -> render -> verify workflow, even when using a lightweight model.
---

# Meridian Infographic QA

This is a low-guesswork runbook. Do not redesign the piece while fixing a bug.
Use evidence from a rendered frame or probe, change the smallest source rule,
then re-render and verify the same issue is gone.

## Source Of Truth

- Edit `infographics/<id>/template.html` for markup and `style.css` for layout, motion, and timing.
- Edit `content.json` only for copy and asset paths.
- Never edit `preview.html` or `dist/`; both are generated.
- Product scenes must use the real asset in `assets/`. Template placeholders are allowed only in templates marked `"template": true`.
- The loop is 15 seconds: `1% = 0.15s`. Do not use `animation-delay`.

## Required Workflow

1. Read `template.html`, `style.css`, and `content.json` before changing a template. Identify the element and its `animation-name`.
2. Generate and inspect a frame at the broken moment. For geometry bugs, use `getBoundingClientRect()` or the capture probe; do not move elements by eye.
3. Make the smallest source edit. Keep the existing palette, type scale, and motion grammar unless the request is a redesign.
4. Run `node cli.mjs render <id> --probe` from `marketing/`.
5. Verify the MP4, GIF, and poster exist. The MP4 must be 1920x1080, H.264, yuv420p, and 15 seconds. The poster at 85% must contain the final meaningful composition, never an empty grid or a brand overlap.

## Non-Negotiable Motion Contract

- Every animated element needs `data-anim`, an `animation-name`, and matching `@keyframes`. Removing any one makes deterministic capture skip that element.
- Keep `animation-duration: 15s` and `animation-fill-mode: both` on `[data-anim]`.
- For SVG draw animations, leave CSS spelling as `stroke-dashoffset`; the capture tool converts it to WAAPI camelCase. After a stroke reaches `0`, every later keyframe in that block must also state `stroke-dashoffset: 0`.
- An element that must remain visible needs an explicit `opacity: 1` hold stop immediately before its fade-out.
- Main content stays readable through about `89%`, fades fully by `92%`, and the brand sting starts at or after `92.5%`. Do not overlay the wordmark on a product scene.
- The stage fades to the paper background near the final frame. No black flash.

## Geometry Rules

- Align connected elements by **centerline**, not by their top edge. `centerY = top + height / 2`.
- For a horizontal lane, chip center, connector path center, traveling-dot center, and every card center must agree within 2px.
- Cards must sit above traces: traces `z-index: 1`, cards `z-index: 2`, hub or badge `z-index: 3`.
- If a selector assumes a wrapper that does not exist in `template.html`, it will never match. Use explicit per-card classes instead.
- Make a card appear when its traveling dot reaches the card, then retain it for the readable scene hold.

## Fast Diagnosis

| Symptom                      | Fix direction                                                                 |
| ---------------------------- | ----------------------------------------------------------------------------- |
| Card or dot is frozen        | Restore `data-anim`, `animation-name`, and the matching keyframe.             |
| Cards overlap or stack       | Check selector-to-DOM match, then set the correct per-card geometry.          |
| Line and box are not aligned | Compare centerlines and change the card or line `top`, not both blindly.      |
| Line redraws backward        | Add the final `stroke-dashoffset: 0` hold to all later stops.                 |
| Content fades during reading | Add an `opacity: 1` hold before the fade.                                     |
| Poster is nearly blank       | Extend the final scene hold through 89%; do not move the poster capture time. |
| Logo overlays product        | End scene by 92%, start sting at 92.5% or later.                              |

## Release Gate

Do not claim completion until all are true:

- No unresolved `{{TOKEN}}` in generated preview.
- No negative `animation-delay`.
- Each probe frame shows the intended active scene and no unintended overlap.
- Poster has meaningful content at 85%.
- GIF is at most 15MB.
- Upload the MP4 to LinkedIn, not the GIF.
