"""Behaviour cloning: teach a fresh network the old computer courts' plans (tools/record-bc.ts writes the data).

    uv run python -m aitrain.train_bc --data data/bc --out runs/bc1 [--steps 20000] [--batch 256] [--device mps]

Holds out a slice of the games to report how well the network predicts plans it has not seen. Saves
runs/<name>/model.pt (weights and config) every --save steps and at the end, and runs/<name>/best.pt whenever
the held-out loss (policy, or value with --value-only) is the lowest yet, so overfitting late in a run cannot
cost the best network. The held-out batches are read once and kept, so every check scores the same positions.
"""

from __future__ import annotations

import argparse
import itertools
import json
import math
import time
from dataclasses import asdict
from pathlib import Path

import torch
from torch.utils.data import DataLoader

from .data import ShardStream, collate, collate_value, shard_files
from .model import Config, Net, losses
from .spec import load_spec


def pick_device(name: str) -> torch.device:
    if name != "auto":
        return torch.device(name)
    if torch.cuda.is_available():
        return torch.device("cuda")
    if torch.backends.mps.is_available():
        return torch.device("mps")
    return torch.device("cpu")


def write_progress(path: Path, data: dict):
    """The run's progress for watchers (the training dashboard), replaced whole so it is never read half-written."""
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data))
    tmp.replace(path)


def save(net: Net, path: Path, extra: dict | None = None):
    path.parent.mkdir(parents=True, exist_ok=True)
    torch.save({"cfg": asdict(net.cfg), "state": net.state_dict(), **(extra or {})}, path)


def load(path: str | Path, device="cpu") -> Net:
    ck = torch.load(path, map_location=device, weights_only=False)
    net = Net(load_spec(), Config(**ck["cfg"]))
    net.load_state_dict(ck["state"])
    return net.to(device)


@torch.no_grad()
def evaluate(net: Net, batches: list[dict], device, value_only: bool = False) -> dict:
    net.eval()
    tot: dict[str, float] = {}
    n = 0
    for b in batches:
        b = {k: v.to(device) for k, v in b.items()}
        _, st = losses(net, b, value_only=value_only)
        for k, v in st.items():
            tot[k] = tot.get(k, 0) + v
        n += 1
    net.train()
    return {k: v / max(1, n) for k, v in tot.items()}


def main(argv: list[str] | None = None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", nargs="+", default=["data/bc"])
    ap.add_argument("--out", default="runs/bc1")
    ap.add_argument("--init", default=None, help="start from this model.pt")
    ap.add_argument("--steps", type=int, default=20000)
    ap.add_argument("--batch", type=int, default=256)
    ap.add_argument("--lr", type=float, default=3e-4)
    ap.add_argument("--warmup", type=int, default=500)
    ap.add_argument("--device", default="auto")
    ap.add_argument("--workers", type=int, default=6)
    ap.add_argument("--holdout", type=float, default=0.03)
    ap.add_argument("--advantage", action="store_true", help="actor-critic policy gradient (exploit.py)")
    ap.add_argument("--value-only", action="store_true", help="train only the value and belief heads (the search's network)")
    ap.add_argument("--eval-every", type=int, default=1000)
    ap.add_argument("--save", type=int, default=2000)
    ap.add_argument("--d", type=int, default=128)
    ap.add_argument("--layers", type=int, default=4)
    ap.add_argument("--heads", type=int, default=4)
    ap.add_argument("--dec", type=int, default=192)
    a = ap.parse_args(argv)

    torch.manual_seed(0)
    spec, device, out = load_spec(), pick_device(a.device), Path(a.out)
    files = shard_files(*a.data)
    if not files:
        raise SystemExit(f"no shards in {a.data}")
    k = max(1, int(len(files) * a.holdout))
    train_files, val_files = files[k:], files[:k]
    print(f"{len(train_files)} training games, {len(val_files)} held out; device {device}")

    def loader(fs, seed, epochs=None):
        # Held-out passes (epochs=1) need no deep shuffle: a small buffer starts them at once.
        return DataLoader(
            ShardStream(fs, seed=seed, epochs=epochs, buffer=20000 if epochs is None else 1000),
            batch_size=a.batch,
            num_workers=a.workers,
            collate_fn=collate_value if a.value_only else collate,
            persistent_workers=epochs is None and a.workers > 0,
            prefetch_factor=4 if a.workers else None,
        )

    net = load(a.init, device) if a.init else Net(spec, Config(d=a.d, layers=a.layers, heads=a.heads, dec=a.dec)).to(device)
    print(f"{sum(p.numel() for p in net.parameters()) / 1e6:.2f}M parameters")
    opt = torch.optim.AdamW(net.parameters(), lr=a.lr, weight_decay=0.01)
    sched = torch.optim.lr_scheduler.LambdaLR(
        opt, lambda s: min(1, (s + 1) / a.warmup) * 0.5 * (1 + math.cos(math.pi * min(1, s / a.steps)))
    )
    out.mkdir(parents=True, exist_ok=True)
    (out / "args.json").write_text(json.dumps(vars(a), indent=1))
    log = (out / "log.jsonl").open("a")
    # The loss best.pt is chosen by. Advantage training (exploit.py) is judged in the arena, not here.
    metric = None if a.advantage else "value" if a.value_only else "policy"
    best, val_batches = math.inf, None
    t0, run = time.time(), {}
    it = iter(loader(train_files, 0))
    for step in range(1, a.steps + 1):
        b = {k: v.to(device, non_blocking=True) for k, v in next(it).items()}
        loss, st = losses(net, b, advantage=a.advantage, value_only=a.value_only)
        opt.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0)
        opt.step()
        sched.step()
        for k, v in st.items():
            run[k] = 0.98 * run.get(k, v) + 0.02 * v
        if step % 100 == 0:
            rate = step * a.batch / (time.time() - t0)
            print(f"step {step} " + " ".join(f"{k} {v:.3f}" for k, v in run.items()) + f" | {rate:.0f} samples/s", flush=True)
            write_progress(out / "progress.json", {"step": step, "steps": a.steps, "train": run, "rate": rate,
                                                   "started": t0, "updated": time.time(), "best": best if best < math.inf else None,
                                                   "metric": metric})
            with (out / "steps.jsonl").open("a") as f:
                f.write(json.dumps({"step": step, "t": time.time(), **run}) + "\n")
        if step % a.eval_every == 0 or step == a.steps:
            if val_batches is None:
                val_batches = list(itertools.islice(loader(val_files, 1, epochs=1), 40))
            ev = evaluate(net, val_batches, device, value_only=a.value_only)
            improved = metric is not None and ev[metric] < best
            print(f"  held out: " + " ".join(f"{k} {v:.3f}" for k, v in ev.items()) + (" (best)" if improved else ""), flush=True)
            if improved:
                best = ev[metric]
                save(net, out / "best.pt", {"step": step, "val": ev})
            log.write(json.dumps({"step": step, "train": run, "val": ev, "time": time.time() - t0}) + "\n")
            log.flush()
        if step % a.save == 0 or step == a.steps:
            save(net, out / "model.pt", {"step": step})
    note = f"; best held-out {metric} {best:.3f} in {out / 'best.pt'}" if best < math.inf else ""
    print(f"done in {(time.time() - t0) / 60:.1f} min; saved {out / 'model.pt'}{note}")


if __name__ == "__main__":
    main()
