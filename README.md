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
src/engine/    the rules: pure TypeScript, no DOM
src/ai/        the computer courts: plans, the network's runtime, the equilibrium search
src/data/      provinces, factions and the map geometry
src/ui/        the page: Preact components plus the code that drives them
src/styles/    the stylesheet
public/ai/     the trained networks the page loads
tests/         the golden master, the AI tests and the geometry check
tools/         Node command-line tools: arena, self-play, training data, simulator bench, map geometry
ai-train/      training the networks (Python, uv): see ai-train/README.md
```

## AI tools

```sh
npm run arena -- --hero search:public/ai --field scripted --games 110   # one agent against a field of another
npm run bench                                                          # simulator speed
```

The computer courts and how they are trained are described in [docs/architecture.md](docs/architecture.md#the-ai) and [ai-train/README.md](ai-train/README.md).
