# Training the computer courts

The computer courts (`src/ai/`, described in [docs/architecture.md](../docs/architecture.md#the-ai)) play with a
network that proposes plans and judges positions, and an equilibrium search over its proposals. This folder
trains the networks. The game's TypeScript tools play the games and write what happened as shards; Python
only ever trains on those tensors, so the rules, the encoder and the search exist once, in TypeScript.

Everything runs through [uv](https://docs.astral.sh/uv/). From this folder:

```sh
uv sync                 # once: Python 3.12, PyTorch, ONNX
uv run pytest           # the tests
```

Commands that play games (`npm run …`) run from the repository root; the Python ones from here.

## The campaign and its dashboard

The whole pipeline, from the imitation network to an AI that beats the old one, runs unattended:

```sh
uv run python -m aitrain.campaign      # resumes where it stopped; keeps the Mac awake while it runs
uv run python -m aitrain.dashboard     # http://localhost:8765: stage, progress, training curves, results
```

It finishes imitation, measures the networks against the old AI, then iterates self-play and training until
the champion's search plays a court surely better than the old AI does in the same seat of the same games
(`npm run compare` gives the same paired figure for any two arena runs saved with `--out`), and finally checks
the other way round. Everything it does is in `runs/campaign/`.

## The networks

One transformer encoder reads the board as one court sees it (98 province tokens, 11 court tokens and a global
token; other courts' gold and cards are hidden). It has three heads:

- **policy**: a decoder that writes the court's plan for the turn a token at a time, choosing only among the
  tokens legal at each step (`src/ai/plan.ts`);
- **value**: each court's chance of winning;
- **belief**: the hidden gold and cards of the other courts.

Two networks ship in `public/ai/`: the policy network (d=128, 4 layers, about 1.3M parameters) and in
`public/ai/value/` a small one (d=64, 2 layers) whose value head the search uses to score positions, as it scores
thousands a turn.

`spec.json` (written by `npm run export-spec`) tells Python the shapes, vocabulary and steps. Change what the
encoder reads or what a plan can say and the networks must be trained again from the start.

## 1. Imitation (the first networks)

The old rule-based AI, frozen in `src/ai/classic/`, plays games under the current rules, and every court's turns
are written down:

```sh
npm run record-bc -- --games 20000 --out ai-train/data/bc            # about an hour on 14 cores
uv run python -m aitrain.train_bc --data data/bc --out runs/bc --steps 12000
uv run python -m aitrain.train_bc --data data/bc --out runs/bc-value --steps 12000 \
    --d 64 --layers 2 --heads 4 --dec 128 --value-only
uv run python -m aitrain.export runs/bc/model.pt --out ../public/ai
uv run python -m aitrain.export runs/bc-value/model.pt --out ../public/ai/value
```

Each run also keeps `best.pt`, the checkpoint with the lowest held-out loss (policy, or value with
`--value-only`). Export that rather than `model.pt` if the held-out loss rose late in the run.

`export` writes the two ONNX graphs (`encoder.onnx`, `step.onnx`) and checks that they give what PyTorch gives.
With `--fixture` it also writes the fixture `tests/ai/model.test.ts` checks the game's runtime against.

## 2. Expert iteration

```sh
uv run python -m aitrain.loop --policy runs/bc/model.pt --value runs/bc-value/model.pt --iters 10
```

Each iteration plays `--games` games with every court searching (`tools/selfplay.ts`), trains both networks on
what the search chose and how the games ended (the last `--window` iterations), and plays the new networks
against the champion in the arena. They replace the champion in `public/ai/` only if they score above the
fair share by `--margin` (default 0.01) over `--gate-games` (default 220) games (gate G3). Each iteration trains on
from the previous one's best held-out checkpoints. Progress is in `runs/loop/state.json`; a stopped loop carries on where it was.

## 3. Exploitability

```sh
uv run python -m aitrain.exploit --policy runs/loop/0010/policy/model.pt --rounds 8
```

An exploiter starts from the champion's policy and is trained by actor-critic policy gradient (`train_bc
--advantage`) to beat ten courts of the frozen champion. Its score each round is in `runs/exploit/history.json`;
the champion is sound if it stays near 1/11 (gate G4). If an exploiter finds a hole, play it in self-play so
the champion learns to close it: `loop.py --league blueprint:runs/exploit/export:1`.

## The arena and the gates

```sh
npm run arena -- --hero search:public/ai --field legacy --games 220
npm run arena -- --hero legacy --field search:public/ai --games 220
```

The hero plays one court, its seat rotating through all eleven, against ten of the field. Its score is 1 for a
win, or at the turn limit its share of the squared income shares; the fair score is 1/11 = 9.1%. The gates:

| Gate | Test | Passes when |
| --- | --- | --- |
| G1 | blueprint against legacy, both ways | the blueprint scores at least the fair share, and legacy at most |
| G2 | search against blueprint and legacy, both ways | the search scores well above the fair share, and they well below |
| G3 | new networks against the champion (`loop.py`) | above the fair share |
| G4 | exploiter against the champion (`exploit.py`) | near the fair share |

The exploit bots (`cheese`, `turtle`, `chest`, `park`, in `tools/lib/bots.ts`) are fields to check every
champion against as well.

## On rented machines

Self-play is CPU work (Node, one game per core); training wants a GPU. The `Dockerfile` builds an image with
both, from the repository root:

```sh
docker build -f ai-train/Dockerfile -t fow-train .
docker run --gpus all -v $PWD/ai-train/runs:/game/ai-train/runs -v $PWD/ai-train/data:/game/ai-train/data \
    -v $PWD/public/ai:/game/public/ai fow-train \
    uv run python -m aitrain.loop --policy runs/bc/model.pt --value runs/bc-value/model.pt --iters 20 --games 1000
```

The mounted folders hold the data, the runs and the champion, so copying them back (for example with `rsync`)
brings the trained networks home. Commit `public/ai/` to ship them.
