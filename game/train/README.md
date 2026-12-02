# Training the computer

The computer's decisions are weighted by about 50 numbers: the `BRAIN` block in `engine.js` plus the
CFG settings that are its own choices (attackOdds, warRatio, armyShare, devHorizon and so on).
A court given a `brain` object reads its weights from there; every other court plays as shipped.

`train.js` searches for better weights by self-play. Each generation it samples 32 brains around the
current best guess, plays each one as every faction on the same fresh seeds against the shipped
computer, keeps the best 8 and moves towards them. The shipped brain and the current guess play the
same seeds each generation, so the log shows progress against the game as it is.

Score: the faction's share of Europe's income over the second half of the game. A win counts as at
least half of Europe from then on, and being destroyed counts as nothing.

## Run

    node train.js hard1 gens=60 pop=32 elite=8 seedsPer=3 turns=100

Options: `difficulty` (easy, medium, hard, veryhard...), `turns`, `pop`, `elite`, `seedsPer`
(seeds per faction per generation), `sigma` (starting spread, 0 to 1 of each gene's range),
`league=N` (from generation N, half the games are against the current guess instead of the shipped
brain), `validate` (fresh seeds per faction for the final check), `engine` (another engine file).

Run the same command again to resume an interrupted run. Pass a larger `gens` to extend a finished one.

## Output, in runs/NAME/

- `log.txt`: one line per generation, then the validation table and the biggest changes.
- `brain.json`: the current best guess, in the game's own units.
- `state.json`: everything needed to resume.

## Shipping a brain

Copy the values from `brain.json` into `BRAIN` and `CFG` in `engine.js`, then rerun the difficulty
ladder and faction ratings with `stages.js`, since a smarter computer makes every level harder.
The genome and its ranges are the `GENES` table at the top of `train.js`; add a gene there and a
`gene(G, f, 'name')` read in the engine to let the search explore a new kind of decision.
