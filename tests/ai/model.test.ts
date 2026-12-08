// The game's runtime of the network (src/ai/model.ts, onnxruntime) must give what PyTorch gave for the same
// inputs (ai-train export.py writes the fixture), and plans written by the network must be legal.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ort from 'onnxruntime-node';
import { describe, expect, it } from 'vitest';
import { aiRand } from '../../src/ai/agents.ts';
import { encode } from '../../src/ai/encode.ts';
import { Model, type Runtime } from '../../src/ai/model.ts';
import { applyPlan } from '../../src/ai/plan.ts';
import { samplePlans } from '../../src/ai/policy.ts';
import EDATA from '../../src/data/index.ts';
import E from '../../src/engine/index.ts';
import { cloneState } from '../../src/engine/sim.ts';

const DIR = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'model');
const rt = ort as unknown as Runtime;
const load = () => Model.load(rt, join(DIR, 'encoder.onnx'), join(DIR, 'step.onnx'));

interface Fixture {
  inputs: Record<string, { shape: number[]; data: number[] }>;
  steps: { kind: number[]; subject: number[]; prev: number[] }[];
  value: number[];
  belief: number[];
  logits: number[][];
}

const close = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  let d = 0;
  for (let i = 0; i < b.length; i++) d = Math.max(d, Math.abs(a[i] - b[i]));
  return d;
};

describe('the network in the game', () => {
  it('matches PyTorch', async () => {
    const fx = JSON.parse(readFileSync(join(DIR, 'parity.json'), 'utf8')) as Fixture;
    const m = await load();
    const n = fx.inputs.me.shape[0];
    const width = (k: string) => fx.inputs[k].data.length / n;
    const obs = Array.from({ length: n }, (_, i) => ({
      prov: Float32Array.from(fx.inputs.prov.data.slice(i * width('prov'), (i + 1) * width('prov'))),
      court: Float32Array.from(fx.inputs.court.data.slice(i * width('court'), (i + 1) * width('court'))),
      pair: Float32Array.from(fx.inputs.pair.data.slice(i * width('pair'), (i + 1) * width('pair'))),
      glob: Float32Array.from(fx.inputs.glob.data.slice(i * width('glob'), (i + 1) * width('glob'))),
      me: fx.inputs.me.data[i],
    }));
    const e = await m.encode(obs);
    // value is a softmax of the logits PyTorch gave.
    const want = new Float32Array(fx.value.length);
    for (let i = 0; i < n; i++) {
      const row = fx.value.slice(i * 11, (i + 1) * 11),
        mx = Math.max(...row),
        z = row.reduce((a, v) => a + Math.exp(v - mx), 0);
      row.forEach((v, c) => {
        want[i * 11 + c] = Math.exp(v - mx) / z;
      });
    }
    expect(close(e.value, want)).toBeLessThan(1e-4);
    expect(close(e.belief, fx.belief)).toBeLessThan(1e-4);
    let h = e.h0;
    const mem = m.gather(
      e,
      Array.from({ length: n }, (_, i) => i),
    );
    for (let t = 0; t < fx.steps.length; t++) {
      const r = await m.step(mem, h, fx.steps[t].kind, fx.steps[t].subject, fx.steps[t].prev);
      expect(close(r.logits, fx.logits[t]), `step ${t}`).toBeLessThan(1e-4);
      h = r.h;
    }
  });

  it('writes legal plans', async () => {
    const m = await load();
    const G = E.newGame(EDATA, { seed: 9, player: null, cards: true, cardsAll: true });
    const courts = G.order.slice(0, 4);
    const enc = await m.encode(courts.map((f) => encode(G, f)));
    const rnd = aiRand(G, courts[0], 7);
    const plans = await samplePlans(
      m,
      enc,
      courts.map((f, row) => ({ G, f, row, n: 3 })),
      { temperature: 1, rnd },
    );
    expect(plans.length).toBe(12);
    for (const p of plans) {
      expect(p.tokens.length).toBeGreaterThan(0);
      expect(Number.isFinite(p.logp)).toBe(true);
      expect(p.logp).toBeLessThanOrEqual(0);
      // Written on its own copy, the plan replays on another without a single token replaced.
      expect(applyPlan(cloneState(G), p.f, p.tokens)).toBe(0);
    }
  });
});
