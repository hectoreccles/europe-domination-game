"""Reading the shard files the game writes (tools/lib/shards.ts).

Layout before gzip: uint32 header length, JSON header, then each array's raw bytes.
"""

from __future__ import annotations

import gzip
import json
import struct
from pathlib import Path

import numpy as np


def read_shard(path: str | Path) -> tuple[dict, dict[str, np.ndarray]]:
    """Returns (meta, arrays) of one shard."""
    b = gzip.open(path).read()
    (n,) = struct.unpack("<I", b[:4])
    head = json.loads(b[4 : 4 + n])
    base = 4 + n
    arrays = {}
    for a in head["arrays"]:
        dt = np.dtype(a["dtype"]).newbyteorder("<")
        count = a["bytes"] // dt.itemsize
        arrays[a["name"]] = np.frombuffer(b, dtype=dt, count=count, offset=base + a["offset"]).reshape(a["shape"])
    return head["meta"], arrays
