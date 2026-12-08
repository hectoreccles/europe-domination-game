// Plans (src/ai/plan.ts): any legal plan must carry out cleanly through the engine, and a plan's tokens must
// replay to the same result.
import { describe, expect, it } from 'vitest';
import { courtsOf, RandomAgent, ScriptedAgent } from '../../src/ai/agents.ts';
import { applyPlan, PlanBuilder, T, VOCAB } from '../../src/ai/plan.ts';
import EDATA from '../../src/data/index.ts';
import E from '../../src/engine/index.ts';
import { cloneState } from '../../src/engine/sim.ts';
import type { FactionId, GameState } from '../../src/engine/types.ts';

function newGame(seed: number) {
  return E.newGame(EDATA, { seed, player: null, cards: true, cardsAll: true });
}

/** Wraps the courts hook to check, after every court has planned, that nobody overspent. */
function checked(courts: (G: GameState) => void) {
  return (G: GameState) => {
    courts(G);
    for (const f of G.order) expect(G.factions[f]!.gold, `${f} gold`).toBeGreaterThanOrEqual(0);
    for (const o of G.orders) {
      expect(G.provinces[o.from]!.owner).toBe(o.f);
      expect(G.provinces[o.from]!.adj).toContain(o.to);
      expect(o.men).toBeGreaterThan(0);
    }
  };
}

describe('plans', () => {
  it('random plans always carry out legally', () => {
    const courts = checked(courtsOf(() => RandomAgent));
    for (let seed = 1; seed <= 8; seed++) {
      const G = newGame(seed);
      for (let t = 0; t < 40 && !G.winner; t++) E.endTurn(G, courts);
      expect(() => E.deserialize(E.serialize(G))).not.toThrow();
    }
  });

  it('scripted courts play whole games', () => {
    const courts = checked(courtsOf(() => ScriptedAgent));
    const G = newGame(7);
    for (let t = 0; t < 120 && !G.winner; t++) E.endTurn(G, courts);
    // They should at least take some rebel land.
    const held = G.order.reduce((n, f) => n + E.size(G, f), 0);
    expect(held).toBeGreaterThan(40);
  });

  it("a plan's tokens replay to the same position", () => {
    const G = newGame(3);
    for (let t = 0; t < 15; t++)
      E.endTurn(
        G,
        courtsOf(() => RandomAgent),
      );
    for (const f of G.order.filter((x) => G.factions[x]!.alive) as FactionId[]) {
      // Make a plan on one copy, choosing tokens by a fixed rule; replay its tokens on another.
      const made = cloneState(G),
        replayed = cloneState(G),
        b = new PlanBuilder(made, f);
      let i = 0;
      for (let s = b.step(); s; s = b.step()) {
        const ts: number[] = [];
        for (let k = 0; k < VOCAB; k++) if (s.mask[k]) ts.push(k);
        const r = (i++ * 0.6180339887) % 1;
        b.take(s.mask[T.STOP] && r < 0.4 ? T.STOP : ts[Math.floor(r * ts.length)]!);
      }
      expect(applyPlan(replayed, f, b.plan.tokens)).toBe(0);
      expect(E.serialize(replayed)).toBe(E.serialize(made));
    }
  });
});
