# Enrique Imbernón — Portfolio

![Portfolio hero — Tron-style profile stage with perspective grid](docs/readme/hero.png)

A Tron-inspired, scroll-driven portfolio built with **Angular 22** — one standalone
component, no router, no backend. A light cycle rides the card borders as you travel
through five stages: **Profile → Experience → Projects → Stack → Contact**.

**→ Live site: [enros7500.github.io/portfolio](https://enros7500.github.io/portfolio/)**

Everything runs in the browser: native scroll orchestration, a canvas-rendered
perspective grid, SVG wireframes and the light cycle — no animation libraries,
no scroll libraries, no server.

## Highlights

- **Native scroll journey** — `requestAnimationFrame` + anchors drive the stage
  state; nothing more. Deep-dive: [docs/scroll-and-bike.md](docs/scroll-and-bike.md).
- **The bike** — a light cycle (model by [MartinsUpitis](https://github.com/MartinsUpitis/Blender-model-Lightcycle), CC BY 4.0)
  rides an SVG route drawn along the card borders, rests on each project card and
  docks at the contact email. The route is measured from the real layout, so it
  adapts to any number of projects or screen sizes.
- **Perspective grid** — hand-rolled `<canvas>` 2D renderer, pausable from the header.
- **Step navigation** — wheel and keyboard move through experience entries and
  projects one step at a time; `prefers-reduced-motion` is honored everywhere.
- **Copy reveal transitions** — text panels type themselves in (`data-copy`).
- **EN / ES** — full i18n with a persisted language toggle; no separate routes.
- **Boot sequence** — first visit gets an initializing workspace (skippable,
  remembered for 30 days).

## Featured projects

The **Projects** stage mixes professional work with three open-source projects,
each shown with a real screenshot of its public demo (clickable) or its terminal:

| Project | What it is | Links |
|---|---|---|
| **Suffice** | Local-first monthly budget planner — React, TypeScript, Node. Built for WCAG 2.2 AA, with backups and recovery. | [Demo](https://enros7500.github.io/suffice/) · [Repo](https://github.com/enros7500/suffice) |
| **SaveDex** | Turns saved Instagram/YouTube videos into a searchable library of places, with evidence review and a local agent. | [Demo](https://enros7500.github.io/savedex/) · [Repo](https://github.com/enros7500/savedex) |
| **SaveDex Extractor** | Local CPU CLI that extracts structured, evidence-backed information from reels and videos — Whisper, Qwen2.5 and OCR, no cloud APIs. | [Repo](https://github.com/enros7500/savedex-extractor) |

![Projects stage with real demo screenshots](docs/readme/projects.png)

## Machine-readable & SEO

- `index.html` ships a **static copy of the whole content** — crawlers that don't
  run JavaScript (and users without JS) still get every section, link and project.
- **JSON-LD** `schema.org/Person` with sameAs profiles and location.
- [`llms.txt`](site/llms.txt) — a summary of the site written for AI crawlers.
- [`portfolio.json`](site/portfolio.json) — machine-readable résumé following the
  [JSON Resume](https://jsonresume.org/) schema (validated against the official schema).
- `sitemap.xml` + `robots.txt`.

## Run locally

Node.js 22+:

```bash
cd site
npm ci
npm start        # http://localhost:4200
npm run build    # production build → site/dist/portfolio/browser
```

The build output is fully static — publish it on any static host.

## Deployment

GitHub Pages: every push to `main` builds (with a relative base href) and deploys
automatically through GitHub Actions — see
[.github/workflows/build.yml](.github/workflows/build.yml). Pull requests are
compiled and uploaded as artifacts.

## Validation

`site/validation/` contains Playwright checks used during
development. [`seo-projects-check.cjs`](site/validation/seo-projects-check.cjs)
covers the current contract: static fallback without JS, the five project steps,
links, screenshots, the live-demo indicators and the EN/ES copy.

## Credits

- Light Cycle 3D model by [MartinsUpitis](https://github.com/MartinsUpitis/Blender-model-Lightcycle) —
  [CC BY 4.0](site/lightcycle/CREDITS.txt).
- Typeface stack: system fonts + JetBrains Mono-style HUD lettering (CSS only).
