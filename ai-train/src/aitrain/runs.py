"""Shared steps of the training loops: running the game's tools (Node), training and exporting networks."""

from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

from . import export, train_bc

ROOT = Path(__file__).resolve().parents[3]  # the game's repository
TRAIN = ROOT / "ai-train"


def npm(script: str, *args: str) -> str:
    """Runs one of the game's tools (npm run <script> -- args) and returns its output's last line."""
    cmd = ["npm", "run", "-s", script, "--", *args]
    print("$", " ".join(cmd), flush=True)
    out = subprocess.run(cmd, cwd=ROOT, check=True, capture_output=True, text=True).stdout.strip()
    print(out, flush=True)
    return out.splitlines()[-1] if out else ""


def arena(hero: str, field: str, games: int, turns: int = 200, base: int = 100000, workers: int | None = None, record: str = "") -> dict:
    """The arena's summary (tools/arena.ts --json) of `hero` against a field of `field`."""
    args = ["--hero", hero, "--field", field, "--games", str(games), "--turns", str(turns), "--base", str(base), "--json"]
    if workers:
        args += ["--workers", str(workers)]
    if record:
        args += ["--record", record]
    return json.loads(npm("arena", *args))


def train(data: list[Path], out: Path, init: Path | None, steps: int, lr: float, extra: list[str] = ()) -> Path:
    """Trains a network (train_bc.main) and returns its best held-out checkpoint (best.pt), else model.pt."""
    argv = ["--data", *map(str, data), "--out", str(out), "--steps", str(steps), "--lr", str(lr), "--warmup", "100", *extra]
    if init:
        argv += ["--init", str(init)]
    train_bc.main(argv)
    best = out / "best.pt"
    return best if best.exists() else out / "model.pt"


def export_dir(policy: Path, value: Path | None, out: Path, data: Path) -> Path:
    """Exports a policy network (and a value network for the search, into out/value) as the game loads them."""
    export.main([str(policy), "--out", str(out), "--data", str(data)])
    if value:
        export.main([str(value), "--out", str(out / "value"), "--data", str(data)])
    return out


def promote(candidate: Path, champion: Path):
    """Makes the candidate the champion (the files the game ships, by default public/ai)."""
    if champion.exists():
        shutil.rmtree(champion)
    shutil.copytree(candidate, champion)
