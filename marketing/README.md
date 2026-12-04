# Meridian

Build animated HTML/CSS infographics (a looping GIF + an MP4 + a poster PNG)
and let **non-technical people** edit them from the browser. Zero npm
dependencies — just Node ≥ 22, Chrome, and ffmpeg.

## Quick start (non-technical — no terminal needed)

Double-click the launcher for your computer:

- **macOS:** `start.command`
- **Windows:** `start.bat` (or `start.ps1`)
- **Linux/macOS terminal:** `start.sh`

The studio opens in your browser on the **Home page**, with three doors:

- **▦ Templates** — the marketplace. Browse every layout (hover a card to
  watch it move), then **Start building** from one, or **✱ Build with AI**
  (describe what you want → get a copy-ready prompt for ChatGPT / Claude /
  ZCode).
- **✎ Studio** — your infographics. Edit every word with a live preview,
  then **Generate GIF & Video** → download cards.
- **☰ Tasks** — the prompts you prepared for an AI: what each asks for, which
  infographic or template it targets, copy / copy-path, done-marks, delete.

From a template card: name your new infographic → **Start building** copies
the template and opens it ready to edit (`/studio.html?select=<new-id>`).

- The **MP4** is for LinkedIn (GIFs don't animate there).
- The **GIF** (≤ 15 MB) is for X, Discord, websites.
- The **poster** is a still image of the result scene.

## Templates (the marketplace)

Every layout ships as a **template**: a folder under `infographics/` with
`"template": true` in its `content.json`. Templates are read-only starting
points — the studio list never shows them; working copies are made through
**Start building** (or `cp -r`, or the AI prompt).

**Templates carry sample content, not real content** — a fictional brand
(MERIDIAN, with the neutral ring-and-dot `assets/logo.png`) and placeholder
stories, so nothing you ship accidentally claims something false. Replace
everything with your own words. The one real piece is `todays-brief/` —
Vorynth's actual brief with the real screenshot.

| id                | layout style                                                                     |
| ----------------- | -------------------------------------------------------------------------------- |
| `digest`          | the full story: feeling → how it works → result, with a product screenshot frame |
| `circuit-hub`     | center badge, circuit traces draw out to six static cards                        |
| `orbit`           | dashed ellipse rings; dots orbit the center card continuously                    |
| `ticker`          | marquee word ribbon slides, stops, dims; one gold card pops                      |
| `slider`          | three slides cross a fixed stage panel, with progress bar + dots                 |
| `living-poster`   | one fixed poster, quiet ambient motion (steam, bobs, sparkles)                   |
| `stack-flow`      | lane/timeline stack: label chip → line draws → cards pop                         |
| `before-after`    | two scenes joined by a drawn gold arrow                                          |
| `numbers`         | three stat cards with tally ticks that light up one by one                       |
| `roadmap`         | winding hand-drawn road; milestone pins light up                                 |
| `checklist`       | five rows check off one by one, ending with a "done" stamp                       |
| `field-guide`     | indexed educational guide with three readable rows                               |
| `signal-compare`  | dark technical comparison with layered status rows                               |
| `decision-paths`  | three-column decision comparison with explicit outcomes                          |
| `learning-ladder` | vertical three-level learning or maturity path                                   |

**Blank shells** — `example` (the minimal skeleton) plus `raw-circuit`,
`raw-stack`, `raw-slider`, `raw-checklist`: same layouts with pure
placeholder words, for topics none of the designed samples fit.

Every template uses the same `{{TOKEN}}` contract — tokens are generic dotted
paths resolved against `content.json` (`{{LANES.1.CARDS.2.T}}` →
`content.lanes[1].cards[2].t`), so each template can carry its own schema and
the studio's edit form is generated from it automatically.

The `digest` template's result scene shows a dashed **"your screenshot here"**
placeholder (`assets/screenshot-placeholder.svg`). For a real product scene,
drop the actual screenshot into `assets/` and point `act3.screenshot` at it —
never fabricate story titles, citations, or metrics in a mock UI.

The **Templates** page is also a browseable library: filter by Story, System,
Process, Transformation, Data, Announcement, Guide, or blank shell; search by
layout, use case, sample scenario, or motion. Every card identifies the
template's story shape, an original example direction, and its motion rhythm.
The creative-direction strip broadens the palette (editorial, technical,
spatial, high-tech, sci-fi, and static) without copying any outside design.

## Creative mode (AI builds it for you)

Two doors, same idea — you describe, an AI builds:

- **Studio → ✱ Ask the AI**: the prompt embeds the whole template gallery;
  the AI **picks the best layout** for your topic and may change anything
  afterwards (words, logo, structure, placements, timing).
- **Templates → ✱ Build with AI instead**: the prompt names the exact
  template you hovered.

Both save the prompt to `tasks/<date>-<slug>.md` (visible on the **☰ Tasks**
page) — copy it into your AI, or point the AI at the file path. The one hard
rule embedded in every prompt: **real content only**.

## Data management — everything is plain files

There is no database. Nothing is hidden in an app or a cloud:

| path                             | what lives there                                                                                                                         |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `infographics/<id>/`             | one infographic: `template.html` (animation), `content.json` (all text), `assets/` (logo, screenshot), `dist/` (rendered GIF/MP4/poster) |
| `infographics/<id>/content.json` | has `"template": true` for marketplace templates — copies made by **Start building** drop the flag                                       |
| `tasks/*.md`                     | prompts prepared for an AI (one file each)                                                                                               |
| `data/studio.json`               | the only state beyond files: task done-marks. Plain JSON, human-readable                                                                 |
| `templates page ≠ folder`        | "template" is the flag above — templates live among infographics                                                                         |

Editing a `content.json` by hand is safe (the studio re-reads it); the
same goes for dropping a logo/screenshot into `assets/`.

## Backup & restore

**What to keep:** `infographics/` (sources **and** `dist/` renders),
`tasks/`, and `data/`. That's 100% of your work.

- **One command:**

  ```bash
  node cli.mjs backup
  ```

  writes `marketing-backup-<date>.tar.gz` **next to** the `marketing/` folder
  (never inside it — a backup must not pack itself).

- **By hand (no terminal):** copy the whole `marketing/` folder anywhere —
  an external drive, a cloud folder, a zip. That IS a complete backup.

- **A single infographic:** copy its folder
  `infographics/<id>/` (include `dist/` if you want to keep the renders).

**Restore:** extract/copy the backed-up folders back over a fresh
`marketing/` folder (say yes when it asks to replace). Nothing else to do —
the server just reads files.

**Moving to another computer:** copy the whole `marketing/` folder, install
the prerequisites (Node ≥ 22, Chrome, ffmpeg), double-click the launcher.
Your infographics, tasks, and state come with the folder.

## Quick start (CLI)

```bash
node cli.mjs list                # infographics + their outputs (templates marked)
node cli.mjs open                # start the studio (opens the browser)
node cli.mjs render todays-brief # headless render → infographics/<id>/dist/
node cli.mjs new my-idea --name "Title"   # scaffold from the raw example skeleton
node cli.mjs backup              # tar.gz of infographics/ + tasks/ + data/
```

## Structure

```
marketing/
├── start.command / start.sh / start.bat / start.ps1   # double-click launchers
├── server.mjs            # Marketing Studio web app (zero-dep http server)
├── cli.mjs               # list / open / render / new / backup
├── package.json
├── lib/
│   ├── generate.mjs      # template {{TOKENS}} → HTML (content-driven)
│   ├── capture.mjs       # deterministic frame capture (paused WAAPI seek)
│   ├── encode.mjs        # ffmpeg → GIF / MP4 / poster (handles the
│   │                     #   broken Homebrew x265 lib on this Mac)
│   └── pipeline.mjs      # Chrome → capture → encode, CLI or importable
├── public/               # the UI (vanilla JS, no build): index.html (home),
│                         #   templates.html, studio.html, tasks.html
├── scripts/
│   └── make-sample-logo.mjs  # regenerates the neutral template mark (PNG)
├── infographics/         # templates ("template": true) + your own work
│   └── <id>/ { template.html, content.json, assets/, dist/ }
├── tasks/                # copy-ready AI instructions (generated)
├── data/studio.json      # task done-marks (the only non-file state)
├── .zcode/skills/animated-infographic/   # the recipe (this skill)
└── todays-brief-infographic-old/         # archived dark design (preview only)
```

## How it works (the important bits)

- **Deterministic capture:** `lib/capture.mjs` parses the stylesheet's
  `@keyframes` and replays them as paused Web Animations API animations
  seeked to the exact frame time — the GIF/MP4 are pixel-perfect, no jitter.
  Keyframe property names must be camelCase (`strokeDashoffset`) or
  stroke-draw animations silently never draw — `capture.mjs` converts them
  automatically. Once a stroke has drawn, every later keyframe must repeat
  the final `stroke-dashoffset`, or WAAPI's implicit end-keyframe un-draws
  it backward.
- **One global timeline:** all keyframes are percentages of a single 15s loop
  (`1% = 0.15s`); each act holds 3–5s so the text is readable.
- **Real content only:** product scenes use the real screenshot in
  `infographics/<id>/assets/` — never fabricate story titles, citations, or
  metrics in a mock UI. (Templates are the exception that proves the rule:
  clearly-labeled sample placeholders, meant to be replaced.)
- **Human-first story:** information overload → clarity, everyday language,
  the warm light sketchbook design system (see the skill's
  `references/design-system.md`).

## Render tuning

`lib/pipeline.mjs` defaults: 15s loop, 20 fps, GIF 960×540 (well under
X/Twitter's 15 MB cap), MP4 1920×1080.

```bash
node cli.mjs render todays-brief --probe   # DOM sanity probe first
```

## Prerequisites

- Node ≥ 22 (built-in WebSocket + fetch — no deps)
- Google Chrome at `/Applications/Google Chrome.app` (set `CHROME` to override)
- ffmpeg on PATH (this Mac's Homebrew build needs an x265 4.1 keg;
  `lib/encode.mjs` detects and works around it automatically)
