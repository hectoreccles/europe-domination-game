// Plans from the network: the policy decoder writes each plan a token at a time, walking the plan's
// decision steps on a copy of the game (PlanBuilder), so every token it picks is legal there.
//
// Many plans are written at once, in one batch through the step graph: for one court or many, several
// candidates each. A row whose plan is finished keeps stepping with dummy inputs (its output is ignored),
// so the decoder memory is laid out once.

import { cloneState } from '../engine/sim.ts';
import type { FactionId, GameState } from '../engine/types.ts';
import { encode } from './encode.ts';
import type { Encoded, Model } from './model.ts';
import { COURTS, PlanBuilder, STEPS, T, VOCAB } from './plan.ts';

/** A plan written by the network, and its log-probability under the policy (at temperature 1). */
export interface Sampled {
  f: FactionId;
  tokens: number[];
  logp: number;
}

/** Plans to write: n for court f on G, reading row `row` of the encoder's output. */
export interface Job {
  G: GameState;
  f: FactionId;
  row: number;
  n: number;
}

export interface SampleOptions {
  /** Softmax temperature; 0 takes the most likely token at every step. */
  temperature: number;
  /** Uniform random numbers in [0, 1): the AI's own generator (agents.ts aiRand), never G.rand. */
  rnd: () => number;
}

/** Writes the plans of every job, in one batch. `enc` is the encoder's reading of the jobs' positions. */
export async function samplePlans(model: Model, enc: Encoded, jobs: Job[], o: SampleOptions): Promise<Sampled[]> {
  const rows: number[] = [],
    builders: PlanBuilder[] = [],
    out: Sampled[] = [];
  for (const j of jobs)
    for (let i = 0; i < j.n; i++) {
      rows.push(j.row);
      builders.push(new PlanBuilder(cloneState(j.G), j.f));
      out.push({ f: j.f, tokens: [], logp: 0 });
    }
  const B = rows.length;
  if (!B) return out;
  const mem = model.gather(enc, rows);
  let h: Float32Array = new Float32Array(B * model.dec);
  rows.forEach((r, i) => {
    h.set(enc.h0.subarray(r * model.dec, (r + 1) * model.dec), i * model.dec);
  });
  const prev = new Array<number>(B).fill(VOCAB),
    kind = new Array<number>(B).fill(0),
    subject = new Array<number>(B).fill(-1);
  const probs = new Float64Array(VOCAB);
  for (;;) {
    let live = 0;
    const steps = builders.map((b) => b.step());
    steps.forEach((s, i) => {
      if (s) {
        live++;
        kind[i] = STEPS.indexOf(s.kind);
        subject[i] = s.subject;
      } else {
        kind[i] = 0;
        subject[i] = -1;
        prev[i] = T.STOP;
      }
    });
    if (!live) break;
    const r = await model.step(mem, h, kind, subject, prev);
    h = r.h;
    steps.forEach((s, i) => {
      if (!s) return;
      const lg = r.logits.subarray(i * VOCAB, (i + 1) * VOCAB);
      // Log-softmax over the legal tokens (temperature 1, for logp), then the choice at the temperature asked.
      let m = -Infinity;
      for (let t = 0; t < VOCAB; t++) if (s.mask[t] && lg[t] > m) m = lg[t];
      let z = 0;
      for (let t = 0; t < VOCAB; t++) z += s.mask[t] ? Math.exp(lg[t] - m) : 0;
      let tok = -1;
      if (o.temperature <= 0) {
        for (let t = 0; t < VOCAB; t++) if (s.mask[t] && (tok < 0 || lg[t] > lg[tok])) tok = t;
      } else {
        let zt = 0;
        for (let t = 0; t < VOCAB; t++) zt += probs[t] = s.mask[t] ? Math.exp((lg[t] - m) / o.temperature) : 0;
        let u = o.rnd() * zt;
        for (let t = 0; t < VOCAB; t++) {
          if (!probs[t]) continue;
          tok = t;
          u -= probs[t];
          if (u <= 0) break;
        }
      }
      out[i].logp += lg[tok] - m - Math.log(z);
      out[i].tokens.push(tok);
      builders[i].take(tok);
      prev[i] = tok;
    });
  }
  return out;
}

/** The encoder's reading of court f's view of each position. */
export function encodeViews(model: Model, views: { G: GameState; f: FactionId }[]) {
  return model.encode(views.map((v) => encode(v.G, v.f)));
}

/** Court index helper for value rows. */
export const courtIndex = (f: FactionId) => COURTS.indexOf(f);
