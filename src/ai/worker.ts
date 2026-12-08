// The computer courts' thinking, off the page's main thread: a web worker that loads the networks with
// onnxruntime-web and runs the search (search.ts) or the blueprint (blueprint.ts) when asked.
//
//   page -> worker   { type: 'load', base }                         networks from base (encoder.onnx, step.onnx, value/…)
//   worker -> page   { type: 'loaded', ok, error? }
//   page -> worker   { type: 'plan', id, G, courts, budgetMs }      budgetMs 0: the blueprint, no search
//   worker -> page   { type: 'plans', id, plans: [court, tokens][] } or { type: 'failed', id, error }
//
// G arrives as plain data (structured clone): its random-number function is made again here.

import * as ort from 'onnxruntime-web/wasm';
import type { FactionId, GameState } from '../engine/types.ts';
import { makeRand } from '../engine/util.ts';
import { blueprintAgent } from './blueprint.ts';
import { Model, type Runtime } from './model.ts';
import { search } from './search.ts';

ort.env.wasm.numThreads = 1; // threads need a cross-origin-isolated page, which a static host does not give

let policy: Model | null = null,
  value: Model | null = null;

async function bytes(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
}

async function load(base: string) {
  const rt = ort as unknown as Runtime;
  policy = await Model.load(rt, await bytes(`${base}/encoder.onnx`), await bytes(`${base}/step.onnx`));
  try {
    value = await Model.load(rt, await bytes(`${base}/value/encoder.onnx`), await bytes(`${base}/value/step.onnx`));
  } catch (_e) {
    value = null; // the policy's own value head scores positions
  }
}

async function plan(G: GameState, courts: FactionId[], budgetMs: number): Promise<[FactionId, number[]][]> {
  if (!policy) throw new Error('networks not loaded');
  G.rand = makeRand(G);
  if (budgetMs <= 0) {
    const bp = blueprintAgent(policy, 0.5);
    const ps = await bp.planMany(
      courts.map(() => G),
      courts,
    );
    return courts.map((f, i) => [f, ps[i]]);
  }
  const res = await search(policy, G, courts, { budgetMs, iters: 64, refine: 16, k: 6, value: value ?? undefined });
  return res.map((r) => [r.f, r.plans[r.play]]);
}

self.onmessage = async (e: MessageEvent) => {
  const m = e.data;
  if (m.type === 'load') {
    try {
      await load(m.base);
      postMessage({ type: 'loaded', ok: true });
    } catch (err) {
      postMessage({ type: 'loaded', ok: false, error: String(err) });
    }
  } else if (m.type === 'plan') {
    try {
      postMessage({ type: 'plans', id: m.id, plans: await plan(m.G, m.courts, m.budgetMs) });
    } catch (err) {
      postMessage({ type: 'failed', id: m.id, error: String(err) });
    }
  }
};
