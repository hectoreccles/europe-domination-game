"""The network, its training losses, the data pipeline and the ONNX export."""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pytest
import torch

from aitrain.data import ShardStream, collate, value_target
from aitrain.export import check, export
from aitrain.model import Config, Net, losses
from aitrain.shards import read_shard
from aitrain.spec import load_spec

FIX = Path(__file__).parent / "fixtures"
SHARD = FIX / "game.bin.gz"


def tiny() -> Net:
    torch.manual_seed(0)
    return Net(load_spec(), Config(d=32, layers=1, heads=2, dec=32, ptr=16)).eval()


def batch(n=4) -> dict:
    it = iter(ShardStream([SHARD], buffer=4, epochs=1))
    return collate([next(it) for _ in range(n)])


def test_shard_reads():
    meta, a = read_shard(SHARD)
    n = len(a["me"])
    assert n > 0
    assert a["prov"].shape[0] == n and a["start"][-1] == len(a["kind"])
    assert "winner" in meta


def test_value_target_is_a_distribution():
    meta, a = read_shard(SHARD)
    t = value_target(meta, a, load_spec().nCourt)
    assert t.shape == (load_spec().nCourt,)
    assert abs(t.sum() - 1) < 1e-5 and (t >= 0).all()


def test_masks_allow_the_recorded_tokens():
    b = batch()
    tok, mask = b["token"], b["mask"]
    valid = tok >= 0
    picked = mask.gather(2, tok.clamp(min=0).unsqueeze(-1)).squeeze(-1)
    assert picked[valid].all()


def test_teacher_forcing_matches_stepping():
    net, b = tiny(), batch()
    with torch.no_grad():
        logits, _, _ = net(b)
        mem = net.decoder_memory(net.encode(b["prov"], b["court"], b["pair"], b["glob"], b["me"]))
        h = mem["h0"]
        for t in range(min(5, b["kind"].shape[1])):
            lg, h = net.step(mem, h, b["kind"][:, t], b["subject"][:, t], b["prev"][:, t])
            assert torch.allclose(lg, logits[:, t], atol=1e-5)


def test_fused_and_plain_attention_agree():
    net, b = tiny(), batch()
    with torch.no_grad():
        a = net.encode(b["prov"], b["court"], b["pair"], b["glob"], b["me"])
        for blk in net.blocks:
            blk.fused = False
        c = net.encode(b["prov"], b["court"], b["pair"], b["glob"], b["me"])
    assert torch.allclose(a, c, atol=1e-5)


@pytest.mark.parametrize("advantage", [False, True])
def test_losses_train(advantage):
    net, b = tiny().train(), batch()
    opt = torch.optim.Adam(net.parameters(), lr=1e-2)
    first = None
    for _ in range(20):
        loss, st = losses(net, b, advantage=advantage)
        assert torch.isfinite(loss)
        if first is None:
            first = st
        opt.zero_grad()
        loss.backward()
        opt.step()
    # On one batch, imitation learns the plans and the value learns the outcome.
    if not advantage:
        assert st["policy"] < first["policy"]
    assert st["value"] < first["value"]


def test_value_only_trains():
    net, b = tiny().train(), batch()
    opt = torch.optim.Adam(net.parameters(), lr=1e-2)
    first = None
    for _ in range(20):
        loss, st = losses(net, b, value_only=True)
        first = first or st
        opt.zero_grad()
        loss.backward()
        opt.step()
    assert set(st) == {"value", "belief"} and st["value"] < first["value"]


def test_onnx_matches_pytorch(tmp_path):
    net = tiny()
    export(net, tmp_path)
    assert check(net, tmp_path, batch(3), None) < 1e-3
    assert np.isfinite(check(net, tmp_path, batch(2), None))
