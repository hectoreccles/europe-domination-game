// The trained network, as the game runs it: two ONNX graphs exported by ai-train (export.py).
//
//   encoder  prov, court, pair, glob, me  ->  value, belief, x, k, v, kp, kc, h0
//   step     x, k, v, kp, kc, h, kind, subject, prev  ->  logits, h_next
//
// The encoder reads a position (encode.ts) as one court sees it: who is likely to win (value, a softmax
// over the courts), what the court cannot see (belief: each court's gold and cards), and a memory the
// policy decoder reads. The step graph is one decision of a plan (plan.ts): logits over the vocabulary
// and the decoder's next state. Both take a batch.
//
// The same class runs in Node (onnxruntime-node, for training actors and tests) and in the browser
// (onnxruntime-web, in workers): the caller passes the runtime module in.

import type { InferenceSession as Session, Tensor as TensorT } from 'onnxruntime-common';
import { CARD_TYPES } from '../engine/cards.ts';
import { COURT_F, GLOB_F, type Obs, PAIR_F, PROV_F } from './encode.ts';
import { N_COURT, N_PROV } from './plan.ts';

/** The parts of onnxruntime (node or web) the model needs. */
export interface Runtime {
  InferenceSession: { create(model: string | Uint8Array, options?: Session.SessionOptions): Promise<Session> };
  Tensor: new (type: 'float32' | 'int64', data: Float32Array | BigInt64Array, dims: readonly number[]) => TensorT;
}

/** The encoder's reading of a batch of positions, and the memory its decoder steps read. */
export interface Encoded {
  n: number;
  /** Win probability of each court, [n, N_COURT] (softmax of the value logits). */
  value: Float32Array;
  /** Belief about each court: its gold (log1p(gold) / 7) and its cards by type (count / 3), [n, N_COURT, 1 + cards]. */
  belief: Float32Array;
  /** Decoder memory and start state, one row per position. */
  mem: Record<'x' | 'k' | 'v' | 'kp' | 'kc', TensorT>;
  h0: Float32Array;
}

export const BELIEF_F = 1 + CARD_TYPES.length;

const ENC_OUT = ['value', 'belief', 'x', 'k', 'v', 'kp', 'kc', 'h0'] as const;

export class Model {
  /** Decoder state width. */
  readonly dec: number;
  private constructor(
    private readonly rt: Runtime,
    private readonly enc: Session,
    private readonly stp: Session,
    dec: number,
  ) {
    this.dec = dec;
  }

  /** Loads the two graphs (paths in Node, or the files' bytes). */
  static async load(rt: Runtime, encoder: string | Uint8Array, step: string | Uint8Array, options?: Session.SessionOptions) {
    const [enc, stp] = await Promise.all([rt.InferenceSession.create(encoder, options), rt.InferenceSession.create(step, options)]);
    // The decoder width is the second dimension of h0; read it off a one-position run.
    const m = new Model(rt, enc, stp, 0);
    const probe = await m.encodeRaw([blank()]);
    (m as { dec: number }).dec = (probe.h0.dims[1] as number) || 0;
    return m;
  }

  private f32(data: Float32Array, dims: number[]) {
    return new this.rt.Tensor('float32', data, dims);
  }
  private i64(data: number[]) {
    return new this.rt.Tensor('int64', BigInt64Array.from(data.map((x) => BigInt(x))), [data.length]);
  }

  private async encodeRaw(obs: Obs[]) {
    const n = obs.length;
    const cat = (key: 'prov' | 'court' | 'pair' | 'glob', width: number) => {
      const a = new Float32Array(n * width);
      obs.forEach((o, i) => {
        a.set(o[key], i * width);
      });
      return a;
    };
    const out = await this.enc.run({
      prov: this.f32(cat('prov', N_PROV * PROV_F), [n, N_PROV, PROV_F]),
      court: this.f32(cat('court', N_COURT * COURT_F), [n, N_COURT, COURT_F]),
      pair: this.f32(cat('pair', N_COURT * N_COURT * PAIR_F), [n, N_COURT, N_COURT, PAIR_F]),
      glob: this.f32(cat('glob', GLOB_F), [n, GLOB_F]),
      me: this.i64(obs.map((o) => o.me)),
    });
    return out as Record<(typeof ENC_OUT)[number], TensorT>;
  }

  /** Reads a batch of positions. */
  async encode(obs: Obs[]): Promise<Encoded> {
    const o = await this.encodeRaw(obs),
      n = obs.length;
    const logits = o.value.data as Float32Array,
      value = new Float32Array(n * N_COURT);
    for (let i = 0; i < n; i++) {
      let m = -Infinity,
        z = 0;
      for (let c = 0; c < N_COURT; c++) m = Math.max(m, logits[i * N_COURT + c]);
      for (let c = 0; c < N_COURT; c++) z += value[i * N_COURT + c] = Math.exp(logits[i * N_COURT + c] - m);
      for (let c = 0; c < N_COURT; c++) value[i * N_COURT + c] /= z;
    }
    return {
      n,
      value,
      belief: o.belief.data as Float32Array,
      mem: { x: o.x, k: o.k, v: o.v, kp: o.kp, kc: o.kc },
      h0: o.h0.data as Float32Array,
    };
  }

  /** The decoder memory of rows `rows` of `e` (a row may repeat), as a batch of its own. */
  gather(e: Encoded, rows: number[]): Encoded['mem'] {
    const out = {} as Encoded['mem'];
    for (const k of ['x', 'k', 'v', 'kp', 'kc'] as const) {
      const t = e.mem[k],
        dims = t.dims as number[],
        w = dims.slice(1).reduce((a, b) => a * b, 1),
        src = t.data as Float32Array,
        dst = new Float32Array(rows.length * w);
      rows.forEach((r, i) => {
        dst.set(src.subarray(r * w, (r + 1) * w), i * w);
      });
      out[k] = this.f32(dst, [rows.length, ...dims.slice(1)]);
    }
    return out;
  }

  /**
   * One decision for each row of a batch: logits over the vocabulary [n, VOCAB] and the next decoder state
   * [n, dec]. `mem` is the memory of each row (see gather), h its decoder state, and kind, subject, prev the
   * step's kind (an index into STEPS), subject (province, court or -1) and the previous token (VOCAB at the
   * start of a plan).
   */
  async step(mem: Encoded['mem'], h: Float32Array, kind: number[], subject: number[], prev: number[]) {
    const n = kind.length;
    const out = await this.stp.run({
      ...mem,
      h: this.f32(h, [n, this.dec]),
      kind: this.i64(kind),
      subject: this.i64(subject),
      prev: this.i64(prev),
    });
    return { logits: out.logits.data as Float32Array, h: out.h_next.data as Float32Array };
  }
}

/** An all-zero position, for probing a model's shapes. */
function blank(): Obs {
  return {
    prov: new Float32Array(N_PROV * PROV_F),
    court: new Float32Array(N_COURT * COURT_F),
    pair: new Float32Array(N_COURT * N_COURT * PAIR_F),
    glob: new Float32Array(GLOB_F),
    me: 0,
  };
}
