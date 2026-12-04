# Europe – Domination: Fortunes of War

A turn-based grand strategy game of medieval Europe that runs in the browser. You pick a court and grow it by war, diplomacy and money until it dominates the continent, against computer courts that play by the same rules.

## Play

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
| `npm test` | Vitest: data checks and the golden master (first turns of every scenario) |
| `npm run test:golden` | The golden master over whole games (slow) |
| `npm run test:dom` | Playwright: the built page against the original page, DOM for DOM |
| `npm run test:visual` | Playwright: screenshots against the original page (baselines are from macOS) |
| `npm run build-geo` | Regenerate `src/data/geometry.json` from the map sources |

CI runs the typecheck, lint, unit and golden tests, the build and the DOM test on every push and pull request.

See [docs/architecture.md](docs/architecture.md) for how the code fits together, the rules that keep the engine deterministic, and how to change the game's behaviour on purpose.

## Layout

```
src/engine/    the rules and the computer opponents: pure TypeScript, no DOM
src/engine/ai/ the computer courts (diplomacy, spending, military, trained brains)
src/data/      provinces, factions, relations and the map geometry
src/ui/        the page: Preact components plus the code that drives them
src/styles/    the stylesheet
tests/         golden master, data checks, DOM and visual comparisons
tools/         Node command-line tools (AI A/B test, map geometry)
legacy/        a frozen copy of the original single-file game, the reference the tests compare against
aitest/, train/, stages.js, engine.js, data.js, geometry.js
               the original AI test and training scripts, run with JavaScriptCore, and the engine copy they load;
               kept until the AI is rewritten. train/ also holds the trained brains (hard2_brain.json, runs/)
```

## AI tools

```sh
npm run ab -- --seeds 20 --up worthEdict --cfg upkeep=0.3   # paired A/B test of an AI change
```

`tools/stages.ts` is an unfinished port of `stages.js` and does not yet give the same numbers. The other scripts in `aitest/` and `train/` still run under JavaScriptCore: `jsc stages.js -- 10 150 honest 0`.
