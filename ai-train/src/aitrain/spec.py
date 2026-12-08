"""The game's side of the contract: sizes, vocabulary and map, as tools/export-spec.ts wrote them."""

from __future__ import annotations

import json
from dataclasses import dataclass
from functools import cache
from pathlib import Path

import numpy as np

SPEC_PATH = Path(__file__).resolve().parents[2] / "spec.json"


@dataclass(frozen=True)
class Spec:
    raw: dict

    def __getattr__(self, k):
        if k.startswith("__"):  # pickling probes for these before raw exists
            raise AttributeError(k)
        try:
            return self.__dict__["raw"][k]
        except KeyError as e:
            raise AttributeError(k) from e

    @property
    def n_tokens(self) -> int:
        """Encoder tokens: provinces, then courts, then one global token."""
        return self.nProv + self.nCourt + 1

    def adjacency(self) -> np.ndarray:
        """Neighbouring provinces (by land or sea), and each province with itself."""
        a = np.eye(self.nProv, dtype=np.float32)
        for i, js in enumerate(self.adjacency_list):
            a[i, js] = 1
        return a

    @property
    def adjacency_list(self) -> list[list[int]]:
        return self.raw["adjacency"]

    def step_subject(self) -> np.ndarray:
        """Per step kind: 0 no subject, 1 a province, 2 a court."""
        out = np.zeros(len(self.steps), dtype=np.int64)
        for i, k in enumerate(self.steps):
            out[i] = 1 if k in self.provSubject else 2 if k in self.courtSubject else 0
        return out


@cache
def load_spec(path: str | None = None) -> Spec:
    return Spec(json.loads(Path(path or SPEC_PATH).read_text()))
