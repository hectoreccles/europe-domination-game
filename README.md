# Europe – Domination: Fortunes of War

A turn-based grand strategy game of medieval Europe that runs in the browser. You pick a court and grow it by war, diplomacy and money until it dominates the continent, against computer courts that play by the same rules.

## Play

**Play it in your browser: https://hectoreccles.github.io/europe-domination-game/**

To run it locally:

```sh
npm install
npm run dev        # http://localhost:5173
```

`npm run build` writes a static site to `dist/` that works offline (the fonts are bundled). You can serve it from anywhere, for example `npm run preview`.

## Develop

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with hot reload |
| `npm run typecheck` | TypeScript, strict |
| `npm run lint` / `npm run format` | Biome lint and format (check or fix) |
| `npm test` | Vitest: the golden master (first turns of every scenario) and the geometry check |
| `npm run test:golden` | The golden master over whole games (about a minute and a half) |
| `npm run golden:record` | Re-record the golden master after a deliberate change to how the game plays |
| `npm run build-geo` | Regenerate `src/data/geometry.json` from the map sources |

CI runs the typecheck, lint, unit and golden tests, and the build on every push and pull request. Every push to `main` also deploys the game to GitHub Pages.

See [docs/architecture.md](docs/architecture.md) for how the code fits together, the rules that keep the engine deterministic, and how to change the game's behaviour on purpose.

## Layout

```
src/engine/    the rules and the computer opponents: pure TypeScript, no DOM
src/engine/ai/ the computer courts (diplomacy, spending, military, trained brains)
src/data/      provinces, factions, relations and the map geometry
src/ui/        the page: Preact components plus the code that drives them
src/styles/    the stylesheet
tests/         the golden master and the geometry check
tools/         Node command-line tools (AI A/B test, map geometry)
old-ai/        the original AI test and training scripts and the copy of the original engine they load,
               kept until the AI is rewritten (see old-ai/README.md)
```

## AI tools

```sh
npm run ab -- --seeds 20 --up worthEdict --cfg upkeep=0.3   # paired A/B test of an AI change
```

`tools/stages.ts` is an unfinished port of `old-ai/stages.js` and does not yet give the same numbers. The original scripts are in [old-ai/](old-ai/README.md).
