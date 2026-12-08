// Regret matching finds equilibria of small games, and the search over the game writes legal plans.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ort from 'onnxruntime-node';
import { describe, expect, it } from 'vitest';
import { Model, type Runtime } from '../../src/ai/model.ts';
import { applyPlan } from '../../src/ai/plan.ts';
import { draw, Regrets, search } from '../../src/ai/search.ts';
import EDATA from '../../src/data/index.ts';
import E from '../../src/engine/index.ts';
import { cloneState } from '../../src/engine/sim.ts';

/** Two players learning by regret matching against each other's draws, payoff[a][b] to the first. */
function selfPlay(payoff: number[][], zeroSum: boolean, iters = 4000) {
  let s = 12345;
  const rnd = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x80000000;
  };
  const A = new Regrets(payoff.length),
    B = new Regrets(payoff[0].length);
  for (let t = 0; t < iters; t++) {
    const a = draw(A.strategy(), rnd),
      b = draw(B.strategy(), rnd);
    A.update(
      payoff.map((row) => row[b]),
      payoff[a][b],
    );
    B.update(
      payoff[0].map((_, j) => (zeroSum ? -payoff[a][j] : payoff[a][j])),
      zeroSum ? -payoff[a][b] : payoff[a][b],
    );
  }
  return [A.average(), B.average()];
}

describe('regret matching', () => {
  it('plays matching pennies half and half', () => {
    const [a, b] = selfPlay(
      [
        [1, -1],
        [-1, 1],
      ],
      true,
    );
    expect(Math.abs(a[0] - 0.5)).toBeLessThan(0.08);
    expect(Math.abs(b[0] - 0.5)).toBeLessThan(0.08);
  });

  it('drops a dominated action', () => {
    // The third action is worse than the first whatever the other does.
    const [a] = selfPlay(
      [
        [3, 1],
        [0, 2],
        [2, 0],
      ],
      true,
    );
    expect(a[2]).toBeLessThan(0.03);
  });

  it('plays rock, paper, scissors evenly', () => {
    const [a] = selfPlay(
      [
        [0, -1, 1],
        [1, 0, -1],
        [-1, 1, 0],
      ],
      true,
      8000,
    );
    for (const p of a) expect(Math.abs(p - 1 / 3)).toBeLessThan(0.08);
  });
});

describe('the search', () => {
  it('writes legal plans for every court it plays', async () => {
    const DIR = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'model');
    const m = await Model.load(ort as unknown as Runtime, join(DIR, 'encoder.onnx'), join(DIR, 'step.onnx'));
    const G = E.newGame(EDATA, { seed: 5, player: null, cards: true, cardsAll: true });
    for (let t = 0; t < 3; t++) E.endTurn(G);
    const courts = G.order.slice(0, 3);
    const res = await search(m, cloneState(G), courts, { k: 3, iters: 2, refine: 2, budgetMs: 60000 });
    expect(res.map((r) => r.f)).toEqual(courts);
    for (const r of res) {
      expect(r.strategy.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
      expect(r.plans.length).toBe(r.strategy.length);
      const plan = r.plans[r.play];
      // The plan is carried out on the real game without breaking any rule (some tokens may be replaced, as
      // the joint plans were written on the public position, where gold is an estimate).
      const S = cloneState(G);
      applyPlan(S, r.f, plan);
      expect(S.factions[r.f].gold).toBeGreaterThanOrEqual(0);
    }
    // The real game is untouched.
    expect(G.turn).toBe(4);
  }, 60000);
});
