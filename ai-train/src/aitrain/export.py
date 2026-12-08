"""Export a trained network to the two ONNX graphs the game runs (src/ai/model.ts), with a parity fixture.

    uv run python -m aitrain.export runs/bc1/model.pt --out ../public/ai [--fixture ../tests/ai/fixtures/model.json]

encoder.onnx  prov, court, pair, glob, me  ->  value, belief, x, k, v, kp, kc, h0
step.onnx     x, k, v, kp, kc, h, kind, subject, prev  ->  logits, h_next

The game runs the encoder once per position and the step once per decision. The fixture holds a few inputs
and the outputs PyTorch gave for them; tests/ai/model.test.ts checks the game's runtime matches them.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import onnxruntime as ort
import torch
from torch import nn

from .data import ShardStream, collate, shard_files
from .model import Net
from .train_bc import load

ENC_IN = ["prov", "court", "pair", "glob", "me"]
ENC_OUT = ["value", "belief", "x", "k", "v", "kp", "kc", "h0"]
STEP_IN = ["x", "k", "v", "kp", "kc", "h", "kind", "subject", "prev"]
STEP_OUT = ["logits", "h_next"]


class Encoder(nn.Module):
    def __init__(self, net: Net):
        super().__init__()
        self.net = net

    def forward(self, prov, court, pair, glob, me):
        x = self.net.encode(prov, court, pair, glob, me)
        v, bel = self.net.heads(x, court)
        m = self.net.decoder_memory(x)
        return v, bel, x, m["k"], m["v"], m["kp"], m["kc"], m["h0"]


class Step(nn.Module):
    def __init__(self, net: Net):
        super().__init__()
        self.net = net

    def forward(self, x, k, v, kp, kc, h, kind, subject, prev):
        return self.net.step({"x": x, "k": k, "v": v, "kp": kp, "kc": kc}, h, kind, subject, prev)


def example(net: Net, B: int = 2):
    s, c = net.spec, net.cfg
    g = torch.Generator().manual_seed(0)
    prov = torch.rand(B, s.nProv, s.provF, generator=g)
    court = torch.rand(B, s.nCourt, s.courtF, generator=g)
    court[:, :, s.courtAlive] = 1
    enc = (
        prov,
        court,
        (torch.rand(B, s.nCourt, s.nCourt, s.pairF, generator=g) > 0.8).float(),
        torch.rand(B, s.globF, generator=g),
        torch.tensor([0, 3][:B] + [1] * max(0, B - 2), dtype=torch.int64),
    )
    return enc


def export(net: Net, out: Path):
    net = net.cpu().eval()
    for b in net.blocks:
        b.fused = False
    out.mkdir(parents=True, exist_ok=True)
    enc_in = example(net)
    with torch.no_grad():
        eo = Encoder(net)(*enc_in)
    B = enc_in[0].shape[0]
    step_in = (*eo[2:7], eo[7], torch.zeros(B, dtype=torch.int64), torch.zeros(B, dtype=torch.int64), torch.full((B,), net.V, dtype=torch.int64))
    batch = {0: torch.export.Dim("batch", min=1, max=4096)}
    torch.onnx.export(
        Encoder(net).eval(),
        enc_in,
        out / "encoder.onnx",
        input_names=ENC_IN,
        output_names=ENC_OUT,
        dynamic_shapes={n: batch for n in ENC_IN},
        dynamo=True,
        external_data=False,
    )
    torch.onnx.export(
        Step(net).eval(),
        step_in,
        out / "step.onnx",
        input_names=STEP_IN,
        output_names=STEP_OUT,
        dynamic_shapes={n: batch for n in STEP_IN},
        dynamo=True,
        external_data=False,
    )
    (out / "model.json").write_text(json.dumps({"cfg": net.cfg.__dict__, "vocab": net.V, "d": net.cfg.d, "dec": net.cfg.dec}))


def run_onnx(out: Path, enc_in: dict[str, np.ndarray], steps: list[dict[str, np.ndarray]]):
    """Runs the exported graphs: the encoder, then the given decoder steps in turn (feeding back h)."""
    so = ort.SessionOptions()
    enc = ort.InferenceSession(str(out / "encoder.onnx"), so, providers=["CPUExecutionProvider"])
    step = ort.InferenceSession(str(out / "step.onnx"), so, providers=["CPUExecutionProvider"])
    eo = dict(zip(ENC_OUT, enc.run(None, enc_in)))
    h, logits = eo["h0"], []
    for st in steps:
        lg, h = step.run(None, {"x": eo["x"], "k": eo["k"], "v": eo["v"], "kp": eo["kp"], "kc": eo["kc"], "h": h, **st})
        logits.append(lg)
    return eo, logits


def check(net: Net, out: Path, batch: dict, fixture: Path | None, n_steps: int = 6):
    """PyTorch and ONNX agree on real samples; optionally writes them as the fixture for the game's runtime."""
    net = net.cpu().eval()
    B = batch["prov"].shape[0]
    enc_in = {k: batch[k].numpy() for k in ENC_IN}
    T = min(n_steps, batch["kind"].shape[1])
    steps = [
        {"kind": batch["kind"][:, t].numpy(), "subject": batch["subject"][:, t].numpy(), "prev": batch["prev"][:, t].numpy()}
        for t in range(T)
    ]
    with torch.no_grad():
        x = net.encode(*(batch[k] for k in ENC_IN))
        v, bel = net.heads(x, batch["court"])
        mem = net.decoder_memory(x)
        h, ref = mem["h0"], []
        for st in steps:
            lg, h = net.step(mem, h, *(torch.from_numpy(st[k]) for k in ("kind", "subject", "prev")))
            ref.append(lg.numpy())
    eo, got = run_onnx(out, enc_in, steps)
    err = max(
        float(np.abs(eo["value"] - v.numpy()).max()),
        float(np.abs(eo["belief"] - bel.numpy()).max()),
        *(float(np.abs(a - b).max()) for a, b in zip(got, ref)),
    )
    print(f"PyTorch vs ONNX: largest difference {err:.2e} over {B} samples, {T} steps")
    if err > 1e-3:
        raise SystemExit("ONNX export does not match PyTorch")
    if fixture:
        fixture.parent.mkdir(parents=True, exist_ok=True)
        fx = {
            "inputs": {k: {"shape": list(a.shape), "data": a.ravel().tolist()} for k, a in enc_in.items()},
            "steps": [{k: a.tolist() for k, a in st.items()} for st in steps],
            "value": v.numpy().ravel().tolist(),
            "belief": bel.numpy().ravel().tolist(),
            "logits": [r.ravel().tolist() for r in ref],
        }
        fixture.write_text(json.dumps(fx))
        print(f"wrote {fixture}")
    return err


def main(argv: list[str] | None = None):
    ap = argparse.ArgumentParser()
    ap.add_argument("model")
    ap.add_argument("--out", default="../public/ai")
    ap.add_argument("--data", default="data/bc", help="shards for the parity check")
    ap.add_argument("--fixture", default=None)
    a = ap.parse_args(argv)
    net = load(a.model, "cpu")
    out = Path(a.out)
    export(net, out)
    files = shard_files(a.data)[:2]
    if not files:
        raise SystemExit(f"no shards in {a.data} for the parity check")
    it = iter(ShardStream(files, buffer=8, epochs=1))
    batch = collate([next(it) for _ in range(3)])
    check(net, out, batch, Path(a.fixture) if a.fixture else None)
    for f in ("encoder.onnx", "step.onnx"):
        print(f"{out / f}: {(out / f).stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
