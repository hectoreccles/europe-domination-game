"""The network: what a court makes of a position (encoder), how the game will end (value), what it cannot
see (belief), and the plan it should make (policy decoder).

Encoder: a transformer over one token per province, one per court and one global token. Attention is biased
by the map and by diplomacy: each layer and head learns how much a province attends to its neighbours, how
much provinces and their owners attend to each other, and how much courts at war, allied or at truce do.

Value: for every court, its chance of winning (a softmax over courts).
Belief: for every court, its gold and the cards it holds (what the acting court cannot see).
Policy: a GRU that answers the plan's decision steps one at a time (src/ai/plan.ts). Each step is told its
kind, its subject (a province or a court) and the previous token; it attends over the encoder, and scores
province and court tokens by pointing at their encodings, so the network reasons about places, not ids.

For export, the encoder and one decoder step are separate ONNX graphs (see export.py); the game runs the
encoder once and the step once per decision.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import torch
import torch.nn.functional as F
from torch import nn

from .spec import Spec


@dataclass
class Config:
    d: int = 192
    layers: int = 6
    heads: int = 6
    dec: int = 256
    dec_heads: int = 4
    ptr: int = 64
    dropout: float = 0.0


class Block(nn.Module):
    def __init__(self, d: int, heads: int, dropout: float):
        super().__init__()
        self.h, self.dh = heads, d // heads
        self.ln1, self.ln2 = nn.LayerNorm(d), nn.LayerNorm(d)
        self.qkv = nn.Linear(d, 3 * d)
        self.out = nn.Linear(d, d)
        self.mlp = nn.Sequential(nn.Linear(d, 4 * d), nn.GELU(), nn.Linear(4 * d, d))
        self.drop = nn.Dropout(dropout)
        self.fused = True

    def forward(self, x: torch.Tensor, bias: torch.Tensor) -> torch.Tensor:
        B, N, D = x.shape
        q, k, v = self.qkv(self.ln1(x)).view(B, N, 3, self.h, self.dh).permute(2, 0, 3, 1, 4)
        if self.fused:  # fast in training; the ONNX exporter cannot decompose it
            y = F.scaled_dot_product_attention(q, k, v, attn_mask=bias.to(q.dtype))
        else:
            y = ((q @ k.transpose(-1, -2)) / math.sqrt(self.dh) + bias).softmax(-1) @ v
        y = y.transpose(1, 2).reshape(B, N, D)
        x = x + self.drop(self.out(y))
        return x + self.drop(self.mlp(self.ln2(x)))


class Net(nn.Module):
    def __init__(self, spec: Spec, cfg: Config | None = None):
        super().__init__()
        self.spec, self.cfg = spec, cfg or Config()
        c, P, C = self.cfg, spec.nProv, spec.nCourt
        d = c.d
        self.P, self.C, self.N, self.V = P, C, P + C + 1, spec.vocab
        # Encoder.
        self.prov_in = nn.Linear(spec.provF, d)
        self.court_in = nn.Linear(spec.courtF, d)
        self.glob_in = nn.Linear(spec.globF, d)
        self.prov_pos = nn.Parameter(torch.randn(P, d) * 0.02)
        self.court_pos = nn.Parameter(torch.randn(C, d) * 0.02)
        self.me_emb = nn.Embedding(C, d)
        self.blocks = nn.ModuleList(Block(d, c.heads, c.dropout) for _ in range(c.layers))
        self.adj_bias = nn.Parameter(torch.zeros(c.layers, c.heads))
        self.own_bias = nn.Parameter(torch.zeros(c.layers, c.heads))
        self.pair_bias = nn.Parameter(torch.zeros(c.layers, c.heads, spec.pairF))
        self.ln = nn.LayerNorm(d)
        adj = torch.zeros(self.N, self.N)
        adj[:P, :P] = torch.from_numpy(spec.adjacency())
        self.register_buffer("adj", adj, persistent=False)
        # Heads.
        self.value = nn.Sequential(nn.Linear(d, d), nn.GELU(), nn.Linear(d, 1))
        self.belief = nn.Sequential(nn.Linear(d, d), nn.GELU(), nn.Linear(d, 1 + len(spec.cardTypes)))
        # Policy decoder.
        self.kind_emb = nn.Embedding(len(spec.steps), d)
        self.prev_emb = nn.Embedding(spec.vocab + 1, d)  # + the start token
        self.subj_proj = nn.Linear(d, d)
        self.att_q = nn.Linear(d, d)
        self.att_k = nn.Linear(d, d)
        self.att_v = nn.Linear(d, d)
        self.h0 = nn.Linear(d, c.dec)
        self.gru = nn.GRUCell(2 * d, c.dec)
        self.out = nn.Linear(c.dec, spec.vocab)
        self.ptr_q = nn.Linear(c.dec, 2 * c.ptr)
        self.ptr_k_prov = nn.Linear(d, c.ptr)
        self.ptr_k_court = nn.Linear(d, c.ptr)
        self.register_buffer("subject_kind", torch.from_numpy(spec.step_subject()), persistent=False)
        tk = spec.tokens
        self.prov0, self.court0 = tk["PROV"], tk["COURT"]

    # -----------------------------------------------------------------------------------------------------
    # Encoder.

    def encode(self, prov, court, pair, glob, me):
        """Token states [B, N, d] for provinces, courts and the global token."""
        s, c = self.spec, self.cfg
        B = prov.shape[0]
        P, C, N = self.P, self.C, self.N
        x = torch.cat(
            [
                self.prov_in(prov) + self.prov_pos,
                self.court_in(court) + self.court_pos,
                (self.glob_in(glob) + self.me_emb(me)).unsqueeze(1),
            ],
            1,
        )
        # Attention biases: provinces and their owners; courts by war, alliance, truce.
        own = prov[:, :, s.provOwner : s.provOwner + C]  # [B, P, C]
        own_full = torch.zeros(B, N, N, device=prov.device, dtype=prov.dtype)
        own_full[:, :P, P : P + C] = own
        own_full[:, P : P + C, :P] = own.transpose(1, 2)
        pair_full = torch.zeros(B, s.pairF, N, N, device=prov.device, dtype=prov.dtype)
        pair_full[:, :, P : P + C, P : P + C] = pair.permute(0, 3, 1, 2)
        for i, blk in enumerate(self.blocks):
            bias = (
                self.adj_bias[i].view(1, -1, 1, 1) * self.adj
                + self.own_bias[i].view(1, -1, 1, 1) * own_full.unsqueeze(1)
                + torch.einsum("hk,bkij->bhij", self.pair_bias[i], pair_full)
            )
            x = blk(x, bias)
        return self.ln(x)

    def heads(self, x, court):
        """Value logits [B, C] (dead courts masked) and belief [B, C, 1 + cards]."""
        cs = x[:, self.P : self.P + self.C]
        v = self.value(cs).squeeze(-1)
        alive = court[:, :, self.spec.courtAlive] > 0.5
        v = v.masked_fill(~alive, -1e4)
        return v, self.belief(cs)

    # -----------------------------------------------------------------------------------------------------
    # Policy decoder.

    def decoder_memory(self, x):
        """What every decoder step reads from the encoder: attention keys and values, pointer keys, start state."""
        return {
            "x": x,
            "k": self.att_k(x),
            "v": self.att_v(x),
            "kp": self.ptr_k_prov(x[:, : self.P]),
            "kc": self.ptr_k_court(x[:, self.P : self.P + self.C]),
            "h0": torch.tanh(self.h0(x[:, -1])),
        }

    def step_input(self, mem, kind, subject, prev):
        """What a step feeds the GRU, for steps [B] or whole plans [B, T]: the step's kind, the previous token
        and the step's subject, with what they attend to in the encoder. None of it depends on the GRU's
        state, so a whole plan's inputs are computed at once in training."""
        x = mem["x"]
        B = x.shape[0]
        sk = self.subject_kind[kind]
        idx = torch.where(sk == 1, subject.clamp(min=0), torch.where(sk == 2, self.P + subject.clamp(min=0), self.N - 1))
        flat = idx.reshape(B, -1)
        subj = torch.gather(x, 1, flat.unsqueeze(-1).expand(-1, -1, x.shape[-1])).reshape(*idx.shape, -1)
        inp = self.kind_emb(kind) + self.prev_emb(prev) + self.subj_proj(subj)
        d, H = self.cfg.d, self.cfg.dec_heads
        q = self.att_q(inp).reshape(B, -1, H, d // H).transpose(1, 2)  # [B, H, T, dh]
        k = mem["k"].view(B, -1, H, d // H).transpose(1, 2)
        v = mem["v"].view(B, -1, H, d // H).transpose(1, 2)
        ctx = ((q @ k.transpose(-1, -2)) / math.sqrt(d // H)).softmax(-1) @ v
        ctx = ctx.transpose(1, 2).reshape(*inp.shape)
        return torch.cat([inp, ctx], -1)

    def step_logits(self, mem, h):
        """Logits over the vocabulary from decoder states h [B, dec] or [B, T, dec]; province and court tokens
        add a pointer score against their encodings."""
        logits = self.out(h)
        qp, qc = self.ptr_q(h).split(self.cfg.ptr, -1)
        scale = 1 / math.sqrt(self.cfg.ptr)
        seq = h.dim() == 3
        kp, kc = mem["kp"], mem["kc"]  # [B, P, ptr], [B, C, ptr]
        if seq:
            ptr_p = (qp @ kp.transpose(1, 2)) * scale  # [B, T, P]
            ptr_c = (qc @ kc.transpose(1, 2)) * scale
        else:
            ptr_p = (kp @ qp.unsqueeze(-1)).squeeze(-1) * scale  # [B, P]
            ptr_c = (kc @ qc.unsqueeze(-1)).squeeze(-1) * scale
        p0, c0 = self.prov0, self.court0
        return torch.cat(
            [
                logits[..., :p0],
                logits[..., p0 : p0 + self.P] + ptr_p,
                logits[..., p0 + self.P : c0],
                logits[..., c0 : c0 + self.C] + ptr_c,
                logits[..., c0 + self.C :],
            ],
            -1,
        )

    def step(self, mem, h, kind, subject, prev):
        """One decision step for a batch: logits over the vocabulary [B, V] and the next decoder state."""
        h = self.gru(self.step_input(mem, kind, subject, prev), h)
        return self.step_logits(mem, h), h

    def decode(self, mem, kind, subject, prev):
        """Teacher-forced logits for whole plans: [B, T, V]. The same as calling step for each t in turn, but
        the GRU runs over the whole sequence in one call."""
        inp = self.step_input(mem, kind, subject, prev)
        g = self.gru
        hs, _ = torch.gru(
            inp, mem["h0"].unsqueeze(0), (g.weight_ih, g.weight_hh, g.bias_ih, g.bias_hh), True, 1, 0.0, self.training, False, True
        )
        return self.step_logits(mem, hs)

    def forward(self, b):
        x = self.encode(b["prov"], b["court"], b["pair"], b["glob"], b["me"])
        v, bel = self.heads(x, b["court"])
        logits = self.decode(self.decoder_memory(x), b["kind"], b["subject"], b["prev"])
        return logits, v, bel


def losses(net: Net, b: dict, w_value=0.5, w_belief=0.1, advantage: bool = False, value_only: bool = False):
    """Policy cross-entropy on the plan's tokens (illegal tokens masked out), value cross-entropy against the
    game's outcome, and belief error on the other courts' hidden gold and cards.

    With advantage=True the policy term is the actor-critic policy gradient instead: each plan's
    log-likelihood weighted by how much better the game went for its court than the value head expected
    (the outcome minus the predicted win probability, the latter held fixed).

    With value_only=True only the value and belief heads learn (for the small network the search scores
    positions with): no plans are decoded."""
    B = b["prov"].shape[0]
    me = torch.arange(B, device=b["prov"].device), b["me"]
    if value_only:
        x = net.encode(b["prov"], b["court"], b["pair"], b["glob"], b["me"])
        v, bel = net.heads(x, b["court"])
        lv = -(b["value"] * F.log_softmax(v, -1)).sum(-1).mean()
        lb = belief_loss(net, b, bel, me)
        return w_value * lv + w_belief * lb, {"value": lv.item(), "belief": lb.item()}
    logits, v, bel = net(b)
    logits = logits.masked_fill(~b["mask"], -1e9)
    tok = b["token"]
    ce = F.cross_entropy(logits.flatten(0, 1), tok.flatten(), ignore_index=-100, reduction="none").view(B, -1).sum(1)
    if advantage:
        with torch.no_grad():
            adv = b["value"][me] - F.softmax(v, -1)[me]
        lp = (ce * adv).mean()
    else:
        lp = ce.mean()
    with torch.no_grad():
        valid = tok >= 0
        acc = ((logits.argmax(-1) == tok) & valid).sum() / valid.sum().clamp(min=1)
    lv = -(b["value"] * F.log_softmax(v, -1)).sum(-1).mean()
    lb = belief_loss(net, b, bel, me)
    total = lp + w_value * lv + w_belief * lb
    return total, {"policy": lp.item(), "value": lv.item(), "belief": lb.item(), "acc": acc.item()}


def belief_loss(net: Net, b: dict, bel: torch.Tensor, me) -> torch.Tensor:
    """Squared error of the belief about the other living courts' gold and cards."""
    others = torch.ones_like(b["gold"], dtype=torch.bool)
    others[me] = False
    alive = b["court"][:, :, net.spec.courtAlive] > 0.5
    m = (others & alive).float()
    tgt = torch.cat([torch.log1p(b["gold"]).unsqueeze(-1) / 7, b["cards"] / 3], -1)
    return (((bel - tgt) ** 2).mean(-1) * m).sum() / m.sum().clamp(min=1)
