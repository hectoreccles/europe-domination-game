"""Expert iteration: the search teaches the network, and the better network makes the search stronger.

    uv run python -m aitrain.loop --policy runs/bc/model.pt --value runs/bc-value/model.pt [--iters 10]
        [--games 200] [--search k=6,iters=16,refine=6] [--steps 3000] [--window 3] [--gate-games 110]
        [--league blueprint:runs/exploit/export:1]

Each iteration:
  1. Self-play: every court plays by search with the champion (tools/selfplay.ts); its plans and the games'
     outcomes are written down.
  2. Training: the policy learns to play as the search did, the value to foresee how the games ended (and the
     belief what was hidden); the small search-value network is trained the same way. Both start from the
     last iteration's networks and train on the last --window iterations of self-play.
  3. The gate (G3): the new networks search against a field of the champion in the arena. They become the
     champion (copied into --champion, the files the game ships) only if they score above the fair share.

Progress is kept in runs/loop/state.json, so a stopped loop carries on where it was.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from .runs import ROOT, TRAIN, arena, export_dir, npm, promote, train

VALUE_NET = ["--d", "64", "--layers", "2", "--heads", "4", "--dec", "128", "--value-only"]


def main(argv: list[str] | None = None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--policy", required=True, help="the policy network to start from (model.pt)")
    ap.add_argument("--value", required=True, help="the search-value network to start from (model.pt)")
    ap.add_argument("--champion", default=str(ROOT / "public" / "ai"))
    ap.add_argument("--runs", default=str(TRAIN / "runs" / "loop"))
    ap.add_argument("--data", default=str(TRAIN / "data" / "sp"))
    ap.add_argument("--iters", type=int, default=10)
    ap.add_argument("--games", type=int, default=200)
    ap.add_argument("--turns", type=int, default=200)
    ap.add_argument("--search", default="k=6,iters=16,refine=6")
    ap.add_argument("--steps", type=int, default=3000)
    ap.add_argument("--lr", type=float, default=1e-4)
    ap.add_argument("--window", type=int, default=3)
    ap.add_argument("--gate-games", type=int, default=110)
    ap.add_argument("--margin", type=float, default=0.0, help="score above the fair share needed to promote")
    ap.add_argument("--league", default="", help="an arena agent to play one court in some self-play games")
    ap.add_argument("--workers", type=int, default=None)
    a = ap.parse_args(argv)

    runs, data, champion = Path(a.runs), Path(a.data), Path(a.champion)
    runs.mkdir(parents=True, exist_ok=True)
    state_file = runs / "state.json"
    state = (
        json.loads(state_file.read_text())
        if state_file.exists()
        else {"iter": 0, "policy": a.policy, "value": a.value, "history": []}
    )
    workers = ["--workers", str(a.workers)] if a.workers else []
    fair = 1 / 11

    while state["iter"] < a.iters:
        i = state["iter"] + 1
        print(f"=== iteration {i}", flush=True)
        sp = data / f"{i:04d}"
        if not any(sp.glob("*.bin.gz")):
            args = ["--model", str(champion), "--games", str(a.games), "--out", str(sp), "--search", a.search]
            args += ["--turns", str(a.turns), "--base", str(1_000_000 + i * a.games), *workers]
            if a.league:
                args += ["--league", a.league]
            npm("selfplay", *args)
        window = [data / f"{j:04d}" for j in range(max(1, i - a.window + 1), i + 1)]
        it = runs / f"{i:04d}"
        policy = train(window, it / "policy", Path(state["policy"]), a.steps, a.lr, ["--workers", "4"])
        value = train(window, it / "value", Path(state["value"]), a.steps, a.lr * 3, ["--workers", "4", *VALUE_NET])
        cand = export_dir(policy, value, it / "export", sp)
        res = arena(f"search:{cand}:{a.search}", f"search:{champion}:{a.search}", a.gate_games, a.turns, base=500_000 + i * 1000)
        promoted = res["score"] > fair + a.margin
        print(f"gate: score {res['score']:.3f} ± {res['scoreCI']:.3f} against the champion (fair {fair:.3f}): "
              + ("promoted" if promoted else "kept the champion"), flush=True)
        if promoted:
            promote(cand, champion)
        # Training carries on from the new networks either way: the gate only guards what the game ships.
        state.update(iter=i, policy=str(policy), value=str(value))
        state["history"].append({"iter": i, "gate": res, "promoted": promoted})
        state_file.write_text(json.dumps(state, indent=1))


if __name__ == "__main__":
    main()
