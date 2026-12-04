# Architecture

The game has two halves. The **engine** (`src/engine/`) holds the rules and the computer opponents: it takes a game state and changes it, and never touches the page. The **UI** (`src/ui/`) draws that state and turns clicks into engine calls. The data (`src/data/`) is plain typed tables that both halves read.

## The engine

### Game state

Everything about a game lives in one plain object, `GameState` (`src/engine/types.ts`): provinces, factions, relations, orders, marches, cards, the log, the history for the chart, and the random generator's state (`G.rs`). There are no classes and no hidden module state that matters to play. A save is `JSON` of that object (`serialize`/`deserialize` in `save.ts`). `deserialize` also migrates saves made by older versions, so add a migration there whenever you change the shape of the state.

### Modules

| Module | What it holds |
| --- | --- |
| `config.ts` | `CFG`, every tunable number in the rules, plus the difficulty levels |
| `setup.ts` | `newGame(data, opts)` |
| `turn.ts` | `endTurn`, `startTurn`, `finishTurn`, and the player's mid-turn battle choices (`pendingBattle`, `decide`) |
| `actions.ts` | what a court can buy: `recruit`, `improve`, `upgradeTech` |
| `orders.ts`, `marches.ts` | standing orders and armies on the road |
| `resolve.ts`, `combat.ts` | carrying out the orders: battles, sieges, retreats |
| `army.ts` | troop kinds and mixed armies |
| `leaders.ts` | leaders, and the `HOOK` callbacks the AI tools listen on |
| `diplomacy.ts` | relations, war, peace, alliances |
| `cards.ts` | fortune cards |
| `events.ts` | plague, schism, raids, famine, unrest |
| `power.ts`, `queries.ts` | income, strength and other read-only questions |
| `victory.ts` | hegemony, dominance, elimination |
| `ai/` | the computer courts: `diplomacy.ts`, `spend.ts`, `military.ts`, `lookahead.ts`, `assess.ts`, and `brains.ts` with the trained weights in `trained.json` |
| `index.ts` | `EENGINE`, one object with every public function, so callers write `E.endTurn(G)` |

### How a turn runs

1. The player gives orders through the UI (recruit, move, declare war, play cards). Each one is an engine call that changes `G` straight away.
2. **End turn** calls `endTurn(G)`. Each computer court, in a shuffled order, runs `aiDiplomacy`, `aiSpend` and `aiMilitary` (or `aiMilitaryLookahead`), then plays its held cards.
3. The orders are resolved. If a province of the player's is attacked and has a way out, `endTurn` returns `true` with `G.pending` set. The UI asks "stand or fall back" and calls `decide`, then `endTurn` again to finish.
4. `finishTurn` records the history and calls `startTurn` for the next turn: income, events and new card offers.

The computer courts are called only from `endTurn` (`turn.ts`), so the whole AI can be replaced by changing what those calls do.

### Determinism

The engine is deterministic: the same seed and the same calls always give the same game. This is what makes the golden-master tests and the A/B tool work.

- Draw every random number from the seeded generator (`makeRand(G)` and `shuffle` in `util.ts`, `randInt` in `events.ts`), never from `Math.random`. The only `Math.random` call picks a new game's seed when none is given.
- Don't depend on anything outside `G`: no clock, no DOM, no module state that changes between games.
- Iterate in a stable order (`G.order`, province index). Object key order counts too.

## The UI

`src/ui/main.ts` starts the page: it fills the menus, builds the map, wires the controls and resumes or starts a game. The markup's shell is in `index.html`, and its ids, classes and `data-act` hooks are what the code and the stylesheet look for.

- **State.** `S` in `core.ts` holds the page state: the game `S.G`, the selected province, the open tab, the dialog, the replay. Code changes `S` or `S.G`, then calls `renderAll()` (`frame.ts`) to redraw the header, map, pane and orders card.
- **Rendering.** The panes (`panes/`), the dialogs (`dialogs/`), the map (`map/MapView.tsx`) and the shared pieces (`components/`) are Preact components. They are rendered into their containers with `render(h(Comp, props), el)`, and Preact only touches what changed.
- **Events.** Clicks in the pane are handled by delegation on `data-act` attributes (`actions.ts`). Map clicks and hovers are in `map/map.ts`, and pan and zoom in `map/zoom.ts`.
- **Turn flow.** `turn.ts` ends turns and runs the computer-only game. `replay.ts` plays the turn back on the map.
- **Storage.** Everything lives in `localStorage` under `edf-*` keys: saves (`edf-saves`, `edf-save-<id>`, see `saves.ts`), past games (`past.ts`), and settings such as level, style and sound. Keep these keys and formats, or add a migration, so players don't lose their games.

## Tests

- **Golden master** (`tests/golden/`). Sixteen scenarios are played from fixed seeds: computer-only games at every difficulty and style, games with cards, events or leaders turned off, and a scripted player for each main court. The serialized state is hashed after every turn and compared with the recorded fixtures, so any change to how the game plays makes it fail. The player scenarios also prove that a mid-game save still loads. `npm test` checks the opening turns; `npm run test:golden` checks whole games.
- **Geometry** (`tests/data/`). `npm run build-geo` still reproduces `src/data/geometry.json` byte for byte.

The fixtures were first recorded from the original single-file game, and the TypeScript port reproduced every one of them. The port was also compared with the original page DOM for DOM and screenshot for screenshot. Those comparison tests were removed once they had passed; they are in git history.

## Changing behaviour on purpose

When you change the rules or the AI deliberately, the golden master fails. That is expected:

1. Make the change and check the game plays as you meant it to.
2. Run `npm run golden:record` to re-record the fixtures from the new engine.
3. Commit the new fixtures together with the change, so the diff shows that the game's behaviour changed on purpose.

A refactor that should not change the game must pass without re-recording.

### Adding a fortune card

`cards.ts` lists each card in `CARD_TYPES`, with its name (`CARD_NAMES`), rarity, sort and the AI's valuation (`CARD_WORTH`), and gives it an effect in `playCard` (and, for lasting cards, in `recalcCards`). The card's text and badge in the UI come from `src/ui/cards.ts` and `components/Cards.tsx`.

### Adding an event

Events are rolled by `eventsTurn` (called from `startTurn`), with plague and famine in their own turn functions, all in `events.ts`. They are written to `G.log`, and the UI shows them through `src/ui/events.ts` and `dialogs/EventNews.tsx`.
