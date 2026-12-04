# Archived — Vorynth infographic, dark "Obsidian" iteration

The previous design of the Vorynth animated infographic, archived per the
user's request ("keep the old ones in a separate `-old` folder").

**Status: superseded.** The active design is the warm light sketchbook version
in `../infographics/todays-brief/` (see its README). The user rejected this
dark neon/dev-tool iteration as "for engineers" — too tech-focused and not
general enough — and asked for a design ordinary people can relate to.

## What this version was

- Dark "Obsidian Intelligence" palette (the app's real dark tokens), mint/gold
  glows, faint grid, floating content chips, streaming bars, glyph symbols.
- Three acts: _The Problem_ (overload chips) → _The Engine_ (Sources →
  Collector → Normalizer → AI Context → Ranked Brief pipeline with a glowing
  signal) → _The Result_ (real Today's Brief screenshot) + brand sting.
- The text was already human-framed ("Information is easy to find.
  Understanding is not." / "Know what matters. In 10 minutes."), and all
  product content was real (real screenshot, real logo, no fabricated data).

## Notes

- `index.html` here is a faithful reconstruction of the final dark iteration
  (the file was overwritten during the redesign). It references the shared
  assets in `../infographics/todays-brief/assets/`.
- It renders with the same pipeline (`node lib/pipeline.mjs todays-brief` from
  `marketing/`) — open it in a browser to preview; not part of any active
  workflow.
- Historical iterations (the first dark draft with tech-source chips and the
  intermediate versions) are not preserved here — only the final state of the
  dark design.
