# Architecture

The game has three parts. The **engine** (`src/engine/`) holds the rules: it takes a game state and changes it, and never touches the page. The **AI** (`src/ai/`) plays the computer courts: a neural network and an equilibrium search, which give the engine each court's plan for the turn. The **UI** (`src/ui/`) draws the state and turns clicks into engine calls. The data (`src/data/`) is plain typed tables that all of them read. The networks are trained in Python (`ai-train/`, see its README) from games the TypeScript tools play.

## The engine

### Game state

Everything about a game lives in one plain object, `GameState` (`src/engine/types.ts`): provinces, factions, wars and alliances, orders, marches, cards, the log, the history for the chart, and the random generator's state (`G.rs`). There are no classes and no hidden module state that matters to play. A save is `JSON` of that object (`serialize`/`deserialize` in `save.ts`). `deserialize` also migrates saves made by older versions, so add a migration there whenever you change the shape of the state.

### Modules

| Module | What it holds |
| --- | --- |
| `config.ts` | `CFG`, every tunable number in the rules |
| `setup.ts` | `newGame(data, opts)` |
| `turn.ts` | `endTurn`, `startTurn`, `finishTurn`, and the player's mid-turn battle choices (`pendingBattle`, `decide`) |
| `agent.ts` | `Courts`, the hook through which `endTurn` asks for the computer courts' moves |
| `sim.ts` | `cloneState`, the fast copy the search plays turns out on |
| `actions.ts` | what a court can buy: `recruit`, `improve`, `upgradeTech` |
| `orders.ts`, `marches.ts` | standing orders and armies on the road |
| `resolve.ts`, `combat.ts` | carrying out the orders: battles, sieges, retreats |
| `army.ts` | troop kinds and mixed armies |
| `leaders.ts` | leaders, and the `HOOK` callbacks tools can listen on |
| `diplomacy.ts` | war, and peace and alliances made by mutual choice (`seek`, `resolveDiplomacy`) |
| `cards.ts` | fortune cards |
| `events.ts` | plague, schism, raids, famine, unrest |
| `power.ts`, `queries.ts` | income, strength and other read-only questions |
| `victory.ts` | hegemony, dominance, elimination |
| `index.ts` | `EENGINE`, one object with every public function, so callers write `E.endTurn(G)` |

### How a turn runs

1. The player gives orders through the UI (recruit, move, declare war, seek peace, play cards). Each one is an engine call that changes `G` straight away.
2. **End turn** calls `endTurn(G, courts)`. `courts` carries out every computer court's plan for the turn, in the order of play. The plans were made on copies of the turn as it began, so no court sees another's orders (or yours).
3. Card offers not taken lapse. Every pair of courts that sought peace or an alliance of each other gets it; what was sought and not returned shows as a proposal next turn (`resolveDiplomacy`).
4. The orders are resolved. If a province of the player's is attacked and has a way out, `endTurn` returns `true` with `G.pending` set. The UI asks "stand or fall back" and calls `decide`, then `endTurn` again to finish.
5. `finishTurn` records the history and calls `startTurn` for the next turn: income, events and new card offers.

The engine makes no decisions for anyone: the `courts` hook is the only way the AI acts, and it acts only through the same engine calls the player makes.

## The AI

The computer courts follow Gray et al. 2020, *Human-Level Performance in No-Press Diplomacy via Equilibrium Search*: a network proposes plans and says how likely each court is to win from a position, and a search finds the plans the courts should play against each other.

| Module | What it holds |
| --- | --- |
| `plan.ts` | a court's turn as a list of tokens, each chosen from those legal at its step (`PlanBuilder`), and `applyPlan`, which carries a plan out through engine calls |
| `encode.ts` | a position as one court sees it (other courts' gold and cards hidden), as the network's input tensors: the only feature code, Python never repeats it |
| `model.ts` | the network (two ONNX graphs: encoder, and one decoder step), run by onnxruntime in Node or the browser |
| `policy.ts` | writing plans with the network, a batch at a time |
| `blueprint.ts` | the network's plan with no search |
| `search.ts` | the equilibrium search (regret matching over each court's candidate plans, positions scored by the value network) |
| `agents.ts` | the `Agent` interface, `planAll` and `applying`, the scripted and random courts, and the AI's own random numbers (`aiRand`) |
| `worker.ts` | the web worker the page runs the search in |
| `shards.ts`, `translate.ts` | training data: what a court saw and played, and reading a turn's moves back as a plan |

The search runs once a turn for all computer courts together. It starts from the position everyone can see (each court's gold estimated by the network, no cards), writes candidate plans for every court, and runs regret matching: each iteration draws a plan for every court and scores each court's candidates against the others' draws by playing the turn out on a copy (`cloneState`) and asking the value network. Each computer court then refines its own strategy with its true gold and cards, and plays a plan drawn from it.

The AI never draws from `G.rand`: its random numbers come from `aiRand`, seeded from the game, the turn and the court, so the rules' dice are the same whatever it decides.

In the page (`src/ui/courts.ts`), the worker starts thinking as soon as your turn begins and never sees your orders, so it thinks while you do; End turn waits at most three seconds from the start of the turn. If the networks cannot load, the scripted courts play.

A game can instead be played against the **classic courts** (`G.ai = 'classic'`, chosen on the start screen with a difficulty in `G.difficulty`): the original rule-based AI in `src/ai/classic/`, which keeps a frozen copy of the engine it was written for and plays the live game through plans (`src/ai/translate.ts`). It is loaded only for such games and plans on the page at End turn, with its two-turn lookahead. The difficulty also sets rules, as it did in the original game: the tax on large realms, extra gold for the computer courts from Extremely Hard up, and no balance of power on Easy. A game with no difficulty has Hard's rules, which are the ones the trained AI learns on.

### Training

`ai-train/README.md` has the commands. In short:

1. **Imitation.** `tools/record-bc.ts` plays games with the old rule-based AI (frozen in `src/ai/classic/` for this, and as the first yardstick) and writes what each court saw and planned. `train_bc.py` teaches a network to copy it.
2. **Expert iteration.** `loop.py` plays games with every court searching (`tools/selfplay.ts`), trains the network on what the search chose and how the games ended, and promotes it if it beats the current one in the arena.
3. **Exploiters.** `exploit.py` trains one court by policy gradient to beat ten copies of the champion. If it can, its play joins self-play as an opponent.

`tools/arena.ts` plays any agent against a field of any other, the hero's seat rotating through every court, and reports its score against the fair share of 1/11. The exploit bots in `tools/lib/bots.ts` (hit-and-run wars, turtling, hoarding then attacking) are permanent opponents there.

### Determinism

The engine is deterministic: the same seed and the same calls always give the same game. This is what makes the golden-master tests and the arena work, and what lets the search play a turn out on a copy.

- Draw every random number from the seeded generator (`makeRand(G)` and `shuffle` in `util.ts`, `randInt` in `events.ts`), never from `Math.random`. The only `Math.random` call picks a new game's seed when none is given.
- Don't depend on anything outside `G`: no clock, no DOM, no module state that changes between games.
- Iterate in a stable order (`G.order`, province index). Object key order counts too.

## The UI

`src/ui/main.ts` starts the page: it fills the menus, builds the map, wires the controls and resumes or starts a game. The markup's shell is in `index.html`, and its ids, classes and `data-act` hooks are what the code and the stylesheet look for.

- **State.** `S` in `core.ts` holds the page state: the game `S.G`, the selected province, the open tab, the dialog, the replay. Code changes `S` or `S.G`, then calls `renderAll()` (`frame.ts`) to redraw the header, map, pane and orders card.
- **Rendering.** The panes (`panes/`), the dialogs (`dialogs/`), the map (`map/MapView.tsx`) and the shared pieces (`components/`) are Preact components. They are rendered into their containers with `render(h(Comp, props), el)`, and Preact only touches what changed.
- **Events.** Clicks in the pane are handled by delegation on `data-act` attributes (`actions.ts`). Map clicks and hovers are in `map/map.ts`. The map is always shown whole (no pan or zoom): `map/view.ts` holds the board size and `toScreen`, which turns a map point into a position on the map card.
- **Layout and styles.** On a computer the page fills the window and never scrolls: the map on the left, the tabs on the right (`layout.module.css`, whose classes `init()` in `main.ts` puts on the elements of `index.html`). The news of the last turn is at the top of the Chronicle tab, and the Provinces held chart at the bottom of Standings. New styles go in CSS Modules next to their component (`Command.module.css` and so on); `src/styles/game.css` holds the older shared styles.
- **Turn flow.** `turn.ts` ends turns (waiting for the computer courts, `courts.ts`) and runs the computer-only game. `replay.ts` plays the turn back on the map.
- **Storage.** Everything lives in `localStorage` under `edf-*` keys: saves (`edf-saves`, `edf-save-<id>`, see `saves.ts`), past games (`past.ts`), and settings such as sound. Recorded games for training (opt in from the menu) are kept in IndexedDB (`recorder.ts`). Keep these keys and formats, or add a migration, so players don't lose their games.

## Tests

- **Golden master** (`tests/golden/`). The scenarios are played from fixed seeds with the scripted courts (a network's floating point may differ between machines): computer-only games, games with cards, events or leaders turned off, and a scripted player for each main court. The serialized state is hashed after every turn and compared with the recorded fixtures, so any change to how the game plays makes it fail. The player scenarios also prove that a mid-game save still loads. `npm test` checks the opening turns; `npm run test:golden` checks whole games.
- **AI** (`tests/ai/`). Plans are legal and replay exactly, the encoder hides what it must, the network gives in TypeScript what it gave in PyTorch, regret matching finds the equilibria of small games, and the search writes legal plans. `uv run pytest` in `ai-train/` tests the Python side.
- **Saves** (`tests/golden/migrate.test.ts`). Saves from before the rules changed load and play on.
- **Geometry** (`tests/data/`). `npm run build-geo` still reproduces `src/data/geometry.json` byte for byte.

The fixtures were first recorded from the original single-file game, and the TypeScript port reproduced every one of them. The port was also compared with the original page DOM for DOM and screenshot for screenshot. Those comparison tests were removed once they had passed; they are in git history.

## Changing behaviour on purpose

When you change the rules deliberately, the golden master fails. That is expected:

1. Make the change and check the game plays as you meant it to.
2. Run `npm run golden:record` to re-record the fixtures from the new engine.
3. Commit the new fixtures together with the change, so the diff shows that the game's behaviour changed on purpose.

A refactor that should not change the game must pass without re-recording.

### Adding a fortune card

`cards.ts` lists each card in `CARD_TYPES`, with its name (`CARD_NAMES`), rarity and sort, and gives it an effect in `playCard` (and, for lasting cards, in `recalcCards`). The card's text and badge in the UI come from `src/ui/cards.ts` and `components/Cards.tsx`. A new card changes the network's inputs and vocabulary: run `npm run export-spec` and train new networks.

### Adding an event

Events are rolled by `eventsTurn` (called from `startTurn`), with plague and famine in their own turn functions, all in `events.ts`. They are written to `G.log`, and the UI shows them through `src/ui/events.ts` and `dialogs/EventNews.tsx`.

### Changing the rules and the AI

The networks learned the rules as they were. A small change to a number can be left to the next round of self-play (`loop.py`), which learns from games under the new rules. A change to what the encoder reads or what a plan can say (`encode.ts`, `plan.ts`) changes the network's shape: run `npm run export-spec`, then train from scratch.
