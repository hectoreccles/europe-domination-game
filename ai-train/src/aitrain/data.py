"""Training samples from shard files, streamed and shuffled, and batched for the network."""

from __future__ import annotations

import random
from pathlib import Path

import numpy as np
import torch
from torch.utils.data import IterableDataset, get_worker_info

from .shards import read_shard
from .spec import Spec, load_spec


def value_target(meta: dict, arrays: dict, n_court: int) -> np.ndarray:
    """What the value head learns for a game: the winner, or, when no one won before the turn limit, each
    court's share of the sum of squared income shares (the paper's sum-of-squares draw score)."""
    t = np.zeros(n_court, dtype=np.float32)
    if meta.get("winner", -1) >= 0:
        t[meta["winner"]] = 1
        return t
    s = arrays["shares"].astype(np.float64) ** 2
    return (s / s.sum()).astype(np.float32) if s.sum() > 0 else np.full(n_court, 1 / n_court, np.float32)


def samples_of(path: Path, spec: Spec):
    """Every sample in one shard, as dicts of numpy arrays."""
    meta, a = read_shard(path)
    vt = value_target(meta, a, spec.nCourt)
    start = a["start"]
    for i in range(len(a["me"])):
        s, e = int(start[i]), int(start[i + 1])
        out = {
            "prov": a["prov"][i],
            "court": a["court"][i],
            "pair": a["pair"][i],
            "glob": a["glob"][i],
            "me": int(a["me"][i]),
            "kind": a["kind"][s:e],
            "subject": a["subject"][s:e],
            "token": a["token"][s:e],
            "mask": a["mask"][s:e],
            "value": vt,
            "gold": a["gold"][i],
            "cards": a["cards"][i],
        }
        for k in meta.get("perSample", []):
            out[k] = a[k][i]
        yield out


class ShardStream(IterableDataset):
    """Samples from many shards, in a shuffled order, forever (or one pass with epochs=1)."""

    def __init__(self, files: list[Path], buffer: int = 20000, seed: int = 0, epochs: int | None = None):
        self.files, self.buffer, self.seed, self.epochs = list(files), buffer, seed, epochs
        self.spec = load_spec()

    def __iter__(self):
        info = get_worker_info()
        wid, nw = (info.id, info.num_workers) if info else (0, 1)
        rng = random.Random(self.seed * 1000 + wid)
        mine = self.files[wid::nw]
        buf: list[dict] = []
        epoch = 0
        while self.epochs is None or epoch < self.epochs:
            rng.shuffle(mine)
            for f in mine:
                for s in samples_of(f, self.spec):
                    if len(buf) < self.buffer:
                        buf.append(s)
                        continue
                    j = rng.randrange(len(buf))
                    yield buf[j]
                    buf[j] = s
            epoch += 1
        rng.shuffle(buf)
        yield from buf


def collate_value(batch: list[dict]) -> dict[str, torch.Tensor]:
    """Stacks samples without their plans (for training the value and belief heads only)."""
    return {
        "prov": torch.from_numpy(np.stack([s["prov"] for s in batch])),
        "court": torch.from_numpy(np.stack([s["court"] for s in batch])),
        "pair": torch.from_numpy(np.stack([s["pair"] for s in batch])),
        "glob": torch.from_numpy(np.stack([s["glob"] for s in batch])),
        "me": torch.tensor([s["me"] for s in batch], dtype=torch.int64),
        "value": torch.from_numpy(np.stack([s["value"] for s in batch])),
        "gold": torch.from_numpy(np.stack([s["gold"] for s in batch]).astype(np.float32)),
        "cards": torch.from_numpy(np.stack([s["cards"] for s in batch]).astype(np.float32)),
    }


def collate(batch: list[dict], spec: Spec | None = None) -> dict[str, torch.Tensor]:
    """Stacks samples; pads their decision steps to the longest (padding has token -100, ignored)."""
    spec = spec or load_spec()
    B = len(batch)
    T = max(len(s["kind"]) for s in batch)
    V = spec.vocab
    kind = np.zeros((B, T), np.int64)
    subject = np.full((B, T), -1, np.int64)
    token = np.full((B, T), -100, np.int64)
    prev = np.full((B, T), V, np.int64)  # V: the start token
    mask = np.zeros((B, T, V), np.bool_)
    for b, s in enumerate(batch):
        n = len(s["kind"])
        kind[b, :n] = s["kind"]
        subject[b, :n] = s["subject"]
        token[b, :n] = s["token"]
        prev[b, 1:n] = s["token"][: n - 1]
        mask[b, :n] = np.unpackbits(s["mask"], axis=1, bitorder="little")[:, :V].astype(np.bool_)
    out = {
        "prov": torch.from_numpy(np.stack([s["prov"] for s in batch])),
        "court": torch.from_numpy(np.stack([s["court"] for s in batch])),
        "pair": torch.from_numpy(np.stack([s["pair"] for s in batch])),
        "glob": torch.from_numpy(np.stack([s["glob"] for s in batch])),
        "me": torch.tensor([s["me"] for s in batch], dtype=torch.int64),
        "kind": torch.from_numpy(kind),
        "subject": torch.from_numpy(subject),
        "token": torch.from_numpy(token),
        "prev": torch.from_numpy(prev),
        "mask": torch.from_numpy(mask),
        "value": torch.from_numpy(np.stack([s["value"] for s in batch])),
        "gold": torch.from_numpy(np.stack([s["gold"] for s in batch]).astype(np.float32)),
        "cards": torch.from_numpy(np.stack([s["cards"] for s in batch]).astype(np.float32)),
    }
    return out


def shard_files(*dirs: str | Path) -> list[Path]:
    out: list[Path] = []
    for d in dirs:
        out += sorted(Path(d).glob("*.bin.gz"))
    return out
